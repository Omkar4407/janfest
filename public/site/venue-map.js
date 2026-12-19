/* Draws the Janfest venue plan as SVG from venue-layout.js (window.VENUE_LAYOUT).
   VenueMap.mount(el, { status, selected, onSeat, onRow, theme }) -> { update({status, selected}) } */
   (function () {
    var COL = { sofa: "#D53F2C", green: "#00AB5C", purple: "#9414BB", cyan: "#00FFFE", blue: "#384BC6", red: "#D7000F" };
    var NS = "http://www.w3.org/2000/svg";
    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
    function label(key, row, seat, st) {
      var r = row.indexOf("SOFA") === 0 ? row.charAt(0) + row.slice(1).toLowerCase() : "Row " + row;
      return r + (row.indexOf("SOFA") === 0 ? ", seat " : ", seat ") + seat + (st ? " · " + st : "");
    }
    function mount(el, opts) {
      opts = opts || {};
      var L = window.VENUE_LAYOUT, status = opts.status || {}, selected = opts.selected || {};
      var ink = "#000", paper = "#fff";
      var h = [];
      h.push('<svg xmlns="' + NS + '" class="vm" viewBox="0 0 ' + L.w + " " + L.h + '" role="img" aria-label="Venue seating plan" font-family="\'Times New Roman\', Times, serif">');
      h.push('<rect class="vm-paper" width="' + L.w + '" height="' + L.h + '" fill="' + paper + '"/>');
      h.push('<rect x="' + L.stage.x + '" y="' + L.stage.y + '" width="' + L.stage.w + '" height="' + L.stage.h + '" fill="none" stroke="' + ink + '" stroke-width="2"/>');
      h.push('<text x="' + L.stage.lx + '" y="' + L.stage.ly + '" text-anchor="middle" font-size="20" font-weight="700" fill="' + ink + '">' + L.stage.label + "</text>");
      var sb = L.soundbox;
      h.push('<rect x="' + sb.x + '" y="' + sb.y + '" width="' + sb.w + '" height="' + sb.h + '" fill="#000"/><text x="' + (sb.x + sb.w / 2) + '" y="' + (sb.y + sb.h / 2 + 4) + '" text-anchor="middle" font-size="11" font-weight="700" font-family="Arial, sans-serif" fill="#fff">' + sb.label + "</text>");
      L.outlines.forEach(function (p) {
        h.push('<polyline points="' + p.map(function (q) { return q.join(","); }).join(" ") + '" fill="none" stroke="#ff0016" stroke-width="2"/>');
      });
      // seats
      h.push('<g class="vm-seats">');
      L.units.forEach(function (u) {
        var k = u[0];
        h.push('<g class="vm-s" data-k="' + k + '"><rect x="' + u[4] + '" y="' + u[5] + '" width="' + u[6] + '" height="' + u[7] + '" fill="' + COL[u[3]] + '" stroke="#000" stroke-width=".8"/><text x="' + (u[4] + u[6] / 2) + '" y="' + (u[5] + u[7] / 2 + 5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#000" pointer-events="none"></text><title></title></g>');
      });
      h.push("</g>");
      h.push('<g class="vm-edges" stroke="#000" stroke-width="2.2" stroke-linecap="square" pointer-events="none">');
      L.edges.forEach(function (e) { h.push('<line x1="' + e[0] + '" y1="' + e[1] + '" x2="' + e[2] + '" y2="' + e[3] + '"/>'); });
      h.push("</g>");
      h.push('<g class="vm-sel" pointer-events="none"></g>');
      h.push('<g font-size="10" font-weight="700" fill="#000" text-anchor="middle">');
      L.rowLabels.forEach(function (r) { h.push('<text class="vm-rl" data-row="' + r.row + '" x="' + r.x + '" y="' + (r.y + 3.5) + '">' + r.t + "</text>"); });
      L.seatNums.forEach(function (n) { h.push('<text x="' + n.x + '" y="' + (n.y + 3.5) + '" font-size="9">' + n.t + "</text>"); });
      h.push("</g></svg>");
      el.innerHTML = h.join("");
      var svg = el.querySelector("svg"), els = {}, meta = {}, selLayer = svg.querySelector(".vm-sel");
      // sofas: three seats each; while all three are free they are drawn as one block with the sofa's name
      var sofas = {};
      L.units.forEach(function (u) { if (u[1].indexOf("SOFA") === 0) (sofas[u[1]] = sofas[u[1]] || []).push(u); });
      var sofaLayer = document.createElementNS(NS, "g");
      sofaLayer.setAttribute("pointer-events", "none");
      sofaLayer.setAttribute("font-family", "'Times New Roman', Times, serif");
      svg.insertBefore(sofaLayer, svg.querySelector(".vm-edges"));
      L.units.forEach(function (u) { meta[u[0]] = u; });
      svg.querySelectorAll(".vm-s").forEach(function (g) { els[g.getAttribute("data-k")] = g; });
  
      function update(next) {
        if (next.status) status = next.status;
        if (next.selected) selected = next.selected;
        Object.keys(els).forEach(function (k) {
          var g = els[k], u = meta[k], st = status[k], t = g.querySelector("text");
          var glyph = st === "booked" ? "X" : st === "reserved" ? "R" : st === "blocked" ? "*" : "";
          t.textContent = glyph;
          t.setAttribute("fill", glyph && glyph !== "R" && u[3] === "sofa" ? "#fff" : "#000");
          t.setAttribute("y", u[5] + u[7] / 2 + (glyph === "*" ? 8 : 5));
          t.setAttribute("font-size", glyph === "*" ? 20 : 14);
          g.querySelector("title").textContent = label(k, u[1], u[2], st === "booked" ? "Sold out" : st === "reserved" ? "Reserved" : st === "blocked" ? "Blocked" : "Available");
          g.setAttribute("data-st", st || "free");
        });
        var sl = [];
        Object.keys(sofas).forEach(function (name) {
          var seats = sofas[name], free = seats.filter(function (u) { return !status[u[0]]; });
          seats.forEach(function (u) { els[u[0]].querySelector("rect").setAttribute("stroke-width", free.length === 3 ? "0" : ".8"); });
          if (free.length < 2 || seats.indexOf(free[free.length - 1]) - seats.indexOf(free[0]) !== free.length - 1) return; // label only over seats that sit side by side
          var x0 = free[0][4], x1 = free[free.length - 1][4] + free[free.length - 1][6], u0 = seats[0];
          sl.push('<text x="' + ((x0 + x1) / 2) + '" y="' + (u0[5] + u0[7] / 2 + 3.6) + '" text-anchor="middle" font-size="' + (free.length < 3 ? 9 : 10.5) + '" font-weight="700" fill="#fff">SOFA(' + name.slice(5) + ")</text>");
        });
        sofaLayer.innerHTML = sl.join("");
        var s = [];
        Object.keys(selected).forEach(function (k) {
          var u = meta[k]; if (!u) return;
          s.push('<rect x="' + (u[4] + 1) + '" y="' + (u[5] + 1) + '" width="' + (u[6] - 2) + '" height="' + (u[7] - 2) + '" fill="rgba(255,255,255,.35)" stroke="#fff" stroke-width="2"/><rect x="' + (u[4] + 2.5) + '" y="' + (u[5] + 2.5) + '" width="' + (u[6] - 5) + '" height="' + (u[7] - 5) + '" fill="none" stroke="#000" stroke-width="1.2" stroke-dasharray="3 2"/>');
        });
        selLayer.innerHTML = s.join("");
      }
      if (opts.onSeat) {
        svg.addEventListener("click", function (e) {
          var g = e.target.closest && e.target.closest(".vm-s");
          if (g) return opts.onSeat(g.getAttribute("data-k"), e);
          var r = e.target.closest && e.target.closest(".vm-rl");
          if (r && opts.onRow) opts.onRow(r.getAttribute("data-row"), e);
        });
        svg.classList.add("vm-interactive");
      }
      update({ status: status, selected: selected });
      return { update: update, svg: svg };
    }
    window.VenueMap = { mount: mount, COLORS: COL };
  })();