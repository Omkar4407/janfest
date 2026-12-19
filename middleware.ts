import { NextRequest, NextResponse } from "next/server";

const sha = async (s: string) =>
  Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

// Only the staff side is behind the password: /admin/*, ticket pages (/t/*) and every /api route except login and the public seat map.
export async function middleware(req: NextRequest) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return new NextResponse("ADMIN_PASSWORD is not set", { status: 500 });
  if (req.cookies.get("jf_auth")?.value === (await sha("janfest:" + pw))) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const to = new URL("/login", req.url);
  to.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(to);
}

export const config = { matcher: ["/admin/:path*", "/t/:path*", "/api/((?!login|public).*)"] };
