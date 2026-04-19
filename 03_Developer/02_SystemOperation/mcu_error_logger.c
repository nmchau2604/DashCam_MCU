/* mcu_error_logger.c
 * Error Logger — lưu reset event vào NVM (internal flash)
 * Circular buffer với 16 entry
 */

#include "spi_protocol.h"
#include <stdint.h>
#include <string.h>

#define NVM_LOG_MAX       16
#define NVM_MAGIC         0xDEADBEEF

typedef struct {
    uint32_t        timestamp_s;  /* MCU uptime at event */
    reset_reason_t  reason;
    uint32_t        detail;       /* e.g. actual interval_ms */
    uint8_t         _pad[3];
} log_entry_t;                    /* 12 bytes */

typedef struct {
    uint32_t    magic;
    uint8_t     head;             /* next write index */
    uint8_t     count;            /* number of entries (0..NVM_LOG_MAX) */
    uint8_t     _pad[2];
    log_entry_t entries[NVM_LOG_MAX];
    uint16_t    crc;
} nvm_log_t;

/* BSP NVM hooks */
extern int  bsp_nvm_read(uint32_t offset, void *buf, uint32_t len);
extern int  bsp_nvm_write(uint32_t offset, const void *buf, uint32_t len);
extern int  bsp_nvm_erase_sector(uint32_t offset);
extern uint32_t bsp_get_uptime_s(void);

static nvm_log_t g_log;

static uint16_t calc_crc(void) {
    return crc16_compute((uint8_t*)&g_log, sizeof(g_log) - 2);
}

void error_logger_init(void) {
    bsp_nvm_read(0, &g_log, sizeof(g_log));

    if (g_log.magic != NVM_MAGIC || g_log.crc != calc_crc()) {
        /* NVM uninitialised or corrupt — start fresh */
        memset(&g_log, 0, sizeof(g_log));
        g_log.magic = NVM_MAGIC;
        g_log.crc   = calc_crc();
        bsp_nvm_erase_sector(0);
        bsp_nvm_write(0, &g_log, sizeof(g_log));
    }
}

void error_log_write(reset_reason_t reason, uint32_t detail) {
    log_entry_t e = {
        .timestamp_s = bsp_get_uptime_s(),
        .reason      = reason,
        .detail      = detail,
    };

    g_log.entries[g_log.head] = e;
    g_log.head  = (g_log.head + 1) % NVM_LOG_MAX;
    if (g_log.count < NVM_LOG_MAX) g_log.count++;

    g_log.crc = calc_crc();
    bsp_nvm_erase_sector(0);
    bsp_nvm_write(0, &g_log, sizeof(g_log));
}

uint8_t error_log_get_count(void) {
    return g_log.count;
}

const log_entry_t *error_log_get(uint8_t idx) {
    if (idx >= g_log.count) return NULL;
    /* Oldest first */
    uint8_t i = (g_log.head - g_log.count + idx + NVM_LOG_MAX) % NVM_LOG_MAX;
    return &g_log.entries[i];
}

void error_log_clear(void) {
    memset(&g_log.entries, 0, sizeof(g_log.entries));
    g_log.head  = 0;
    g_log.count = 0;
    g_log.crc   = calc_crc();
    bsp_nvm_erase_sector(0);
    bsp_nvm_write(0, &g_log, sizeof(g_log));
}