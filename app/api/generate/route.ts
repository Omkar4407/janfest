import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { INVOICE_DIGITS, PAYMENT_MODES, SESSIONS, TICKET_TYPES, invoicePrefix, saleDateIST, type PaymentMode } from "@/lib/config";
import { supabase } from "@/lib/supabase";

const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  const type = String(d.type ?? "").trim().toLowerCase();
  const cfg = TICKET_TYPES[type];
  if (!cfg) return bad(`Unknown ticket type '${type}'. Use one of: ${Object.keys(TICKET_TYPES).join(", ")}`);

  const mode = String(d.mode ?? "").trim().toLowerCase();
  if (!(mode in PAYMENT_MODES)) return bad("Choose a payment mode: online or cash.");

  const row = String(d.row ?? "").trim().toUpperCase();
  const seat = String(d.seat ?? "").trim().toUpperCase();
  if (!row || !seat) return bad("Row and seat can't be empty.");
  if (row.length > 12 || seat.length > 12) return bad("Row and seat are too long.");

  const { data, error } = await supabase().rpc("issue_tickets", {
    p_prefix: invoicePrefix(type, mode as PaymentMode),
    p_digits: INVOICE_DIGITS,
    p_type: type,
    p_gst: cfg.gst,
    p_price: cfg.price,
    p_discounted: cfg.discounted,
    p_sessions: SESSIONS,
    p_row: row,
    p_seat: seat,
    p_sale_date: saleDateIST(),
    p_allow_dup: !!d.allow_dup,
    p_tokens: SESSIONS.map(() => randomBytes(12).toString("base64url")), // 16 chars each, unguessable
  });

  if (error) {
    const m = error.message.match(/SEAT_TAKEN:(\S+)/);
    const mk = error.message.match(/SEAT_MARKED:(\w+)/);
    if (mk) return bad(`Row ${row}, seat ${seat} is marked as ${mk[1]} on the venue plan. Tick "Reissue" below if you really want to issue it.`, 409);
    if (m) return bad(`Row ${row}, seat ${seat} was already issued on ${m[1]}. Tick "Reissue" below if you really want to issue it again.`, 409);
    return bad(`Database error: ${error.message}`, 500);
  }
  return NextResponse.json({ tickets: data });
}