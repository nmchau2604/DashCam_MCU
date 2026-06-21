# RTOS SystemView Post-Mortem ST-LINK Note

Date: 2026-06-21

Project:

```text
D:\02_Work\06_DashCam\03_Developer\01_Workspace\Retest_001Tasks
```

## Goal

After the basic FreeRTOS integration was confirmed, the next goal was to observe the running RTOS behavior with SEGGER SystemView.

The target observations were:

- FreeRTOS task creation.
- `Task1`, `Task2`, and `Idle` task presence.
- SysTick interrupt activity.
- `xTaskIncrementTick()` events.
- Task timing pattern:
  - `Task1`: LED toggle every 500 ms.
  - `Task2`: counter increment every 1000 ms.
- Scheduler/context behavior visible in the timeline.

English note:

```text
SystemView helps us see what the scheduler is doing at runtime.
```

## Starting Point

Before SystemView, the project already had:

- Manual FreeRTOS kernel integration.
- `FreeRTOSConfig.h` in `Core/Inc`.
- SysTick routed directly to FreeRTOS.
- TIM3 used as the HAL time base.
- `Task1` blinking LD2 every 500 ms.
- `Task2` incrementing `task2Counter` every 1000 ms.
- Hardware confirmation that LED blink and task counter worked.

This means SystemView was added after the RTOS baseline was already working.

## Source Layout

SEGGER source was kept under:

```text
ThirdParty\SEGGER
```

The selected layout keeps SEGGER RTT and SystemView separated, matching how the upstream sources are structured:

```text
ThirdParty\SEGGER
+-- RTT
|   +-- Config
|   |   +-- SEGGER_RTT_Conf.h
|   +-- RTT
|   |   +-- SEGGER_RTT.c
|   |   +-- SEGGER_RTT.h
|   |   +-- SEGGER_RTT_ASM_ARMv7M.S
|   |   +-- SEGGER_RTT_ConfDefaults.h
|   |   +-- SEGGER_RTT_printf.c
|   +-- Syscalls
|       +-- not used for this demo
+-- SystemView
    +-- Config
    |   +-- Global.h
    |   +-- SEGGER_SYSVIEW_Conf.h
    |   +-- SEGGER_SYSVIEW_Config_FreeRTOS.c
    +-- OS
    |   +-- SEGGER_SYSVIEW_FreeRTOS.c
    |   +-- SEGGER_SYSVIEW_FreeRTOS.h
    +-- SEGGER
    |   +-- SEGGER.h
    +-- SYSVIEW
        +-- SEGGER_SYSVIEW.c
        +-- SEGGER_SYSVIEW.h
        +-- SEGGER_SYSVIEW_ConfDefaults.h
        +-- SEGGER_SYSVIEW_Int.h
```

Important decision:

```text
RTT/Syscalls is not needed for SystemView tracing.
```

The `Syscalls` folder is only needed if the project wants to retarget standard C I/O such as `printf()` to RTT. For this SystemView task-tracing demo, it was excluded/ignored to avoid compiling multiple toolchain-specific syscall files.

## Include Path Issue

The first important issue was:

```text
SEGGER_RTT_ASM_ARMv7M.S could not find SEGGER_RTT_Conf.h
```

Cause:

```text
SEGGER_RTT_ASM_ARMv7M.S is an assembly file with preprocessor #include usage.
STM32CubeIDE can have separate include paths for the C compiler and the assembler.
```

Fix:

The RTT config path must be added to the assembler include path too:

```text
ThirdParty/SEGGER/RTT/Config
```

Lesson:

```text
Assembler files that use #include need assembler include paths, not only C compiler include paths.
```

## FreeRTOS Trace Macro Integration

SystemView needs FreeRTOS trace hooks enabled.

Current important settings in `Core/Inc/FreeRTOSConfig.h`:

```c
#define configUSE_TRACE_FACILITY                1
#define INCLUDE_xTaskGetIdleTaskHandle          1
#define INCLUDE_pxTaskGetStackStart             1
```

Meaning:

- `configUSE_TRACE_FACILITY = 1`
  - Enables FreeRTOS trace-related functionality.
  - Allows SystemView to hook FreeRTOS events.
- `INCLUDE_xTaskGetIdleTaskHandle = 1`
  - Lets SystemView get the Idle task handle.
  - Helps SystemView identify Idle task information.
- `INCLUDE_pxTaskGetStackStart = 1`
  - Lets SystemView query the start/base address of a task stack.
  - Helps SystemView report `Stack Info`.

The SystemView FreeRTOS trace header is included at the end of `FreeRTOSConfig.h`:

```c
#include "SEGGER_SYSVIEW_FreeRTOS.h"
```

Reason:

```text
FreeRTOS.h includes FreeRTOSConfig.h.
FreeRTOSConfig.h then includes SEGGER_SYSVIEW_FreeRTOS.h.
This lets SystemView override/define the trace macros during FreeRTOS compilation.
```

Observed issue:

```text
trace* macro redefinition warnings/errors can happen if the include order is wrong.
```

Lesson:

```text
SystemView trace macros must be connected through FreeRTOSConfig.h, not randomly included from main.c.
```

## SystemView Target Config

File:

```text
ThirdParty\SEGGER\SystemView\Config\SEGGER_SYSVIEW_Config_FreeRTOS.c
```

Project-specific values:

```c
#define SYSVIEW_APP_NAME        "Retest_001Tasks"
#define SYSVIEW_DEVICE_NAME     "STM32F401RE Cortex-M4"
#define SYSVIEW_TIMESTAMP_FREQ  (configCPU_CLOCK_HZ)
#define SYSVIEW_CPU_FREQ        configCPU_CLOCK_HZ
#define SYSVIEW_RAM_BASE        (0x20000000)
```

Meaning:

- `SYSVIEW_APP_NAME`
  - Name shown in SystemView.
- `SYSVIEW_DEVICE_NAME`
  - Target MCU/core shown in SystemView.
- `SYSVIEW_TIMESTAMP_FREQ`
  - Timestamp frequency used to decode event timing.
- `SYSVIEW_CPU_FREQ`
  - CPU frequency shown by SystemView.
- `SYSVIEW_RAM_BASE`
  - Lowest RAM address used to shrink pointer IDs.
  - For STM32F401RE SRAM, this is `0x20000000`.

System description includes SysTick:

```c
SEGGER_SYSVIEW_SendSysDesc("I#15=SysTick");
```

This lets SystemView name interrupt ID 15 as `SysTick`.

## DWT_CYCCNT Timestamp

SystemView uses a timestamp source to place events on the timeline.

For Cortex-M, the default timestamp source is:

```text
DWT_CYCCNT
```

This is a CPU cycle counter.

In `main.c`, DWT cycle counting is enabled before starting SystemView:

```c
CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk;
DWT->CYCCNT = 0;
DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk;
```

Meaning:

- `CoreDebug->DEMCR |= CoreDebug_DEMCR_TRCENA_Msk`
  - Enables the Cortex-M trace/debug block.
- `DWT->CYCCNT = 0`
  - Resets the cycle counter.
- `DWT->CTRL |= DWT_CTRL_CYCCNTENA_Msk`
  - Starts the cycle counter.

Old style code:

```c
DWT_CTRL |= (1 << 0);
```

Equivalent meaning:

```text
Set CYCCNTENA bit to enable the cycle counter.
```

The newer CMSIS style is clearer because the register and bit names are explicit.

English note:

```text
DWT_CYCCNT provides cycle-accurate timestamps for SystemView events.
```

## SystemView Init in main.c

`main.c` includes:

```c
#include "SEGGER_SYSVIEW.h"
```

SystemView is started before task creation and before the scheduler starts:

```c
SEGGER_SYSVIEW_Conf();
SEGGER_SYSVIEW_Start();
```

Flow:

```text
HAL_Init()
-> SystemClock_Config()
-> MX_GPIO_Init()
-> MX_USART2_UART_Init()
-> enable DWT_CYCCNT
-> SEGGER_SYSVIEW_Conf()
-> SEGGER_SYSVIEW_Start()
-> xTaskCreate(Task1)
-> xTaskCreate(Task2)
-> vTaskStartScheduler()
```

Reason:

```text
Starting SystemView before xTaskCreate() allows task creation events to be recorded.
```

## ST-LINK Limitation

When pressing `Start Recording` in SystemView, the recorder options were:

```text
J-Link
IP
UART
```

There was no `ST-LINK` option.

Conclusion:

```text
SystemView realtime RTT recording is not directly available through ST-LINK.
```

Therefore this project uses:

```text
SystemView post-mortem mode with ST-LINK
```

English note:

```text
ST-LINK cannot be used as a J-Link RTT realtime recorder in SystemView.
```

## Post-Mortem Mode

File:

```text
ThirdParty\SEGGER\SystemView\Config\SEGGER_SYSVIEW_Conf.h
```

Current config:

```c
#define SEGGER_SYSVIEW_POST_MORTEM_MODE         1
#define SEGGER_SYSVIEW_RTT_BUFFER_SIZE          (32 * 1024)
#define SEGGER_SYSVIEW_SYNC_PERIOD_SHIFT        7
```

Meaning:

- `SEGGER_SYSVIEW_POST_MORTEM_MODE = 1`
  - Events are written into a RAM buffer for later analysis.
  - This is suitable when live recording is not available.
- `SEGGER_SYSVIEW_RTT_BUFFER_SIZE = 32 * 1024`
  - SystemView trace buffer size is 32 KB.
  - Larger buffer keeps a longer history.
- `SEGGER_SYSVIEW_SYNC_PERIOD_SHIFT = 7`
  - Adds sync/system information periodically.
  - This helps SystemView decode a post-mortem circular buffer.

Mental model:

```text
FreeRTOS runs
-> trace macros generate SystemView events
-> SystemView writes events into RAM buffer
-> CPU is paused by debugger
-> RAM buffer is exported
-> SystemView loads the exported file
```

## Export / Dump Parameters

After build, the `_UpBuffer` symbol was checked from the ELF:

```text
_SEGGER_RTT = 0x200051F0
_UpBuffer   = 0x2000574C
```

For the current 32 KB buffer:

```text
Start address: 0x2000574C
Size:          0x8000
End address:   0x2000D74C
```

Important:

```text
Check _UpBuffer again after rebuild, because the address can change.
```

Command used to inspect symbols:

```powershell
arm-none-eabi-nm -a Retest_001Tasks.elf | Select-String -Pattern '_SEGGER_RTT|_UpBuffer|_DownBuffer'
```

GDB memory dump command:

```gdb
dump binary memory D:/02_Work/06_DashCam/03_Developer/01_Workspace/Retest_001Tasks/SystemView_Dumps/Reset_002.SVdat 0x2000574c 0x2000d74c
```

STM32CubeIDE Memory Export equivalent:

```text
Address: 0x2000574C
Size:    0x8000
File:    Reset_002.SVdat
```

Workflow:

```text
Debug firmware
-> Resume
-> wait a few seconds
-> Suspend/Pause CPU
-> export memory from _UpBuffer
-> open the exported file in SystemView
```

Note:

```text
Do not overwrite a trace file that is already open in SystemView.
```

Observed error:

```text
Could not write to file.
```

Likely causes:

- Trying to overwrite a file currently opened by SystemView.
- Output path is not writable.
- Old output file is locked/read-only.

Fix:

```text
Export to a new file name, for example Reset_002.SVdat or Reset_003.SVdat.
```

## Buffer Size Experiments

### 4 KB Buffer

Configuration:

```c
#define SEGGER_SYSVIEW_RTT_BUFFER_SIZE (4096)
```

Result:

```text
About 570 events loaded.
Duration about 128 ms.
```

Conclusion:

```text
Enough to prove post-mortem decode works, but too short to observe Task1 at 500 ms or Task2 at 1000 ms.
```

### 16 KB Buffer

Configuration:

```c
#define SEGGER_SYSVIEW_RTT_BUFFER_SIZE (16 * 1024)
```

Result:

```text
About 2740 events loaded.
Duration about 626.979 ms.
```

Conclusion:

```text
Long enough to observe Task1 timing around 500 ms, but not long enough to clearly observe Task2 at 1000 ms.
```

### 32 KB Buffer

Configuration:

```c
#define SEGGER_SYSVIEW_RTT_BUFFER_SIZE (32 * 1024)
```

Result:

```text
5531 events loaded.
Duration: 1.262111 s.
Record size: 32.768 KB.
Overflow: 0.
Tasks: 3.
Task switches: 2.
Interrupts: 1262.
Interrupt runtime: about 28.157607 ms.
```

Conclusion:

```text
This is enough to observe both Task1 at 500 ms and Task2 at 1000 ms.
No overflow occurred.
```

English note:

```text
The 32 KB post-mortem buffer captured about 1.26 seconds with no overflow.
```

## HardFault During SystemView Bring-Up

Observed problem:

```text
After LED blinked about two times, execution entered HardFault_Handler().
```

Likely cause:

```text
Task stack was too small after SystemView tracing was enabled.
```

Before SystemView:

```c
xTaskCreate(Task1_Handler, "Task1", 128, NULL, 1, &task1Handle);
xTaskCreate(Task2_Handler, "Task2", 128, NULL, 1, &task2Handle);
```

`128` means 128 stack words.

On Cortex-M4:

```text
128 words = 512 bytes
```

After enabling SystemView, each FreeRTOS API event can call additional trace code. This increases stack usage inside the task path.

Fix:

```c
xTaskCreate(Task1_Handler, "Task1", 256, NULL, 1, &task1Handle);
xTaskCreate(Task2_Handler, "Task2", 256, NULL, 1, &task2Handle);
```

Stack overflow checking was enabled:

```c
#define configCHECK_FOR_STACK_OVERFLOW          2
```

And a stack overflow hook was added:

```c
void vApplicationStackOverflowHook(TaskHandle_t xTask, char *pcTaskName)
{
    (void)xTask;
    (void)pcTaskName;

    taskDISABLE_INTERRUPTS();
    while (1)
    {
    }
}
```

Lesson:

```text
Tracing is useful, but it is not free. It consumes CPU time, RAM buffer space, and task stack.
```

## What SystemView Confirmed

SystemView decoded the exported post-mortem file and showed:

```text
Name: Retest_001Tasks
OS: FreeRTOS
Device: STM32F401RE Cortex-M4
CPU frequency: 84 MHz
Cycle frequency: 84 MHz
ID Base: 0x20000000
```

Events observed:

- `Start`
- `Init`
- `System Description`
- `System Time (us)`
- `Task Info`
- `Stack Info`
- `ISR Enter`
- `ISR Exit`
- `xTaskIncrementTick`

Timeline lanes observed:

- `SysTick`
- `Scheduler`
- `Task1`
- `Task2`
- `Idle`

Interpretation:

- `SysTick` fires periodically.
- `xTaskIncrementTick()` updates the FreeRTOS tick count.
- `Task1` and `Task2` spend most of their time blocked in `vTaskDelay()`.
- `Idle` runs when both user tasks are blocked.
- Timeline length greater than 1 second allows checking both 500 ms and 1000 ms task behavior.

## Key Learning Points

### 1. Host Software Alone Is Not Enough

Installing SEGGER SystemView on the PC does not automatically trace the firmware.

The firmware must include:

- SEGGER RTT target source.
- SEGGER SystemView target source.
- FreeRTOS trace macro integration.
- SystemView init/start code.

English:

```text
The target firmware must record events before the host can display them.
```

### 2. RTT Buffer Lives in Target RAM

SystemView target code writes trace data into a RAM buffer.

For this project, the SystemView up buffer is:

```text
_UpBuffer at 0x2000574C
```

The exact address can change after rebuild.

### 3. Realtime Recording and Post-Mortem Recording Are Different

Realtime with J-Link:

```text
Target writes events -> J-Link reads RTT live -> SystemView displays live timeline
```

Post-mortem with ST-LINK:

```text
Target writes events -> RAM buffer keeps recent events -> debugger pauses CPU -> memory is exported -> SystemView loads file
```

### 4. Buffer Size Controls How Much History Is Kept

Small buffer:

```text
Less RAM usage, shorter trace history.
```

Large buffer:

```text
More RAM usage, longer trace history.
```

For this demo:

```text
4 KB  -> about 128 ms
16 KB -> about 627 ms
32 KB -> about 1.26 s
```

### 5. SystemView Adds Overhead

After enabling SystemView, task stack usage increased.

The demo task stack was increased:

```text
128 words -> 256 words
```

This is an important embedded lesson:

```text
Debug instrumentation changes memory and timing behavior.
```

### 6. SystemView Is Now a Bridge to Day 5

Day 5 will study:

```text
SVC     -> start first task
SysTick -> periodic RTOS tick
PendSV  -> context switch
```

SystemView gives runtime evidence for this theory:

```text
SysTick lane -> periodic interrupt
xTaskIncrementTick -> FreeRTOS tick processing
Task lanes -> scheduler decisions and task execution
```

English:

```text
Slides explain the mechanism; SystemView shows the runtime evidence.
```

## Current Status

Confirmed working:

- SEGGER RTT source added.
- SEGGER SystemView source added.
- FreeRTOS trace macro integration working.
- DWT_CYCCNT timestamp enabled.
- SystemView post-mortem mode enabled.
- ST-LINK debug/pause/export workflow working.
- Exported `.SVdat` files can be loaded by SystemView.
- SystemView recognizes:
  - `Retest_001Tasks`
  - `STM32F401RE Cortex-M4`
  - `FreeRTOS`
  - `Task1`
  - `Task2`
  - `Idle`
  - `SysTick`
- 32 KB buffer captures more than 1 second with no overflow.

Current build result after 32 KB buffer:

```text
text: 22592
data: 20
bss : 56916
```

The `.bss` size is larger because the SystemView post-mortem buffer is stored in RAM.

## Next Step

Use the 32 KB trace to study Day 5:

```text
SVC, SysTick, PendSV, scheduler tick, and context switch.
```

Concrete Day 5 task:

```text
Zoom around 500 ms and 1000 ms in SystemView.
Explain why Task1 and Task2 become Ready, then Running, then Blocked again.
```
