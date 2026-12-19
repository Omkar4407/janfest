// Browser port of render() / recolour_background() from generate_ticket.py. Draws on a <canvas>.
import qrcode from "qrcode-generator";
import { jpegPdf } from "./pdf";
import { GST_RATE, LAYOUT, TICKET_TYPES, TEMPLATE_BG, eventDateText, gstAmount, money, timeText, type Box, type TicketCfg } from "./config";

const W = 1181;
const FAMILY = "AlegreyaLF"; // Alegreya with lining numerals as default (see app/globals.css)
const font = (size: number, italic = false, weight = 700) => `${italic ? "italic " : ""}${weight} ${size}px ${FAMILY}, serif`;

export interface TicketArgs {
  type: string;
  invoice: string;
  saleDate: string; // DD/MM/YYYY
  day: string; // ONE / TWO
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  row: string;
  seat: string;
  token?: string; // unique per ticket; the QR opens /t/<token>. Missing = preview placeholder
}

// ---------- assets ----------
const images: Record<string, HTMLImageElement> = {};
let assets: Promise<void> | null = null;

function loadAssets() {
  assets ??= (async () => {
    await Promise.all([800, 700].flatMap((w) => [document.fonts.load(font(36, false, w)), document.fonts.load(font(36, true, w))]));
    await Promise.all(
      Object.keys(TEMPLATE_BG).map(
        (n) =>
          new Promise<void>((res, rej) => {
            const im = new Image();
            im.onload = () => ((images[n] = im), res());
            im.onerror = () => rej(new Error(`Could not load template ${n}`));
            im.src = `/templates/${n}`;
          }),
      ),
    );
  })().catch((e) => {
    assets = null;
    throw e;
  });
  return assets;
}

// ---------- background recolouring ----------
function rgb2hsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  let h = 0;
  if (d) {
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h / 6 + 1) % 1;
  }
  return [h, mx ? d / mx : 0, mx];
}
function hsv2rgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return ([[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]] as const)[i % 6] as [number, number, number];
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));

// Only brownish/navy, not-too-bright pixels change, so logos, gold boxes, the QR code and white text keep their colours.
function recolour(img: HTMLImageElement, hex: string, tpl: keyof typeof TEMPLATE_BG): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = W;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, W, W);
  const data = ctx.getImageData(0, 0, W, W);
  const px = data.data;

  const [tr, tg, tb] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [th, ts, tv] = rgb2hsv(tr, tg, tb);
  const base = TEMPLATE_BG[tpl];
  const [bh, bs, bv] = rgb2hsv(...(base.colour.map((x) => x / 255) as [number, number, number]));
  const [lo, hi] = base.hues;

  const end = 1088 * W * 4; // leave the bottom strip untouched
  for (let i = 0; i < end; i += 4) {
    const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255;
    const [h, s, v] = rgb2hsv(r, g, b);
    const deg = h * 360;
    const wHue = clamp(1 - Math.max(0, Math.max(lo - deg, deg - hi)) / 10);
    const wBright = s > 0.25 ? clamp((0.82 - v) / 0.2) : 1;
    const w = wHue * wBright;
    if (w === 0) continue;
    const nh = (((h + (th - bh)) % 1) + 1) % 1;
    const ns = clamp(s * (ts / Math.max(bs, 1e-6)));
    const nv = clamp(v * (1 + (tv / bv - 1) * s));
    const [nr, ng, nb] = hsv2rgb(nh, ns, nv);
    px[i] = Math.round(r * 255 * (1 - w) + nr * 255 * w);
    px[i + 1] = Math.round(g * 255 * (1 - w) + ng * 255 * w);
    px[i + 2] = Math.round(b * 255 * (1 - w) + nb * 255 * w);
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

const tinted = new Map<string, HTMLCanvasElement>();
function background(cfg: TicketCfg): CanvasImageSource {
  const img = images[cfg.template];
  if (!cfg.bg) return img;
  const key = `${cfg.template}|${cfg.bg}`;
  if (!tinted.has(key)) tinted.set(key, recolour(img, cfg.bg, cfg.template));
  return tinted.get(key)!;
}

// ---------- text helpers ----------
const WHITE = "#fff";

function fit(ctx: CanvasRenderingContext2D, text: string, box: Box, size: number, italic = false, weight = 700, pad = 14) {
  const wMax = box[2] - box[0] - 2 * pad, hMax = box[3] - box[1] - 6;
  while (size > 10) {
    ctx.font = font(size, italic, weight);
    const m = ctx.measureText(text);
    if (m.actualBoundingBoxLeft + m.actualBoundingBoxRight <= wMax && m.actualBoundingBoxAscent + m.actualBoundingBoxDescent <= hMax) break;
    size--;
  }
  return font(size, italic, weight);
}

// Vertically centres between the font's ascender and descender (same as PIL's "m" anchor).
function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, cy: number, f: string, align: CanvasTextAlign, fill: string) {
  ctx.font = f;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  const m = ctx.measureText(text);
  const y = cy + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2;
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}
const drawCentered = (ctx: CanvasRenderingContext2D, text: string, b: Box, f: string) =>
  drawText(ctx, text, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, f, "center", WHITE);

// ---------- QR ----------
const PREVIEW_TOKEN = "PREVIEW_NOT_REAL";

function drawQR(ctx: CanvasRenderingContext2D, token: string, b: Box) {
  const siteBase = (process.env.NEXT_PUBLIC_SITE_URL || location.origin).replace(/\/+$/, "");
  const qr = qrcode(0, "M");
  qr.addData(`${siteBase}/t/${token}`);
  qr.make();
  const n = qr.getModuleCount();
  const mod = Math.floor(Math.min(b[2] - b[0], b[3] - b[1]) / (n + 4)); // whole pixels, 2-module quiet zone
  const x0 = Math.round((b[0] + b[2]) / 2 - (mod * n) / 2);
  const y0 = Math.round((b[1] + b[3]) / 2 - (mod * n) / 2);
  ctx.fillStyle = "#fff"; // covers the old printed QR
  ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
  ctx.fillStyle = "#000";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(x0 + c * mod, y0 + r * mod, mod, mod);
}

// ---------- main ----------
export async function renderTicket(canvas: HTMLCanvasElement, t: TicketArgs) {
  await loadAssets();
  const cfg = TICKET_TYPES[t.type];
  if (!cfg) throw new Error("Pick a ticket type.");
  const box = { ...LAYOUT, ...cfg.layout };

  canvas.width = canvas.height = W;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(background(cfg), 0, 0, W, W);
  drawQR(ctx, t.token ?? PREVIEW_TOKEN, box.qr);

  const fields: [Box, string][] = [
    [box.invoice, t.invoice],
    [box.sale_date, t.saleDate],
    [box.price, `Rs. ${money(cfg.price)}`],
    [box.discounted, `Rs. ${money(cfg.discounted)}`],
    [box.row, t.row],
    [box.seat, t.seat],
  ];
  for (const [b, text] of fields) drawCentered(ctx, text, b, fit(ctx, text, b, 36, false, 800));

  if (cfg.gst) {
    const g = gstAmount(cfg);
    const lines = [`Base price: ${money(cfg.base ?? 0)}`, `CGST @ ${GST_RATE}%: ${money(g)}`, `SGST @ ${GST_RATE}%: ${money(g)}`, `Total: ${money(cfg.price)}`];
    const [l, top, r, bot] = box.gst_block;
    const step = (bot - top) / lines.length;
    let size = 36;
    while (size > 14) {
      ctx.font = font(size);
      if (lines.every((x) => ctx.measureText(x).width <= r - l)) break;
      size--;
    }
    lines.forEach((x, i) => {
      const y = top + step * (i + 0.5);
      drawText(ctx, x, l + 2, y + 2, font(size), "left", "rgb(40,25,5)");
      drawText(ctx, x, l, y, font(size), "left", WHITE);
    });
  }

  const label = `DAY ${t.day}`;
  drawCentered(ctx, label, box.day_label, fit(ctx, label, box.day_label, 38, true, 800, 6));
  const dateTxt = eventDateText(t.date);
  drawCentered(ctx, dateTxt, box.event_date, fit(ctx, dateTxt, box.event_date, 40, true, 700, 30));
  const timeTxt = timeText(t.time);
  drawCentered(ctx, timeTxt, box.event_time, fit(ctx, timeTxt, box.event_time, 40, true, 700, 30));
}

const safe = (s: string) => s.replace(/[\\/]/g, "-");
export const ticketFileName = (t: TicketArgs) => `${safe(t.invoice)}_${t.type}_day${t.day.toLowerCase()}_row${t.row}_seat${t.seat}.png`;

export async function downloadTicket(t: TicketArgs) {
  const c = document.createElement("canvas");
  await renderTicket(c, t);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
  if (!blob) throw new Error("Could not create the image.");
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ticketFileName(t);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// One PDF with one full-page ticket per page (all tickets of an invoice).
export async function downloadTicketsPdf(list: TicketArgs[]) {
  if (!list.length) throw new Error("No tickets to download.");
  const jpegs: Uint8Array[] = [];
  for (const t of list) {
    const c = document.createElement("canvas");
    await renderTicket(c, t);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.92));
    if (!blob) throw new Error("Could not create the image.");
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  const pdf = jpegPdf(jpegs, W, 600);
  const url = URL.createObjectURL(pdf);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safe(list[0].invoice)}_${list[0].type}_day${list[0].day.toLowerCase()}_row${list[0].row}_seat${list[0].seat}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
