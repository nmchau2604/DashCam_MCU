# Plan 1 Tuan: Nen RTOS Chac + On SEGGER Truoc Project DashCam

## Muc tieu

Trong 1 tuan, moi ngay hoc 60-90 phut. Muc tieu khong phai doc that nhieu
slide, ma la tao duoc nen vung de sau do ap dung RTOS vao project DashCam.

Ket qua can dat cuoi tuan:

- Hieu duoc `xTaskCreate()` tao `TCB + stack`, dua task vao Ready list, roi
  scheduler moi chon task chay.
- Hieu task stack, heap, local/static variable, SysTick, SVC, PendSV, PSP/MSP,
  va context switch o muc co the giai thich lai bang hinh.
- Thuc hanh lai SEGGER/SystemView bang demo nho truoc khi dua vao code project.
- Chot duong uu tien cua project: `MPU6050 -> mcu_sensor_task -> imu_payload_t`
  `/ IMU cache -> mcu_comm_task -> SPI -> SoC`.
- Nho rang `debug_task`, `watchdog_task`, `brownout_task`, `error_logger_task`
  la supporting low-priority tasks trong giai doan hoc nay, khong phai bi bo.

## Ngay 1: Go roi `xTaskCreate()`

Nguon hoc:

- `04_Input/RTOS/Rtos.pdf`: slide 6-9.
- `04_Input/RTOS/RTOS-PP.pdf`: slide 17-21, 35.
- `04_Input/RTOS/FreeRTOSv202604.00-LTS/FreeRTOS-LTS/FreeRTOS/FreeRTOS-Kernel/tasks.c`.

Chi xem 3 cum source:

- `TCB_t`: ho so quan ly task.
- `prvCreateTask()`: cap phat TCB va stack.
- `xTaskCreate()`: goi create task va dua task vao Ready list.

Deliverable:

```text
xTaskCreate()
-> prvCreateTask()
-> allocate TCB + task stack
-> initialise task
-> add to Ready list
```

Cau hoi tu kiem tra:

- `TCB_t` luu gi ma stack khong luu?
- `pxStack` va `pxTopOfStack` khac nhau the nao?
- Vi sao tao task thanh cong chua co nghia task da chay ngay?

## Ngay 2: Stack, heap, local/static

Nguon hoc:

- `04_Input/RTOS/RTOS-PP.pdf`: slide 61-65.
- `04_Input/RTOS/Rtos.pdf`: slide 22.

Bai lam:

- Lay code MPU6050 hien co trong `Core/Src/main.c`.
- Phan loai bien:
  - local variable: nam tren stack cua task dang chay.
  - `static`/global: nam vung data/bss, khong nam tren private task stack.
  - heap object: duoc cap phat dong, vi du TCB/stack khi dung `xTaskCreate()`.

Deliverable:

- Giai thich duoc vi sao `uint8_t buf[512]` trong task lam tang task stack.
- Giai thich duoc vi sao `static uint8_t buf[512]` khong lam tang task stack,
  nhung lai tao shared state neu nhieu task cung dung.

## Ngay 3: On SEGGER/SystemView

Nguon hoc:

- `04_Input/RTOS/Rtos.pdf`: slide 10-17.
- `04_Input/RTOS/RTOS-PP.pdf`: slide 23-31.
- Cac hinh ban da luu trong slide ve SEGGER/SystemView.

Checklist can co truoc khi demo:

- Them source/include path cua SEGGER SystemView vao project demo.
- Bat trace config can thiet trong `FreeRTOSConfig.h`.
- Goi `SEGGER_SYSVIEW_Conf()` va `SEGGER_SYSVIEW_Start()` dung thoi diem.
- Biet cach mo viewer va quan sat event/task switch.

Deliverable:

- Mot checklist SEGGER setup rieng, chua can dua vao project DashCam.

## Ngay 4: SEGGER demo 2 task

Lam demo nho, khong gan MPU6050:

- Tao 2 task cung priority.
- Moi task toggle/print/event rieng.
- Bat SystemView de quan sat scheduler.

Quan sat can thay:

- Task nao Running.
- Task nao Ready.
- SysTick nao gay context switch.
- Co time slicing hay khong.

Deliverable:

- Mot trace/screenshot va giai thich ngan:
  "Tai thoi diem nay Task A bi preempt, Task B vao Running vi scheduler chon task
  ke tiep trong Ready list."

## Ngay 5: Scheduler, tick, context switch

Nguon hoc:

- `04_Input/RTOS/Rtos.pdf`: slide 25-38.
- `04_Input/RTOS/RTOS-PP.pdf`: slide 38-51.

Tap trung:

- `vTaskStartScheduler()`.
- SysTick, SVC, PendSV.
- PSP cho task stack, MSP cho exception/kernel.
- Save/restore context.

Deliverable:

- Giai thich duoc cau:
  "Task bi ngat giua chung nhung sau do van chay tiep dung cho cu, vi context CPU
  da duoc luu vao task stack va TCB giu `pxTopOfStack`."

## Ngay 6: Ap vao kien truc DashCam

Khong hoc slide moi. Chi ap ly thuyet vao project.

Primary path:

```text
MPU6050
-> I2C1
-> mcu_sensor_task
-> imu_payload_t / IMU cache
-> mcu_comm_task
-> SPI
-> SoC
```

Supporting low-priority path:

```text
debug_task
watchdog_task
brownout_task
error_logger_task
```

Bang task so bo:

| Task | Priority intent | Data ownership | Shared resource |
| --- | --- | --- | --- |
| `mcu_comm_task` | High | SPI request/response | IMU cache, SPI buffer |
| `mcu_sensor_task` | High/Medium | Latest IMU sample | I2C1, IMU cache |
| `debug_task` | Low | Debug view only | UART/SWO, IMU cache read-only |
| `watchdog_task` | Low for this learning phase | SoC heartbeat state | Reset GPIO, log |
| `brownout_task` | Low for this learning phase | VDD state | ADC/VDD monitor, log |
| `error_logger_task` | Low for this learning phase | NVM log entries | NVM/internal flash |

Deliverable:

- Giai thich duoc task nao la product data path, task nao la debug/supporting
  path.

## Ngay 7: Tong hop

Khong hoc slide moi.

Ve 1 diagram gom 3 phan:

```text
Memory:
  TCB + private stack + heap + static/global

Scheduler:
  Ready -> Running -> Blocked/Ready, SysTick, PendSV

DashCam:
  MPU6050 -> sensor task -> cache -> comm task -> SoC
```

Quyet dinh cuoi ngay:

- Neu giai thich duoc 3 phan tren: bat dau project RTOS toi thieu.
- Neu con mo ho ve stack/TCB: quay lai ngay 1-2.
- Neu con mo ho ve scheduler/context switch: quay lai ngay 4-5.

## Nguyen tac trong tuan

- Moi ngay chi hoc 1 cum kien thuc.
- Gap hoang mang thi dung lai ve hinh, khong doc tiep slide moi.
- SEGGER/SystemView dung de nhin scheduler, khong phai de lam project phuc tap ngay.
- Chua vao mutex/semaphore sau trong tuan nay; chi lap danh sach shared resources
  de chuan bi cho Synchronization sau.
