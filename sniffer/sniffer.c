/*
 * Network Packet Sniffer - C Engine (capture + parse)
 *
 * Opens an interface with libpcap, walks each frame's Ethernet/IP/L4
 * headers, and prints a one-line summary to stdout.
 *
 * Build: make
 * Run:   sudo ./sniffer [interface]
 */

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <signal.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <netinet/in.h>
#include <netinet/ip.h>
#include <netinet/tcp.h>
#include <netinet/udp.h>
#include <netinet/ip_icmp.h>
#include <net/ethernet.h>
#include <pcap.h>

#define SNAP_LEN     65535
#define READ_TIMEOUT 1000

static volatile sig_atomic_t g_stop = 0;
static pcap_t *g_handle = NULL;

static void on_sigint(int sig) {
    (void)sig;
    g_stop = 1;
    if (g_handle) pcap_breakloop(g_handle);
}

static const char *proto_name(uint8_t proto) {
    if (proto == IPPROTO_ICMP) return "ICMP";
    if (proto == IPPROTO_UDP)  return "UDP";
    if (proto == IPPROTO_TCP)  return "TCP";
    return "OTHER";
}

static void handle_packet(u_char *user, const struct pcap_pkthdr *hdr, const u_char *bytes) {
    (void)user;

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
    const u_char *l4 = bytes + sizeof(struct ether_header) + ip_hdr_len;

    if (iph->ip_p == IPPROTO_TCP) {
        const struct tcphdr *tcp = (const struct tcphdr *)l4;
        sport = ntohs(tcp->th_sport);
        dport = ntohs(tcp->th_dport);
    } else if (iph->ip_p == IPPROTO_UDP) {
        const struct udphdr *udp = (const struct udphdr *)l4;
        sport = ntohs(udp->uh_sport);
        dport = ntohs(udp->uh_dport);
    }

    printf("[%s] %s:%u -> %s:%u (%u bytes)\n",
           proto_name(iph->ip_p),
           src_ip, sport, dst_ip, dport, hdr->len);
}

int main(int argc, char **argv) {
    signal(SIGINT, on_sigint);
    signal(SIGTERM, on_sigint);

    char errbuf[PCAP_ERRBUF_SIZE];
    const char *iface = NULL;

    if (argc > 1) {
        iface = argv[1];
    } else {
        pcap_if_t *all = NULL;
        if (pcap_findalldevs(&all, errbuf) == -1 || !all) {
            fprintf(stderr, "no devices: %s\n", errbuf);
            return 1;
        }
        iface = strdup(all->name);
    }

    g_handle = pcap_open_live(iface, SNAP_LEN, 1, READ_TIMEOUT, errbuf);
    if (!g_handle) {
        fprintf(stderr, "pcap_open_live: %s\n", errbuf);
        return 1;
    }
    if (pcap_datalink(g_handle) != DLT_EN10MB) {
        fprintf(stderr, "warning: non-Ethernet link type\n");
    }

    fprintf(stderr, "[sniffer] capturing on %s, ctrl-c to stop\n", iface);
    pcap_loop(g_handle, -1, handle_packet, NULL);
    pcap_close(g_handle);
    return 0;
}
