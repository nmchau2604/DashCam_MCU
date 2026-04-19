/* mcu_watchdog.c
 * SoC Supervision Module — Window Watchdog
 *
 * Heartbeat phải đến trong cửa sổ:
 *   WINDOW_MIN_MS (50ms) < interval < WINDOW_MAX_MS (300ms)
 *
 * Nếu vi phạm → log NVM → reset SoC qua GPIO_RESET
 */

#include "spi_protocol.h"
#include <stdint.h>
#include <stdbool.h>

#define WINDOW_MIN_MS     50
#define WINDOW_MAX_MS    300
#define RESET_PULSE_MS    100  /* GPIO low pulse duration */

/* BSP hooks */
extern uint32_t bsp_get_tick_ms(void);
extern void     bsp_gpio_set_reset(bool asserted);  /* active LOW */
extern void     bsp_delay_ms(uint32_t ms);
extern void     error_log_write(reset_reason_t reason, uint32_t detail_ms);

typedef struct {
    uint32_t last_hb_tick;   /* tick of last received heartbeat */
    uint32_t hb_count;       /* total heartbeats received */
    bool     initialized;    /* false until first heartbeat */
} wdg_state_t;

static wdg_state_t g_wdg = {0};

// /* Called by Comm Task every time CMD_HEARTBEAT arrives */
// void watchdog_on_heartbeat(void) {
//     uint32_t now      = bsp_get_tick_ms();
//     uint32_t interval = now - g_wdg.last_hb_tick;

//     if (!g_wdg.initialized) {
//         /* First heartbeat — just record and continue */
//         g_wdg.last_hb_tick  = now;
//         g_wdg.initialized   = true;
//         g_wdg.hb_count      = 1;
//         return;
//     }

//     g_wdg.hb_count++;

//     if (interval < WINDOW_MIN_MS) {
//         /* EARLY KICK — SoC sending too fast */
//         error_log_write(RESET_SOC_EARLY, interval);
//         watchdog_reset_soc(RESET_SOC_EARLY);
//         return;
//     }

//     /* Healthy kick within window — update timestamp */
//     g_wdg.last_hb_tick = now;
// }

/* Called from a 10ms periodic timer / scheduler tick */
void watchdog_tick(void) {
    if (!g_wdg.initialized) return;

    uint32_t now      = bsp_get_tick_ms();
    uint32_t elapsed  = now - g_wdg.last_hb_tick;

    if (elapsed > WINDOW_MAX_MS) {
        /* TIMEOUT — SoC not responding */
        error_log_write(RESET_SOC_TIMEOUT, elapsed);
        watchdog_reset_soc(RESET_SOC_TIMEOUT);
    }
}

void watchdog_reset_soc(reset_reason_t reason) {
    /* Assert GPIO_RESET low for RESET_PULSE_MS */
    bsp_gpio_set_reset(true);
    bsp_delay_ms(RESET_PULSE_MS);
    bsp_gpio_set_reset(false);

    /* Reset local watchdog state */
    g_wdg.initialized  = false;
    g_wdg.hb_count     = 0;
    g_wdg.last_hb_tick = 0;
}

/* Debug: get current watchdog info */
void watchdog_get_stats(uint32_t *hb_count, uint32_t *ms_since_last) {
    *hb_count      = g_wdg.hb_count;
    *ms_since_last = bsp_get_tick_ms() - g_wdg.last_hb_tick;
}