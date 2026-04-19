// Node-oriented editable pro deck builder.
// Run this after editing SLIDES, SOURCES, and layout functions.
// The init script installs a sibling node_modules/@oai/artifact-tool package link
// and package.json with type=module for shell-run eval builders. Run with the
// Node executable from Codex workspace dependencies or the platform-appropriate
// command emitted by the init script.
// Do not use pnpm exec from the repo root or any Node binary whose module
// lookup cannot resolve the builder's sibling node_modules/@oai/artifact-tool.

const fs = await import("node:fs/promises");
const path = await import("node:path");
const { FileBlob, Presentation, PresentationFile } = await import("@oai/artifact-tool");

const W = 1280;
const H = 720;

const DECK_ID = "dc-mcu-mpu-sinh-vien";
const OUT_DIR = "D:\\02_Work\\06_DashCam\\outputs\\dc_mcu_mpu_sinh_vien";
const REF_DIR = "D:\\02_Work\\06_DashCam\\outputs\\dc_mcu_mpu_sinh_vien\\reference-images";
const SCRATCH_DIR = path.resolve(process.env.PPTX_SCRATCH_DIR || path.join("tmp", "slides", DECK_ID));
const PREVIEW_DIR = path.join(SCRATCH_DIR, "preview");
const VERIFICATION_DIR = path.join(SCRATCH_DIR, "verification");
const INSPECT_PATH = path.join(SCRATCH_DIR, "inspect.ndjson");
const MAX_RENDER_VERIFY_LOOPS = 3;

const INK = "#17324D";
const GRAPHITE = "#32495D";
const MUTED = "#5F6F7D";
const PAPER = "#F6F1E8";
const PAPER_96 = "#FFFDF8F2";
const WHITE = "#FFFFFF";
const ACCENT = "#E98C2E";
const ACCENT_DARK = "#AA5B0F";
const GOLD = "#F0C04A";
const CORAL = "#D95C4F";
const TEAL = "#2F9E8F";
const PALE_TEAL = "#DDF4F0";
const PALE_ORANGE = "#FFF0DC";
const DEEP_NAVY = "#102234";
const TRANSPARENT = "#00000000";

const TITLE_FACE = "Poppins";
const BODY_FACE = "Lato";
const MONO_FACE = "Aptos Mono";

const DEPLOYMENT_DIAGRAM = "D:\\02_Work\\06_DashCam\\01_picture\\deloyment diagram.png";
const FINAL_PPTX_NAME = "DC_MCU_MPU_sinh_vien.pptx";

const FALLBACK_PLATE_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";

const SOURCES = {
  main_c: "03_Developer/01_Workspace/DC_MCU_MPU/Core/Src/main.c",
  ioc: "03_Developer/01_Workspace/DC_MCU_MPU/DC_MCU_MPU.ioc",
  msp_c: "03_Developer/01_Workspace/DC_MCU_MPU/Core/Src/stm32f4xx_hal_msp.c",
  architecture: "03_Developer/02_SystemOperation/Architecture.txt",
  diagram: "01_picture/deloyment diagram.png",
};

const SLIDES = [
  {
    kicker: "PROJECT OVERVIEW",
    title: "DC_MCU_MPU",
    subtitle: "Project bring-up firmware de STM32 doc cam bien MPU6050 qua I2C va in du lieu qua UART.",
    notes: "Cover slide. Nhan manh day la mot project nho de kiem chung sensor path, khong phai toan bo firmware dashcam.",
    sources: ["main_c", "ioc"],
  },
  {
    kicker: "SYSTEM CONTEXT",
    title: "Project nay nam o dau trong he dashcam?",
    subtitle: "Trong he thong lon hon, MCU la cau noi giua sensor va logic giam sat; hom nay ta zoom vao nhanh doc IMU.",
    notes: "Dung so do he thong de dat context, sau do noi ro bai nay chi tap trung vao project DC_MCU_MPU.",
    sources: ["architecture", "diagram"],
  },
  {
    kicker: "GOAL",
    title: "Muc tieu ky thuat cua DC_MCU_MPU",
    subtitle: "Project nay tra loi cau hoi: board da doc duoc cam bien chua, va co quan sat duoc du lieu dung qua serial khong?",
    notes: "Nhan manh 4 muc tieu: bring-up board, giao tiep I2C, doc burst data, va log UART.",
    sources: ["main_c", "ioc"],
  },
  {
    kicker: "HARDWARE",
    title: "Phan cung va chan ket noi",
    subtitle: "Board NUCLEO-F401RE dung STM32F401RETx ket noi MPU6050 bang I2C1 va debug bang USART2.",
    notes: "Cho sinh vien thay duoc map chan cu the va cac thong so co ban cua board.",
    sources: ["ioc", "msp_c"],
  },
  {
    kicker: "CODE MAP",
    title: "Kien truc code trong main.c",
    subtitle: "Code hien tai gon, de doc: init he thong, init sensor, roi lap doc va in du lieu.",
    notes: "Nhac ten cac ham chinh: MPU6050_Init, MPU6050_ReadAll, MPU6050_PrintUART.",
    sources: ["main_c"],
  },
  {
    kicker: "INIT FLOW",
    title: "Luong khoi tao cam bien",
    subtitle: "Ban chat cua khoi tao la kiem tra danh tinh chip, danh thuc chip, roi ghi cac thanh ghi cau hinh can thiet.",
    notes: "Dac biet nhan vao WHO_AM_I = 0x68, PWR_MGMT_1 = 0x01, SMPLRT_DIV = 0x07, REG_CONFIG = 0x03.",
    sources: ["main_c"],
  },
  {
    kicker: "DATA FLOW",
    title: "Luong doc va xu ly du lieu",
    subtitle: "Project doc mot block 14 byte, ghep thanh so 16-bit co dau, doi sang don vi vat ly, roi luu vao mpu_data.",
    notes: "Neu co thoi gian, giai thich vi sao byte cao doc truoc, va vi sao phai doi raw sang g / deg/s / degC.",
    sources: ["main_c"],
  },
  {
    kicker: "OBSERVATION",
    title: "Sinh vien se thay gi khi chay?",
    subtitle: "Du lieu se xuat ra serial monitor duoi dang fixed-point, de quan sat truc tiep gia toc, gyro va nhiet do.",
    notes: "Nho noi them day la vi du output, gia tri thuc se thay doi theo huong dat board va chuyen dong.",
    sources: ["main_c"],
  },
  {
    kicker: "LIMITS",
    title: "Gioi han hien tai cua project",
    subtitle: "Project nay dang dung o muc bring-up, nghia la doc duoc sensor va nhin thay du lieu, chu chua phai firmware san pham.",
    notes: "Slide nay can tach bach giua proof-of-readout va production firmware.",
    sources: ["main_c", "architecture"],
  },
  {
    kicker: "NEXT STEPS",
    title: "Buoc tiep theo va bai hoc rut ra",
    subtitle: "Sau khi bring-up on, buoc tiep theo la calibration, event logic, dong goi du lieu, va tich hop vao he dashcam lon hon.",
    notes: "Ket lai bang 3 bai hoc: chia nho bai toan, kiem chung phan cung truoc, va luon tao duong quan sat bang UART.",
    sources: ["main_c", "architecture"],
  },
];

const inspectRecords = [];

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readImageBlob(imagePath) {
  const bytes = await fs.readFile(imagePath);
  if (!bytes.byteLength) {
    throw new Error(`Image file is empty: ${imagePath}`);
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

async function normalizeImageConfig(config) {
  if (!config.path) {
    return config;
  }
  const { path: imagePath, ...rest } = config;
  return {
    ...rest,
    blob: await readImageBlob(imagePath),
  };
}

async function ensureDirs() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const obsoleteFinalArtifacts = [
    "preview",
    "verification",
    "inspect.ndjson",
    ["presentation", "proto.json"].join("_"),
    ["quality", "report.json"].join("_"),
  ];
  for (const obsolete of obsoleteFinalArtifacts) {
    await fs.rm(path.join(OUT_DIR, obsolete), { recursive: true, force: true });
  }
  await fs.mkdir(SCRATCH_DIR, { recursive: true });
  await fs.mkdir(PREVIEW_DIR, { recursive: true });
  await fs.mkdir(VERIFICATION_DIR, { recursive: true });
}

function lineConfig(fill = TRANSPARENT, width = 0) {
  return { style: "solid", fill, width };
}

function recordShape(slideNo, shape, role, shapeType, x, y, w, h) {
  if (!slideNo) return;
  inspectRecords.push({
    kind: "shape",
    slide: slideNo,
    id: shape?.id || `slide-${slideNo}-${role}-${inspectRecords.length + 1}`,
    role,
    shapeType,
    bbox: [x, y, w, h],
  });
}

function addShape(slide, geometry, x, y, w, h, fill = TRANSPARENT, line = TRANSPARENT, lineWidth = 0, meta = {}) {
  const shape = slide.shapes.add({
    geometry,
    position: { left: x, top: y, width: w, height: h },
    fill,
    line: lineConfig(line, lineWidth),
  });
  recordShape(meta.slideNo, shape, meta.role || geometry, geometry, x, y, w, h);
  return shape;
}

function normalizeText(text) {
  if (Array.isArray(text)) {
    return text.map((item) => String(item ?? "")).join("\n");
  }
  return String(text ?? "");
}

function textLineCount(text) {
  const value = normalizeText(text);
  if (!value.trim()) {
    return 0;
  }
  return Math.max(1, value.split(/\n/).length);
}

function requiredTextHeight(text, fontSize, lineHeight = 1.18, minHeight = 8) {
  const lines = textLineCount(text);
  if (lines === 0) {
    return minHeight;
  }
  if (lines === 1) {
    return Math.max(minHeight, fontSize * 1.05);
  }
  return Math.max(minHeight, lines * fontSize * lineHeight);
}

function assertTextFits(text, boxHeight, fontSize, role = "text") {
  const required = requiredTextHeight(text, fontSize);
  const tolerance = Math.max(2, fontSize * 0.08);
  if (normalizeText(text).trim() && boxHeight + tolerance < required) {
    throw new Error(
      `${role} text box is too short: height=${boxHeight.toFixed(1)}, required>=${required.toFixed(1)}, ` +
        `lines=${textLineCount(text)}, fontSize=${fontSize}, text=${JSON.stringify(normalizeText(text).slice(0, 90))}`,
    );
  }
}

function wrapText(text, widthChars) {
  const words = normalizeText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > widthChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.join("\n");
}

function recordText(slideNo, shape, role, text, x, y, w, h) {
  const value = normalizeText(text);
  inspectRecords.push({
    kind: "textbox",
    slide: slideNo,
    id: shape?.id || `slide-${slideNo}-${role}-${inspectRecords.length + 1}`,
    role,
    text: value,
    textPreview: value.replace(/\n/g, " | ").slice(0, 180),
    textChars: value.length,
    textLines: textLineCount(value),
    bbox: [x, y, w, h],
  });
}

function recordImage(slideNo, image, role, imagePath, x, y, w, h) {
  inspectRecords.push({
    kind: "image",
    slide: slideNo,
    id: image?.id || `slide-${slideNo}-${role}-${inspectRecords.length + 1}`,
    role,
    path: imagePath,
    bbox: [x, y, w, h],
  });
}

function applyTextStyle(box, text, size, color, bold, face, align, valign, autoFit, listStyle) {
  box.text = text;
  box.text.fontSize = size;
  box.text.color = color;
  box.text.bold = Boolean(bold);
  box.text.alignment = align;
  box.text.verticalAlignment = valign;
  box.text.typeface = face;
  box.text.insets = { left: 0, right: 0, top: 0, bottom: 0 };
  if (autoFit) {
    box.text.autoFit = autoFit;
  }
  if (listStyle) {
    box.text.style = "list";
  }
}

function addText(
  slide,
  slideNo,
  text,
  x,
  y,
  w,
  h,
  {
    size = 22,
    color = INK,
    bold = false,
    face = BODY_FACE,
    align = "left",
    valign = "top",
    fill = TRANSPARENT,
    line = TRANSPARENT,
    lineWidth = 0,
    autoFit = null,
    listStyle = false,
    checkFit = true,
    role = "text",
  } = {},
) {
  if (!checkFit && textLineCount(text) > 1) {
    throw new Error("checkFit=false is only allowed for single-line headers, footers, and captions.");
  }
  if (checkFit) {
    assertTextFits(text, h, size, role);
  }
  const box = addShape(slide, "rect", x, y, w, h, fill, line, lineWidth);
  applyTextStyle(box, text, size, color, bold, face, align, valign, autoFit, listStyle);
  recordText(slideNo, box, role, text, x, y, w, h);
  return box;
}

async function addImage(slide, slideNo, config, position, role, sourcePath = null) {
  const image = slide.images.add(await normalizeImageConfig(config));
  image.position = position;
  recordImage(slideNo, image, role, sourcePath || config.path || config.uri || "inline-data-url", position.left, position.top, position.width, position.height);
  return image;
}

async function addPlate(slide, slideNo, opacityPanel = false) {
  slide.background.fill = PAPER;
  const platePath = path.join(REF_DIR, `slide-${String(slideNo).padStart(2, "0")}.png`);
  if (await pathExists(platePath)) {
    await addImage(
      slide,
      slideNo,
      { path: platePath, fit: "cover", alt: `Text-free art-direction plate for slide ${slideNo}` },
      { left: 0, top: 0, width: W, height: H },
      "art plate",
      platePath,
    );
  } else {
    await addImage(
      slide,
      slideNo,
      { dataUrl: FALLBACK_PLATE_DATA_URL, fit: "cover", alt: `Fallback blank art plate for slide ${slideNo}` },
      { left: 0, top: 0, width: W, height: H },
      "fallback art plate",
      "fallback-data-url",
    );
  }
  if (opacityPanel) {
    addShape(slide, "rect", 0, 0, W, H, "#FFFFFFB8", TRANSPARENT, 0, { slideNo, role: "plate readability overlay" });
  }
}

function addHeader(slide, slideNo, kicker, idx, total) {
  addText(slide, slideNo, String(kicker || "").toUpperCase(), 64, 34, 430, 24, {
    size: 13,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    checkFit: false,
    role: "header",
  });
  addText(slide, slideNo, `${String(idx).padStart(2, "0")} / ${String(total).padStart(2, "0")}`, 1114, 34, 104, 24, {
    size: 13,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    align: "right",
    checkFit: false,
    role: "header",
  });
  addShape(slide, "rect", 64, 64, 1152, 2, INK, TRANSPARENT, 0, { slideNo, role: "header rule" });
  addShape(slide, "ellipse", 57, 57, 16, 16, ACCENT, INK, 2, { slideNo, role: "header marker" });
}

function addTitleBlock(slide, slideNo, title, subtitle = null, x = 64, y = 86, w = 780, dark = false) {
  const titleColor = dark ? PAPER : INK;
  const bodyColor = dark ? PAPER : GRAPHITE;
  addText(slide, slideNo, title, x, y, w, 142, {
    size: 40,
    color: titleColor,
    bold: true,
    face: TITLE_FACE,
    role: "title",
  });
  if (subtitle) {
    addText(slide, slideNo, subtitle, x + 2, y + 148, Math.min(w, 720), 70, {
      size: 19,
      color: bodyColor,
      face: BODY_FACE,
      role: "subtitle",
    });
  }
}

function addIconBadge(slide, slideNo, x, y, accent = ACCENT, kind = "signal") {
  addShape(slide, "ellipse", x, y, 54, 54, PAPER_96, INK, 1.2, { slideNo, role: "icon badge" });
  if (kind === "flow") {
    addShape(slide, "ellipse", x + 13, y + 18, 10, 10, accent, INK, 1, { slideNo, role: "icon glyph" });
    addShape(slide, "ellipse", x + 31, y + 27, 10, 10, accent, INK, 1, { slideNo, role: "icon glyph" });
    addShape(slide, "rect", x + 22, y + 25, 19, 3, INK, TRANSPARENT, 0, { slideNo, role: "icon glyph" });
  } else if (kind === "layers") {
    addShape(slide, "roundRect", x + 13, y + 15, 26, 13, accent, INK, 1, { slideNo, role: "icon glyph" });
    addShape(slide, "roundRect", x + 18, y + 24, 26, 13, GOLD, INK, 1, { slideNo, role: "icon glyph" });
    addShape(slide, "roundRect", x + 23, y + 33, 20, 10, CORAL, INK, 1, { slideNo, role: "icon glyph" });
  } else {
    addShape(slide, "rect", x + 16, y + 29, 6, 12, accent, TRANSPARENT, 0, { slideNo, role: "icon glyph" });
    addShape(slide, "rect", x + 25, y + 21, 6, 20, accent, TRANSPARENT, 0, { slideNo, role: "icon glyph" });
    addShape(slide, "rect", x + 34, y + 14, 6, 27, accent, TRANSPARENT, 0, { slideNo, role: "icon glyph" });
  }
}

function addCard(slide, slideNo, x, y, w, h, label, body, { accent = ACCENT, fill = PAPER_96, line = INK, iconKind = "signal" } = {}) {
  if (h < 100) {
    throw new Error(`Card is too short for editable pro-deck copy: height=${h.toFixed(1)}, minimum=100.`);
  }
  const compact = h < 180;
  addShape(slide, "roundRect", x, y, w, h, fill, line, 1.2, { slideNo, role: `card panel: ${label}` });
  addShape(slide, "rect", x, y, 8, h, accent, TRANSPARENT, 0, { slideNo, role: `card accent: ${label}` });
  if (compact) {
    addShape(slide, "ellipse", x + 24, y + 20, 12, 12, accent, TRANSPARENT, 0, { slideNo, role: `card compact marker: ${label}` });
  } else {
    addIconBadge(slide, slideNo, x + 22, y + 24, accent, iconKind);
  }
  addText(slide, slideNo, label, compact ? x + 48 : x + 88, compact ? y + 16 : y + 22, compact ? w - 70 : w - 108, compact ? 24 : 28, {
    size: compact ? 16 : 15,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    role: "card label",
  });
  const wrapped = wrapText(body, Math.max(28, Math.floor(w / 13)));
  const bodyY = compact ? y + 46 : y + 86;
  const bodyH = h - (bodyY - y) - (compact ? 18 : 22);
  if (bodyH < (compact ? 32 : 54)) {
    throw new Error(`Card body area is too short: height=${bodyH.toFixed(1)}, cardHeight=${h.toFixed(1)}, label=${JSON.stringify(label)}.`);
  }
  addText(slide, slideNo, wrapped, x + 24, bodyY, w - 48, bodyH, {
    size: compact ? 15 : 17,
    color: INK,
    face: BODY_FACE,
    role: `card body: ${label}`,
  });
}

function addMetricCard(slide, slideNo, x, y, w, h, metric, label, note = null, accent = ACCENT) {
  if (h < 68) {
    throw new Error(`Metric card is too short for editable pro-deck copy: height=${h.toFixed(1)}, minimum=68.`);
  }
  const compact = h < 132;
  addShape(slide, "roundRect", x, y, w, h, PAPER_96, INK, 1.2, { slideNo, role: `metric panel: ${label}` });
  addShape(slide, "rect", x, y, w, 7, accent, TRANSPARENT, 0, { slideNo, role: `metric accent: ${label}` });
  addText(slide, slideNo, metric, x + 18, compact ? y + 16 : y + 24, w - 36, compact ? 34 : 54, {
    size: compact ? 24 : 34,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "metric value",
  });
  addText(slide, slideNo, label, x + 18, compact ? y + 44 : y + 82, w - 36, compact ? 24 : 38, {
    size: compact ? 12 : 16,
    color: GRAPHITE,
    face: BODY_FACE,
    align: compact ? "center" : "left",
    role: "metric label",
  });
  if (note && !compact) {
    addText(slide, slideNo, note, x + 24, y + h - 42, w - 48, 22, {
      size: 10,
      color: MUTED,
      face: BODY_FACE,
      role: "metric note",
    });
  }
}

function addNotes(slide, body, sourceKeys) {
  const sourceLines = (sourceKeys || []).map((key) => `- ${SOURCES[key] || key}`).join("\n");
  slide.speakerNotes.setText(`${body || ""}\n\n[Sources]\n${sourceLines}`);
}

function addFooterLabel(slide, slideNo, text) {
  addText(slide, slideNo, text, 64, 680, 1140, 18, {
    size: 10,
    color: MUTED,
    face: BODY_FACE,
    checkFit: false,
    role: "footer",
  });
}

function addPill(slide, slideNo, text, x, y, w, h, { fill = PALE_ORANGE, color = ACCENT_DARK } = {}) {
  addShape(slide, "roundRect", x, y, w, h, fill, TRANSPARENT, 0, { slideNo, role: `pill ${text}` });
  addText(slide, slideNo, text, x + 14, y + 8, w - 28, h - 16, {
    size: 13,
    color,
    bold: true,
    face: MONO_FACE,
    align: "center",
    valign: "middle",
    role: `pill text ${text}`,
  });
}

function addCanvas(slide, slideNo) {
  addShape(slide, "rect", 0, 0, W, H, PAPER, TRANSPARENT, 0, { slideNo, role: "canvas" });
  addShape(slide, "rect", 0, 0, W, 106, "#FFF5E7", TRANSPARENT, 0, { slideNo, role: "top band" });
  addShape(slide, "rect", 1010, 0, 270, H, "#FFF6EA", TRANSPARENT, 0, { slideNo, role: "side band" });
  addShape(slide, "ellipse", 1070, -80, 260, 260, "#FFE2BF", TRANSPARENT, 0, { slideNo, role: "decor circle" });
  addShape(slide, "ellipse", -80, 580, 210, 210, "#E8F8F4", TRANSPARENT, 0, { slideNo, role: "decor circle" });
  addHeader(slide, slideNo, SLIDES[slideNo - 1].kicker, slideNo, SLIDES.length);
}

function addBulletList(slide, slideNo, items, x, y, w, { size = 18, gap = 10, accent = ACCENT } = {}) {
  let cursorY = y;
  for (const item of items) {
    const wrapped = wrapText(item, Math.max(26, Math.floor((w - 28) / 10)));
    const boxH = requiredTextHeight(wrapped, size, 1.22, size + 8) + 8;
    addShape(slide, "ellipse", x, cursorY + 7, 10, 10, accent, TRANSPARENT, 0, { slideNo, role: "bullet" });
    addText(slide, slideNo, wrapped, x + 22, cursorY, w - 22, boxH, {
      size,
      color: GRAPHITE,
      face: BODY_FACE,
      role: "bullet text",
    });
    cursorY += boxH + gap;
  }
  return cursorY;
}

function addFlowArrow(slide, slideNo, x, y, w = 44, h = 24, fill = ACCENT) {
  addShape(slide, "rightArrow", x, y, w, h, fill, TRANSPARENT, 0, { slideNo, role: "flow arrow" });
}

function addProcessBox(slide, slideNo, x, y, w, h, title, body, { fill = WHITE, accent = ACCENT } = {}) {
  const compact = h < 120;
  addShape(slide, "roundRect", x, y, w, h, fill, INK, 1.2, { slideNo, role: `process ${title}` });
  addShape(slide, "rect", x, y, w, 8, accent, TRANSPARENT, 0, { slideNo, role: `process accent ${title}` });
  addText(slide, slideNo, title, x + 18, compact ? y + 14 : y + 18, w - 36, compact ? 22 : 40, {
    size: compact ? 17 : 20,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: `process title ${title}`,
  });
  addText(slide, slideNo, wrapText(body, Math.max(18, Math.floor((w - 32) / 10))), x + 18, compact ? y + 34 : y + 64, w - 36, compact ? h - 44 : h - 82, {
    size: compact ? 12 : 15,
    color: GRAPHITE,
    face: BODY_FACE,
    role: `process body ${title}`,
  });
}

function addTerminalPanel(slide, slideNo, x, y, w, h, text) {
  addShape(slide, "roundRect", x, y, w, h, "#13212F", TRANSPARENT, 0, { slideNo, role: "terminal panel" });
  addShape(slide, "ellipse", x + 22, y + 16, 10, 10, CORAL, TRANSPARENT, 0, { slideNo, role: "terminal light" });
  addShape(slide, "ellipse", x + 40, y + 16, 10, 10, GOLD, TRANSPARENT, 0, { slideNo, role: "terminal light" });
  addShape(slide, "ellipse", x + 58, y + 16, 10, 10, TEAL, TRANSPARENT, 0, { slideNo, role: "terminal light" });
  addText(slide, slideNo, text, x + 26, y + 42, w - 52, h - 60, {
    size: 18,
    color: "#B7FFCF",
    face: MONO_FACE,
    role: "terminal text",
  });
}

async function slide01Title(presentation) {
  const slideNo = 1;
  const data = SLIDES[0];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addShape(slide, "rect", 0, 0, W, H, PAPER, TRANSPARENT, 0, { slideNo, role: "cover base" });
  addShape(slide, "ellipse", 945, -90, 340, 340, "#FFE2BF", TRANSPARENT, 0, { slideNo, role: "cover decor" });
  addShape(slide, "ellipse", -90, 550, 260, 260, "#DDF4F0", TRANSPARENT, 0, { slideNo, role: "cover decor" });
  addText(slide, slideNo, data.kicker, 74, 54, 260, 26, {
    size: 13,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    role: "cover kicker",
  });
  addText(slide, slideNo, "01 / 10", 1120, 54, 80, 24, {
    size: 13,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    align: "right",
    role: "cover page",
  });
  addShape(slide, "rect", 72, 92, 8, 470, ACCENT, TRANSPARENT, 0, { slideNo, role: "cover rule" });
  addText(slide, slideNo, data.title, 102, 118, 560, 92, {
    size: 54,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "cover title",
  });
  addText(slide, slideNo, "STM32 bring-up de doc MPU6050", 104, 214, 540, 42, {
    size: 25,
    color: GRAPHITE,
    face: BODY_FACE,
    role: "cover subtitle line",
  });
  addText(slide, slideNo, data.subtitle, 104, 278, 520, 104, {
    size: 20,
    color: GRAPHITE,
    face: BODY_FACE,
    role: "cover subtitle",
  });
  addPill(slide, slideNo, "NUCLEO-F401RE", 104, 420, 200, 38);
  addPill(slide, slideNo, "I2C1 + UART2", 316, 420, 184, 38, { fill: PALE_TEAL, color: TEAL });
  addPill(slide, slideNo, "MPU6050", 512, 420, 138, 38);
  addShape(slide, "roundRect", 742, 122, 448, 450, "#FFF9F0", INK, 1.2, { slideNo, role: "hero panel" });
  addText(slide, slideNo, "Project hien dang chung minh:", 780, 150, 360, 30, {
    size: 16,
    color: ACCENT_DARK,
    bold: true,
    face: MONO_FACE,
    role: "hero kicker",
  });
  addShape(slide, "roundRect", 800, 206, 292, 86, PALE_ORANGE, INK, 1.2, { slideNo, role: "hero block" });
  addText(slide, slideNo, "STM32F401RETx", 826, 228, 240, 30, {
    size: 24,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "hero block title",
  });
  addText(slide, slideNo, "main.c + HAL + peripheral init", 826, 258, 240, 24, {
    size: 14,
    color: GRAPHITE,
    face: BODY_FACE,
    role: "hero block body",
  });
  addShape(slide, "roundRect", 882, 338, 220, 74, PALE_TEAL, INK, 1.2, { slideNo, role: "hero sensor" });
  addText(slide, slideNo, "MPU6050", 934, 358, 118, 28, {
    size: 24,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    align: "center",
    role: "hero sensor title",
  });
  addFlowArrow(slide, slideNo, 896, 292, 92, 28, ACCENT);
  addText(slide, slideNo, "I2C1", 920, 296, 52, 18, {
    size: 12,
    color: WHITE,
    bold: true,
    face: MONO_FACE,
    align: "center",
    role: "hero i2c",
  });
  addFlowArrow(slide, slideNo, 898, 430, 128, 28, TEAL);
  addText(slide, slideNo, "UART2", 932, 434, 60, 18, {
    size: 12,
    color: WHITE,
    bold: true,
    face: MONO_FACE,
    align: "center",
    role: "hero uart",
  });
  addShape(slide, "roundRect", 826, 482, 300, 56, WHITE, INK, 1.1, { slideNo, role: "hero output" });
  addText(slide, slideNo, "AX AY AZ | GX GY GZ | T", 848, 500, 256, 20, {
    size: 15,
    color: GRAPHITE,
    face: MONO_FACE,
    align: "center",
    role: "hero output text",
  });
  addFooterLabel(slide, slideNo, "Muc tieu buoi hoc: hieu project dang lam gi, code chay the nao, va mo rong ra sao.");
  addNotes(slide, data.notes, data.sources);
}

async function slide02SystemContext(presentation) {
  const slideNo = 2;
  const data = SLIDES[1];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 620);
  addBulletList(slide, slideNo, [
    "He dashcam lon hon gom SoC xu ly ung dung, MCU xu ly nhanh sensor va supervision.",
    "Theo architecture file, MCU se doc IMU va giao tiep tiep voi SoC o cac workspace khac.",
    "Project DC_MCU_MPU la mot bai tach rieng de chung minh nhanh doc IMU da hoat dong.",
  ], 82, 266, 430, { size: 19, gap: 12 });
  addPill(slide, slideNo, "Zoom hom nay: MCU + MPU6050", 82, 470, 264, 36, { fill: PALE_TEAL, color: TEAL });
  addShape(slide, "roundRect", 556, 122, 644, 478, WHITE, INK, 1.2, { slideNo, role: "diagram panel" });
  await addImage(
    slide,
    slideNo,
    { path: DEPLOYMENT_DIAGRAM, fit: "contain", alt: "Dashcam deployment diagram" },
    { left: 580, top: 148, width: 596, height: 426 },
    "deployment diagram",
    DEPLOYMENT_DIAGRAM,
  );
  addShape(slide, "roundRect", 80, 548, 442, 86, PALE_ORANGE, INK, 1.1, { slideNo, role: "context takeaway" });
  addText(slide, slideNo, "Takeaway: slide nay chi dat boi canh. Tu slide sau tro di, ta se nhin sat vao project DC_MCU_MPU.", 104, 574, 396, 40, {
    size: 18,
    color: INK,
    face: BODY_FACE,
    role: "context takeaway text",
  });
  addFooterLabel(slide, slideNo, "Context duoc lay tu Architecture.txt va deployment diagram co san trong repo.");
  addNotes(slide, data.notes, data.sources);
}

async function slide03Goals(presentation) {
  const slideNo = 3;
  const data = SLIDES[2];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 640);
  addCard(slide, slideNo, 82, 274, 258, 162, "Board len nguon", "HAL va clock duoc init thanh cong, sau do moi vao luong cam bien.", { accent: ACCENT, fill: WHITE, iconKind: "layers" });
  addCard(slide, slideNo, 362, 274, 258, 162, "Gap dung chip", "Doc WHO_AM_I va kiem tra gia tri phai bang 0x68 truoc khi cau hinh tiep.", { accent: TEAL, fill: WHITE, iconKind: "signal" });
  addCard(slide, slideNo, 82, 454, 258, 162, "Doc duoc 14 byte", "Lay burst read tu 0x3B roi tach accel, temp, gyro thanh tung kenh.", { accent: CORAL, fill: WHITE, iconKind: "flow" });
  addCard(slide, slideNo, 362, 454, 258, 162, "Thay output tren serial", "In AX AY AZ | GX GY GZ | T qua UART2 de xac nhan he thong song.", { accent: GOLD, fill: WHITE, iconKind: "layers" });
  addMetricCard(slide, slideNo, 700, 286, 190, 152, "0x68", "WHO_AM_I dung", "Buoc xac thuc chip", TEAL);
  addMetricCard(slide, slideNo, 914, 286, 190, 152, "14 byte", "Mot lan burst read", "Accel + Temp + Gyro", ACCENT);
  addMetricCard(slide, slideNo, 700, 468, 190, 152, "125 Hz", "Toc do mau muc tieu", "SMPLRT_DIV = 0x07", CORAL);
  addMetricCard(slide, slideNo, 914, 468, 190, 152, "8 ms", "Do tre giua 2 lan doc", "HAL_Delay(8)", GOLD);
  addFooterLabel(slide, slideNo, "Tinh than cua slide nay: project dung de kiem chung sensor path, khong phai viet ngay firmware lon.");
  addNotes(slide, data.notes, data.sources);
}

async function slide04Hardware(presentation) {
  const slideNo = 4;
  const data = SLIDES[3];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 690);
  addShape(slide, "roundRect", 76, 252, 560, 304, WHITE, INK, 1.2, { slideNo, role: "hardware panel" });
  addShape(slide, "roundRect", 118, 324, 270, 138, PALE_ORANGE, INK, 1.2, { slideNo, role: "nucleo box" });
  addText(slide, slideNo, "NUCLEO-F401RE", 144, 348, 220, 28, {
    size: 28,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    align: "center",
    role: "nucleo label",
  });
  addText(slide, slideNo, "STM32F401RETx", 164, 382, 180, 22, {
    size: 18,
    color: GRAPHITE,
    face: BODY_FACE,
    align: "center",
    role: "mcu label",
  });
  addShape(slide, "roundRect", 436, 350, 150, 86, PALE_TEAL, INK, 1.2, { slideNo, role: "sensor box" });
  addText(slide, slideNo, "MPU6050", 456, 378, 110, 24, {
    size: 22,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    align: "center",
    role: "sensor label",
  });
  addFlowArrow(slide, slideNo, 392, 372, 52, 24, ACCENT);
  addText(slide, slideNo, "PB8 / PB9", 388, 400, 70, 18, {
    size: 11,
    color: GRAPHITE,
    face: MONO_FACE,
    align: "center",
    role: "i2c pins",
  });
  addShape(slide, "rect", 230, 462, 10, 68, TEAL, TRANSPARENT, 0, { slideNo, role: "uart line" });
  addText(slide, slideNo, "PA2 / PA3 -> USART2", 118, 500, 236, 24, {
    size: 16,
    color: GRAPHITE,
    face: MONO_FACE,
    align: "center",
    role: "uart pins",
  });
  addShape(slide, "roundRect", 686, 248, 520, 312, WHITE, INK, 1.2, { slideNo, role: "pin map panel" });
  addText(slide, slideNo, "Pin map quan trong", 714, 276, 260, 26, {
    size: 24,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "pin map title",
  });
  addBulletList(slide, slideNo, [
    "PB8 = I2C1_SCL, PB9 = I2C1_SDA",
    "PA2 = USART2_TX, PA3 = USART2_RX",
    "PA5 = LD2 de debug bang LED",
    "RCC SYSCLK = 84 MHz",
    "GPIO I2C dang dung AF open-drain, NOPULL",
  ], 716, 320, 440, { size: 18, gap: 12, accent: TEAL });
  addMetricCard(slide, slideNo, 88, 580, 156, 72, "84 MHz", "Clock he thong", null, ACCENT);
  addMetricCard(slide, slideNo, 266, 580, 156, 72, "100 kHz", "I2C1", null, TEAL);
  addMetricCard(slide, slideNo, 444, 580, 156, 72, "115200", "USART2", null, GOLD);
  addFooterLabel(slide, slideNo, "Thong tin chan, toc do I2C, baud rate, va board name duoc lay tu .ioc va hal_msp.");
  addNotes(slide, data.notes, data.sources);
}

async function slide05CodeMap(presentation) {
  const slideNo = 5;
  const data = SLIDES[4];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 700);
  addProcessBox(slide, slideNo, 76, 286, 304, 248, "main()", "HAL_Init, SystemClock_Config, GPIO, USART2, I2C1 duoc init truoc khi dung cam bien.", { fill: WHITE, accent: ACCENT });
  addProcessBox(slide, slideNo, 488, 286, 304, 248, "MPU6050_Init()", "Doc WHO_AM_I, wake chip, set sample rate, DLPF, accel range va gyro range.", { fill: WHITE, accent: TEAL });
  addProcessBox(slide, slideNo, 900, 286, 304, 248, "while(1)", "Lap doc sensor bang MPU6050_ReadAll, sau do in ket qua bang MPU6050_PrintUART.", { fill: WHITE, accent: CORAL });
  addFlowArrow(slide, slideNo, 392, 394, 66, 28, ACCENT);
  addFlowArrow(slide, slideNo, 804, 394, 66, 28, TEAL);
  addPill(slide, slideNo, "Khoi tao xong moi vao loop", 86, 560, 230, 34);
  addPill(slide, slideNo, "Code tap trung trong main.c", 512, 560, 234, 34, { fill: PALE_TEAL, color: TEAL });
  addPill(slide, slideNo, "De doc, de debug, de mo rong", 910, 560, 248, 34);
  addFooterLabel(slide, slideNo, "Day la ly do project hop cho sinh vien: luong chay ngan, de doc va thay ro tung buoc.");
  addNotes(slide, data.notes, data.sources);
}

async function slide06InitFlow(presentation) {
  const slideNo = 6;
  const data = SLIDES[5];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 760);
  const steps = [
    ["Delay", "Cho chip on dinh 100 ms sau power-on."],
    ["WHO_AM_I", "Doc register 0x75 de xac nhan chip."],
    ["0x68", "Neu khac 0x68 thi bao loi va dung."],
    ["Wake", "Ghi PWR_MGMT_1 = 0x01 de thoat sleep."],
    ["125 Hz", "SMPLRT_DIV = 0x07 de dat mau khoang 125 Hz."],
    ["DLPF", "REG_CONFIG = 0x03 de loc biet dong cao tan."],
    ["Full-scale", "Accel = +/-2g, Gyro = +/-250 dps."],
  ];
  let x = 64;
  for (let idx = 0; idx < steps.length; idx += 1) {
    const [title, body] = steps[idx];
    addProcessBox(slide, slideNo, x, 292, 152, 180, title, body, {
      fill: idx % 2 === 0 ? WHITE : "#FFF9F1",
      accent: idx % 3 === 0 ? ACCENT : idx % 3 === 1 ? TEAL : CORAL,
    });
    if (idx < steps.length - 1) {
      addFlowArrow(slide, slideNo, x + 158, 368, 32, 22, ACCENT);
    }
    x += 172;
  }
  addShape(slide, "roundRect", 88, 538, 1104, 88, "#FFF5E7", INK, 1.1, { slideNo, role: "init warning" });
  addText(slide, slideNo, "Nhanh ngoat trong luong init: neu I2C khong ACK hoac WHO_AM_I sai, code se in loi qua UART va vao Error_Handler.", 118, 566, 1050, 34, {
    size: 18,
    color: GRAPHITE,
    face: BODY_FACE,
    role: "init warning text",
  });
  addFooterLabel(slide, slideNo, "Slide nay chinh la datasheet-to-code: tu cac register trong MPU6050 ra cac dong HAL_I2C_Mem_Write.");
  addNotes(slide, data.notes, data.sources);
}

async function slide07DataFlow(presentation) {
  const slideNo = 7;
  const data = SLIDES[6];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 760);
  const pipeline = [
    ["Read 14 byte", "Bat dau tu 0x3B"],
    ["Ghep int16_t", "Byte cao truoc, byte thap sau"],
    ["Doi don vi", "g, deg/s, degC"],
    ["Cap nhat mpu_data", "Luu gia tri da quy doi"],
    ["In UART", "Fixed-point de de xem tren serial"],
  ];
  let x = 70;
  for (let idx = 0; idx < pipeline.length; idx += 1) {
    const [title, body] = pipeline[idx];
    addProcessBox(slide, slideNo, x, 286, 208, 154, title, body, { fill: WHITE, accent: idx % 2 === 0 ? TEAL : ACCENT });
    if (idx < pipeline.length - 1) {
      addFlowArrow(slide, slideNo, x + 214, 350, 38, 22, ACCENT);
    }
    x += 246;
  }
  addShape(slide, "roundRect", 74, 486, 706, 150, WHITE, INK, 1.2, { slideNo, role: "byte map panel" });
  addText(slide, slideNo, "Ban do 14 byte doc duoc", 102, 510, 240, 26, {
    size: 24,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "byte map title",
  });
  const labels = ["AX", "AY", "AZ", "TEMP", "GX", "GY", "GZ"];
  let bx = 102;
  for (const label of labels) {
    addShape(slide, "roundRect", bx, 556, 82, 46, label === "TEMP" ? PALE_ORANGE : PALE_TEAL, INK, 1, { slideNo, role: `byte ${label}` });
    addText(slide, slideNo, label, bx + 12, 568, 58, 18, {
      size: 16,
      color: INK,
      bold: true,
      face: MONO_FACE,
      align: "center",
      role: `byte label ${label}`,
    });
    bx += 92;
  }
  addText(slide, slideNo, "Moi nhan su dung 2 byte, tong cong 14 byte. Nhiet do duoc doi theo cong thuc raw / 340 + 36.53.", 102, 608, 636, 20, {
    size: 13,
    color: MUTED,
    face: BODY_FACE,
    role: "byte note",
  });
  addCard(slide, slideNo, 824, 484, 360, 154, "Vi sao print fixed-point?", "Voi newlib-nano, printf float thuong khong bat mac dinh. Project doi sang dang so nguyen de luon thay output tren UART.", { accent: CORAL, fill: WHITE, iconKind: "signal" });
  addFooterLabel(slide, slideNo, "Noi hay cua slide nay la sinh vien thay ro du lieu thuc khong tu tren troi roi xuong, ma di qua tung buoc xu ly.");
  addNotes(slide, data.notes, data.sources);
}

async function slide08Observation(presentation) {
  const slideNo = 8;
  const data = SLIDES[7];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 700);
  addTerminalPanel(
    slide,
    slideNo,
    74,
    252,
    648,
    338,
    [
      "AX:0.012 AY:-0.008 AZ:0.998 | GX:0.1 GY:-0.2 GZ:0.0 | T:36.7",
      "AX:0.015 AY:-0.005 AZ:1.001 | GX:0.3 GY:-0.1 GZ:0.0 | T:36.7",
      "AX:0.021 AY:0.002 AZ:0.995 | GX:0.5 GY:0.0 GZ:0.1 | T:36.8",
      "",
      "Du lieu thay doi theo cach dat board va chuyen dong.",
    ].join("\n"),
  );
  addCard(slide, slideNo, 764, 254, 394, 102, "AX AY AZ", "Gia toc tren 3 truc sau khi doi sang don vi g.", { accent: TEAL, fill: WHITE, iconKind: "layers" });
  addCard(slide, slideNo, 764, 370, 394, 102, "GX GY GZ", "Van toc goc tren 3 truc, don vi deg/s.", { accent: ACCENT, fill: WHITE, iconKind: "flow" });
  addCard(slide, slideNo, 764, 486, 394, 102, "T", "Nhiet do noi bo cua MPU6050, hien thi theo do C.", { accent: CORAL, fill: WHITE, iconKind: "signal" });
  addMetricCard(slide, slideNo, 74, 610, 160, 70, "8 ms", "Delay moi vong", null, ACCENT);
  addMetricCard(slide, slideNo, 252, 610, 160, 70, "125 Hz", "Toc do doc", null, TEAL);
  addMetricCard(slide, slideNo, 430, 610, 160, 70, "115200", "Baud rate", null, GOLD);
  addFooterLabel(slide, slideNo, "Day la output vi du. Muc tieu la sinh vien hieu y nghia tung truong, khong can nho tung con so.");
  addNotes(slide, data.notes, data.sources);
}

async function slide09Limits(presentation) {
  const slideNo = 9;
  const data = SLIDES[8];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 760);
  addShape(slide, "roundRect", 76, 234, 1124, 72, "#FFF0DC", INK, 1.1, { slideNo, role: "limit banner" });
  addText(slide, slideNo, "Bring-up duoc xem la thanh cong khi doc duoc sensor on dinh. San pham that thi can nhieu lop ky thuat hon nua.", 104, 258, 1070, 28, {
    size: 19,
    color: INK,
    face: BODY_FACE,
    role: "limit banner text",
  });
  const limitCards = [
    ["Blocking I2C/UART", "Moi giao tiep dang dung HAL blocking, de debug nhung chua toi uu."],
    ["Chua calibration", "Chua bu offset accel va gyro, nen du lieu moi chi hop muc quan sat co ban."],
    ["Chua filter", "Chua co complementary filter, orientation logic, hay event detection."],
    ["Chua FIFO / DMA / INT", "Chua tan dung co che interrupt, FIFO, DMA cua he thong."],
    ["Chua SPI sang SoC", "Project nay chua gui du lieu sang Linux SoC; phan do nam o workspace khac."],
    ["Chua product hardening", "Chua co retry, watchdog, logging, error recovery nhu firmware san pham."],
  ];
  let cardX = 76;
  let cardY = 332;
  for (let idx = 0; idx < limitCards.length; idx += 1) {
    const [label, body] = limitCards[idx];
    addCard(slide, slideNo, cardX, cardY, 352, 146, label, body, {
      accent: idx % 3 === 0 ? ACCENT : idx % 3 === 1 ? TEAL : CORAL,
      fill: WHITE,
      iconKind: idx % 3 === 0 ? "signal" : idx % 3 === 1 ? "layers" : "flow",
    });
    cardX += 374;
    if ((idx + 1) % 3 === 0) {
      cardX = 76;
      cardY += 166;
    }
  }
  addFooterLabel(slide, slideNo, "Gioi han khong phai la diem xau; no giup ta thay project dang dung o phase nao.");
  addNotes(slide, data.notes, data.sources);
}

async function slide10NextSteps(presentation) {
  const slideNo = 10;
  const data = SLIDES[9];
  const slide = presentation.slides.add();
  await addPlate(slide, slideNo);
  addCanvas(slide, slideNo);
  addTitleBlock(slide, slideNo, data.title, data.subtitle, 64, 92, 760);
  addShape(slide, "roundRect", 78, 246, 492, 376, WHITE, INK, 1.2, { slideNo, role: "roadmap panel" });
  addText(slide, slideNo, "Roadmap ky thuat", 106, 274, 240, 26, {
    size: 24,
    color: INK,
    bold: true,
    face: TITLE_FACE,
    role: "roadmap title",
  });
  const roadmap = [
    ["1. Calibration", "Bu offset cho accel va gyro."],
    ["2. Event logic", "Rut ra event tu du lieu IMU."],
    ["3. Dong goi du lieu", "Them timestamp va frame du lieu."],
    ["4. Tich hop he lon", "Noi voi SPI va he dashcam lon."],
  ];
  let ry = 318;
  for (let idx = 0; idx < roadmap.length; idx += 1) {
    const [title, body] = roadmap[idx];
    addProcessBox(slide, slideNo, 108, ry, 430, 62, title, body, { fill: idx % 2 === 0 ? PALE_ORANGE : PALE_TEAL, accent: idx % 2 === 0 ? ACCENT : TEAL });
    if (idx < roadmap.length - 1) {
      addShape(slide, "rect", 316, ry + 66, 6, 18, ACCENT, TRANSPARENT, 0, { slideNo, role: "roadmap connector" });
    }
    ry += 86;
  }
  addCard(slide, slideNo, 632, 252, 520, 114, "Bai hoc 1", "Nen tach bai toan lon thanh project nho de kiem chung tung nhanh phan cung.", { accent: ACCENT, fill: WHITE, iconKind: "layers" });
  addCard(slide, slideNo, 632, 384, 520, 114, "Bai hoc 2", "Can co duong quan sat ro rang: UART, LED, WHO_AM_I, va output de doc.", { accent: TEAL, fill: WHITE, iconKind: "signal" });
  addCard(slide, slideNo, 632, 516, 520, 114, "Bai hoc 3", "Bring-up on dinh se mo duong cho calibration va tich hop he lon.", { accent: CORAL, fill: WHITE, iconKind: "flow" });
  addFooterLabel(slide, slideNo, "Ket luan: DC_MCU_MPU la buoc nen rat tot de bat dau sensor firmware tren STM32.");
  addNotes(slide, data.notes, data.sources);
}

async function createDeck() {
  await ensureDirs();
  if (!SLIDES.length) {
    throw new Error("SLIDES must contain at least one slide.");
  }
  const presentation = Presentation.create({ slideSize: { width: W, height: H } });
  await slide01Title(presentation);
  await slide02SystemContext(presentation);
  await slide03Goals(presentation);
  await slide04Hardware(presentation);
  await slide05CodeMap(presentation);
  await slide06InitFlow(presentation);
  await slide07DataFlow(presentation);
  await slide08Observation(presentation);
  await slide09Limits(presentation);
  await slide10NextSteps(presentation);
  return presentation;
}

async function saveBlobToFile(blob, filePath) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  await fs.writeFile(filePath, bytes);
}

async function writeInspectArtifact(presentation) {
  inspectRecords.unshift({
    kind: "deck",
    id: DECK_ID,
    slideCount: presentation.slides.count,
    slideSize: { width: W, height: H },
  });
  presentation.slides.items.forEach((slide, index) => {
    inspectRecords.splice(index + 1, 0, {
      kind: "slide",
      slide: index + 1,
      id: slide?.id || `slide-${index + 1}`,
    });
  });
  const lines = inspectRecords.map((record) => JSON.stringify(record)).join("\n") + "\n";
  await fs.writeFile(INSPECT_PATH, lines, "utf8");
}

async function currentRenderLoopCount() {
  const logPath = path.join(VERIFICATION_DIR, "render_verify_loops.ndjson");
  if (!(await pathExists(logPath))) return 0;
  const previous = await fs.readFile(logPath, "utf8");
  return previous.split(/\r?\n/).filter((line) => line.trim()).length;
}

async function nextRenderLoopNumber() {
  return (await currentRenderLoopCount()) + 1;
}

async function appendRenderVerifyLoop(presentation, previewPaths, pptxPath) {
  const logPath = path.join(VERIFICATION_DIR, "render_verify_loops.ndjson");
  const priorCount = await currentRenderLoopCount();
  const record = {
    kind: "render_verify_loop",
    deckId: DECK_ID,
    loop: priorCount + 1,
    maxLoops: MAX_RENDER_VERIFY_LOOPS,
    capReached: priorCount + 1 >= MAX_RENDER_VERIFY_LOOPS,
    timestamp: new Date().toISOString(),
    slideCount: presentation.slides.count,
    previewCount: previewPaths.length,
    previewDir: PREVIEW_DIR,
    inspectPath: INSPECT_PATH,
    pptxPath,
  };
  await fs.appendFile(logPath, JSON.stringify(record) + "\n", "utf8");
  return record;
}

async function verifyRoundTrip(pptxPath) {
  const imported = await PresentationFile.importPptx(await FileBlob.load(pptxPath));
  if (imported.slides.count !== SLIDES.length) {
    throw new Error(`Round-trip import failed: expected ${SLIDES.length} slides but imported ${imported.slides.count}.`);
  }
}

async function verifyAndExport(presentation) {
  await ensureDirs();
  const nextLoop = await nextRenderLoopNumber();
  if (nextLoop > MAX_RENDER_VERIFY_LOOPS) {
    throw new Error(
      `Render/verify/fix loop cap reached: ${MAX_RENDER_VERIFY_LOOPS} total renders are allowed. ` +
        "Do not rerender; note any remaining visual issues in the final response.",
    );
  }
  await writeInspectArtifact(presentation);
  const previewPaths = [];
  for (let idx = 0; idx < presentation.slides.items.length; idx += 1) {
    const slide = presentation.slides.items[idx];
    const preview = await presentation.export({ slide, format: "png", scale: 1 });
    const previewPath = path.join(PREVIEW_DIR, `slide-${String(idx + 1).padStart(2, "0")}.png`);
    await saveBlobToFile(preview, previewPath);
    previewPaths.push(previewPath);
  }
  const pptxBlob = await PresentationFile.exportPptx(presentation);
  const pptxPath = path.join(OUT_DIR, FINAL_PPTX_NAME);
  await pptxBlob.save(pptxPath);
  await verifyRoundTrip(pptxPath);
  const loopRecord = await appendRenderVerifyLoop(presentation, previewPaths, pptxPath);
  return { pptxPath, loopRecord };
}

const presentation = await createDeck();
const result = await verifyAndExport(presentation);
console.log(result.pptxPath);
