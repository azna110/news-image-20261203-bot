// News image: front page summing up the world news of Thursday 3 December 2026.
// Drawn entirely in code with a 5x7 bitmap font and a hand-rolled PNG encoder.
// Node stdlib only. Deterministic: no clock, no randomness, no network.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ---------- canvas ----------
const W = 1024;
const H = 1024;
const img = new Uint8Array(W * H * 3);

type RGB = [number, number, number];

const PAPER: RGB = [246, 241, 229];
const INK: RGB = [26, 26, 26];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [96, 96, 96];
const RED: RGB = [179, 32, 44];
const GOLD: RGB = [201, 162, 39];

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  img[i] = c[0];
  img[i + 1] = c[1];
  img[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) setPixel(i, j, c);
  }
}

function outlineRect(x: number, y: number, w: number, h: number, c: RGB, t: number): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    fillRect(cx - dx, cy + dy, dx * 2 + 1, 1, c);
  }
}

function edgeX(y: number, x0: number, y0: number, x1: number, y1: number): number {
  if (y0 === y1) return x0;
  return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);
}

function fillTriangle(
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB
): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const edges: Array<[number, number, number, number]> = [
    [x0, y0, x1, y1],
    [x1, y1, x2, y2],
    [x2, y2, x0, y0],
  ];
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (const e of edges) {
      if (y >= Math.min(e[1], e[3]) && y <= Math.max(e[1], e[3])) {
        xs.push(edgeX(y, e[0], e[1], e[2], e[3]));
      }
    }
    if (xs.length >= 2) {
      const a = Math.round(Math.min(...xs));
      const b = Math.round(Math.max(...xs));
      fillRect(a, y, b - a + 1, 1, c);
    }
  }
}

// ---------- 5x7 bitmap font (rows are 5-bit numbers) ----------
const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  "0": [14, 17, 19, 21, 25, 17, 14],
  "1": [4, 12, 4, 4, 4, 4, 14],
  "2": [14, 17, 1, 2, 4, 8, 31],
  "3": [31, 2, 4, 2, 1, 17, 14],
  "4": [2, 6, 10, 18, 31, 2, 2],
  "5": [31, 16, 30, 1, 1, 17, 14],
  "6": [6, 8, 16, 30, 17, 17, 14],
  "7": [31, 1, 2, 4, 8, 8, 8],
  "8": [14, 17, 17, 14, 17, 17, 14],
  "9": [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 12, 12],
  ",": [0, 0, 0, 0, 12, 4, 8],
  "'": [4, 4, 8, 0, 0, 0, 0],
  "-": [0, 0, 0, 14, 0, 0, 0],
  ":": [0, 12, 12, 0, 12, 12, 0],
};

function drawChar(x: number, y: number, ch: string, scale: number, c: RGB): void {
  const rows = FONT[ch] ?? FONT[" "];
  for (let r = 0; r < 7; r++) {
    for (let col = 0; col < 5; col++) {
      if ((rows[r] >> (4 - col)) & 1) {
        fillRect(x + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB): void {
  for (let i = 0; i < text.length; i++) {
    drawChar(x + i * 6 * scale, y, text[i], scale, c);
  }
}

function drawTextCentered(y: number, text: string, scale: number, c: RGB): void {
  drawText(Math.floor((W - textWidth(text, scale)) / 2), y, text, scale, c);
}

function wrap(text: string, maxChars: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur === "") {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += " " + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------- pictograms (drawn inside a 96x96 box at bx,by) ----------
function burst(cx: number, cy: number, r1: number, r2: number, c: RGB): void {
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    const r = k % 2 === 0 ? r2 : r1;
    drawLine(cx, cy, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
  }
  fillCircle(cx, cy, r1, c);
}

function picTanker(bx: number, by: number): void {
  const sea: RGB = [43, 108, 176];
  const dark: RGB = [40, 40, 40];
  fillRect(bx, by + 70, 96, 26, sea);
  fillRect(bx + 8, by + 52, 80, 18, dark);
  fillRect(bx + 56, by + 38, 20, 14, [120, 120, 120]);
  fillRect(bx + 60, by + 30, 10, 10, RED);
  fillTriangle(bx + 56, by + 30, bx + 74, by + 30, bx + 65, by + 10, [255, 140, 0]);
  fillTriangle(bx + 60, by + 30, bx + 70, by + 30, bx + 65, by + 18, [255, 210, 0]);
  fillCircle(bx + 65, by + 6, 5, [150, 150, 150]);
  fillCircle(bx + 74, by + 2, 4, [170, 170, 170]);
  fillCircle(bx + 20, by + 80, 5, INK);
  drawLine(bx + 12, by + 80, bx + 28, by + 80, INK);
  drawLine(bx + 14, by + 74, bx + 26, by + 86, INK);
  drawLine(bx + 26, by + 74, bx + 14, by + 86, INK);
  fillRect(bx, by + 88, 96, 3, [120, 190, 220]);
}

function picMall(bx: number, by: number): void {
  const wall: RGB = [150, 120, 80];
  fillRect(bx + 16, by + 44, 64, 46, wall);
  fillRect(bx + 12, by + 40, 72, 6, INK);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      fillRect(bx + 22 + c * 15, by + 52 + r * 16, 9, 10, [30, 40, 60]);
    }
  }
  burst(bx + 48, by + 24, 8, 22, [255, 170, 0]);
  burst(bx + 48, by + 24, 4, 12, [255, 220, 0]);
  fillRect(bx + 8, by + 90, 80, 4, [120, 120, 120]);
  drawLine(bx + 30, by + 40, bx + 20, by + 30, INK);
  drawLine(bx + 66, by + 40, bx + 76, by + 30, INK);
}

function picNepal(bx: number, by: number): void {
  fillRect(bx, by + 78, 96, 18, [43, 108, 176]);
  fillTriangle(bx + 4, by + 84, bx + 36, by + 28, bx + 68, by + 84, [90, 110, 140]);
  fillTriangle(bx + 40, by + 84, bx + 66, by + 46, bx + 92, by + 84, [120, 140, 170]);
  fillTriangle(bx + 30, by + 40, bx + 42, by + 40, bx + 36, by + 28, WHITE);
  fillTriangle(bx + 61, by + 56, bx + 71, by + 56, bx + 66, by + 46, WHITE);
  drawLine(bx + 10, by + 10, bx + 10, by + 22, [60, 120, 200]);
  drawLine(bx + 26, by + 6, bx + 26, by + 18, [60, 120, 200]);
  drawLine(bx + 84, by + 8, bx + 84, by + 20, [60, 120, 200]);
  fillRect(bx + 4, by + 84, 88, 2, WHITE);
}

function picChip(bx: number, by: number): void {
  const chip: RGB = [30, 30, 30];
  fillRect(bx + 28, by + 28, 40, 40, chip);
  fillRect(bx + 38, by + 38, 20, 20, [118, 185, 0]);
  for (let k = 0; k < 4; k++) {
    const o = 34 + k * 10;
    drawLine(bx + o, by + 20, bx + o, by + 28, INK);
    drawLine(bx + o, by + 68, bx + o, by + 76, INK);
    drawLine(bx + 20, by + o, bx + 28, by + o, INK);
    drawLine(bx + 68, by + o, bx + 76, by + o, INK);
  }
  drawText(bx + 40, by + 8, "AI", 2, INK);
  fillRect(bx + 8, by + 86, 80, 3, [118, 185, 0]);
}

function picTower(bx: number, by: number): void {
  const wall: RGB = [90, 107, 122];
  fillRect(bx + 38, by + 24, 24, 64, wall);
  fillRect(bx + 34, by + 20, 32, 5, INK);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 2; c++) {
      fillRect(bx + 42 + c * 10, by + 30 + r * 13, 6, 7, [255, 230, 150]);
    }
  }
  burst(bx + 50, by + 14, 4, 12, [255, 170, 0]);
  fillCircle(bx + 72, by + 44, 3, INK);
  fillCircle(bx + 78, by + 58, 2, INK);
  fillCircle(bx + 70, by + 70, 2, INK);
  drawLine(bx + 72, by + 36, bx + 72, by + 44, INK);
  drawLine(bx + 78, by + 50, bx + 78, by + 58, INK);
  fillRect(bx + 20, by + 88, 56, 4, [120, 120, 120]);
}

function picMedal(bx: number, by: number): void {
  drawLine(bx + 28, by + 6, bx + 48, by + 34, RED);
  drawLine(bx + 68, by + 6, bx + 48, by + 34, RED);
  drawLine(bx + 32, by + 6, bx + 48, by + 32, RED);
  drawLine(bx + 64, by + 6, bx + 48, by + 32, RED);
  fillCircle(bx + 48, by + 60, 24, GOLD);
  fillCircle(bx + 48, by + 60, 19, [232, 196, 80]);
  drawText(bx + 43, by + 53, "1", 2, [120, 80, 0]);
  fillRect(bx + 10, by + 88, 76, 3, [46, 107, 52]);
}

const PICS = [picTanker, picMall, picNepal, picChip, picTower, picMedal];

// Where each story was first reported on 3 December 2026.
const SOURCES = ["REUTERS", "REUTERS", "AP", "REUTERS", "AL JAZEERA", "JUST SECURITY"];

// ---------- the six stories of 3 December 2026 ----------
interface Story {
  tag: string;
  band: RGB;
  tint: RGB;
  headline: string;
  summary: string;
  pic: number;
}

const STORIES: Story[] = [
  {
    tag: "MIDDLE EAST",
    band: [168, 35, 42],
    tint: [220, 238, 245],
    headline: "TANKER HITS MINE IN STRAIT OF HORMUZ",
    summary:
      "AN OIL TANKER EXPLODED AND CAUGHT FIRE AFTER HITTING A SEA MINE, IRAN SAID. THE FIFTH SUCH BLAST IN TWO DAYS.",
    pic: 0,
  },
  {
    tag: "EUROPE",
    band: [31, 78, 121],
    tint: [232, 235, 240],
    headline: "KYIV MALL HIT IN RUSSIAN STRIKE",
    summary:
      "AT LEAST FOUR PEOPLE WERE KILLED WHEN A RUSSIAN STRIKE HIT A SHOPPING CENTRE IN KYIV ON THURSDAY MORNING.",
    pic: 1,
  },
  {
    tag: "ASIA",
    band: [15, 107, 92],
    tint: [224, 240, 232],
    headline: "NEPAL DECLARES FLOOD MISSING DEAD",
    summary:
      "NEPAL DECLARED 3,915 PEOPLE MISSING SINCE THE AUGUST FLOODS LEGALLY DEAD, SO FAMILIES CAN GET DEATH CERTIFICATES.",
    pic: 2,
  },
  {
    tag: "UNITED STATES",
    band: [91, 45, 142],
    tint: [238, 230, 245],
    headline: "HUANG FACES SENATE OVER CHINA CHIPS",
    summary:
      "NVIDIA CHIEF JENSEN HUANG FACED THE SENATE BANKING COMMITTEE OVER ITS AI CHIPS REACHING CHINA.",
    pic: 3,
  },
  {
    tag: "MIDDLE EAST",
    band: [194, 94, 30],
    tint: [248, 236, 220],
    headline: "MISSILE DEBRIS HITS RIYADH TOWER",
    summary:
      "DEBRIS FROM AN INTERCEPTED HOUTHI MISSILE HIT AN OFFICE TOWER IN RIYADH, INJURING FOUR PEOPLE.",
    pic: 4,
  },
  {
    tag: "NORWAY",
    band: [46, 107, 52],
    tint: [240, 236, 200],
    headline: "NOBEL PEACE PRIZE CHIEF REMOVED",
    summary:
      "THE HEAD OF THE NOBEL PEACE PRIZE COMMITTEE WAS REMOVED FROM HIS POST BY NORWAY'S RULING LABOUR PARTY.",
    pic: 5,
  },
];

// ---------- page ----------
function drawPanel(x: number, y: number, s: Story, idx: number): void {
  const PW = 490;
  const PH = 272;
  outlineRect(x, y, PW, PH, INK, 2);
  fillRect(x + 2, y + 2, PW - 4, PH - 4, PAPER);
  fillRect(x + 2, y + 2, PW - 4, 36, s.band);
  drawText(x + 14, y + 13, s.tag, 2, WHITE);
  fillRect(x + 12, y + 48, 96, 96, s.tint);
  outlineRect(x + 12, y + 48, 96, 96, INK, 1);
  PICS[s.pic](x + 12, y + 48);
  const head = wrap(s.headline, 19).slice(0, 2);
  for (let i = 0; i < head.length; i++) {
    drawText(x + 122, y + 52 + i * 26, head[i], 3, INK);
  }
  fillRect(x + 12, y + 150, PW - 24, 2, INK);
  const body = wrap(s.summary, 38).slice(0, 4);
  for (let i = 0; i < body.length; i++) {
    drawText(x + 12, y + 160 + i * 18, body[i], 2, INK);
  }
  drawText(x + 12, y + 246, "SOURCE: " + SOURCES[idx], 1, GREY);
}

function drawPage(): void {
  fillRect(0, 0, W, H, PAPER);
  drawTextCentered(16, "THE WORLD", 7, INK);
  fillRect(212, 78, 600, 4, RED);
  drawTextCentered(92, "THURSDAY 3 DECEMBER 2026", 4, INK);
  drawTextCentered(128, "SIX STORIES FROM ONE DAY AROUND THE WORLD", 2, GREY);
  fillRect(16, 150, 992, 3, INK);
  fillRect(16, 156, 992, 2, RED);
  const xs = [16, 526];
  const ys = [170, 454, 738];
  for (let i = 0; i < 6; i++) {
    drawPanel(xs[i % 2], ys[Math.floor(i / 2)], STORIES[i], i);
  }
  drawTextCentered(
    1014,
    "SOURCES: REUTERS - AP - AL JAZEERA - JUST SECURITY - BBC",
    1,
    GREY
  );
}

// ---------- PNG encoder ----------
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePng(): Buffer {
  const rawParts: Buffer[] = [];
  for (let y = 0; y < H; y++) {
    rawParts.push(Buffer.from([0]));
    rawParts.push(Buffer.from(img.subarray(y * W * 3, (y + 1) * W * 3)));
  }
  const raw = Buffer.concat(rawParts);
  const idat = zlib.deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------- main ----------
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
drawPage();
const png = encodePng();
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "entry.png"), png);
console.log("wrote " + path.join(outDir, "entry.png") + " " + png.length + " bytes");
