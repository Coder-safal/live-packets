/*
 * Minimal HTTP/1.1 POST client.
 * Fire-and-forget: opens a socket, sends the request, closes.
 * We don't keep-alive on purpose — the volume is low and the backend is local.
 */

#include "http_post.h"
#include <stdio.h>
#include <string.h>
#include <unistd.h>
#include <arpa/inet.h>
#include <sys/socket.h>
#include <netinet/in.h>
#include <netinet/tcp.h>

int http_post_json(const char *host, int port, const char *path, const char *json) {
    int sock = socket(AF_INET, SOCK_STREAM, 0);
    if (sock < 0) return -1;

    int one = 1;
    setsockopt(sock, IPPROTO_TCP, TCP_NODELAY, &one, sizeof(one));

    struct sockaddr_in addr;
    memset(&addr, 0, sizeof(addr));
    addr.sin_family = AF_INET;
    addr.sin_port = htons(port);
    if (inet_pton(AF_INET, host, &addr.sin_addr) <= 0) { close(sock); return -1; }

    if (connect(sock, (struct sockaddr *)&addr, sizeof(addr)) < 0) {
        close(sock);
        return -1;
    }

    char header[512];
    int hlen = snprintf(header, sizeof(header),
        "POST %s HTTP/1.1\r\n"
        "Host: %s:%d\r\n"
        "Content-Type: application/json\r\n"
        "Content-Length: %zu\r\n"
        "Connection: close\r\n"
        "\r\n",
        path, host, port, strlen(json));

    if (send(sock, header, hlen, 0) < 0) { close(sock); return -1; }
    if (send(sock, json, strlen(json), 0) < 0) { close(sock); return -1; }

    close(sock);
    return 0;
}
