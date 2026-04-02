#include "json_writer.h"
#include <stdio.h>
#include <string.h>

static void escape_into(char *dst, size_t cap, const char *src) {
    size_t j = 0;
    for (size_t i = 0; src[i] && j + 2 < cap; i++) {
        unsigned char c = (unsigned char)src[i];
        if (c == '"' || c == '\\') {
            if (j + 3 >= cap) break;
            dst[j++] = '\\';
            dst[j++] = (char)c;
        } else if (c < 0x20) {
            if (j + 7 >= cap) break;
            j += snprintf(dst + j, cap - j, "\\u%04x", c);
        } else {
            dst[j++] = (char)c;
        }
    }
    dst[j] = '\0';
}

void build_packet_json(char *out, size_t cap,
                       const char *timestamp,
                       const char *protocol,
                       const char *src_ip,
                       const char *dest_ip,
                       uint16_t src_port,
                       uint16_t dest_port,
                       const char *info) {
    char info_esc[256];
    escape_into(info_esc, sizeof(info_esc), info ? info : "");

    snprintf(out, cap,
        "{"
        "\"timestamp\":\"%s\","
        "\"protocol\":\"%s\","
        "\"src_ip\":\"%s\","
        "\"dest_ip\":\"%s\","
        "\"src_port\":%u,"
        "\"dest_port\":%u,"
        "\"info\":\"%s\""
        "}",
        timestamp, protocol, src_ip, dest_ip,
        (unsigned)src_port, (unsigned)dest_port, info_esc);
}
