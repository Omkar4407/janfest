import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Public (no login): which seats are booked or reserved, nothing else. No names, invoices or tickets.
export async function GET() {
  const { data, error } = await supabase().rpc("venue_seats");
  if (error) return NextResponse.json({ error: "Seat availability is not available right now." }, { status: 502 });
  const seats: Record<string, string> = {};
  for (const r of data as { seat_key: string; state: string }[]) seats[r.seat_key] = r.state;
  return NextResponse.json({ seats }, { headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15" } });
}
