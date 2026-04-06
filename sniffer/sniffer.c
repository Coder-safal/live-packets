/*
 * Network Packet Sniffer - C Engine
 *
 * Captures packets via libpcap, parses Ethernet/IP/TCP/UDP/ICMP headers,
 * formats them as JSON, and POSTs to the Node.js backend.
 *
 * Build: make
 * Run:   sudo ./sniffer [interface]
 *        ./sniffer --mock           (no root, generates fake packets)
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
#include <signal.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <netinet/ip.h>
#include <netinet/tcp.h>
#include <netinet/udp.h>
#include <netinet/ip_icmp.h>
#include <net/ethernet.h>
#include <pcap.h>

#include "json_writer.h"
#include "http_post.h"

#define BACKEND_HOST "127.0.0.1"
#define BACKEND_PORT 4000
#define BACKEND_PATH "/ingest"
#define SNAP_LEN     65535
#define READ_TIMEOUT 1000

static volatile sig_atomic_t g_stop = 0;
static pcap_t *g_handle = NULL;

static void on_sigint(int sig) {
    (void)sig;
    g_stop = 1;
    if (g_handle) pcap_breakloop(g_handle);
}

static void iso_timestamp(char *out, size_t n) {
    struct timespec ts;
    clock_gettime(CLOCK_REALTIME, &ts);
    struct tm tm;
    gmtime_r(&ts.tv_sec, &tm);
    snprintf(out, n, "%04d-%02d-%02dT%02d:%02d:%02d.%03ldZ",
             tm.tm_year + 1900, tm.tm_mon + 1, tm.tm_mday,
             tm.tm_hour, tm.tm_min, tm.tm_sec, ts.tv_nsec / 1000000);
}

static const char *proto_name(uint8_t proto, uint16_t sport, uint16_t dport) {
    if (proto == IPPROTO_ICMP) return "ICMP";
    if (proto == IPPROTO_UDP) {
        if (sport == 53 || dport == 53) return "DNS";
        return "UDP";
    }
    if (proto == IPPROTO_TCP) {
        if (sport == 80 || dport == 80)  return "HTTP";
        if (sport == 443 || dport == 443) return "HTTPS";
        return "TCP";
    }
    return "OTHER";
}

static void handle_packet(u_char *user, const struct pcap_pkthdr *hdr, const u_char *bytes) {
    (void)user; (void)hdr;

    if (hdr->caplen < sizeof(struct ether_header)) return;
    const struct ether_header *eth = (const struct ether_header *)bytes;
    if (ntohs(eth->ether_type) != ETHERTYPE_IP) return;

    const struct ip *iph = (const struct ip *)(bytes + sizeof(struct ether_header));
    size_t ip_hdr_len = iph->ip_hl * 4;
    if (ip_hdr_len < 20) return;

    char src_ip[INET_ADDRSTRLEN], dst_ip[INET_ADDRSTRLEN];
    inet_ntop(AF_INET, &iph->ip_src, src_ip, sizeof(src_ip));
    inet_ntop(AF_INET, &iph->ip_dst, dst_ip, sizeof(dst_ip));

    uint16_t sport = 0, dport = 0;
    char info[160] = "";
    const u_char *l4 = bytes + sizeof(struct ether_header) + ip_hdr_len;

    if (iph->ip_p == IPPROTO_TCP) {
        const struct tcphdr *tcp = (const struct tcphdr *)l4;
        sport = ntohs(tcp->th_sport);
        dport = ntohs(tcp->th_dport);
        snprintf(info, sizeof(info), "seq=%u ack=%u win=%u flags=0x%02x",
                 ntohl(tcp->th_seq), ntohl(tcp->th_ack),
                 ntohs(tcp->th_win), tcp->th_flags);
    } else if (iph->ip_p == IPPROTO_UDP) {
        const struct udphdr *udp = (const struct udphdr *)l4;
        sport = ntohs(udp->uh_sport);
        dport = ntohs(udp->uh_dport);
        snprintf(info, sizeof(info), "len=%u", ntohs(udp->uh_ulen));
    } else if (iph->ip_p == IPPROTO_ICMP) {
        const struct icmphdr *icmp = (const struct icmphdr *)l4;
        snprintf(info, sizeof(info), "type=%u code=%u", icmp->type, icmp->code);
    }

    char ts[32];
    iso_timestamp(ts, sizeof(ts));
    const char *pname = proto_name(iph->ip_p, sport, dport);

    char json[768];
    build_packet_json(json, sizeof(json), ts, pname, src_ip, dst_ip, sport, dport, info);
    http_post_json(BACKEND_HOST, BACKEND_PORT, BACKEND_PATH, json);
}

static int run_live(const char *iface) {
    char errbuf[PCAP_ERRBUF_SIZE];
    if (!iface) {
        pcap_if_t *all = NULL;
        if (pcap_findalldevs(&all, errbuf) == -1 || !all) {
            fprintf(stderr, "no devices: %s\n", errbuf);
            return 1;
        }
        iface = strdup(all->name);
        printf("[sniffer] using interface %s\n", iface);
    }

    g_handle = pcap_open_live(iface, SNAP_LEN, 1, READ_TIMEOUT, errbuf);
    if (!g_handle) {
        fprintf(stderr, "pcap_open_live: %s\n", errbuf);
        return 1;
    }

    if (pcap_datalink(g_handle) != DLT_EN10MB) {
        fprintf(stderr, "warning: non-Ethernet link type, parsing may fail\n");
    }

    printf("[sniffer] capturing on %s, ctrl-c to stop\n", iface);
    pcap_loop(g_handle, -1, handle_packet, NULL);
    pcap_close(g_handle);
    return 0;
}

/* Mock mode: no privileges needed, generates synthetic traffic for development. */
static int run_mock(void) {
    const char *protos[] = {"TCP", "UDP", "DNS", "ICMP", "HTTP", "HTTPS"};
    const char *src_pool[] = {"192.168.1.10", "192.168.1.42", "10.0.0.5", "172.16.0.3"};
    const char *dst_pool[] = {"8.8.8.8", "1.1.1.1", "142.250.80.46", "151.101.1.69"};

    srand((unsigned)time(NULL));
    printf("[sniffer] mock mode -> http://%s:%d%s\n", BACKEND_HOST, BACKEND_PORT, BACKEND_PATH);

    while (!g_stop) {
        const char *p   = protos[rand() % 6];
        const char *src = src_pool[rand() % 4];
        const char *dst = dst_pool[rand() % 4];
        uint16_t sport  = 1024 + (rand() % 60000);
        uint16_t dport  = (strcmp(p, "DNS") == 0) ? 53 :
                          (strcmp(p, "HTTP") == 0) ? 80 :
                          (strcmp(p, "HTTPS") == 0) ? 443 : (1 + (rand() % 65534));

        char ts[32];
        iso_timestamp(ts, sizeof(ts));

        char info[96];
        snprintf(info, sizeof(info), "mock %s flow", p);

        char json[768];
        build_packet_json(json, sizeof(json), ts, p, src, dst, sport, dport, info);
        http_post_json(BACKEND_HOST, BACKEND_PORT, BACKEND_PATH, json);

        usleep(150000 + (rand() % 350000));
    }
    return 0;
}

int main(int argc, char **argv) {
    signal(SIGINT, on_sigint);
    signal(SIGTERM, on_sigint);

    if (argc > 1 && strcmp(argv[1], "--mock") == 0) {
        return run_mock();
    }
    return run_live(argc > 1 ? argv[1] : NULL);
}
