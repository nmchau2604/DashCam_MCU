/* soc_health_monitor.c
 * Health Monitor Task — chạy trong pthread trên SoC Linux
 * Gửi CMD_HEARTBEAT cho MCU mỗi 100ms qua SPI
 */

#include "spi_protocol.h"
#include <stdio.h>
#include <stdint.h>
#include <time.h>
#include <pthread.h>
#include <unistd.h>

#define HEARTBEAT_INTERVAL_MS   100
#define SOC_INTERNAL_WDT_PATH   "/dev/watchdog"

static volatile int g_running = 1;
static uint8_t      g_seq     = 0;
extern int soc_spi_transfer(spi_packet_t *tx, spi_packet_t *rx);

static void ms_sleep(int ms) {
    struct timespec ts = { .tv_sec = ms / 1000,
                            .tv_nsec = (ms % 1000) * 1000000L };
    nanosleep(&ts, NULL);
}

static void kick_internal_wdt(void) {
    /* Ghi bất kỳ byte nào vào /dev/watchdog để kick WDT kernel */
    static int fd = -1;
    if (fd < 0) fd = open(SOC_INTERNAL_WDT_PATH, O_WRONLY);
    if (fd >= 0) write(fd, "k", 1);
}

void *health_monitor_thread(void *arg) {
    spi_packet_t tx = {0}, rx = {0};

    printf("[HM] Health monitor started, interval=%dms\n",
           HEARTBEAT_INTERVAL_MS);

    while (g_running) {
        /* Build heartbeat packet */
        tx.cmd         = CMD_HEARTBEAT;
        tx.seq         = g_seq++;
        tx.payload_len = 0;
        tx.crc         = crc16_compute((uint8_t*)&tx, sizeof(tx) - 2);

        int ret = soc_spi_transfer(&tx, &rx);
        if (ret < 0) {
            fprintf(stderr, "[HM] SPI transfer failed: %d\n", ret);
        } else if (rx.cmd != RESP_OK) {
            fprintf(stderr, "[HM] MCU rejected heartbeat, resp=0x%02X\n",
                    rx.cmd);
        }

        /* Kick internal (Linux) watchdog too */
        kick_internal_wdt();

        ms_sleep(HEARTBEAT_INTERVAL_MS);
    }

    printf("[HM] Health monitor stopped\n");
    return NULL;
}

int health_monitor_start(void) {
    pthread_t tid;
    return pthread_create(&tid, NULL, health_monitor_thread, NULL);
}

void health_monitor_stop(void) {
    g_running = 0;
}