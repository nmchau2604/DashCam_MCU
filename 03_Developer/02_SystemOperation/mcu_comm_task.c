/* mcu_comm_task.c
 * Communication Task — SPI Slave
 * Nhận command từ SoC, gửi lại data sensor hoặc status
 */

#include "spi_protocol.h"
#include <string.h>
#include <stdint.h>

/* BSP SPI slave: pre-load TX buffer, wait for transaction */
extern void bsp_spi_slave_load_tx(const uint8_t *buf, uint16_t len);
extern int  bsp_spi_slave_wait_rx(uint8_t *buf, uint16_t max_len, uint32_t timeout_ms);
extern void bsp_delay_ms(uint32_t ms);
extern void sensor_get_imu(imu_payload_t *out);
extern void sensor_get_gps(gps_payload_t *out);
extern void watchdog_on_heartbeat(void);

static uint32_t g_uptime_s   = 0;
static uint8_t  g_reset_reason = RESET_NONE;

static void build_response(spi_packet_t *resp, uint8_t cmd,
                              const void *payload, uint16_t plen)
{
    memset(resp, 0, sizeof(*resp));
    resp->cmd         = cmd;
    resp->payload_len = plen;
    if (plen > 0 && payload)
        memcpy(resp->data, payload, plen);
    resp->crc = crc16_compute((uint8_t*)resp, sizeof(*resp) - 2);
}

static void handle_request(const spi_packet_t *req, spi_packet_t *resp) {
    switch (req->cmd) {

    case CMD_HEARTBEAT: {
        watchdog_on_heartbeat();
        build_response(resp, RESP_OK, NULL, 0);
        break;
    }

    case CMD_READ_IMU: {
        imu_payload_t imu;
        sensor_get_imu(&imu);
        build_response(resp, RESP_OK, &imu, sizeof(imu));
        break;
    }

    case CMD_READ_GPS: {
        gps_payload_t gps;
        sensor_get_gps(&gps);
        build_response(resp, RESP_OK, &gps, sizeof(gps));
        break;
    }

    case CMD_GET_STATUS: {
        mcu_status_t st = {
            .reset_reason  = g_reset_reason,
            .watchdog_ok   = 1,
            .brownout_flag = 0,  /* updated by brownout module */
            .nvm_errors    = 0,  /* updated by error_logger */
            .uptime_s      = g_uptime_s,
        };
        build_response(resp, RESP_OK, &st, sizeof(st));
        break;
    }

    default:
        build_response(resp, RESP_ERROR, NULL, 0);
        break;
    }
}

void comm_task(void *arg) {
    spi_packet_t rx = {0}, tx = {0};

    /* Pre-load a default BUSY response while waiting */
    build_response(&tx, RESP_BUSY, NULL, 0);
    bsp_spi_slave_load_tx((uint8_t*)&tx, sizeof(tx));

    while (1) {
        int rxlen = bsp_spi_slave_wait_rx((uint8_t*)&rx,
                                              sizeof(rx), 1000);
        if (rxlen < (int)sizeof(spi_packet_t)) continue;

        /* Validate CRC */
        uint16_t crc = crc16_compute((uint8_t*)&rx, sizeof(rx) - 2);
        if (crc != rx.crc) continue;  /* silently drop corrupt packet */

        handle_request(&rx, &tx);

        /* Pre-load TX for next SPI transaction */
        bsp_spi_slave_load_tx((uint8_t*)&tx, sizeof(tx));
    }
}