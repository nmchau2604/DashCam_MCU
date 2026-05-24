# Kien Truc He Thong Dash Cam

## 1. Muc dich cua tai lieu

Tai lieu nay mo ta buc tranh tong the cua he thong dash cam trong repo hien tai, nhung se chu trong vao phan ban dang lam: MCU bring-up de doc cam bien MPU6050 qua I2C, xu ly gia tri IMU co ban, va xuat du lieu qua UART de quan sat.

Dieu can tach bach ngay tu dau:

- `03_Developer/01_Workspace/DC_MCU_MPU` la project bring-up tren STM32 Nucleo-F401RE. No chung minh duong doc MPU6050 dang hoat dong.
- `03_Developer/02_SystemOperation` la mo hinh kien truc muc tieu/toan he thong: SoC Linux giao tiep voi MCU qua SPI de lay IMU/status, MCU giam sat heartbeat, watchdog, brown-out va ghi log loi.
- GPS da doi design: khong con de MCU doc GPS roi gui qua SPI; GPS hardware se noi truc tiep ve SoC, va team tu viet GPS driver/LibGPS thay vi dung `gpsd`.
- Vi vay, khi hoc kien truc dash cam nay, khong nen hieu rang code `DC_MCU_MPU` da la firmware san pham day du. No la mot nhanh nho nhung rat quan trong trong chuoi tich hop.

## 2. Nhin tong the he thong

O muc san pham, dash cam co the chia thanh cac khoi lon:

```mermaid
flowchart LR
    CAM[Camera / Video pipeline] --> SOC[SoC Linux]
    STORAGE[Storage / SD card] --> SOC
    SOC <--> SPI[SPI protocol for IMU/status]
    SPI <--> MCU[STM32 MCU]
    MCU <--> IMU[MPU6050 IMU qua I2C]
    SOC <--> GPSDRV[GPS driver + LibGPS]
    GPSDRV <--> GPS[GPS hardware qua UART]
    MCU --> RESET[GPIO reset / notify SoC]
    MCU --> NVM[NVM error log]
    POWER[Power / VDD monitor] --> MCU
```

Trong design hien tai, SoC la bo xu ly ung dung lon: xu ly video, chay service Linux, doc IMU/status tu MCU khi can, doc GPS truc tiep tu GPS driver cua chinh SoC, va gui heartbeat de bao "toi van song". MCU la bo xu ly giam sat va IMU: doc MPU6050, tra du lieu IMU/status theo request SPI, theo doi heartbeat cua SoC, phat hien brown-out, va ghi lai loi vao NVM.

Vai tro cua ban nam o nhanh MCU sensor bring-up. Ban dang tra loi cau hoi: "STM32 da noi chuyen duoc voi MPU6050 chua, du lieu doc ra co quan sat duoc khong, va cau hinh sensor hien tai co hop voi muc tieu dash cam khong?"

## 3. Cac lop kien truc

### 3.1 Lop phan cung

Phan cung lien quan truc tiep den phan ban dang lam:

- MCU: STM32F401RE tren board NUCLEO-F401RE.
- IMU: MPU6050, dia chi I2C 7-bit la `0x68` khi chan AD0 noi GND.
- I2C1: dung de STM32 doc register cua MPU6050.
- USART2: dung de in du lieu ra Serial Monitor trong giai doan bring-up.
- LD2/B1/SWD: dung cho debug board, nut nhan, LED va nap/debug qua ST-LINK.

Trong project `DC_MCU_MPU.ioc`, cau hinh dang dung:

- `I2C1_SCL` tren `PB8`.
- `I2C1_SDA` tren `PB9`.
- `USART2_TX` tren `PA2`.
- `USART2_RX` tren `PA3`.
- System clock 84 MHz tu PLL.
- I2C clock 100 kHz.
- UART baudrate 115200.

Phan cung trong kien truc muc tieu lon hon:

- MCU se co them SPI slave de noi voi SoC.
- MCU co GPIO de reset/notify SoC.
- MCU co duong ADC/VDD monitor de phat hien brown-out.
- MCU co NVM/internal flash de luu reset reason va error log.
- GPS hardware se noi ve SoC qua UART controller cua SoC, khong di qua MCU.

Diem can danh gia: project hien tai da dung I2C/UART dung cho bring-up MPU6050, nhung chua cau hinh SPI slave, ADC brown-out, GPIO reset SoC, hay FreeRTOS task that su. GPS khong nen duoc dua vao MCU path nua; moi vi du ve "MCU tra data cho SoC" trong design moi chi nen ap dung cho IMU/status, khong ap dung cho GPS.

### 3.2 Lop firmware MCU

Trong design muc tieu, MCU co cac module. Khi hoc RTOS trong giai doan nay,
can tach 2 nhom uu tien:

- Primary data path: doc MPU6050, tao `imu_payload_t`, va tra IMU/status cho
  SoC qua SPI. Day la luong can lam chac truoc.
- Supporting path: debug, watchdog, brown-out, error log. Cac task nay van quan
  trong trong san pham, nhung trong giai doan hoc nay duoc xep uu tien thap hon
  de khong lam mo duong IMU -> SoC.

```mermaid
flowchart TB
    subgraph PRIMARY[Primary IMU data path]
        IMU[MPU6050] --> SENSOR[mcu_sensor_task.c]
        SENSOR --> CACHE[imu_payload_t / IMU cache]
        CACHE --> COMM[mcu_comm_task.c]
        COMM --> SPI[SPI response to SoC]
    end

    subgraph SUPPORT[Supporting low-priority tasks]
        DBG[debug_task]
        WDG[mcu_watchdog.c]
        BOD[mcu_brownout.c]
        LOG[mcu_error_logger.c]
        NVM[NVM / internal flash]
    end

    SENSOR -. optional debug view .-> DBG
    COMM --> WDG
    WDG --> LOG
    BOD --> LOG
    LOG --> NVM
    WDG --> RESET_SOC[Reset SoC qua GPIO]
    BOD --> RESET_SOC
```

Y nghia tung module:

- `mcu_comm_task.c`: high priority trong data path; dong vai SPI slave,
  nhan `CMD_READ_IMU`/status tu SoC va tra response kip thoi.
- `mcu_sensor_task.c`: high/medium priority; doc MPU6050 qua I2C dinh ky va
  cap nhat `imu_payload_t`/IMU cache cho `mcu_comm_task.c`.
- `debug_task`: low priority; chi de quan sat trong bring-up/SEGGER/UART, khong
  phai product data path.
- `mcu_watchdog.c`: low priority trong lo trinh hoc hien tai; van la module san
  pham de nhan heartbeat tu SoC va reset SoC neu heartbeat qua som hoac qua tre.
- `mcu_brownout.c`: low priority trong lo trinh hoc hien tai; theo doi dien ap,
  canh bao hoac thong bao shutdown khi VDD xuong thap.
- `mcu_error_logger.c`: low priority trong lo trinh hoc hien tai; ghi reset
  reason va thong tin loi vao NVM theo circular buffer.
- `spi_protocol.h`: dinh nghia packet chung giua SoC va MCU.

Phan ban dang lam hien tai nam o phan dau cua `mcu_sensor_task.c`: khoi tao MPU6050, doc 14 byte sensor, ghep thanh gia tri raw, quy doi ra don vi vat ly, roi quan sat qua UART. Trong project bring-up, cac buoc nay dang nam truc tiep trong `Core/Src/main.c`.

Huong hoc RTOS trong 1 tuan se tam thoi dat `debug_task`, watchdog, brown-out va
error log o lop supporting. Khong bo cac module nay; chi chua cho chung chen vao
luc ban dang xay nen tang IMU data path.

### 3.3 Lop SoC Linux

Trong design muc tieu, SoC co cac module:

- `soc_spi_driver.c`: mo `/dev/spidev0.0`, cau hinh SPI mode/speed, dong goi packet va verify CRC response.
- `soc_health_monitor.c`: chay thread periodic 100 ms, gui `CMD_HEARTBEAT` cho MCU, dong thoi kick Linux watchdog `/dev/watchdog`.
- GPS driver tu viet: doc GPS hardware qua UART controller cua SoC, parse frame GPS/NMEA hoac protocol tu module GPS, va expose device/API rieng nhu `/dev/gps`.
- `LibGPS`: thu vien user-space cua team, dung de Record App va cac service phia tren lay toa do, toc do, thoi gian, fix status ma khong can noi truc tiep voi UART raw.
- Video/camera/storage service: chua duoc hien thi bang code trong folder SystemOperation, nhung ve mat san pham day la phan SoC phu trach ghi hinh, luu file, va logic ung dung dash cam.

Lien he voi phan ban dang lam: SoC muon gan event rung/lac vao video thi can du lieu IMU on dinh tu MCU; SoC muon gan vi tri/toc do/thoi gian thi can GPS stack on dinh tren chinh SoC. Neu phan bring-up MPU6050 sai, SoC co goi SPI dung den may cung chi nhan IMU sai. Neu GPS driver tu viet sai, Record App va App 2 co the cung nhan vi tri sai, du IMU path van dung.

## 4. Luong du lieu chinh

### 4.1 Luong IMU hien tai trong project cua ban

```mermaid
sequenceDiagram
    participant Main as main.c
    participant I2C as HAL I2C1
    participant MPU as MPU6050
    participant UART as USART2

    Main->>I2C: Doc WHO_AM_I tai 0x75
    I2C->>MPU: I2C read
    MPU-->>I2C: 0x68
    Main->>I2C: Ghi PWR_MGMT_1 = 0x01
    Main->>I2C: Ghi SMPLRT_DIV = 0x07
    Main->>I2C: Ghi CONFIG = 0x03
    Main->>I2C: Ghi ACCEL_CONFIG = 0x00
    Main->>I2C: Ghi GYRO_CONFIG = 0x00
    loop moi 8 ms
        Main->>I2C: Doc 14 byte tu ACCEL_XOUT_H
        MPU-->>Main: accel + temp + gyro raw
        Main->>Main: Ghep int16 va quy doi don vi
        Main->>UART: In AX/AY/AZ/GX/GY/GZ/T
    end
```

Day la duong "sensor readout". Neu duong nay chua dung thi khong nen voi tich hop SPI/SoC, vi loi luc do se kho phan biet: loi I2C, loi sensor, loi packet, loi SPI hay loi app SoC.

### 4.2 Luong IMU muc tieu khi tich hop vao he dash cam

```mermaid
sequenceDiagram
    participant SoC as SoC Linux
    participant SPI as SPI protocol
    participant MCUComm as MCU Comm Task
    participant Sensor as MCU Sensor Task
    participant Cache as Sensor Cache
    participant IMU as MPU6050

    Sensor->>IMU: Doc IMU dinh ky
    IMU-->>Sensor: Raw accel/gyro/temp
    Sensor->>Cache: Cap nhat imu_payload_t
    SoC->>SPI: CMD_READ_IMU
    SPI->>MCUComm: Packet 32 byte + CRC
    MCUComm->>Cache: sensor_get_imu()
    Cache-->>MCUComm: imu_payload_t
    MCUComm-->>SPI: RESP_OK + payload + CRC
    SPI-->>SoC: IMU data
```

Trong luong muc tieu nay, `CMD_READ_IMU` la duong chinh de SoC lay du lieu IMU
tu MCU. Phan ban da lam la nen mong cho `Sensor->IMU->Cache`. Phan chua co trong
project bring-up la cache chuan `imu_payload_t`, SPI slave task, command parser,
CRC response, va scheduler/task separation.

Trong thiet ke RTOS, `mcu_comm_task.c` va `mcu_sensor_task.c` la 2 task can duoc
uu tien truoc khi them cac service phu. `debug_task` chi doc/format du lieu de
quan sat, va khong duoc lam cham duong `CMD_READ_IMU`.

### 4.3 Luong GPS moi tren SoC

Design GPS moi khong di qua MCU. No nam trong SoC-side stack:

```mermaid
flowchart TB
    GPSHW[GPS hardware] --> UARTHW[UART hardware tren SoC]
    UARTHW --> UARTCTRL[UART controller kernel]
    UARTCTRL --> GPSDRV[GPS driver tu viet]
    GPSDRV --> DEV[/dev/gps]
    DEV --> LIB[LibGPS]
    LIB --> REC[Record App]
    LIB --> APP2[App 2 / service khac]
```

Y tuong quan trong: team khong dung `gpsd` de an het chi tiet, ma tu viet GPS driver/LibGPS de vua lam vua hoc. Dieu nay hop voi muc tieu hoc kien truc Linux driver:

- Hieu duong di data tu GPS hardware -> UART controller -> GPS driver -> `/dev/gps`.
- Tu thiet ke API de service phia tren doc data da parse, thay vi moi app tu parse UART raw.
- Kiem soat format data noi bo: vi du struct chua latitude, longitude, speed, heading, UTC time, fix quality, satellite count.
- Biet cach xu ly loi: mat fix, frame NMEA sai checksum, UART timeout, buffer overflow, data stale.

Trong design nay, `/dev/ttyAM0` hoac UART device raw nen duoc xem la duong thap tang. Service phia tren khong nen doc truc tiep UART raw neu da co GPS driver/LibGPS, vi nhu vay moi service se lap lai parser va de sinh loi khong dong nhat.

## 5. SPI protocol giua SoC va MCU

`spi_protocol.h` dinh nghia packet co kich thuoc co dinh 32 byte:

```c
typedef struct __attribute__((packed)) {
    uint8_t  cmd;
    uint8_t  seq;
    uint16_t payload_len;
    uint8_t  data[26];
    uint16_t crc;
} spi_packet_t;
```

Cac command chinh:

- `CMD_HEARTBEAT`: SoC bao cho MCU biet no con song.
- `CMD_READ_IMU`: SoC yeu cau du lieu IMU.
- `CMD_GET_STATUS`: SoC yeu cau trang thai MCU.
- `CMD_RESET_LOG`: du kien dung de xoa/log reset.

Ghi chu design moi: `CMD_READ_GPS` trong `spi_protocol.h` la dau vet cua design cu, khi GPS du kien do MCU doc roi gui len SoC. Theo design hien tai, command nay nen duoc xem la legacy/deprecated hoac se bi xoa/sua khi refactor protocol, vi GPS da chuyen sang SoC-side GPS driver.

Cac response chinh:

- `RESP_OK`: request hop le va da tra du lieu.
- `RESP_ERROR`: command sai hoac loi.
- `RESP_BUSY`: MCU chua san sang response moi.

Tai sao phan nay lien quan den ban? Vi data MPU6050 ban doc duoc cuoi cung phai di vao `imu_payload_t`, roi nam trong `data[26]` cua packet. Neu ban thay doi full-scale range cua accelerometer/gyroscope trong bring-up, ban phai dong bo lai y nghia scale trong payload hoac tai lieu SoC, neu khong SoC se hieu sai gia tri.

## 6. Health monitoring va supervision

Dash cam khong chi la "doc camera va ghi file"; no la he thong trong moi truong xe, co rung, mat nguon bat ngo, treo SoC, file dang ghi do dang. Vi vay MCU duoc thiet ke nhu mot supervisor.

Luong heartbeat muc tieu:

```mermaid
sequenceDiagram
    participant HM as SoC Health Monitor
    participant SPI as SPI Driver
    participant Comm as MCU Comm Task
    participant WDG as MCU Watchdog
    participant Log as Error Logger
    participant RST as Reset GPIO

    loop moi 100 ms
        HM->>SPI: CMD_HEARTBEAT
        SPI->>Comm: SPI packet
        Comm->>WDG: watchdog_on_heartbeat()
        Comm-->>SPI: RESP_OK
    end

    WDG->>WDG: watchdog_tick() moi 10 ms
    alt heartbeat > 300 ms
        WDG->>Log: RESET_SOC_TIMEOUT
        WDG->>RST: reset SoC
    else heartbeat < 50 ms
        WDG->>Log: RESET_SOC_EARLY
        WDG->>RST: reset SoC
    end
```

Trong `mcu_watchdog.c`, phan early-kick handling dang bi comment trong `watchdog_on_heartbeat()`, con timeout handling nam trong `watchdog_tick()`. Khi doc kien truc, day la mot diem can danh gia: design viet ra co cua so 50-300 ms, nhung implementation hien tai chua hoan tat duong xu ly heartbeat som neu ham dang comment chua duoc phuc hoi.

Lien he voi phan ban lam: sensor bring-up khong truc tiep reset SoC, nhung cung nam trong MCU firmware. Khi tich hop that, IMU task khong duoc block lau den muc lam comm/watchdog task tre. GPS khong con nam trong MCU, nen loi GPS parser/driver tren SoC khong duoc phep lam anh huong truc tiep den MCU watchdog path.

## 7. Brown-out va error logging

`mcu_brownout.c` theo doi VDD bang ADC/BSP hook:

- VDD duoi 3.1 V: warn, notify SoC.
- VDD duoi 2.9 V: critical, ghi log `RESET_BROWNOUT`, notify SoC emergency.
- Doc trung binh 4 mau de giam nhieu.

`mcu_error_logger.c` luu log vao NVM theo circular buffer 16 entry:

- `timestamp_s`: thoi diem loi theo uptime MCU.
- `reason`: ly do reset/loi.
- `detail`: chi tiet nhu interval heartbeat hoac VDD mV.
- `crc`: kiem tra log co bi hong khong.

Lien he voi dash cam: khi xe tat may hoac nguon sut ap, SoC co the dang ghi video. MCU can bao som de SoC dong file an toan. Phan ban dang lam ve IMU khong xu ly brown-out, nhung khi vao firmware lon, IMU task phai ton tai chung voi brown-out task ma khong tranh tai nguyen lung tung.

## 8. Vai tro phan ban dang lam trong toan he

Co the hieu phan cua ban theo 4 cap:

1. Bring-up phan cung: STM32 co noi duoc MPU6050 qua I2C khong?
2. Bring-up register: cau hinh `PWR_MGMT_1`, sample rate, DLPF, accel range, gyro range co dung khong?
3. Bring-up data: doc 14 byte lien tiep, ghep big-endian signed 16-bit, quy doi ra g, degree/s, Celsius co dung khong?
4. San sang tich hop: data IMU co the chuyen thanh `imu_payload_t` de MCU Comm Task tra ve cho SoC khong?

Phan hien tai trong `main.c` dang lam tot muc 1-3:

- Kiem tra `WHO_AM_I == 0x68`.
- Wake chip bang `PWR_MGMT_1 = 0x01`.
- Cau hinh sample rate 125 Hz bang `SMPLRT_DIV = 0x07`.
- Cau hinh DLPF bang `CONFIG = 0x03`.
- Chon accel `+-2g`, gyro `+-250 deg/s`.
- Doc burst 14 byte tu `0x3B`.
- In UART theo fixed-point de tranh loi `%f` cua newlib-nano.

Phan chua phai muc tieu san pham trong giai doan hien tai:

- Chua co FreeRTOS task that su trong project `DC_MCU_MPU`.
- Chua co SPI slave trong project bring-up.
- Chua co cache `imu_payload_t` dung chung voi `mcu_comm_task.c`.
- Chua co CRC/packet/command path giua SoC va MCU.
- Chua co watchdog/brown-out/error log trong firmware STM32 project hien tai.
- GPS khong nam trong pham vi MCU bring-up nua; GPS se la mot nhanh SoC-side driver rieng.

Do do, khi giai thich "MCU trong dash cam", can noi ro: ban dang xay nen tang
doc sensor va duong tra du lieu cho SoC. Neu nen tang nay sai, cac lop sau se
sai theo; nhung viec ban doc duoc MPU6050 qua UART chua dong nghia la MCU da du
san sang lam supervisor san pham. Watchdog, brown-out va error log van la mot
phan cua kien truc san pham, nhung se di sau khi IMU/SPI data path da chac.

## 9. Diem can phan tich va danh gia

### 9.1 Sample rate 125 Hz co hop voi dash cam khong?

Trong code bring-up, `SMPLRT_DIV = 0x07`, voi base 1 kHz sau DLPF, nen sample rate la `1000 / (1 + 7) = 125 Hz`.

Danh gia:

- 125 Hz du tot de quan sat rung/lac xe va phat hien su kien thang gap o muc co ban.
- No nhe hon 1 kHz, giam tai UART/I2C va giam viec MCU bi chiem CPU qua nhieu.
- Khi vao san pham, neu can phat hien va cham nhanh hon, co the can tang rate hoac dung interrupt/FIFO cua sensor.

Lien he phan cua ban: neu sau nay SoC chi can IMU de gan metadata va phat hien event co ban, 125 Hz la diem khoi dau hop ly. Neu muc tieu la crash detection nghiem tuc, can thiet ke lai pipeline: threshold, filter, timestamp, calibration, va buffer truoc/sau su kien.

### 9.2 DLPF 42-44 Hz co hop voi xe khong?

`CONFIG = 0x03` bat DLPF voi accel khoang 44 Hz, gyro khoang 42 Hz.

Danh gia:

- Loi: loc bot rung cao tan va nhieu, du lieu UART de nhin hon.
- Hai: neu event rat nhanh nam tren dai tan cao, filter co the lam mem dinh gia toc.

Lien he phan cua ban: day khong phai "set random cho chay". Trong dash cam, DLPF la quyet dinh giua do nhay event va do on dinh cua data. Khi ban giai thich register nay, hay noi no anh huong truc tiep den chat luong event detection sau nay.

### 9.3 Accel +-2g co du khong?

`ACCEL_FS_SEL = 0x00` tuong ung `+-2g`.

Danh gia:

- Tot cho demo tinh va chuyen dong nhe: dat board nam yen se thay truc Z gan 1g.
- Co nguy co saturate khi va cham/rung manh tren xe.
- Neu dash cam can crash/event detection, `+-4g`, `+-8g` hoac `+-16g` co the phu hop hon, doi lai sensitivity thap hon.

Lien he phan cua ban: neu thay data bi "dung tran" gan +-2g trong test rung/va cham, khong nen sua thuat toan truoc; hay danh gia lai full-scale range.

### 9.4 UART print co phai design san pham khong?

Khong. UART print la cong cu bring-up.

Danh gia:

- Tot de nhin nhanh du lieu va debug.
- Khong nen la data path chinh trong san pham, vi text UART cham, ton CPU, kho dong bo timestamp, va kho verify CRC.
- Data path san pham nen la binary payload qua SPI hoac mot bus duoc protocol hoa.

Lien he phan cua ban: `MPU6050_PrintUART()` la ong kinh debug. Khi tich hop, phan quan trong can giu la doc/reg/convert/cache; phan print se duoc thay bang cap nhat `imu_payload_t`.

## 10. Huong tich hop tiep theo

Duong di hop ly tu bring-up sang kien truc muc tieu, theo uu tien hoc RTOS hien
tai:

1. Tach driver MPU6050 ra file rieng, vi du `mpu6050_driver.c/.h`.
2. Tao API tra raw payload phu hop `imu_payload_t`, hoac API tra scaled value neu SoC can don vi vat ly.
3. Tao `mcu_sensor_task.c` doc MPU6050 dinh ky va cap nhat sensor cache.
4. Tao `mcu_comm_task.c`/SPI slave command path theo `spi_protocol.h`.
5. Cho SoC doc `CMD_READ_IMU` va verify CRC.
6. Them `debug_task` low priority de quan sat, nhung khong dung no lam data path san pham.
7. Khi vao Synchronization/Mutual Exclusion, bao ve IMU cache giua sensor task va comm task.
8. Sau khi IMU/SPI data path on dinh, tich hop watchdog, brown-out, error log cho MCU path.
9. Song song voi MCU path, thiet ke GPS driver/LibGPS tren SoC de thay cho `gpsd`.

Thu tu nay giu cho debug de hon: moi lan chi them mot lop rui ro. Neu them SPI, RTOS, watchdog va GPS driver cung luc, khi he thong sai se rat kho biet sai o dau. Tach GPS sang SoC-side stack giup ban co hai bai hoc ro rang: MCU sensor/supervision va Linux GPS driver.

## 11. Bai tap de nho lau

### Analyzing

Hay ve lai duong di cua mot mau gia toc tu MPU6050 den SoC trong design muc tieu. Tach thanh cac diem bien doi:

- Register raw trong MPU6050.
- 14 byte I2C burst read.
- `int16_t` raw trong MCU.
- Gia tri scaled hoac `imu_payload_t`.
- SPI packet 32 byte.
- SoC app nhan va dung du lieu.

Neu mot gia tri bi sai dau, hay chi ra 3 diem co the gay loi: I2C address, endian/ghep byte, scale range, CRC packet, hay SoC parse payload?

### Evaluating

Hay bao ve hoac phan bac cau sau:

"Trong giai doan bring-up, in UART la du. Trong firmware san pham, in UART la design sai cho data path IMU."

Dung tieu chi:

- Toc do.
- Kha nang debug.
- Kha nang dong bo voi video.
- Kha nang phat hien loi data.
- Muc do phu hop voi kien truc SoC-MCU hien tai.

### Creating

Hay de xuat mot interface moi cho driver MPU6050 sao cho sau nay co the dung lai trong `mcu_sensor_task.c`, vi du:

```c
int mpu6050_init(void);
int mpu6050_read_raw(imu_payload_t *out);
int mpu6050_self_test(void);
```

Sau do tu hoi:

- Ham nao phu thuoc HAL?
- Ham nao nen doc lap voi transport I2C?
- Neu sau nay doi MPU6050 sang MPU6500, phan nao giu duoc?

Hay de xuat tiep mot interface cho `LibGPS` tren SoC, vi du:

```c
int gps_open(const char *dev);
int gps_read_fix(gps_fix_t *out, int timeout_ms);
int gps_get_status(gps_status_t *out);
void gps_close(void);
```

Sau do tu hoi:

- Driver kernel nen expose raw NMEA, parsed binary struct, hay ca hai?
- LibGPS nen che giau bao nhieu chi tiet cua `/dev/gps`?
- Record App can data GPS theo polling, callback, hay publish/subscribe?
- Neu GPS mat fix 5 giay, service phia tren nen nhan stale data hay error code?

## 12. Ket luan ngan

Kien truc dash cam hien tai co huong SoC-MCU ro rang: SoC xu ly ung dung/video va GPS driver, MCU xu ly IMU va supervision. Phan ban dang lam la lop nen tang cua MCU IMU path: doc MPU6050 dung, hieu register dung, va biet data co y nghia gi. Khi phan nay chac, no se duoc nang cap tu UART bring-up thanh sensor task/cached payload de SoC doc qua SPI. Rieng GPS se di theo nhanh hoc khac: GPS hardware -> UART controller tren SoC -> GPS driver tu viet -> `/dev/gps` -> LibGPS -> Record App/App 2.

Hay nho cau nay khi doc code: "UART cua MCU la cua so debug cho IMU; I2C readout moi la tai san can giu; SPI protocol dua IMU/status len SoC; GPS thi thuoc SoC-side driver stack, khong con la payload SPI tu MCU."
