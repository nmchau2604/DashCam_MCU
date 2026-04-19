# DC_MCU_MPU - Deck Narrative Plan

## Audience
Sinh vien ky thuat nam dau den nam cuoi, da biet lap trinh C co ban nhung chua chac da quen voi STM32, I2C, MPU6050, va quy trinh bring-up firmware.

## Objective
Giai thich ro project `03_Developer/01_Workspace/DC_MCU_MPU` dang lam gi, no nam o dau trong he dashcam, va vi sao day la mot buoc bring-up quan trong truoc khi tich hop vao firmware lon hon.

## Narrative Arc
1. Dat project vao buc tranh he thong dashcam.
2. Thu hep pham vi vao project `DC_MCU_MPU`.
3. Cho sinh vien thay muc tieu ky thuat cua project.
4. Giai thich phan cung, chan ket noi, va cau hinh board.
5. Di qua kien truc code va luong chay.
6. Zoom vao init flow cua MPU6050.
7. Zoom vao read/process flow.
8. Minh hoa du lieu serial ma sinh vien se thay khi chay.
9. Phan biet bring-up project voi product firmware.
10. Chot lai bang next steps va bai hoc rut ra.

## Slide List
1. Tieu de: DC_MCU_MPU la gi?
2. Project nay nam o dau trong he dashcam?
3. Muc tieu ky thuat hien tai cua project.
4. Phan cung va chan ket noi.
5. Kien truc code trong `main.c`.
6. Luong khoi tao cam bien.
7. Luong doc va xu ly du lieu.
8. Ket qua nhin thay tren serial monitor.
9. Gioi han hien tai cua project.
10. Buoc tiep theo va bai hoc rut ra.

## Source Plan
- `03_Developer/01_Workspace/DC_MCU_MPU/Core/Src/main.c`
- `03_Developer/01_Workspace/DC_MCU_MPU/DC_MCU_MPU.ioc`
- `03_Developer/01_Workspace/DC_MCU_MPU/Core/Src/stm32f4xx_hal_msp.c`
- `03_Developer/02_SystemOperation/Architecture.txt`
- `01_picture/deloyment diagram.png`

## Visual System
- Phong cach engineering classroom: nen sang, panel trang, accent cam va xanh dam.
- Heading: `Poppins`
- Body: `Lato`
- Monospace / register / output: `Aptos Mono`
- So do va flow duoc ve bang shape editable, khong chup man hinh code.

## Asset Plan
- Dung `01_picture/deloyment diagram.png` o slide context he thong.
- Moi slide deu co image layer nen de dam bao export va preview on dinh.
- Khong can them art plate rieng neu shape-based layout da du ro rang.

## Editability Plan
- Toan bo title, subtitle, bullet, callout, label, luong mui ten, metric card, va serial output deu la text editable trong PowerPoint.
- Anh chi dung cho context he thong; noi dung giai thich van la shape/text native.
