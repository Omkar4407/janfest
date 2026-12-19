import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

// Staff only: look a ticket up by its QR token (used by the /scanner page).
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (!/^[A-Za-z0-9_-]{16}$/.test(token)) return NextResponse.json({ error: "Invalid ticket." }, { status: 404 });
  const { data, error } = await supabase().from("tickets").select("*").eq("token", token).maybeSingle();
  if (error) return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Invalid ticket." }, { status: 404 });
  return NextResponse.json({ ticket: data });
}

// Staff only (middleware checks the login cookie). A ticket can be decided exactly once:
// the update only matches rows that are still 'pending', so a second scan can never change it.
export async function POST(req: Request) {
  const { token, action } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{16}$/.test(token)) return NextResponse.json({ error: "Invalid ticket." }, { status: 404 });
  if (action !== "accept" && action !== "reject") return NextResponse.json({ error: "Bad request." }, { status: 400 });

  const { data, error } = await supabase()
    .from("tickets")
    .update({ status: action === "accept" ? "accepted" : "rejected", scanned_at: new Date().toISOString() })
    .eq("token", token)
    .eq("status", "pending")
    .select("status");
  if (error) return NextResponse.json({ error: `Database error: ${error.message}` }, { status: 500 });
  if (!data.length) return NextResponse.json({ error: "This ticket was already decided." }, { status: 409 });
  return NextResponse.json({ status: data[0].status });
}