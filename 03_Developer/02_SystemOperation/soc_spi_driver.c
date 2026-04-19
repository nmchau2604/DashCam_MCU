/* soc_spi_driver.c
 * SPI Master driver cho SoC Linux
 * Dùng /dev/spidevX.X + ioctl SPI_IOC_MESSAGE
 */

#include "spi_protocol.h"
#include <fcntl.h>
#include <sys/ioctl.h>
#include <linux/spi/spidev.h>
#include <string.h>
#include <stdio.h>

#define SPI_DEVICE      "/dev/spidev0.0"
#define SPI_SPEED_HZ    1000000    /* 1 MHz */
#define SPI_MODE        SPI_MODE_0
#define SPI_BITS        8

static int g_spi_fd = -1;

int soc_spi_init(void) {
    g_spi_fd = open(SPI_DEVICE, O_RDWR);
    if (g_spi_fd < 0) { perror("open spi"); return -1; }

    uint8_t  mode  = SPI_MODE;
    uint8_t  bits  = SPI_BITS;
    uint32_t speed = SPI_SPEED_HZ;

    ioctl(g_spi_fd, SPI_IOC_WR_MODE,          &mode);
    ioctl(g_spi_fd, SPI_IOC_WR_BITS_PER_WORD, &bits);
    ioctl(g_spi_fd, SPI_IOC_WR_MAX_SPEED_HZ,  &speed);
    return 0;
}

int soc_spi_transfer(spi_packet_t *tx, spi_packet_t *rx) {
    struct spi_ioc_transfer tr = {
        .tx_buf        = (unsigned long)tx,
        .rx_buf        = (unsigned long)rx,
        .len           = sizeof(spi_packet_t),
        .speed_hz      = SPI_SPEED_HZ,
        .bits_per_word = SPI_BITS,
        .delay_usecs   = 0,
    };
    int ret = ioctl(g_spi_fd, SPI_IOC_MESSAGE(1), &tr);
    if (ret < 0) { perror("spi transfer"); return -1; }

    /* Verify CRC of response */
    uint16_t expected = crc16_compute((uint8_t*)rx, sizeof(*rx) - 2);
    if (rx->crc != expected) {
        fprintf(stderr, "[SPI] CRC mismatch rx\n");
        return -2;
    }
    return 0;
}

/* Read IMU data from MCU */
int soc_read_imu(imu_payload_t *out) {
    spi_packet_t tx = {0}, rx = {0};
    tx.cmd = CMD_READ_IMU;
    tx.crc = crc16_compute((uint8_t*)&tx, sizeof(tx) - 2);

    if (soc_spi_transfer(&tx, &rx) < 0) return -1;
    if (rx.cmd != RESP_OK)              return -2;

    memcpy(out, rx.data, sizeof(imu_payload_t));
    return 0;
}

/* Read GPS data from MCU */
int soc_read_gps(gps_payload_t *out) {
    spi_packet_t tx = {0}, rx = {0};
    tx.cmd = CMD_READ_GPS;
    tx.crc = crc16_compute((uint8_t*)&tx, sizeof(tx) - 2);

    if (soc_spi_transfer(&tx, &rx) < 0) return -1;
    if (rx.cmd != RESP_OK)              return -2;

    memcpy(out, rx.data, sizeof(gps_payload_t));
    return 0;
}

void soc_spi_deinit(void) {
    if (g_spi_fd >= 0) close(g_spi_fd);
}