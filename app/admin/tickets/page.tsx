"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TICKET_TYPES, eventDateText, paymentModeOf, timeText, type Ticket } from "@/lib/config";
import { downloadTicketsPdf, type TicketArgs } from "@/lib/render";

type Row = Ticket & { id: number };
type Status = Ticket["status"];
const STATUSES: Status[] = ["pending", "accepted", "rejected"];
const POLL_MS = 3000;

const toArgs = (t: Ticket): TicketArgs => ({
  type: t.ticket_type, invoice: t.invoice_no, saleDate: t.date_of_sale, day: t.day,
  date: t.event_date, time: t.event_time, row: t.row_no, seat: t.seat_no, token: t.token ?? undefined,
});
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "—");

async function call(path: string, init?: RequestInit) {
  const r = await fetch(path, init);
  if (r.status === 401) {
    location.href = "/login?next=/admin/tickets";
    throw new Error("Not signed in");
  }
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Something went wrong.");
  return d;
}

export default function Tickets() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [updated, setUpdated] = useState("");
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState("all");
  const [fType, setFType] = useState("all");
  const [fDay, setFDay] = useState("all");
  const [saving, setSaving] = useState<number | null>(null);
  const editing = useRef(false); // don't let a poll overwrite a change that is being saved

  const load = useCallback(async () => {
    try {
      const d = await call("/api/tickets", { cache: "no-store" });
      if (!editing.current) setRows((old) => (JSON.stringify(old) === JSON.stringify(d.tickets) ? old : d.tickets)); // re-render only when something changed
      setUpdated(new Date().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" }));
      setErr("");
      setLoaded(true);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => !document.hidden && load(), POLL_MS);
    const onVis = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  async function setStatus(r: Row, status: Status) {
    if (status === r.status) return;
    editing.current = true;
    setSaving(r.id);
    try {
      const d = await call("/api/tickets", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id, status }) });
      setRows((all) => all.map((x) => (x.id === r.id ? d.ticket : x)));
      setErr("");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      editing.current = false;
      setSaving(null);
    }
  }

  async function download(list: Row[]) {
    try {
      await downloadTicketsPdf(list.map(toArgs));
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const counts = useMemo(() => {
    const c = { all: rows.length, pending: 0, accepted: 0, rejected: 0 };
    for (const r of rows) c[r.status]++;
    return c;
  }, [rows]);

  // every ticket has its own invoice number, so one row per ticket
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (fStatus === "all" || r.status === fStatus) &&
        (fType === "all" || r.ticket_type === fType) &&
        (fDay === "all" || r.day === fDay) &&
        (!s || [r.invoice_no, r.row_no, r.seat_no, r.ticket_type].some((v) => v.toLowerCase().includes(s)) || `${r.row_no}${r.seat_no}`.toLowerCase() === s.replace(/[\s-]/g, "")),
    );
  }, [rows, q, fStatus, fType, fDay]);

  const days = useMemo(() => Array.from(new Set(rows.map((r) => r.day))).sort(), [rows]);

  return (
    <>
      <header>
        <h1>Janfest 2027</h1>
        <span className="sub">All tickets</span>
        <nav className="nav"><a href="/admin">Generator</a><a href="/admin/venue">Venue plan</a><a href="/admin/scanner">Scanner</a></nav>
        <span className="next">
          <span className={"dot" + (err ? "" : " on")} /> {updated ? `Updated ${updated}` : "Loading…"}
        </span>
      </header>
      <div className="wide">
        <div className="stats">
          {(["all", ...STATUSES] as const).map((s) => (
            <button key={s} className={"stat " + s + (fStatus === s ? " on" : "")} onClick={() => setFStatus(s)}>
              <b>{counts[s]}</b><span>{s === "all" ? "Total" : s}</span>
            </button>
          ))}
        </div>
        <div className="card">
          <div className="filters">
            <input placeholder="Search invoice, row, seat…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={fType} onChange={(e) => setFType(e.target.value)}>
              <option value="all">All types</option>
              {Object.keys(TICKET_TYPES).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={fDay} onChange={(e) => setFDay(e.target.value)}>
              <option value="all">All days</option>
              {days.map((d) => <option key={d} value={d}>Day {d}</option>)}
            </select>
            <button className="dl" onClick={() => shown.length && download(shown)} disabled={!shown.length} title="One PDF with every ticket currently listed">Download listed ({shown.length})</button>
          </div>
          {err && <div className="msg err">{err}</div>}
          {!loaded ? (
            <div className="empty">Loading…</div>
          ) : shown.length ? (
            <div className="scroll">
              <table className="all">
                <thead>
                  <tr><th>Invoice</th><th>Type</th><th>Payment</th><th>Day</th><th>Event</th><th>Row</th><th>Seat</th><th>Sold</th><th>Price</th><th>Status</th><th>Checked</th><th></th></tr>
                </thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td>{r.invoice_no}</td>
                      <td style={{ textTransform: "capitalize" }}>{r.ticket_type}</td>
                      <td style={{ textTransform: "capitalize" }}>{paymentModeOf(r.invoice_no) || "—"}</td>
                      <td>{r.day}</td>
                      <td>{eventDateText(r.event_date)}, {timeText(r.event_time)}</td>
                      <td>{r.row_no}</td>
                      <td>{r.seat_no}</td>
                      <td>{r.date_of_sale}</td>
                      <td>{r.discounted_price}</td>
                      <td>
                        <select className={"st " + r.status} value={r.status} disabled={saving === r.id} onChange={(e) => setStatus(r, e.target.value as Status)}>
                          {STATUSES.map((x) => <option key={x} value={x}>{x}</option>)}
                        </select>
                      </td>
                      <td>{when(r.scanned_at)}</td>
                      <td style={{ whiteSpace: "nowrap" }}><button className="dl" onClick={() => download([r])}>Download</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">{rows.length ? "No tickets match these filters." : "No tickets issued yet."}</div>
          )}
        </div>
      </div>
    </>
  );
}
