CC      ?= gcc
CFLAGS  ?= -O2 -Wall -Wextra -std=c11 -D_DEFAULT_SOURCE
LDLIBS  := -lpcap

SRCS := sniffer.c json_writer.c http_post.c
OBJS := $(SRCS:.c=.o)
BIN  := sniffer

.PHONY: all clean mock run

all: $(BIN)

$(BIN): $(OBJS)
	$(CC) $(CFLAGS) -o $@ $^ $(LDLIBS)

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

run: $(BIN)
	sudo ./$(BIN)

mock: $(BIN)
	./$(BIN) --mock

clean:
	rm -f $(OBJS) $(BIN)
