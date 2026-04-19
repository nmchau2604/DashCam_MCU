/* mcu_sensor_task.c
 * Sensor Task — đọc MPU6050 (I2C) và GPS (UART) định kỳ
 * Chạy như FreeRTOS task hoặc bare-metal periodic task
 */

#include "spi_protocol.h"
#include <stdint.h>
#include <string.h>

/* --- MPU6050 I2C registers --- */
#define MPU6050_ADDR        0x68
#define MPU6050_REG_PWR_MGMT1 0x6B
#define MPU6050_REG_ACCEL_XOUT 0x3B
#define MPU6050_REG_GYRO_XOUT  0x43
#define MPU6050_REG_TEMP_OUT   0x41

/* BSP hooks — user implements these for their MCU */
extern int  bsp_i2c_write(uint8_t addr, uint8_t reg, const uint8_t *buf, uint8_t len);
extern int  bsp_i2c_read (uint8_t addr, uint8_t reg, uint8_t *buf, uint8_t len);
extern int  bsp_uart_readline(char *buf, int max_len); /* GPS NMEA line */
extern void bsp_delay_ms(uint32_t ms);

/* --- Shared sensor cache, protected by MCU Comm Task --- */
static volatile imu_payload_t g_imu_cache;
static volatile gps_payload_t g_gps_cache;

void sensor_get_imu(imu_payload_t *out) {
    memcpy(out, (void*)&g_imu_cache, sizeof(imu_payload_t));
}
void sensor_get_gps(gps_payload_t *out) {
    memcpy(out, (void*)&g_gps_cache, sizeof(gps_payload_t));
}

/* --- MPU6050 init --- */
static int mpu6050_init(void) {
    uint8_t val = 0x00;  /* wake up, use internal oscillator */
    return bsp_i2c_write(MPU6050_ADDR, MPU6050_REG_PWR_MGMT1, &val, 1);
}

/* --- Read 14 bytes: accel (6) + temp (2) + gyro (6) --- */
static int mpu6050_read(imu_payload_t *d) {
    uint8_t raw[14];
    if (bsp_i2c_read(MPU6050_ADDR, MPU6050_REG_ACCEL_XOUT, raw, 14) < 0)
        return -1;

    d->accel_x  = (int16_t)((raw[0]  << 8) | raw[1]);
    d->accel_y  = (int16_t)((raw[2]  << 8) | raw[3]);
    d->accel_z  = (int16_t)((raw[4]  << 8) | raw[5]);
    d->temp_raw = (int16_t)((raw[6]  << 8) | raw[7]);
    d->gyro_x   = (int16_t)((raw[8]  << 8) | raw[9]);
    d->gyro_y   = (int16_t)((raw[10] << 8) | raw[11]);
    d->gyro_z   = (int16_t)((raw[12] << 8) | raw[13]);
    return 0;
}

/* --- Simple NMEA GPRMC parser (minimal) --- */
/* Format: $GPRMC,time,status,lat,N/S,lon,E/W,speed,... */
static void parse_gprmc(const char *nmea, gps_payload_t *g) {
    float lat_raw, lon_raw, speed_kt;
    char  status, ns, ew;
    char  time_str[12];

    int n = sscanf(nmea,
        "$GPRMC,%11[^,],%c,%f,%c,%f,%c,%f",
        time_str, &status, &lat_raw, &ns, &lon_raw, &ew, &speed_kt);

    if (n < 7 || status != 'A') {
        g->fix = 0; return;
    }

    /* DDMM.MMMM → decimal degrees */
    int lat_deg = (int)(lat_raw / 100);
    float lat_d = lat_deg + (lat_raw - lat_deg * 100) / 60.0f;
    if (ns == 'S') lat_d = -lat_d;

    int lon_deg = (int)(lon_raw / 100);
    float lon_d = lon_deg + (lon_raw - lon_deg * 100) / 60.0f;
    if (ew == 'W') lon_d = -lon_d;

    g->lat_e7    = (int32_t)(lat_d * 1e7f);
    g->lon_e7    = (int32_t)(lon_d * 1e7f);
    g->speed_kmh = (uint16_t)(speed_kt * 1.852f * 10);
    g->fix       = 2;  /* assume 3D if active */
}

/* --- Main sensor task loop --- */
void sensor_task(void *arg) {
    mpu6050_init();

    while (1) {
        /* Read IMU every 10ms */
        imu_payload_t imu;
        if (mpu6050_read(&imu) == 0)
            memcpy((void*)&g_imu_cache, &imu, sizeof(imu));

        /* Read GPS NMEA line (non-blocking if BSP supports it) */
        char nmea_line[128];
        if (bsp_uart_readline(nmea_line, sizeof(nmea_line)) > 0) {
            if (strncmp(nmea_line, "$GPRMC", 6) == 0) {
                gps_payload_t gps;
                parse_gprmc(nmea_line, &gps);
                memcpy((void*)&g_gps_cache, &gps, sizeof(gps));
            }
        }

        bsp_delay_ms(10);
    }
}