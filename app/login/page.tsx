"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) {
      const next = new URLSearchParams(location.search).get("next") || "/admin";
      location.href = next.startsWith("/") && !next.startsWith("//") ? next : "/admin";
    }
    else {
      setErr((await r.json()).error || "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="login card">
      <h1>Janfest 2027</h1>
      <label className="f" htmlFor="pw">Password</label>
      <input id="pw" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
      <button className="go" disabled={busy} onClick={submit}>Sign in</button>
      <div className="msg err">{err}</div>
    </div>
  );
}
