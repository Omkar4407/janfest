import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { VALID_KEYS, seatKey } from "@/lib/venue";

export const dynamic = "force-dynamic";
const BLOCK_HOURS = 48; // a block lapses by itself after this long

async function all<T>(q: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const rows: T[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await q(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  return rows;
}

// Staff only: the hand-made marks plus which seats already have a ticket.
export async function GET() {
  const sb = supabase();
  try {
    await sb.from("seat_marks").delete().eq("state", "blocked").lt("expires_at", new Date().toISOString()); // lapsed holds
    const [marks, tickets] = await Promise.all([
      all<{ seat_key: string; state: string; note: string | null; expires_at: string | null }>((a, b) => sb.from("seat_marks").select("seat_key,state,note,expires_at").range(a, b)),
      all<{ row_no: string; seat_no: string; invoice_no: string }>((a, b) => sb.from("tickets").select("row_no,seat_no,invoice_no").order("id").range(a, b)),
    ]);
    const sold: Record<string, string[]> = {};
    for (const t of tickets) (sold[seatKey(t.row_no, t.seat_no)] ??= []).push(t.invoice_no);
    return NextResponse.json({
      marks: Object.fromEntries(marks.map((m) => [m.seat_key, { state: m.state, note: m.note, expires_at: m.expires_at }])),
      sold,
    });
  } catch (e) {
    return NextResponse.json({ error: `Database error: ${(e as Error).message}` }, { status: 500 });
  }
}

// Staff only: mark seats booked / reserved, block them for 48 hours, or make them available again.
export async function POST(req: Request) {
  const d = await req.json().catch(() => ({}));
  const keys: unknown = d.keys;
  const state = d.state;
  if (!Array.isArray(keys) || !keys.length || keys.length > 1000 || !keys.every((k) => typeof k === "string" && VALID_KEYS.has(k)))
    return NextResponse.json({ error: "Those seats are not on the venue plan." }, { status: 400 });
  if (state !== "booked" && state !== "reserved" && state !== "blocked" && state !== "available") return NextResponse.json({ error: "Bad status." }, { status: 400 });
  const note = typeof d.note === "string" && d.note.trim() ? d.note.trim().slice(0, 200) : null;

  const sb = supabase();
  const { error } =
    state === "available"
      ? await sb.from("seat_marks").delete().in("seat_key", keys as string[])
      : await sb.from("seat_marks").upsert((keys as string[]).map((seat_key) => ({ seat_key, state, note, updated_at: new Date().toISOString(), expires_at: state === "blocked" ? new Date(Date.now() + BLOCK_HOURS * 3600_000).toISOString() : null })), { onConflict: "seat_key" });
  if (error) return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 });
  return NextResponse.json({ ok: true, count: keys.length });
}