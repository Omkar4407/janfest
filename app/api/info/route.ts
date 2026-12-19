import { NextResponse } from "next/server";
import { saleDateIST } from "@/lib/config";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const sb = supabase();
  const [counter, recent, count] = await Promise.all([
    sb.from("invoice_counter").select("next_no").eq("id", 1).single(),
    sb.from("tickets").select("*").order("id", { ascending: false }).limit(30),
    sb.from("tickets").select("id", { count: "exact", head: true }),
  ]);
  const err = counter.error || recent.error || count.error;
  if (err) return NextResponse.json({ error: `Database error: ${err.message}` }, { status: 500 });
  return NextResponse.json({
    next_no: counter.data.next_no as number,
    today: saleDateIST(),
    // 30 rows were fetched; if that cut an invoice's tickets in half, leave that invoice out
    recent: recent.data.length < 30 ? recent.data : recent.data.filter((r) => r.invoice_no !== recent.data[29].invoice_no),
    issued_count: count.count ?? 0,
  });
}