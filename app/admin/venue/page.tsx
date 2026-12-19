"use client";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VENUE_LAYOUT as L } from "@/lib/venue-layout";
import { SOFAS, UNITS, UNIT_BY_KEY, ZONE_COLOUR, seatName } from "@/lib/venue";

type Mark = { state: "booked" | "reserved" | "blocked"; note: string | null; expires_at: string | null };
interface Data { marks: Record<string, Mark>; sold: Record<string, string[]> }
type Eff = "booked" | "reserved" | "blocked" | "sold" | "free";
const until = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
const POLL_MS = 4000;

async function call(path: string, init?: RequestInit) {
  const r = await fetch(path, init);
  if (r.status === 401) {
    location.href = "/login?next=/admin/venue";
    throw new Error("Not signed in");
  }
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Something went wrong.");
  return d;
}

// The plan itself. Only re-renders when the seat states or the selection change.
const Plan = memo(function Plan({ eff, sel, marks, sold, onSeat, onRow }: {
  eff: Record<string, Eff>; sel: Set<string>; marks: Record<string, Mark>; sold: Record<string, string[]>;
  onSeat: (k: string, e: { shiftKey: boolean }) => void; onRow: (row: string) => void;
}) {
  const sofaText = Object.entries(SOFAS).map(([name, seats]) => {
    const free = seats.filter((u) => eff[u[0]] === "free");
    if (free.length < 2 || seats.indexOf(free[free.length - 1]) - seats.indexOf(free[0]) !== free.length - 1) return null; // label only over seats that sit side by side
    const x0 = free[0][4], x1 = free[free.length - 1][4] + free[free.length - 1][6];
    return { name, x: (x0 + x1) / 2, y: seats[0][5] + seats[0][7] / 2 + 3.6, small: free.length < 3, allFree: free.length === 3 };
  });
  const allFree = new Set(sofaText.filter((s) => s?.allFree).map((s) => s!.name));
  return (
    <svg className="vm" viewBox={`0 0 ${L.w} ${L.h}`} role="img" aria-label="Venue plan" fontFamily="'Times New Roman', Times, serif">
      <rect width={L.w} height={L.h} fill="#fff" />
      <rect x={L.stage.x} y={L.stage.y} width={L.stage.w} height={L.stage.h} fill="none" stroke="#000" strokeWidth={2} />
      <text x={L.stage.lx} y={L.stage.ly} textAnchor="middle" fontSize={20} fontWeight={700}>{L.stage.label}</text>
      <rect x={L.soundbox.x} y={L.soundbox.y} width={L.soundbox.w} height={L.soundbox.h} fill="#000" />
      <text x={L.soundbox.x + L.soundbox.w / 2} y={L.soundbox.y + L.soundbox.h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={700} fontFamily="Arial, sans-serif" fill="#fff">{L.soundbox.label}</text>
      {L.outlines.map((p, i) => <polyline key={i} points={p.map((q) => q.join(",")).join(" ")} fill="none" stroke="#ff0016" strokeWidth={2} />)}
      {UNITS.map((u) => {
        const k = u[0], e = eff[k] ?? "free";
        const glyph = e === "reserved" ? "R" : e === "blocked" ? "*" : e === "free" ? "" : "X";
        const tip = `${seatName(u)} · ${e === "sold" ? `Sold (${(sold[k] ?? []).join(", ")})` : e === "booked" ? "Booked" : e === "reserved" ? "Reserved" : e === "blocked" ? `Blocked until ${until(marks[k]?.expires_at ?? null)}` : "Available"}${marks[k]?.note ? ` · ${marks[k].note}` : ""}`;
        return (
          <g key={k} className="vm-s" onClick={(e) => onSeat(k, e)}>
            <rect x={u[4]} y={u[5]} width={u[6]} height={u[7]} fill={ZONE_COLOUR[u[3]]} stroke="#000" strokeWidth={allFree.has(u[1]) ? 0 : 0.8} />
            {glyph && <text x={u[4] + u[6] / 2} y={u[5] + u[7] / 2 + (glyph === "*" ? 8 : 5)} textAnchor="middle" fontSize={glyph === "*" ? 20 : 14} fontWeight={700} fill={glyph !== "R" && u[3] === "sofa" ? "#fff" : "#000"} pointerEvents="none">{glyph}</text>}
            {e === "sold" && <circle cx={u[4] + u[6] - 3.5} cy={u[5] + 3.5} r={1.8} fill={u[3] === "sofa" ? "#fff" : "#000"} pointerEvents="none" />}
            <title>{tip}</title>
          </g>
        );
      })}
      <g pointerEvents="none" fontFamily="'Times New Roman', Times, serif">
        {sofaText.map((s) => s && <text key={s.name} x={s.x} y={s.y} textAnchor="middle" fontSize={s.small ? 9 : 10.5} fontWeight={700} fill="#fff">SOFA({s.name.slice(4)})</text>)}
      </g>
      <g stroke="#000" strokeWidth={2.2} strokeLinecap="square" pointerEvents="none">
        {L.edges.map((e, i) => <line key={i} x1={e[0]} y1={e[1]} x2={e[2]} y2={e[3]} />)}
      </g>
      <g pointerEvents="none">
        {[...sel].map((k) => { const u = UNIT_BY_KEY[k]; return u && (
          <g key={k}>
            <rect x={u[4] + 1} y={u[5] + 1} width={u[6] - 2} height={u[7] - 2} fill="rgba(255,255,255,.4)" stroke="#fff" strokeWidth={2} />
            <rect x={u[4] + 2.5} y={u[5] + 2.5} width={u[6] - 5} height={u[7] - 5} fill="none" stroke="#000" strokeWidth={1.2} strokeDasharray="3 2" />
          </g>
        ); })}
      </g>
      <g fontSize={10} fontWeight={700} textAnchor="middle">
        {L.rowLabels.map((r, i) => <text key={i} className="vm-rl" x={r.x} y={r.y + 3.5} onClick={() => onRow(r.row)}>{r.t}</text>)}
        {L.seatNums.map((n, i) => <text key={i} x={n.x} y={n.y + 3.5} fontSize={9}>{n.t}</text>)}
      </g>
    </svg>
  );
});

export default function Venue() {
  const [data, setData] = useState<Data>({ marks: {}, sold: {} });
  const [loaded, setLoaded] = useState(false);
  const [updated, setUpdated] = useState("");
  const [err, setErr] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [whole, setWhole] = useState(false); // sofa click: false = one seat, true = all three
  const [info, setInfo] = useState("");
  const saving = useRef(false);

  const load = useCallback(async () => {
    try {
      const d: Data = await call("/api/venue", { cache: "no-store" });
      if (!saving.current) setData((old) => (JSON.stringify(old) === JSON.stringify(d) ? old : d)); // redraw only when something changed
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

  const eff = useMemo(() => {
    const m: Record<string, Eff> = {};
    for (const u of UNITS) {
      const k = u[0];
      m[k] = data.sold[k] ? "sold" : (data.marks[k]?.state ?? "free");
    }
    return m;
  }, [data]);

  const counts = useMemo(() => {
    const c = { total: UNITS.length, free: 0, reserved: 0, blocked: 0, booked: 0, sold: 0 };
    for (const k in eff) c[eff[k]]++;
    return c;
  }, [eff]);

  const toggle = useCallback((keys: string[]) => {
    setInfo("");
    setSel((old) => {
      const n = new Set(old);
      const all = keys.every((k) => n.has(k));
      keys.forEach((k) => (all ? n.delete(k) : n.add(k)));
      return n;
    });
  }, []);

  const onSeat = useCallback((k: string, e: { shiftKey: boolean }) => {
    const u = UNIT_BY_KEY[k];
    if (eff[k] === "sold") return setInfo(`${seatName(u)} is sold on ${(data.sold[k] ?? []).join(", ")}. Its status comes from the ticket.`);
    const sofa = SOFAS[u[1]];
    // sofas: one seat by default; "Whole sofa" mode (or Shift-click) picks the free seats of all three
    toggle(sofa && (whole || e.shiftKey) ? sofa.filter((s) => eff[s[0]] !== "sold").map((s) => s[0]) : [k]);
  }, [eff, data.sold, toggle, whole]);

  const onRow = useCallback((row: string) => toggle(UNITS.filter((u) => u[1] === row && eff[u[0]] !== "sold").map((u) => u[0])), [eff, toggle]);

  async function apply(state: "booked" | "reserved" | "blocked" | "available") {
    if (!sel.size) return;
    saving.current = true;
    setBusy(true);
    try {
      await call("/api/venue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys: [...sel], state, note }) });
      setInfo(`${sel.size} seat${sel.size > 1 ? "s" : ""} ${state === "available" ? "made available" : state === "blocked" ? "blocked for 48 hours" : "marked " + state}.`);
      setSel(new Set());
      setNote("");
      setErr("");
      saving.current = false;
      await load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const picked = [...sel].map((k) => UNIT_BY_KEY[k]).filter(Boolean);
  const names = picked.length <= 12 ? picked.map((u) => (u[1].startsWith("SOFA") ? `S${u[1].slice(4)}-${u[2]}` : `${u[1]}${u[2]}`)).join(", ") : `${picked.length} seats`;

  return (
    <>
      <header>
        <h1>Janfest 2027</h1>
        <span className="sub">Venue plan</span>
        <nav className="nav"><a href="/admin">Generator</a><a href="/admin/tickets">All tickets</a><a href="/admin/scanner">Scanner</a></nav>
        <span className="next"><span className={"dot" + (err ? "" : " on")} /> {updated ? `Updated ${updated}` : "Loading…"}</span>
      </header>
      <div className="wide">
        <div className="vgrid">
          <div className="card vplan">
            {!loaded && <div className="empty">Loading…</div>}
            <Plan eff={eff} sel={sel} marks={data.marks} sold={data.sold} onSeat={onSeat} onRow={onRow} />
          </div>
          <aside className="vside">
            <div className="card">
              <div className="head"><h2>Selected</h2><button className="dl" disabled={!sel.size} onClick={() => setSel(new Set())}>Clear</button></div>
              <div className="vsel">{sel.size ? names : "Click seats on the plan. Click a row letter to pick the whole row."}</div>
              <label className="chk" style={{ margin: "4px 0 10px" }}><input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} /> Sofa click picks the whole sofa (otherwise one seat; Shift-click also picks all three)</label>
              <label className="f">Note (optional)</label>
              <input placeholder="e.g. Reserved for chief guest" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
              <div className="vacts">
                <button className="vb r" disabled={!sel.size || busy} onClick={() => apply("reserved")}>Mark reserved (R)</button>
                <button className="vb k" disabled={!sel.size || busy} onClick={() => apply("blocked")}>Block for 48 hours (*)</button>
                <button className="vb x" disabled={!sel.size || busy} onClick={() => apply("booked")}>Mark booked (X)</button>
                <button className="vb a" disabled={!sel.size || busy} onClick={() => apply("available")}>Make available</button>
              </div>
              {err && <div className="msg err">{err}</div>}
              {info && !err && <div className="msg ok">{info}</div>}
            </div>
            <div className="card">
              <div className="head"><h2>Seats</h2></div>
              <dl className="vstats">
                <dt>Available</dt><dd>{counts.free}</dd>
                <dt>Reserved (R)</dt><dd>{counts.reserved}</dd>
                <dt>Blocked (*)</dt><dd>{counts.blocked}</dd>
                <dt>Sold out by hand (X)</dt><dd>{counts.booked}</dd>
                <dt>Sold with a ticket</dt><dd>{counts.sold}</dd>
                <dt>Total</dt><dd>{counts.total}</dd>
              </dl>
              <p className="vnote">A block holds a seat for 48 hours; if it is not booked by then it becomes available again by itself. Issuing a ticket for a blocked seat is allowed and ends the block. A seat with an issued ticket shows as sold out on the website and can only change through its ticket. Generating a ticket for a seat that is marked here asks you to tick Reissue first.</p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}