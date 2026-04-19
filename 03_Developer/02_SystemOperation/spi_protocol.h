/* spi_protocol.h — Shared SPI packet definition */
#ifndef SPI_PROTOCOL_H
#define SPI_PROTOCOL_H

#include <stdint.h>

/* --- Command codes (SoC → MCU) --- */
#define CMD_HEARTBEAT    0x01
#define CMD_READ_IMU     0x02
#define CMD_READ_GPS     0x03
#define CMD_GET_STATUS   0x04
#define CMD_RESET_LOG    0x05

/* --- Response codes (MCU → SoC) --- */
#define RESP_OK          0xA0
#define RESP_ERROR       0xA1
#define RESP_BUSY        0xA2

/* --- Packet structure (fixed 32 bytes for simplicity) --- */
typedef struct __attribute__((packed)) {
    uint8_t  cmd;           /* command or response code */
    uint8_t  seq;           /* sequence number, increments each packet */
    uint16_t payload_len;   /* length of data[] actually used */
    uint8_t  data[26];      /* payload */
    uint16_t crc;           /* CRC-16 over bytes [0..29] */
} spi_packet_t;             /* total = 32 bytes */

/* --- IMU data payload --- */
typedef struct __attribute__((packed)) {
    int16_t  accel_x, accel_y, accel_z;   /* raw LSB, scale: 16384 LSB/g */
    int16_t  gyro_x,  gyro_y,  gyro_z;    /* raw LSB, scale: 131 LSB/°/s */
    int16_t  temp_raw;                     /* raw, T(°C) = raw/340 + 36.53 */
} imu_payload_t;

/* --- GPS data payload --- */
typedef struct __attribute__((packed)) {
    int32_t  lat_e7;        /* latitude  * 1e7 */
    int32_t  lon_e7;        /* longitude * 1e7 */
    uint16_t speed_kmh;     /* km/h * 10 */
    uint8_t  fix;           /* 0=no fix, 1=2D, 2=3D */
    uint8_t  satellites;
} gps_payload_t;

/* --- MCU status payload --- */
typedef struct __attribute__((packed)) {
    uint8_t  reset_reason;  /* last reset cause */
    uint8_t  watchdog_ok;   /* 1 = watchdog healthy */
    uint8_t  brownout_flag; /* 1 = brown-out event recorded */
    uint8_t  nvm_errors;    /* number of logged errors */
    uint32_t uptime_s;      /* MCU uptime in seconds */
} mcu_status_t;

/* --- Reset reasons stored in NVM --- */
typedef enum {
    RESET_NONE          = 0x00,
    RESET_SOC_TIMEOUT   = 0x01,  /* heartbeat too slow */
    RESET_SOC_EARLY     = 0x02,  /* heartbeat too fast */
    RESET_BROWNOUT      = 0x03,  /* power supply drop */
    RESET_MANUAL        = 0x04,  /* explicit command */
} reset_reason_t;

uint16_t crc16_compute(const uint8_t *data, uint16_t len);

#endif /* SPI_PROTOCOL_H */