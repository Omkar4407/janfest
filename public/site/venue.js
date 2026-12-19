/* Public venue plan: draws the plan and keeps seat availability in step with the database (via /api/public/venue). */
(function () {
  var L = window.VENUE_LAYOUT;
  var mapEl = document.getElementById("plan");
  var note = document.getElementById("plan-note");
  var stamp = document.getElementById("plan-stamp");
  var out = { free: document.getElementById("n-free"), reserved: document.getElementById("n-reserved"), blocked: document.getElementById("n-blocked"), booked: document.getElementById("n-booked") };
  var map = window.VenueMap.mount(mapEl, { status: {} });
  var last = "";

  function show(msg) { note.textContent = msg || ""; note.hidden = !msg; }

  function paint(status) {
    var c = { reserved: 0, blocked: 0, booked: 0 };
    L.units.forEach(function (u) { var s = status[u[0]]; if (s === "booked" || s === "reserved" || s === "blocked") c[s]++; });
    var sig = JSON.stringify(status);
    if (sig !== last) { last = sig; map.update({ status: status }); } // redraw only when something changed
    out.booked.textContent = c.booked;
    out.reserved.textContent = c.reserved;
    out.blocked.textContent = c.blocked;
    out.free.textContent = L.units.length - c.booked - c.reserved - c.blocked;
    stamp.textContent = "Updated " + new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function refresh() {
    fetch("/api/public/venue", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { show(""); paint(d.seats || {}); })
      .catch(function () { show("Live availability is not reachable right now. The plan below may be out of date."); });
  }

  refresh();
  setInterval(function () { if (!document.hidden) refresh(); }, 10000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
})();