#ifndef JSON_WRITER_H
#define JSON_WRITER_H

#include <stddef.h>
#include <stdint.h>

void build_packet_json(char *out, size_t cap,
                       const char *timestamp,
                       const char *protocol,
                       const char *src_ip,
                       const char *dest_ip,
                       uint16_t src_port,
                       uint16_t dest_port,
                       const char *info);

#endif
