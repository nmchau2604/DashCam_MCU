/* mcu_brownout.c
 * Brown-out Detection Module
 *
 * Hai lớp bảo vệ:
 *   1. Hardware BOD: MCU hardware tự reset khi VDD < ngưỡng
 *   2. Software ADC monitor: phát hiện sớm, log và notify SoC
 */

#include "spi_protocol.h"
#include <stdint.h>
#include <stdbool.h>

/* VDD monitor thresholds (ADC units, 12-bit, Vref=3.3V) */
#define VDD_WARN_MV      3100   /* warn at 3.1V */
#define VDD_CRIT_MV      2900   /* critical at 2.9V */
#define ADC_REF_MV       3300
#define ADC_MAX          4095
#define MV_TO_ADC(mv)    (((mv) * ADC_MAX) / ADC_REF_MV)

/* BSP hooks */
extern uint16_t bsp_adc_read_vdd(void);       /* returns mV */
extern void     bsp_gpio_notify_soc(bool high);/* GPIO_HEARTBEAT repurposed */
extern void     bsp_delay_ms(uint32_t ms);
extern void     error_log_write(reset_reason_t r, uint32_t detail);

typedef enum {
    BOD_STATE_NORMAL,
    BOD_STATE_WARN,
    BOD_STATE_CRITICAL,
} bod_state_t;

static bod_state_t g_bod_state = BOD_STATE_NORMAL;

/* Moving average filter (N=4) for VDD ADC readings */
static uint16_t vdd_average(void) {
    uint32_t sum = 0;
    for (int i = 0; i < 4; i++) {
        sum += bsp_adc_read_vdd();
        bsp_delay_ms(1);
    }
    return (uint16_t)(sum / 4);
}

/* Called from 50ms periodic task */
void brownout_task(void *arg) {
    while (1) {
        uint16_t vdd_mv = vdd_average();

        if (vdd_mv < VDD_CRIT_MV) {
            /* Critical: notify SoC, log, then MCU HW BOD will handle */
            if (g_bod_state != BOD_STATE_CRITICAL) {
                g_bod_state = BOD_STATE_CRITICAL;
                error_log_write(RESET_BROWNOUT, vdd_mv);
                bsp_gpio_notify_soc(false);  /* pull low = emergency */
            }

        } else if (vdd_mv < VDD_WARN_MV) {
            /* Warning: toggle GPIO to alert SoC */
            if (g_bod_state == BOD_STATE_NORMAL) {
                g_bod_state = BOD_STATE_WARN;
                bsp_gpio_notify_soc(false);
                bsp_delay_ms(5);
                bsp_gpio_notify_soc(true);
            }

        } else {
            /* Voltage recovered */
            g_bod_state = BOD_STATE_NORMAL;
        }

        bsp_delay_ms(50);
    }
}

bool brownout_is_critical(void) {
    return g_bod_state == BOD_STATE_CRITICAL;
}

uint16_t brownout_get_vdd_mv(void) {
    return vdd_average();
}