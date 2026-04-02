CC      ?= gcc
CFLAGS  ?= -O2 -Wall -Wextra -std=c11
LDLIBS  := -lpcap

SRCS := sniffer.c json_writer.c
OBJS := $(SRCS:.c=.o)
BIN  := sniffer

.PHONY: all clean run

all: $(BIN)

$(BIN): $(OBJS)
	$(CC) $(CFLAGS) -o $@ $^ $(LDLIBS)

%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@

run: $(BIN)
	sudo ./$(BIN)

clean:
	rm -f $(OBJS) $(BIN)
