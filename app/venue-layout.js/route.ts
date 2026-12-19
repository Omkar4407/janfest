import { VENUE_LAYOUT } from "@/lib/venue-layout";

export const dynamic = "force-static";

// The public venue page loads the plan from here, so lib/venue-layout.ts is the only copy of the seat layout.
export function GET() {
  return new Response(`window.VENUE_LAYOUT=${JSON.stringify(VENUE_LAYOUT)};\n`, {
    headers: { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
