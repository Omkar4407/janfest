"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PAYMENT_MODES, SESSIONS, TICKET_TYPES, invoiceNo, money, priceWarnings, swatch, type PaymentMode, type Ticket } from "@/lib/config";
import { downloadTicketsPdf, renderTicket, type TicketArgs } from "@/lib/render";

interface Info {
  next_no: number;
  today: string;
  recent: Ticket[];
  issued_count: number;
}

async function api(path: string, body?: unknown) {
  const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  if (r.status === 401) {
    location.href = "/login?next=/admin";
    throw new Error("Not signed in");
  }
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Something went wrong.");
  return d;
}

const toArgs = (t: Ticket): TicketArgs => ({
  type: t.ticket_type, invoice: t.invoice_no, saleDate: t.date_of_sale, day: t.day,
  date: t.event_date, time: t.event_time, row: t.row_no, seat: t.seat_no, token: t.token ?? undefined,
});

const WARNINGS = priceWarnings();
const TYPE_NAMES = Object.keys(TICKET_TYPES);

export default function Home() {
  const [type, setType] = useState(TYPE_NAMES[0]);
  const [mode, setMode] = useState<PaymentMode>("online");
  const [row, setRow] = useState("");
  const [seat, setSeat] = useState("");
  const [dup, setDup] = useState(false);
  const [info, setInfo] = useState<Info | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [perr, setPerr] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seatRef = useRef<HTMLInputElement>(null);
  const nextInvoice = info ? invoiceNo(info.next_no, type, mode) : "";
  const lastInvoice = info ? invoiceNo(info.next_no + SESSIONS.length - 1, type, mode) : "";

  const refresh = useCallback(async () => {
    try {
      const d: Info = await api("/api/info");
      setInfo(d);
      return d;
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    refresh().then((d) => {
      const l = d?.recent[0]; // start from the last ticket's type
      if (l && TICKET_TYPES[l.ticket_type]) setType(l.ticket_type);
    });
    const id = setInterval(refresh, 15000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const id = setTimeout(async () => {
      const c = canvasRef.current;
      if (!c || !info) return;
      try {
        await renderTicket(c, {
          type, invoice: nextInvoice, saleDate: info.today, day: SESSIONS[0].day, date: SESSIONS[0].date, time: SESSIONS[0].time,
          row: row.trim().toUpperCase(), seat: seat.trim().toUpperCase(),
        });
        setPerr("");
      } catch (e) {
        setPerr((e as Error).message);
      }
    }, 250);
    return () => clearTimeout(id);
  }, [type, row, seat, nextInvoice, info?.today]); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (text: string) => setMsg({ ok: false, text });

  async function generate() {
    setMsg(null);
    if (!row.trim() || !seat.trim()) return fail("Enter the row and seat number.");
    setBusy(true);
    try {
      const { tickets }: { tickets: Ticket[] } = await api("/api/generate", { type, mode, row, seat, allow_dup: dup });
      const inv = `${tickets[0].invoice_no} to ${tickets[tickets.length - 1].invoice_no.slice(-4)}`;
      try {
        await downloadTicketsPdf(tickets.map(toArgs));
        setMsg({ ok: true, text: `Issued ${inv} and downloaded the PDF with ${tickets.length} tickets.` });
      } catch {
        fail(`Issued ${inv}, but the PDF couldn't be created. Download it from the All tickets page.`);
      }
      setDup(false);
      if (/^\d+$/.test(seat.trim())) setSeat(String(+seat.trim() + 1)); // ready for the next seat
      seatRef.current?.focus();
      requestAnimationFrame(() => seatRef.current?.select());
      refresh();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const onEnter = (e: React.KeyboardEvent) => e.key === "Enter" && generate();

  return (
    <>
      <header>
        <h1>Janfest 2027</h1>
        <span className="sub">Ticket generator</span>
        <nav className="nav"><a href="/admin/tickets">All tickets</a><a href="/admin/venue">Venue plan</a><a href="/admin/scanner">Scanner</a></nav>
        <span className="next">Next invoices <b>{nextInvoice || "…"}</b> – <b>{lastInvoice.slice(-4) || "…"}</b></span>
      </header>
      <main>
        <section className="card">
          {WARNINGS.map((w) => <div className="warn" key={w}>⚠ {w}</div>)}
          <label className="f">Ticket type</label>
          <div className="types">
            {TYPE_NAMES.map((n) => {
              const c = TICKET_TYPES[n];
              return (
                <button key={n} className={"type" + (n === type ? " on" : "")} onClick={() => setType(n)}>
                  <span className="sw" style={{ background: swatch(c) }} />
                  <span className="nm">{n}</span>
                  <span className="pr">Rs. {money(c.price)} · {money(c.discounted)}{c.gst ? "" : " · no GST"}</span>
                </button>
              );
            })}
          </div>
          <label className="f">Mode of payment</label>
          <div className="seg">
            {(Object.keys(PAYMENT_MODES) as PaymentMode[]).map((m) => (
              <button key={m} className={m === mode ? "on" : ""} onClick={() => setMode(m)} style={{ textTransform: "capitalize" }}>{m}</button>
            ))}
          </div>
          <div className="row2">
            <div><label className="f" htmlFor="row">Row number</label><input id="row" placeholder="e.g. A" autoComplete="off" value={row} onChange={(e) => setRow(e.target.value)} onKeyDown={onEnter} /></div>
            <div><label className="f" htmlFor="seat">Seat number</label><input id="seat" ref={seatRef} placeholder="e.g. 12" autoComplete="off" value={seat} onChange={(e) => setSeat(e.target.value)} onKeyDown={onEnter} /></div>
          </div>
          <div className="auto">Filled automatically: invoices <b>{nextInvoice || "…"}</b> to <b>{lastInvoice.slice(-4) || "…"}</b> (one per ticket) · date of sale <b>{info?.today ?? "…"}</b></div>
          <button className="go" disabled={busy || !info} onClick={generate}>{busy ? "Generating…" : "Generate 3 tickets (PDF)"}</button>
          <label className="chk"><input type="checkbox" checked={dup} onChange={(e) => setDup(e.target.checked)} /> Reissue (allow a seat that&apos;s already sold or marked on the venue plan)</label>
          <div className={"msg " + (msg ? (msg.ok ? "ok" : "err") : "")}>{msg?.text}</div>
        </section>
        <section className="side">
          <div className="prev">
            <canvas ref={canvasRef} style={{ opacity: perr ? 0.15 : 1 }} />
            <span className="tag">Live preview · ticket 1 of 3</span>
            {perr && <div className="perr">{perr}</div>}
          </div>
          <div className="card">
            <div className="head">
              <h2>Tickets {info?.issued_count ? <span style={{ color: "var(--muted)", fontWeight: 400 }}>({info.issued_count} issued)</span> : null}</h2>
              <a className="dl" href="/admin/tickets">View all tickets, status &amp; downloads →</a>
            </div>
            <div className="empty">Last issued: {info?.recent[0] ? `${info.recent[0].invoice_no} · ${info.recent[0].ticket_type} · row ${info.recent[0].row_no}, seat ${info.recent[0].seat_no}` : "none yet"}</div>
          </div>
        </section>
      </main>
    </>
  );
}