#include <simavr/sim_avr.h>
#include <simavr/sim_elf.h>
#include <simavr/avr_ioport.h>
#include <simavr/avr_adc.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>

static avr_t *avr = NULL;

/* Tracked output states per port (updated by IRQ callbacks) */
static uint8_t out_port_b = 0, out_port_c = 0, out_port_d = 0;

/* IRQ callback: fires when firmware writes to a port pin */
static void port_b_write_hook(struct avr_irq_t *irq, uint32_t value, void *param) {
    int pin = (int)(intptr_t)param;
    if (value)
        out_port_b |= (1 << pin);
    else
        out_port_b &= ~(1 << pin);
    printf("PIN_CHANGE B %d %d\n", pin, value ? 1 : 0);
    fflush(stdout);
}

static void port_c_write_hook(struct avr_irq_t *irq, uint32_t value, void *param) {
    int pin = (int)(intptr_t)param;
    if (value)
        out_port_c |= (1 << pin);
    else
        out_port_c &= ~(1 << pin);
    printf("PIN_CHANGE C %d %d\n", pin, value ? 1 : 0);
    fflush(stdout);
}

static void port_d_write_hook(struct avr_irq_t *irq, uint32_t value, void *param) {
    int pin = (int)(intptr_t)param;
    if (value)
        out_port_d |= (1 << pin);
    else
        out_port_d &= ~(1 << pin);
    printf("PIN_CHANGE D %d %d\n", pin, value ? 1 : 0);
    fflush(stdout);
}

static void register_pin_hooks(void) {
    for (int pin = 0; pin < 8; pin++) {
        avr_irq_t *irq;

        irq = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), pin);
        avr_irq_register_notify(irq, port_b_write_hook, (void *)(intptr_t)pin);

        irq = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('C'), pin);
        avr_irq_register_notify(irq, port_c_write_hook, (void *)(intptr_t)pin);

        irq = avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), pin);
        avr_irq_register_notify(irq, port_d_write_hook, (void *)(intptr_t)pin);
    }
}

static uint8_t read_port(char port, int pin) {
    switch (port) {
        case 'B': return (out_port_b >> pin) & 1;
        case 'C': return (out_port_c >> pin) & 1;
        case 'D': return (out_port_d >> pin) & 1;
        default: return 0;
    }
}

int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "Usage: simavr_bridge <elf_file>\n");
        return 1;
    }

    elf_firmware_t firmware;
    memset(&firmware, 0, sizeof(firmware));

    if (elf_read_firmware(argv[1], &firmware) != 0) {
        fprintf(stderr, "ERROR: Failed to read ELF file: %s\n", argv[1]);
        return 1;
    }

    /* Default to atmega328p if not specified in ELF */
    if (firmware.mmcu[0] == '\0')
        strcpy(firmware.mmcu, "atmega328p");
    if (firmware.frequency == 0)
        firmware.frequency = 16000000;

    avr = avr_make_mcu_by_name(firmware.mmcu);
    if (!avr) {
        fprintf(stderr, "ERROR: Unknown MCU: %s\n", firmware.mmcu);
        return 1;
    }

    avr_init(avr);
    avr_load_firmware(avr, &firmware);

    register_pin_hooks();

    /* Signal ready */
    printf("READY %s %u\n", firmware.mmcu, firmware.frequency);
    fflush(stdout);

    /* Command loop */
    char cmd[256];
    while (fgets(cmd, sizeof(cmd), stdin)) {
        if (strncmp(cmd, "STEP ", 5) == 0) {
            int cycles = atoi(cmd + 5);
            if (cycles <= 0) cycles = 1;
            for (int i = 0; i < cycles; i++) {
                int state = avr_run(avr);
                if (state == cpu_Done || state == cpu_Crashed) {
                    printf("CPU_HALT %d\n", state);
                    fflush(stdout);
                    break;
                }
            }
            printf("STEPPED %d\n", cycles);
            fflush(stdout);

        } else if (strncmp(cmd, "READ_PIN ", 9) == 0) {
            char port;
            int pin;
            if (sscanf(cmd + 9, "%c %d", &port, &pin) == 2) {
                uint8_t val = read_port(port, pin);
                printf("PIN_VALUE %c %d %d\n", port, pin, val);
            } else {
                printf("ERROR bad READ_PIN args\n");
            }
            fflush(stdout);

        } else if (strncmp(cmd, "WRITE_PIN ", 10) == 0) {
            char port;
            int pin, value;
            if (sscanf(cmd + 10, "%c %d %d", &port, &pin, &value) == 3) {
                avr_raise_irq(
                    avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ(port), pin),
                    value ? 1 : 0
                );
                printf("PIN_SET %c %d %d\n", port, pin, value ? 1 : 0);
            } else {
                printf("ERROR bad WRITE_PIN args\n");
            }
            fflush(stdout);

        } else if (strncmp(cmd, "WRITE_ADC ", 10) == 0) {
            int channel, value;
            if (sscanf(cmd + 10, "%d %d", &channel, &value) == 2) {
                avr_raise_irq(
                    avr_io_getirq(avr, AVR_IOCTL_ADC_GETIRQ, channel),
                    value
                );
                printf("ADC_SET %d %d\n", channel, value);
            } else {
                printf("ERROR bad WRITE_ADC args\n");
            }
            fflush(stdout);

        } else if (strncmp(cmd, "READ_ALL", 8) == 0) {
            printf("PORTS B=%02X C=%02X D=%02X\n", out_port_b, out_port_c, out_port_d);
            fflush(stdout);

        } else if (strncmp(cmd, "QUIT", 4) == 0) {
            break;
        }
    }

    avr_terminate(avr);
    return 0;
}
