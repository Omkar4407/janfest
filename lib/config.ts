// Ported from generate_ticket.py. Change prices / colours / layout here.

export const INVOICE_PREFIX = "IMG/2627/"; // full invoice: IMG/2627/S-O/0001 = prefix + type letter + "-" + payment letter + "/" + serial
export const INVOICE_DIGITS = 4;

// Letter used in the invoice number for each ticket type.
export const TYPE_CODES: Record<string, string> = { sofa: "S", green: "G", purple: "P", cyan: "C", blue: "B", red: "R" };
export const PAYMENT_MODES = { online: "O", cash: "C" } as const;
export type PaymentMode = keyof typeof PAYMENT_MODES;
export const GST_RATE = 9; // % each for CGST and SGST

// Every purchase issues these three tickets together (one PDF, one invoice number).
export const SESSIONS = [
  { day: "ONE", date: "2027-01-25", time: "17:45" },
  { day: "TWO", date: "2027-01-26", time: "07:00" },
  { day: "TWO", date: "2027-01-26", time: "16:45" },
] as const;

export type Box = [number, number, number, number]; // left, top, right, bottom on the 1181x1181 template
export type Layout = Record<
  "qr" | "invoice" | "sale_date" | "price" | "discounted" | "row" | "seat" | "day_label" | "event_date" | "event_time" | "gst_block",
  Box
>;

export const LAYOUT: Layout = {
  qr: [809, 540, 1016, 747], // white box the unique QR is drawn in
  invoice: [334, 392, 601, 456],
  sale_date: [334, 497, 601, 565],
  price: [334, 610, 601, 679],
  discounted: [334, 724, 601, 793],
  row: [31, 913, 305, 987],
  seat: [332, 913, 606, 987],
  day_label: [827, 344, 985, 403],
  event_date: [700, 414, 1125, 462],
  event_time: [700, 460, 1125, 508],
  gst_block: [691, 792, 932, 975],
};

// the blue design's boxes sit slightly differently
const BLUE_LAYOUT: Partial<Layout> = {
  qr: [765, 542, 972, 748],
  price: [341, 595, 608, 663],
  discounted: [341, 709, 608, 778],
  invoice: [341, 377, 608, 441],
  sale_date: [341, 482, 608, 549],
  row: [38, 897, 312, 971],
  seat: [339, 897, 613, 971],
  day_label: [800, 328, 933, 381],
  event_date: [680, 390, 1055, 436],
  event_time: [680, 432, 1055, 476],
};

export type TemplateName = "sofa.png" | "blue.png";
export interface TicketCfg {
  template: TemplateName;
  gst: boolean;
  base?: number; // taxable value; CGST and SGST are worked out from it
  price: number;
  discounted: number;
  bg?: string; // recolours the design's background
  layout?: Partial<Layout>;
}

export const TICKET_TYPES: Record<string, TicketCfg> = {
  sofa: { template: "sofa.png", gst: true, base: 1977, price: 2333, discounted: 2100 },
  green: { template: "sofa.png", gst: true, base: 1553, price: 1833, discounted: 1631.7, bg: "#007a3f" },
  purple: { template: "sofa.png", gst: true, base: 1272, price: 1500, discounted: 1350, bg: "#6b1fad" },
  cyan: { template: "sofa.png", gst: true, base: 848, price: 1000, discounted: 903.6, bg: "#32caca" },
  blue: { template: "blue.png", gst: false, price: 490, discounted: 441, layout: BLUE_LAYOUT },
  red: { template: "blue.png", gst: false, price: 300, discounted: 270, layout: BLUE_LAYOUT, bg: "#950000" },
};

// Background colour of each design and the hue range (degrees) treated as "background" when recolouring.
export const TEMPLATE_BG: Record<TemplateName, { colour: [number, number, number]; hues: [number, number]; swatch: string }> = {
  "sofa.png": { colour: [100, 68, 15], hues: [12, 50], swatch: "#64440f" },
  "blue.png": { colour: [22, 50, 100], hues: [195, 240], swatch: "#16326a" },
};

export const swatch = (c: TicketCfg) => c.bg ?? TEMPLATE_BG[c.template].swatch;

export const DAY_WORDS: Record<number, string> = { 1: "ONE", 2: "TWO", 3: "THREE", 4: "FOUR" };
export const DAY_NUMBERS: Record<string, string> = { ONE: "1", TWO: "2", THREE: "3", FOUR: "4" };

export function dayWord(s: unknown): string {
  const v = String(s ?? "").trim().toUpperCase().replace("DAY", "").trim();
  if (/^\d+$/.test(v) && DAY_WORDS[+v]) return DAY_WORDS[+v];
  if (Object.values(DAY_WORDS).includes(v)) return v;
  throw new Error(`Day must be 1 or 2 (got '${s}').`);
}

export const money = (v: number) => String(Number(Number(v).toFixed(2)));
export const gstAmount = (c: TicketCfg) => Math.round(((c.base ?? 0) * GST_RATE) / 100);
const typeCode = (type: string) => TYPE_CODES[type] ?? type.charAt(0).toUpperCase();
export const invoicePrefix = (type: string, mode: PaymentMode) => `${INVOICE_PREFIX}${typeCode(type)}-${PAYMENT_MODES[mode]}/`;
export const invoiceNo = (n: number, type: string, mode: PaymentMode) => invoicePrefix(type, mode) + String(n).padStart(INVOICE_DIGITS, "0");
// "IMG/2627/S-O/0001" -> "online"; older invoices (no mode in them) -> ""
export const paymentModeOf = (invoice: string) => (/-O\/\d+$/.test(invoice) ? "online" : /-C\/\d+$/.test(invoice) ? "cash" : "");

export function priceWarnings(): string[] {
  const out: string[] = [];
  for (const [name, c] of Object.entries(TICKET_TYPES)) {
    if (!c.gst) continue;
    const total = (c.base ?? 0) + 2 * gstAmount(c);
    if (Math.abs(total - c.price) > 0.5)
      out.push(`${name}: base ${c.base} + 2 x ${gstAmount(c)} GST = ${total}, but price is ${c.price}. Check the numbers in TICKET_TYPES.`);
  }
  return out;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function ordinal(n: number) {
  if (n % 100 >= 11 && n % 100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}
export function eventDateText(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${ordinal(d)} ${MONTHS[m - 1]}, ${y}`;
}
export function timeText(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Date of sale, DD/MM/YYYY, in Indian time
export const saleDateIST = () =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date());

export interface Ticket {
  invoice_no: string;
  date_of_sale: string;
  ticket_type: string;
  gst: boolean;
  price: number;
  discounted_price: number;
  day: string;
  event_date: string;
  event_time: string;
  row_no: string;
  seat_no: string;
  generated_at: string;
  token: string | null;
  status: "pending" | "accepted" | "rejected";
  scanned_at: string | null;
}