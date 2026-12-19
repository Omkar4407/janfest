"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function Buttons({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function act(action: "accept" | "reject") {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, action }) });
    if (!r.ok && r.status !== 409) setErr((await r.json()).error || "Something went wrong.");
    router.refresh(); // shows the final status (also if someone else decided it a moment ago)
    setBusy(false);
  }

  return (
    <>
      <div className="acts">
        <button className="ok" disabled={busy} onClick={() => act("accept")}>Accept</button>
        <button className="no" disabled={busy} onClick={() => act("reject")}>Reject</button>
      </div>
      <div className="msg err">{err}</div>
    </>
  );
}
