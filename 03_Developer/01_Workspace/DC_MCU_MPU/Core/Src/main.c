/* USER CODE BEGIN Header */
/**
  ******************************************************************************
  * @file           : main.c
  * @brief          : Main program body
  ******************************************************************************
  * @attention
  *
  * Copyright (c) 2026 STMicroelectronics.
  * All rights reserved.
  *
  * This software is licensed under terms that can be found in the LICENSE file
  * in the root directory of this software component.
  * If no LICENSE file comes with this software, it is provided AS-IS.
  *
  ******************************************************************************
  */
/* USER CODE END Header */
/* Includes ------------------------------------------------------------------*/
#include "main.h"
#include <stdio.h>
#include <string.h>
#include <inttypes.h>

/* Private includes ----------------------------------------------------------*/
/* USER CODE BEGIN Includes */

/* USER CODE END Includes */

/* Private typedef -----------------------------------------------------------*/
/* USER CODE BEGIN PTD */

/* USER CODE END PTD */

/* Private define ------------------------------------------------------------*/
/* USER CODE BEGIN PD */

/* USER CODE END PD */

/* Private macro -------------------------------------------------------------*/
/* USER CODE BEGIN PM */

/* USER CODE END PM */

/* Private variables ---------------------------------------------------------*/
I2C_HandleTypeDef hi2c1;

UART_HandleTypeDef huart2;

/* USER CODE BEGIN PV */

/* USER CODE END PV */

/* Private function prototypes -----------------------------------------------*/
void SystemClock_Config(void);
static void MX_GPIO_Init(void);
static void MX_USART2_UART_Init(void);
static void MX_I2C1_Init(void);
/* USER CODE BEGIN PFP */

/* USER CODE END PFP */

/* Private user code ---------------------------------------------------------*/
/* USER CODE BEGIN 0 */
/* ─── Địa chỉ I2C (8-bit, HAL yêu cầu shift trái 1) ─── */
#define MPU6050_ADDR     (0x68 << 1)   /* AD0 → GND = 0x68 */

/* ─── Địa chỉ các register quan trọng ─── */
#define REG_WHO_AM_I     0x75   /* Register nhận dạng chip, giá trị cố định = 0x68 */
#define REG_PWR_MGMT_1   0x6B   /* Power management, mặc định = 0x40 (sleep mode) */
#define REG_SMPLRT_DIV   0x19   /* Sample rate divider */
#define REG_CONFIG       0x1A   /* DLPF config */
#define REG_ACCEL_CONFIG 0x1C   /* Full-scale range của accelerometer */
#define REG_GYRO_CONFIG  0x1B   /* Full-scale range của gyroscope */
#define REG_ACCEL_XOUT_H 0x3B   /* Bắt đầu 14 byte: accel(6) + temp(2) + gyro(6) */

/* ─── Cấu hình full-scale range ─── */
/*
 * Accelerometer full-scale:
 *   0x00 = ±2g   → sensitivity 16384 LSB/g
 *   0x08 = ±4g   → sensitivity  8192 LSB/g
 *   0x10 = ±8g   → sensitivity  4096 LSB/g
 *   0x18 = ±16g  → sensitivity  2048 LSB/g
 *
 * Gyroscope full-scale:
 *   0x00 = ±250°/s  → sensitivity 131.0 LSB/°/s
 *   0x08 = ±500°/s  → sensitivity  65.5 LSB/°/s
 *   0x10 = ±1000°/s → sensitivity  32.8 LSB/°/s
 *   0x18 = ±2000°/s → sensitivity  16.4 LSB/°/s
 */
#define ACCEL_FS_SEL     0x00   /* ±2g */
#define GYRO_FS_SEL      0x00   /* ±250°/s */

#define ACCEL_SENSITIVITY  16384.0f   /* LSB/g     — phải đổi nếu thay FS */
#define GYRO_SENSITIVITY     131.0f   /* LSB/°/s   — phải đổi nếu thay FS */

/* ─── Struct chứa data đã quy đổi ─── */
typedef struct {
    float accel_x;   /* g */
    float accel_y;   /* g */
    float accel_z;   /* g */
    float gyro_x;    /* °/s */
    float gyro_y;    /* °/s */
    float gyro_z;    /* °/s */
    float temp_c;    /* °C */
} MPU6050_Data;

/* ─── Biến global — Watch Window trong CubeIDE sẽ hiển thị ─── */
MPU6050_Data mpu_data;
uint8_t      mpu_raw[14];   /* Buffer 14 byte thô từ chip */

/* ─────────────────────────────────────────────────────────────
 * Hàm nội bộ: ghi 1 byte vào register
 * ───────────────────────────────────────────────────────────── */
static HAL_StatusTypeDef MPU6050_WriteReg(uint8_t reg, uint8_t value)
{
    return HAL_I2C_Mem_Write(
        &hi2c1,
        MPU6050_ADDR,
        reg,            /* Địa chỉ register */
        I2C_MEMADD_SIZE_8BIT,
        &value,
        1,
        100             /* Timeout ms */
    );
}

/* ─────────────────────────────────────────────────────────────
 * Hàm nội bộ: đọc n byte bắt đầu từ register
 * ───────────────────────────────────────────────────────────── */
static HAL_StatusTypeDef MPU6050_ReadRegs(uint8_t reg, uint8_t *buf, uint16_t len)
{
    return HAL_I2C_Mem_Read(
        &hi2c1,
        MPU6050_ADDR,
        reg,
        I2C_MEMADD_SIZE_8BIT,
        buf,
        len,
        100
    );
}

/* ─────────────────────────────────────────────────────────────
 * MPU6050_Init — wake + cấu hình cơ bản
 * Gọi 1 lần trong main() sau MX_I2C1_Init()
 * ───────────────────────────────────────────────────────────── */
HAL_StatusTypeDef MPU6050_Init(void)
{
    HAL_StatusTypeDef ret;
    uint8_t who_am_i = 0;
    char msg[96];

    /* Chờ chip ổn định sau power-on */
    HAL_Delay(100);

    /* ── Bước 1: Đọc WHO_AM_I — kiểm tra chip có phản hồi không ── */
    ret = MPU6050_ReadRegs(REG_WHO_AM_I, &who_am_i, 1);
    if (ret != HAL_OK) {
        /* I2C không nhận được ACK — kiểm tra: dây, pull-up, AD0, địa chỉ */
        int n = snprintf(msg, sizeof(msg),
                         "ERR: WHO_AM_I read failed (HAL=%d)\r\n", (int)ret);
        HAL_UART_Transmit(&huart2, (uint8_t *)msg, n, 100);
        return HAL_ERROR;
    }
    if (who_am_i != 0x68) {
        /* Chip phản hồi nhưng không phải MPU6050 */
        int n = snprintf(msg, sizeof(msg),
                         "ERR: WHO_AM_I=0x%02X (expect 0x68)\r\n", who_am_i);
        HAL_UART_Transmit(&huart2, (uint8_t *)msg, n, 100);
        return HAL_ERROR;
    }

    /* ── Bước 2: Wake chip (thoát sleep mode) ── */
    /* PWR_MGMT_1 mặc định = 0x40 (SLEEP bit = 1)
     * Ghi 0x00 để xóa SLEEP bit
     * Ghi 0x01 để dùng PLL với X-axis gyro làm clock (chính xác hơn) */
    ret = MPU6050_WriteReg(REG_PWR_MGMT_1, 0x01);
    if (ret != HAL_OK) return HAL_ERROR;
    HAL_Delay(10);

    /* ── Bước 3: Sample rate = 1kHz / (1 + SMPLRT_DIV) ── */
    /* 0x07 → 1000 / 8 = 125 Hz — đủ cho drone/robot */
    ret = MPU6050_WriteReg(REG_SMPLRT_DIV, 0x07);
    if (ret != HAL_OK) return HAL_ERROR;

    /* ── Bước 4: DLPF — Digital Low Pass Filter ── */
    /* 0x03 → DLPF_CFG = 3: Accel 44Hz, Gyro 42Hz
     * Lọc nhiễu rung động cao tần, phù hợp cho ứng dụng drone ổn định */
    ret = MPU6050_WriteReg(REG_CONFIG, 0x03);
    if (ret != HAL_OK) return HAL_ERROR;

    /* ── Bước 5: Accelerometer full-scale range ── */
    ret = MPU6050_WriteReg(REG_ACCEL_CONFIG, ACCEL_FS_SEL);
    if (ret != HAL_OK) return HAL_ERROR;

    /* ── Bước 6: Gyroscope full-scale range ── */
    ret = MPU6050_WriteReg(REG_GYRO_CONFIG, GYRO_FS_SEL);
    if (ret != HAL_OK) return HAL_ERROR;

    return HAL_OK;
}

/* ─────────────────────────────────────────────────────────────
 * MPU6050_ReadAll — đọc 14 byte, quy đổi, lưu vào mpu_data
 * Gọi lặp trong vòng while(1) của main()
 * ───────────────────────────────────────────────────────────── */
HAL_StatusTypeDef MPU6050_ReadAll(void)
{
    HAL_StatusTypeDef ret;

    /*
     * Register map từ 0x3B (14 byte liên tiếp, burst read):
     *
     * Byte  0-1  : ACCEL_XOUT  [0x3B, 0x3C]
     * Byte  2-3  : ACCEL_YOUT  [0x3D, 0x3E]
     * Byte  4-5  : ACCEL_ZOUT  [0x3F, 0x40]
     * Byte  6-7  : TEMP_OUT    [0x41, 0x42]
     * Byte  8-9  : GYRO_XOUT   [0x43, 0x44]
     * Byte 10-11 : GYRO_YOUT   [0x45, 0x46]
     * Byte 12-13 : GYRO_ZOUT   [0x47, 0x48]
     *
     * Mỗi giá trị: big-endian, 16-bit signed (H byte trước, L byte sau)
     */
    ret = MPU6050_ReadRegs(REG_ACCEL_XOUT_H, mpu_raw, 14);
    if (ret != HAL_OK) return HAL_ERROR;

    /* ── Ghép 2 byte → int16_t (big-endian) ── */
    int16_t raw_ax = (int16_t)(mpu_raw[0]  << 8 | mpu_raw[1]);
    int16_t raw_ay = (int16_t)(mpu_raw[2]  << 8 | mpu_raw[3]);
    int16_t raw_az = (int16_t)(mpu_raw[4]  << 8 | mpu_raw[5]);
    int16_t raw_t  = (int16_t)(mpu_raw[6]  << 8 | mpu_raw[7]);
    int16_t raw_gx = (int16_t)(mpu_raw[8]  << 8 | mpu_raw[9]);
    int16_t raw_gy = (int16_t)(mpu_raw[10] << 8 | mpu_raw[11]);
    int16_t raw_gz = (int16_t)(mpu_raw[12] << 8 | mpu_raw[13]);

    /* ── Quy đổi sang đơn vị vật lý ── */
    mpu_data.accel_x = raw_ax / ACCEL_SENSITIVITY;   /* g */
    mpu_data.accel_y = raw_ay / ACCEL_SENSITIVITY;   /* g */
    mpu_data.accel_z = raw_az / ACCEL_SENSITIVITY;   /* g */

    /* Công thức nhiệt độ theo datasheet MPU6050:
     * Temp(°C) = raw_t / 340.0 + 36.53 */
    mpu_data.temp_c  = raw_t  / 340.0f + 36.53f;     /* °C */

    mpu_data.gyro_x  = raw_gx / GYRO_SENSITIVITY;    /* °/s */
    mpu_data.gyro_y  = raw_gy / GYRO_SENSITIVITY;    /* °/s */
    mpu_data.gyro_z  = raw_gz / GYRO_SENSITIVITY;    /* °/s */

    return HAL_OK;
}

/* ─────────────────────────────────────────────────────────────
 * MPU6050_PrintUART — in data ra UART2 (Serial Monitor)
 * ───────────────────────────────────────────────────────────── */
void MPU6050_PrintUART(void)
{
    char buf[160];

    /* newlib-nano thường không bật %f mặc định; in fixed-point để luôn thấy dữ liệu */
    int32_t ax_mg = (int32_t)(mpu_data.accel_x * 1000.0f);
    int32_t ay_mg = (int32_t)(mpu_data.accel_y * 1000.0f);
    int32_t az_mg = (int32_t)(mpu_data.accel_z * 1000.0f);
    int32_t gx_dps10 = (int32_t)(mpu_data.gyro_x * 10.0f);
    int32_t gy_dps10 = (int32_t)(mpu_data.gyro_y * 10.0f);
    int32_t gz_dps10 = (int32_t)(mpu_data.gyro_z * 10.0f);
    int32_t t_c10 = (int32_t)(mpu_data.temp_c * 10.0f);

    int len = snprintf(buf, sizeof(buf),
        "AX:%" PRId32 ".%03" PRId32 " AY:%" PRId32 ".%03" PRId32 " AZ:%" PRId32 ".%03" PRId32
        " | GX:%" PRId32 ".%01" PRId32 " GY:%" PRId32 ".%01" PRId32 " GZ:%" PRId32 ".%01" PRId32
        " | T:%" PRId32 ".%01" PRId32 "\r\n",
        ax_mg / 1000, (ax_mg < 0 ? -ax_mg : ax_mg) % 1000,
        ay_mg / 1000, (ay_mg < 0 ? -ay_mg : ay_mg) % 1000,
        az_mg / 1000, (az_mg < 0 ? -az_mg : az_mg) % 1000,
        gx_dps10 / 10, (gx_dps10 < 0 ? -gx_dps10 : gx_dps10) % 10,
        gy_dps10 / 10, (gy_dps10 < 0 ? -gy_dps10 : gy_dps10) % 10,
        gz_dps10 / 10, (gz_dps10 < 0 ? -gz_dps10 : gz_dps10) % 10,
        t_c10 / 10, (t_c10 < 0 ? -t_c10 : t_c10) % 10
    );
    HAL_UART_Transmit(&huart2, (uint8_t *)buf, len, 100);
}
/* USER CODE END 0 */

/**
  * @brief  The application entry point.
  * @retval int
  */
int main(void)
{

  /* USER CODE BEGIN 1 */

  /* USER CODE END 1 */

  /* MCU Configuration--------------------------------------------------------*/

  /* Reset of all peripherals, Initializes the Flash interface and the Systick. */
  HAL_Init();

  /* USER CODE BEGIN Init */

  /* USER CODE END Init */

  /* Configure the system clock */
  SystemClock_Config();

  /* USER CODE BEGIN SysInit */

  /* USER CODE END SysInit */

  /* Initialize all configured peripherals */
  MX_GPIO_Init();
  MX_USART2_UART_Init();
  MX_I2C1_Init();
  /* USER CODE BEGIN 2 */
  // --- Khởi tạo ---
  if (MPU6050_Init() != HAL_OK) {
      // Bật LED đỏ (LD3 trên Nucleo) báo lỗi
//      HAL_GPIO_WritePin(LD3_GPIO_Port, LD3_Pin, GPIO_PIN_SET);
      const char *msg = "ERR: MPU6050_Init failed\r\n";
      HAL_UART_Transmit(&huart2, (uint8_t *)msg, strlen(msg), 100);
      Error_Handler();
  }
  /* USER CODE END 2 */

  /* Infinite loop */
  /* USER CODE BEGIN WHILE */
  while (1)
  {
    /* USER CODE END WHILE */
      if (MPU6050_ReadAll() == HAL_OK) {
          MPU6050_PrintUART();
      } else {
          const char *msg = "WARN: MPU6050_ReadAll failed\r\n";
          HAL_UART_Transmit(&huart2, (uint8_t *)msg, strlen(msg), 100);
      }
      HAL_Delay(8);  // ~125Hz, khớp với SMPLRT_DIV ở trên
    /* USER CODE BEGIN 3 */
  }
  /* USER CODE END 3 */
}

/**
  * @brief System Clock Configuration
  * @retval None
  */
void SystemClock_Config(void)
{
  RCC_OscInitTypeDef RCC_OscInitStruct = {0};
  RCC_ClkInitTypeDef RCC_ClkInitStruct = {0};

  /** Configure the main internal regulator output voltage
  */
  __HAL_RCC_PWR_CLK_ENABLE();
  __HAL_PWR_VOLTAGESCALING_CONFIG(PWR_REGULATOR_VOLTAGE_SCALE2);

  /** Initializes the RCC Oscillators according to the specified parameters
  * in the RCC_OscInitTypeDef structure.
  */
  RCC_OscInitStruct.OscillatorType = RCC_OSCILLATORTYPE_HSI;
  RCC_OscInitStruct.HSIState = RCC_HSI_ON;
  RCC_OscInitStruct.HSICalibrationValue = RCC_HSICALIBRATION_DEFAULT;
  RCC_OscInitStruct.PLL.PLLState = RCC_PLL_ON;
  RCC_OscInitStruct.PLL.PLLSource = RCC_PLLSOURCE_HSI;
  RCC_OscInitStruct.PLL.PLLM = 16;
  RCC_OscInitStruct.PLL.PLLN = 336;
  RCC_OscInitStruct.PLL.PLLP = RCC_PLLP_DIV4;
  RCC_OscInitStruct.PLL.PLLQ = 7;
  if (HAL_RCC_OscConfig(&RCC_OscInitStruct) != HAL_OK)
  {
    Error_Handler();
  }

  /** Initializes the CPU, AHB and APB buses clocks
  */
  RCC_ClkInitStruct.ClockType = RCC_CLOCKTYPE_HCLK|RCC_CLOCKTYPE_SYSCLK
                              |RCC_CLOCKTYPE_PCLK1|RCC_CLOCKTYPE_PCLK2;
  RCC_ClkInitStruct.SYSCLKSource = RCC_SYSCLKSOURCE_PLLCLK;
  RCC_ClkInitStruct.AHBCLKDivider = RCC_SYSCLK_DIV1;
  RCC_ClkInitStruct.APB1CLKDivider = RCC_HCLK_DIV2;
  RCC_ClkInitStruct.APB2CLKDivider = RCC_HCLK_DIV1;

  if (HAL_RCC_ClockConfig(&RCC_ClkInitStruct, FLASH_LATENCY_2) != HAL_OK)
  {
    Error_Handler();
  }
}

/**
  * @brief I2C1 Initialization Function
  * @param None
  * @retval None
  */
static void MX_I2C1_Init(void)
{

  /* USER CODE BEGIN I2C1_Init 0 */

  /* USER CODE END I2C1_Init 0 */

  /* USER CODE BEGIN I2C1_Init 1 */

  /* USER CODE END I2C1_Init 1 */
  hi2c1.Instance = I2C1;
  hi2c1.Init.ClockSpeed = 100000;
  hi2c1.Init.DutyCycle = I2C_DUTYCYCLE_2;
  hi2c1.Init.OwnAddress1 = 0;
  hi2c1.Init.AddressingMode = I2C_ADDRESSINGMODE_7BIT;
  hi2c1.Init.DualAddressMode = I2C_DUALADDRESS_DISABLE;
  hi2c1.Init.OwnAddress2 = 0;
  hi2c1.Init.GeneralCallMode = I2C_GENERALCALL_DISABLE;
  hi2c1.Init.NoStretchMode = I2C_NOSTRETCH_DISABLE;
  if (HAL_I2C_Init(&hi2c1) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN I2C1_Init 2 */

  /* USER CODE END I2C1_Init 2 */

}

/**
  * @brief USART2 Initialization Function
  * @param None
  * @retval None
  */
static void MX_USART2_UART_Init(void)
{

  /* USER CODE BEGIN USART2_Init 0 */

  /* USER CODE END USART2_Init 0 */

  /* USER CODE BEGIN USART2_Init 1 */

  /* USER CODE END USART2_Init 1 */
  huart2.Instance = USART2;
  huart2.Init.BaudRate = 115200;
  huart2.Init.WordLength = UART_WORDLENGTH_8B;
  huart2.Init.StopBits = UART_STOPBITS_1;
  huart2.Init.Parity = UART_PARITY_NONE;
  huart2.Init.Mode = UART_MODE_TX_RX;
  huart2.Init.HwFlowCtl = UART_HWCONTROL_NONE;
  huart2.Init.OverSampling = UART_OVERSAMPLING_16;
  if (HAL_UART_Init(&huart2) != HAL_OK)
  {
    Error_Handler();
  }
  /* USER CODE BEGIN USART2_Init 2 */

  /* USER CODE END USART2_Init 2 */

}

/**
  * @brief GPIO Initialization Function
  * @param None
  * @retval None
  */
static void MX_GPIO_Init(void)
{
  GPIO_InitTypeDef GPIO_InitStruct = {0};
/* USER CODE BEGIN MX_GPIO_Init_1 */
/* USER CODE END MX_GPIO_Init_1 */

  /* GPIO Ports Clock Enable */
  __HAL_RCC_GPIOC_CLK_ENABLE();
  __HAL_RCC_GPIOH_CLK_ENABLE();
  __HAL_RCC_GPIOA_CLK_ENABLE();
  __HAL_RCC_GPIOB_CLK_ENABLE();

  /*Configure GPIO pin Output Level */
  HAL_GPIO_WritePin(LD2_GPIO_Port, LD2_Pin, GPIO_PIN_RESET);

  /*Configure GPIO pin : B1_Pin */
  GPIO_InitStruct.Pin = B1_Pin;
  GPIO_InitStruct.Mode = GPIO_MODE_IT_FALLING;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  HAL_GPIO_Init(B1_GPIO_Port, &GPIO_InitStruct);

  /*Configure GPIO pin : LD2_Pin */
  GPIO_InitStruct.Pin = LD2_Pin;
  GPIO_InitStruct.Mode = GPIO_MODE_OUTPUT_PP;
  GPIO_InitStruct.Pull = GPIO_NOPULL;
  GPIO_InitStruct.Speed = GPIO_SPEED_FREQ_LOW;
  HAL_GPIO_Init(LD2_GPIO_Port, &GPIO_InitStruct);

/* USER CODE BEGIN MX_GPIO_Init_2 */
/* USER CODE END MX_GPIO_Init_2 */
}

/* USER CODE BEGIN 4 */

/* USER CODE END 4 */

/**
  * @brief  This function is executed in case of error occurrence.
  * @retval None
  */
void Error_Handler(void)
{
  /* USER CODE BEGIN Error_Handler_Debug */
  /* User can add his own implementation to report the HAL error return state */
  __disable_irq();
  while (1)
  {
  }
  /* USER CODE END Error_Handler_Debug */
}

#ifdef  USE_FULL_ASSERT
/**
  * @brief  Reports the name of the source file and the source line number
  *         where the assert_param error has occurred.
  * @param  file: pointer to the source file name
  * @param  line: assert_param error line source number
  * @retval None
  */
void assert_failed(uint8_t *file, uint32_t line)
{
  /* USER CODE BEGIN 6 */
  /* User can add his own implementation to report the file name and line number,
     ex: printf("Wrong parameters value: file %s on line %d\r\n", file, line) */
  /* USER CODE END 6 */
}
#endif /* USE_FULL_ASSERT */
