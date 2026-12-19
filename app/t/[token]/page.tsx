import { eventDateText, timeText } from "@/lib/config";
import { supabase } from "@/lib/supabase";
import Buttons from "./buttons";

export const dynamic = "force-dynamic";
export const metadata = { title: "Janfest ticket check", robots: { index: false } };

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });

export default async function Scan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: t } = /^[A-Za-z0-9_-]{16}$/.test(token)
    ? await supabase().from("tickets").select("*").eq("token", token).maybeSingle()
    : { data: null };

  if (!t)
    return (
      <div className="scan">
        <div className="big invalid">INVALID TICKET<small>This QR code does not belong to any Janfest ticket.</small></div>
      </div>
    );

  return (
    <div className="scan">
      {t.status === "pending" && <div className="big pending">VALID TICKET<small>Not checked yet</small></div>}
      {t.status === "accepted" && <div className="big accepted">ALREADY ACCEPTED<small>{t.scanned_at && when(t.scanned_at)}</small></div>}
      {t.status === "rejected" && <div className="big rejected">ALREADY REJECTED<small>{t.scanned_at && when(t.scanned_at)}</small></div>}
      <div className="card">
        <dl>
          <dt>Invoice</dt><dd>{t.invoice_no}</dd>
          <dt>Type</dt><dd>{t.ticket_type}</dd>
          <dt>Day</dt><dd>{t.day}</dd>
          <dt>Date</dt><dd>{eventDateText(t.event_date)}</dd>
          <dt>Time</dt><dd>{timeText(t.event_time)}</dd>
          <dt>Row</dt><dd>{t.row_no}</dd>
          <dt>Seat</dt><dd>{t.seat_no}</dd>
        </dl>
        {t.status === "pending" && <Buttons token={token} />}
      </div>
    </div>
  );
}
