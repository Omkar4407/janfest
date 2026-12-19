"use client";
import { useEffect, useRef, useState } from "react";
import { eventDateText, timeText, type Ticket } from "@/lib/config";

// Camera scanner for entry staff. Every decision is saved in Supabase through /api/scan (nothing is kept on the device).
export default function Scanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paused = useRef(false);
  const resumeTimer = useRef<number>(0);
  const [t, setT] = useState<Ticket | null>(null);
  const [invalid, setInvalid] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [camErr, setCamErr] = useState("");

  const showing = !!t || !!invalid;

  async function get(token: string) {
    const r = await fetch(`/api/scan?token=${encodeURIComponent(token)}`);
    if (r.status === 401) {
      location.href = "/login?next=/admin/scanner";
      throw new Error("Not signed in");
    }
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "Something went wrong.");
    return d.ticket as Ticket;
  }

  async function onCode(data: string) {
    const m = data.match(/\/t\/([A-Za-z0-9_-]{16})(?:[/?#]|$)/);
    setNote("");
    if (!m) return setInvalid("This is not a Janfest ticket QR.");
    try {
      setT(await get(m[1]));
    } catch (e) {
      setInvalid((e as Error).message);
    }
  }

  function resume() {
    clearTimeout(resumeTimer.current);
    setT(null);
    setInvalid("");
    setNote("");
    paused.current = false;
  }

  async function decide(action: "accept" | "reject") {
    if (!t?.token) return;
    setBusy(true);
    try {
      const r = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: t.token, action }) });
      if (!r.ok && r.status !== 409) throw new Error((await r.json()).error || "Something went wrong.");
      const fresh = await get(t.token); // the saved state is what gets shown
      setT(fresh);
      if (r.ok) {
        setNote(`Saved: ${fresh.status}`);
        resumeTimer.current = window.setTimeout(resume, 1500);
      }
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let stop = false;
    let timer = 0;
    let stream: MediaStream | undefined;
    (async () => {
      try {
        const jsQR = (await import("jsqr")).default;
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stop) return stream.getTracks().forEach((x) => x.stop());
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        const c = canvasRef.current!;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        const tick = () => {
          if (stop) return;
          if (!paused.current && v.videoWidth) {
            const k = Math.min(1, 640 / v.videoWidth);
            c.width = Math.round(v.videoWidth * k);
            c.height = Math.round(v.videoHeight * k);
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const img = ctx.getImageData(0, 0, c.width, c.height);
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (code?.data) {
              paused.current = true;
              void onCode(code.data);
            }
          }
          timer = window.setTimeout(tick, 150);
        };
        tick();
      } catch {
        setCamErr("Can't open the camera. Allow camera access for this site (it needs https) and reload.");
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      clearTimeout(resumeTimer.current);
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="scan">
      <div className="cam" style={{ display: showing ? "none" : "block" }}>
        <video ref={videoRef} playsInline muted />
        <div className="frame" />
      </div>
      <canvas ref={canvasRef} style={{ display: "none" }} />
      {!showing && <div className="msg err" style={{ marginTop: 12 }}>{camErr}</div>}
      {!showing && !camErr && <p style={{ textAlign: "center", color: "var(--muted)" }}>Point the camera at a ticket QR</p>}

      {invalid && (
        <>
          <div className="big invalid">INVALID TICKET<small>{invalid}</small></div>
          <button className="next" onClick={resume}>Scan next</button>
        </>
      )}

      {t && (
        <>
          {t.status === "pending" && <div className="big pending">VALID TICKET<small>Not checked yet</small></div>}
          {t.status === "accepted" && <div className="big accepted">ACCEPTED<small>{note || "Already accepted earlier"}</small></div>}
          {t.status === "rejected" && <div className="big rejected">REJECTED<small>{note || "Already rejected earlier"}</small></div>}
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
            {t.status === "pending" && (
              <div className="acts">
                <button className="ok" disabled={busy} onClick={() => decide("accept")}>Accept</button>
                <button className="no" disabled={busy} onClick={() => decide("reject")}>Reject</button>
              </div>
            )}
            {note && t.status === "pending" && <div className="msg err">{note}</div>}
          </div>
          <button className="next" onClick={resume}>Scan next</button>
        </>
      )}
    </div>
  );
}