import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Staff only (middleware checks the login cookie): every ticket, newest first.
export async function GET() {
  const sb = supabase();
  const rows: unknown[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await sb.from("tickets").select("*").order("id", { ascending: false }).range(from, from + 999);
    if (error) return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 });
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return NextResponse.json({ tickets: rows, at: new Date().toISOString() });
}

// Staff only: set a ticket's status to any value (pending / accepted / rejected).
export async function PATCH(req: Request) {
  const { id, status } = await req.json().catch(() => ({}));
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (status !== "pending" && status !== "accepted" && status !== "rejected") return NextResponse.json({ error: "Bad status." }, { status: 400 });
  const { data, error } = await supabase()
    .from("tickets")
    .update({ status, scanned_at: status === "pending" ? null : new Date().toISOString() })
    .eq("id", id)
    .select("*");
  if (error) return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 });
  if (!data.length) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
  return NextResponse.json({ ticket: data[0] });
}