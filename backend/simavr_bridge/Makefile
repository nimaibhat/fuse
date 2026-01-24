CC ?= cc

# Auto-detect Homebrew paths on macOS
BREW_SIMAVR := $(shell brew --prefix simavr 2>/dev/null)
BREW_LIBELF := $(shell brew --prefix libelf 2>/dev/null)

CFLAGS = -Wall -O2
LDFLAGS = -lsimavr -lelf -lpthread

ifdef BREW_SIMAVR
CFLAGS += -I$(BREW_SIMAVR)/include
LDFLAGS := -L$(BREW_SIMAVR)/lib $(LDFLAGS)
endif

ifdef BREW_LIBELF
CFLAGS += -I$(BREW_LIBELF)/include
LDFLAGS := -L$(BREW_LIBELF)/lib $(LDFLAGS)
endif

PREFIX ?= /usr/local
BINDIR = $(PREFIX)/bin

TARGET = simavr_bridge

.PHONY: all clean install

all: $(TARGET)

$(TARGET): simavr_bridge.c
	$(CC) $(CFLAGS) -o $@ $< $(LDFLAGS)

install: $(TARGET)
	install -d $(DESTDIR)$(BINDIR)
	install -m 755 $(TARGET) $(DESTDIR)$(BINDIR)/$(TARGET)

clean:
	rm -f $(TARGET) *.o
