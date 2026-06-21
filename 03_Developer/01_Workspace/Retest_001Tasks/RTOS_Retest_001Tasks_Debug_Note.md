# RTOS Retest 001Tasks Debug Note

Date: 2026-06-14

## Goal

Retest the old FreeRTOS `001Tasks` example in a new STM32CubeIDE project before adding SEGGER SystemView.

The purpose of this checkpoint is simple:

- Confirm FreeRTOS kernel can be added manually without CMSIS-RTOS.
- Confirm the Cortex-M interrupt routing is correct.
- Confirm the scheduler can start.
- Confirm two FreeRTOS tasks can run independently.

English note:

```text
This checkpoint proves that the FreeRTOS scheduler is running on the board.
```

## Project Setup

Project path:

```text
D:\02_Work\06_DashCam\03_Developer\01_Workspace\Retest_001Tasks
```

FreeRTOS kernel source is copied into:

```text
ThirdParty\FreeRTOS
```

Project-specific FreeRTOS configuration is kept in:

```text
Core\Inc\FreeRTOSConfig.h
```

Important rule:

```text
FreeRTOS kernel source belongs in ThirdParty, but FreeRTOSConfig.h is project-specific.
```

## FreeRTOSConfig.h Decisions

The retest project uses dynamic allocation:

```c
#define configSUPPORT_DYNAMIC_ALLOCATION      1
#define configTOTAL_HEAP_SIZE                 ( ( size_t ) ( 20 * 1024 ) )
```

Hooks are disabled for this early demo:

```c
#define configUSE_IDLE_HOOK                   0
#define configUSE_TICK_HOOK                   0
#define configUSE_MALLOC_FAILED_HOOK          0
#define configCHECK_FOR_STACK_OVERFLOW        0
```

Reason:

- If a hook macro is enabled, the application must implement the matching hook function.
- For example, `configUSE_TICK_HOOK = 1` requires `vApplicationTickHook()`.
- This demo only needs task creation and scheduling first.

English note:

```text
If a FreeRTOS hook is enabled, the application must provide the corresponding hook function.
```

## Interrupt Routing

STM32CubeMX configuration:

```text
NVIC Priority Group = NVIC_PRIORITYGROUP_4
SYS Timebase Source = TIM3
```

This separates the two time bases:

```text
SysTick -> FreeRTOS tick / scheduler
TIM3    -> HAL tick / HAL_IncTick()
```

FreeRTOS Cortex-M exception routing:

```c
#define vPortSVCHandler     SVC_Handler
#define xPortPendSVHandler  PendSV_Handler
#define xPortSysTickHandler SysTick_Handler
```

Meaning:

- `SVC_Handler` starts the first task.
- `PendSV_Handler` performs context switching.
- `SysTick_Handler` drives the FreeRTOS tick.

The empty Cube-generated `SVC_Handler()` and `PendSV_Handler()` in `stm32f4xx_it.c` were disabled, because FreeRTOS `port.c` provides them through the macros above.

English note:

```text
SysTick is dedicated to FreeRTOS, while TIM3 is used as the HAL time base.
```

## Demo Tasks

`main.c` includes the FreeRTOS headers:

```c
#include "FreeRTOS.h"
#include "task.h"
```

Two task functions are declared:

```c
static void Task1_Handler(void *argument);
static void Task2_Handler(void *argument);
```

Two task handles are stored separately from the task function names:

```c
TaskHandle_t task1Handle = NULL;
TaskHandle_t task2Handle = NULL;
```

Important lesson:

```text
Task1_Handler is the task function.
task1Handle is the handle used to refer to the created task.
```

The two tasks are created with the same priority:

```c
xTaskCreate(Task1_Handler, "Task1", 128, NULL, 1, &task1Handle);
xTaskCreate(Task2_Handler, "Task2", 128, NULL, 1, &task2Handle);

vTaskStartScheduler();
```

## Task Behavior

Task1 toggles LED2 every 500 ms:

```c
HAL_GPIO_TogglePin(LD2_GPIO_Port, LD2_Pin);
vTaskDelay(pdMS_TO_TICKS(500));
```

Task2 increments a debug counter every 1000 ms:

```c
task2Counter++;
vTaskDelay(pdMS_TO_TICKS(1000));
```

The counter is declared as:

```c
static volatile uint32_t task2Counter = 0;
```

Reason:

- `volatile` makes the value easier to observe in the debugger.
- The compiler should not optimize it away while we are using it as a debug signal.

## Tests Performed

### Test 1: LED Blink

Observation:

```text
LD2 blinks on the board.
```

Conclusion:

```text
Task1 is running under the FreeRTOS scheduler.
```

This confirms:

- `xTaskCreate()` works.
- `vTaskStartScheduler()` works.
- `SysTick` is driving the FreeRTOS tick.
- `vTaskDelay()` works.
- HAL GPIO can be used inside a task.

### Test 2: Watch task2Counter

Observation:

```text
task2Counter increases every 1000 ms.
```

Conclusion:

```text
Task2 is also running independently from Task1.
```

English note:

```text
The counter confirms that Task2 is running independently from Task1.
```

## Build Result

Latest successful build:

```text
Finished building target: Retest_001Tasks.elf
text: 15284
data: 20
bss : 22492
```

Note:

The `.bss` size increases because `configTOTAL_HEAP_SIZE` reserves the FreeRTOS heap in RAM.

## Current Status

Confirmed working:

- Manual FreeRTOS kernel integration.
- `FreeRTOSConfig.h` in the application include folder.
- TIM3 as HAL time base.
- SysTick direct-routed to FreeRTOS.
- SVC/PendSV direct-routed to FreeRTOS.
- Hook macros disabled.
- Two tasks created at the same priority.
- Task1 LED blink observed on hardware.
- Task2 counter observed through debug.

## Next Step

SEGGER SystemView integration was continued in:

```text
RTOS_SystemView_PostMortem_STLINK_Note.md
```

Expected learning target:

```text
Use SystemView to observe task switching, SysTick events, and scheduler behavior.
```
