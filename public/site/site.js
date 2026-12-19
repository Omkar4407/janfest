/* Indian Music Group landing, v3.
   Loader: the IMG signature (a sitar) draws itself on real decode progress and its string is plucked.
   Intro: one paused GSAP timeline; each stage layer settles on its own curve, text comes last.
   Performance rules this file keeps: anything that moves every frame is a transform or an opacity on a
   composited layer; no filter, mask, clip-path, width or inherited custom property changes per scroll
   frame; every loop (parallax, dust, beams, marquee, shader) stops when its part of the page is out of view.
   Debug: ?seek=<sec> freezes the intro at that time; ?demo shows the look and shader picker. */
const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const params = new URLSearchParams(location.search);
const seekAt = params.has("seek") ? parseFloat(params.get("seek")) || 0 : null;
const hasGsap = typeof gsap !== "undefined";
const hasST = hasGsap && typeof ScrollTrigger !== "undefined";
if (hasST) gsap.registerPlugin(ScrollTrigger);
// Lenis smooth wheel scrolling, driven by GSAP's ticker so ScrollTrigger and Lenis share one frame.
// Touch keeps native momentum scrolling (smoother and cheaper on phones).
const lenis = hasST && typeof Lenis !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches
  ? new Lenis({ lerp: .1, wheelMultiplier: 1, smoothWheel: true, anchors: { offset: 0 } }) : null;
if (lenis) {
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  if (root.classList.contains("is-loading")) lenis.stop();
}
const clamp01 = v => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const phone = () => innerWidth <= 900 || innerWidth < innerHeight * .8;   // portrait tablets get the phone layout too

/* run fn while el is on screen (IntersectionObserver), with a margin */
function whileVisible(el, on, off, margin = "0px") {
  if (!el || !("IntersectionObserver" in window)) { on(); return; }
  new IntersectionObserver(([e]) => (e.isIntersecting ? on() : off()), { rootMargin: margin }).observe(el);
}

/* ---------------- Janfest countdown: next 25 January, Mumbai time ---------------- */
(() => {
  const ist = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
  const y = ist.getMonth() === 0 && ist.getDate() > 26 || ist.getMonth() > 0 ? ist.getFullYear() + 1 : ist.getFullYear();
  const start = new Date(y, 0, 25);
  const today = new Date(ist.getFullYear(), ist.getMonth(), ist.getDate());
  const days = Math.round((start - today) / 864e5);
  $$(".days-left").forEach(el => { el.textContent = days > 0 ? days : ""; });
  if (days <= 0) {
    $$(".jf-count .rise, .ft-days").forEach(el => { el.textContent = "On now"; });
    $$(".arch-num").forEach(el => { el.textContent = "Now"; });
    $$(".arch-cap").forEach(el => { el.textContent = "on stage"; });
  }
})();

/* ---------------- stage light: five fixtures on a truss, each aimed at its musician ---------------- */
// Fixture x on the truss as a share of the ensemble width: all five sit inside the drape opening.
// On squarer screens (4:3 and the like) the outer lamps would sit over the hero text, so the rig closes up over the orb.
const LAMPS_WIDE = [.2, .35, .5, .65, .8], LAMPS_SQUARE = [.27, .385, .5, .615, .73], LAMPS_PHONE = [.12, .31, .5, .69, .88];
const LAMP = { w: .044, aspect: 141 / 64, pivotY: .03, lensX: .492, lensY: .81, lensW: .81 };  // from tools/prep_fx.py
const BEAM_APEX = .3;                                            // top width of fx-beam.webp as a share of its full width
const players = $$(".player");
const beamsBox = $(".beams"), rigBox = $(".rig"), poolsBox = $(".pools");
const beams = [], pools = [], lamps = [], flares = [];
const geo = { beams: [] };                                       // beam axes in hero px, for the dust

(function buildRig() {
  const truss = document.createElement("div");
  truss.className = "truss";
  rigBox.append(truss);
  players.forEach(() => {
    const lamp = document.createElement("div");
    lamp.className = "lamp";
    lamp.innerHTML = `<img src="assets/layers/fx-lamp.webp" alt="">`;
    rigBox.append(lamp);
    lamps.push(lamp);
    const flare = document.createElement("img");
    flare.className = "flare"; flare.src = "assets/layers/fx-flare.webp"; flare.alt = "";
    rigBox.append(flare);
    flares.push(flare);
    const beam = document.createElement("img");
    beam.className = "beam"; beam.src = "assets/layers/fx-beam.webp"; beam.alt = "";
    beamsBox.append(beam);
    beams.push(beam);
    const pool = document.createElement("div");
    pool.className = "pool";
    poolsBox.append(pool);
    pools.push(pool);
  });
})();

const beamBase = [];
function layoutBeams() {
  const W = beamsBox.offsetWidth, H = beamsBox.offsetHeight;
  if (!W) return;
  const xs = phone() ? LAMPS_PHONE : innerWidth < innerHeight * 1.42 ? LAMPS_SQUARE : LAMPS_WIDE;
  const heroBox = $(".hero-pin").getBoundingClientRect();
  const boxLeft = (heroBox.width - W) / 2, boxTop = heroBox.height - H;
  const rigY = parseFloat(getComputedStyle(rigBox).getPropertyValue("--rig-y")) || 0;
  const lw = W * LAMP.w, lh = lw * LAMP.aspect;
  geo.beams = [];
  players.forEach((p, i) => {
    const px = xs[i] * W, py = rigY - 4 + lh * LAMP.pivotY;          // pivot where the yoke meets the truss
    const ax = p.offsetLeft + p.offsetWidth / 2, ay = p.offsetTop + p.offsetHeight * .42;   // aim at the chest
    const th = Math.atan2(-(ax - px), ay - py);                       // CSS rotate() angle that points the lamp at it
    const c = Math.cos(th), s = Math.sin(th);
    const ox = (LAMP.lensX - .5) * lw, oy = (LAMP.lensY - LAMP.pivotY) * lh;
    const lx = px + ox * c - oy * s, ly = py + ox * s + oy * c;       // lens centre after the turn
    const deg = th * 180 / Math.PI;
    const lamp = lamps[i];
    lamp.style.left = `${px - lw / 2}px`;
    lamp.style.width = `${lw}px`;
    lamp.style.transform = `rotate(${deg}deg)`;
    // the beam reaches just past the musician's chest and has faded to almost nothing at the head
    const L = Math.hypot(ax - lx, ay - ly) * 1.02, lensW = lw * LAMP.lensW, bw = lensW / BEAM_APEX;
    const b = beams[i];
    b.style.left = `${lx - bw / 2}px`; b.style.top = `${ly}px`;
    b.style.width = `${bw}px`; b.style.height = `${L}px`;
    beamBase[i] = deg;
    if (hasGsap) gsap.set(b, { rotation: deg + (b._sweep || 0) }); else b.style.transform = `rotate(${deg}deg)`;
    const f = flares[i], fw = lw * 1.9;
    f.style.left = `${lx - fw / 2}px`; f.style.top = `${ly - fw / 2}px`; f.style.width = `${fw}px`;
    f.style.transform = `rotate(${deg}deg)`;
    const pool = pools[i];
    pool.style.left = `${ax}px`;
    pool.style.top = `${p.offsetTop + p.offsetHeight * .95}px`;
    pool.style.width = `${p.offsetWidth * 1.35}px`;
    geo.beams.push({ ox: boxLeft + lx, oy: boxTop + ly, tx: boxLeft + ax, ty: boxTop + ay, half: Math.atan((bw - lensW) / 2 / L) + .02, i });
  });
}
layoutBeams();

/* ---------------- dust in the light: half-resolution canvas, motes only glow inside a beam ---------------- */
const dust = (() => {
  const canvas = $(".dust"), ctx = canvas.getContext("2d");
  const RES = .5;
  let w = 0, h = 0, raf = 0, level = 0, focus = -1, want = false, visible = true;
  const motes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .5 + Math.random() * 1.1, vx: (Math.random() - .5) * .00012, vy: -.00004 - Math.random() * .00012, p: Math.random() * 6.28 }));
  function resize() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * RES); canvas.height = Math.round(h * RES);
  }
  function glowAt(x, y) {
    let g = 0;
    for (const b of geo.beams) {
      const ax = b.tx - b.ox, ay = b.ty - b.oy, len = Math.hypot(ax, ay);
      const t = ((x - b.ox) * ax + (y - b.oy) * ay) / (len * len);
      if (t < 0 || t > 1.05) continue;
      const d = Math.abs((x - b.ox) * ay - (y - b.oy) * ax) / len;
      const halfW = Math.tan(b.half) * t * len + 14;
      let k = Math.max(0, 1 - d / halfW) * (1 - t * .6);
      if (focus >= 0) k *= b.i === focus ? 1.5 : .35;
      g = Math.max(g, k);
    }
    return g;
  }
  function frame(t) {
    raf = 0;
    if (!w) resize();
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (level > .01) {
      ctx.fillStyle = "#fff4cc";
      for (const m of motes) {
        m.x = (m.x + m.vx + Math.sin(t * .0004 + m.p) * .00006 + 1) % 1;
        m.y = (m.y + m.vy + 1) % 1;
        const x = m.x * w, y = m.y * h;
        const g = glowAt(x, y) * level;
        if (g < .03) continue;
        ctx.globalAlpha = Math.min(1, g * (.55 + .45 * Math.sin(t * .003 + m.p)));
        ctx.beginPath(); ctx.arc(x, y, m.r * 2, 0, 6.2832); ctx.fill();
      }
    }
    if (want && visible && level > .01) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && want && visible && !reducedMotion.matches) raf = requestAnimationFrame(frame); };
  return {
    resize,
    start() { want = true; kick(); },
    stop() { want = false; cancelAnimationFrame(raf); raf = 0; },
    set visible(v) { visible = v; if (v) kick(); },
    set level(v) {
      const was = level; level = v;
      if (v > .01 && was <= .01) { canvas.style.opacity = ""; kick(); }
      if (v <= .01 && was > .01) { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.opacity = "0"; }
    },
    get level() { return level; },
    set focus(i) { focus = i; },
  };
})();

/* ---------------- loader progress: real decode of the stage layers + fonts ---------------- */
function loadProgress(onTick) {
  const extra = ["assets/layers/curtain-back.webp", "assets/layers/logo-white.webp"].map(src => {
    const im = new Image();
    im.src = src;
    return im.decode();
  });
  const fonts = ["400 1em Ultra", "400 1em 'Rozha One'", "italic 400 1em 'Instrument Serif'", "400 1em Archivo", "600 1em Archivo", "700 1em Archivo"].map(f => document.fonts.load(f));
  const imgs = $$(".stage img:not([loading=lazy])").map(img => (img.complete && img.naturalWidth ? img.decode() : new Promise((ok, no) => {
    img.addEventListener("load", ok, { once: true });
    img.addEventListener("error", no, { once: true });
  }).then(() => img.decode())));
  const jobs = [...imgs, ...extra, ...fonts].map(job => job.catch(() => {}));
  let done = 0;
  jobs.forEach(job => job.then(() => onTick(++done / jobs.length)));
  return Promise.all(jobs);
}

/* signature strokes, drawn in order as loading advances */
const sigPaths = $$(".sig .d");
sigPaths.forEach(p => p.setAttribute("pathLength", "1"));
const sigString = $(".sig-string");
sigString.setAttribute("pathLength", "1");
sigString.style.strokeDasharray = "1"; sigString.style.strokeDashoffset = "1";
const spark = $(".sig-spark");
const SVGNS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, parent) => {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.append(el);
  return el;
};
// a petal pointing up from the origin: base at -r0, tip at -(r0 + len)
const petalD = (len, w, r0 = 0) => {
  const b = -r0 - 4, t = -r0 - len;
  return `M0,${b} C${w},${b - len * .32} ${w * .8},${b - len * .74} 0,${t} C${-w * .8},${b - len * .74} ${-w},${b - len * .32} 0,${b} Z`;
};

/* loader mandala: rings of lotus petals and dotted circles, drawn in with the load */
const mandalaRings = (() => {
  const svg = $(".mandala");
  if (!svg) return [];
  const spec = [
    { cls: "m1", n: 12, r0: 52, len: 64, w: 20 },
    { cls: "m2", n: 16, r0: 112, len: 74, w: 19, rev: true },
    { cls: "m3", n: 24, r0: 192, len: 62, w: 13 },
    { cls: "m1", n: 36, r0: 262, len: 26, w: 6, rev: true },
  ];
  const out = [];
  spec.forEach((s, i) => {
    const g = svgEl("g", { class: "spin" + (s.rev ? " rev" : "") }, svg);
    const els = [svgEl("circle", { r: s.r0 - 6, class: "md m0", pathLength: 1 }, g)];
    for (let k = 0; k < s.n; k++) els.push(svgEl("path", { d: petalD(s.len, s.w, s.r0), transform: `rotate(${k * 360 / s.n + (i % 2) * 180 / s.n})`, class: "md " + s.cls, pathLength: 1 }, g));
    out.push(els);
  });
  return out;
})();

const ORDER = [".d-peg", ".d-body", ".d-fret1", ".d-fret2", ".d-img", ".d-dot"];
const WEIGHT = [.04, .34, .1, .07, .3, .03];
function drawSig(p) {
  let acc = 0, head = null;
  ORDER.forEach((sel, i) => {
    const el = $(".sig " + sel), local = clamp01((p * .92 - acc) / WEIGHT[i]);
    el.style.strokeDashoffset = 1 - local;
    if (local > 0 && local < 1) head = el.getPointAtLength(local * el.getTotalLength());
    acc += WEIGHT[i];
  });
  const sp = clamp01((p - .9) / .1);
  sigString.style.strokeDashoffset = 1 - sp;
  if (!head && sp > 0 && sp < 1) head = { x: 880 + 316 * sp, y: 148 };
  if (head) { spark.setAttribute("cx", head.x); spark.setAttribute("cy", head.y); }
  spark.setAttribute("opacity", head ? 1 : 0);
  $(".sig-full").setAttribute("opacity", clamp01((p - .88) / .12));
  mandalaRings.forEach((els, ri) => {
    const start = ri * .17, span = .42;
    els.forEach((el, k) => { el.style.strokeDashoffset = 1 - clamp01((p - start - (k / els.length) * span * .5) / (span * .5)); });
  });
}

/* pluck: the live string path wobbles and decays (a sitar string, seen in slow motion) */
function pluck(path, { x0 = 880, x1 = 1196, y = 148, amp = 26, dur = 1.1 } = {}) {
  if (!hasGsap) return;
  const s = { t: 0 };
  gsap.to(s, {
    t: 1, duration: dur, ease: "none",
    onUpdate() {
      const k = Math.exp(-s.t * 4.2) * Math.sin(s.t * 60);
      path.setAttribute("d", `M${x0},${y} Q${(x0 + x1) / 2},${y + amp * k} ${x1},${y}`);
    },
  });
}

/* ---------------- master intro timeline ---------------- */
/* After the loader the logo takes its seat, the curtain parts, and the set assembles in depth order:
   every piece flies in on its own curve and racks from soft to sharp as it lands (a blurred copy,
   rendered once, fades off it), like layers in an After Effects comp. Then the lamps find the
   musicians and the words come last. */
function buildIntro() {
  const tl = gsap.timeline({ paused: true, defaults: { ease: "expo.out" } });
  const sig = $(".loader-stage"), sigBox = sig.getBoundingClientRect();
  const mark = $(".wordmark img").getBoundingClientRect();
  const fly = {
    x: mark.left + mark.width / 2 - (sigBox.left + sigBox.width / 2),
    y: mark.top + mark.height / 2 - (sigBox.top + sigBox.height / 2),
    scale: mark.width / sigBox.width,
  };
  const order = [2, 1, 3, 0, 4];   // centre first, then outward
  const ph = phone();
  const setW = sel => $(sel).offsetWidth;

  // 1. the tanpura string is plucked and the loader steps aside
  tl.addLabel("open", 0)
    .to(".loader-count, .loader-skip", { yPercent: 60, opacity: 0, duration: .4, ease: "power2.in" }, 0)
    .call(() => pluck(sigString), null, 0)
    .to(spark, { attr: { r: 70 }, opacity: 0, duration: .5, ease: "power2.out" }, 0)
    .to(".mandala", { opacity: 0, scale: 1.08, duration: .6, ease: "power2.out" }, 0)

  // 2. house lights: the dark lifts off a closed curtain with the logo in a follow spot
    .addLabel("house", .3)
    .to(".loader-ink", { opacity: 0, duration: .7, ease: "power2.inOut" }, "house")
    .fromTo(".fc-spot", { opacity: 0, scale: .8 }, { opacity: 1, scale: 1, duration: .7, ease: "power2.out" }, "house")

  // 3. the logo takes its seat in the header
    .to(sig, { x: fly.x, y: fly.y, scale: fly.scale, duration: .8, ease: "expo.inOut" }, "house+=.22")
    .set(".site-header .wordmark .rise", { yPercent: 0 }, 0)
    .fromTo(".wordmark", { opacity: 0 }, { opacity: 1, duration: .01 }, "house+=1.0")
    .set(sig, { opacity: 0 }, "house+=1.03")

  // 4. the curtain parts while the logo is still in flight; the hem trails a little behind the top
    .addLabel("curtain", .85)
    .to(".fc-spot", { opacity: 0, duration: .45, ease: "power1.in" }, "curtain")
    .fromTo(".fc", { scaleX: 1 }, { scaleX: .14, duration: 1.25, ease: "power4.inOut" }, "curtain")
    .to(".fc-l", { keyframes: { skewX: [0, 2.6, 0] }, duration: 1.25, ease: "power1.inOut" }, "curtain")
    .to(".fc-r", { keyframes: { skewX: [0, -2.6, 0] }, duration: 1.25, ease: "power1.inOut" }, "curtain")

  // 5. the set assembles behind it, far layers first, each racking into focus as it lands
    .fromTo(".l-dark", { opacity: .7 }, { opacity: .22, duration: 1.9, ease: "power2.inOut" }, "curtain+=.15")
    .fromTo(".g-back", { scale: 1.18 }, { scale: 1, duration: 2.1 }, "curtain")
    .fromTo(".orb-wrap", { scale: .5, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.6 }, "curtain+=.3")
    .fromTo(".orb-shade", { opacity: .7 }, { opacity: 0, duration: 1.4, ease: "power2.inOut" }, "curtain+=.75")
    .fromTo(".orb-ring", { scale: 1.14, opacity: 0 }, { scale: 1, opacity: .92, duration: 1.7 }, "curtain+=.85")
    .fromTo(".set-drape-l .piece", { x: () => -.48 * setW(".set-drape-l") }, { x: 0, duration: 1.3 }, "curtain+=.05")
    .fromTo(".set-drape-r .piece", { x: () => .48 * setW(".set-drape-r") }, { x: 0, duration: 1.3 }, "curtain+=.05")
    .fromTo(".set-valance .piece", { yPercent: -110 }, { yPercent: 0, duration: 1.2 }, "curtain+=.22")
    .fromTo(".set .soft", { opacity: 1 }, { opacity: 0, duration: 1.1, ease: "power2.in" }, "curtain+=.35")
    .fromTo(".g-rig, .g-beams", { yPercent: ph ? -12 : -14 }, { yPercent: 0, duration: 1.1 }, ph ? "curtain+=.8" : "curtain+=.38")
    .fromTo(".g-rig", { opacity: 0 }, { opacity: 1, duration: .8 }, ph ? "curtain+=.8" : "curtain+=.38")
    .fromTo(".lamp img", { rotation: i => (i % 2 ? 22 : -22) }, { rotation: 0, duration: 1.9, ease: "elastic.out(1, .4)", stagger: .06 }, ph ? "curtain+=.84" : "curtain+=.42")
    .set(players, { "--b": .14 }, 0);
  // the musicians take their places in the dark, centre first, still silhouettes
  order.forEach((i, n) => {
    tl.fromTo(players[i], { y: 70, scale: .82, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 1.15 }, `curtain+=${.32 + n * .08}`);
  });

  // 6. lamps flicker on from the centre out, and each one finds its musician
  tl.addLabel("lights", 1.75)
    .fromTo(".l-glow", { opacity: 0, scale: .6 }, { opacity: 1, scale: 1, duration: 1.8, ease: "power2.out" }, "lights")
    .fromTo(dust, { level: 0 }, { level: 1, duration: 1.4, ease: "none" }, "lights+=.4");
  order.forEach((i, n) => {
    const at = 1.8 + n * .12, b = beams[i], sweep = (i < 2 ? -1 : 1) * 7;
    b._sweep = sweep;
    tl.fromTo(flares[i], { opacity: 0 }, { keyframes: { opacity: [0, 1, .3, 1, .65, 1] }, duration: .45, ease: "none" }, at)
      .fromTo(b, { opacity: 0 }, { keyframes: { opacity: [0, .85, .2, 1, .55, 1] }, duration: .45, ease: "none" }, at)
      .fromTo(b, { rotation: beamBase[i] + sweep }, { rotation: beamBase[i], duration: 1.1, ease: "power2.out", onComplete: () => { b._sweep = 0; } }, at)
      .fromTo(players[i], { "--b": .14 }, { "--b": 1, duration: .7, ease: "power2.out" }, at + .1)
      .fromTo(pools[i], { opacity: 0 }, { opacity: .8, duration: .6, ease: "power2.out" }, at + .15);
  });

  // 7. the lotus plants swing up in front of the lens, a little out of focus, then the words
  tl.addLabel("plants", 2.0)
    .from(".fg", { yPercent: 70, scale: 1.5, opacity: 0, rotation: i => (i % 2 ? "+=14" : "-=14"), duration: 1.4, stagger: .08 }, "plants")
    .addLabel("text", 2.25)
    .from(".hero-copy .label .rise", { yPercent: 130, duration: .8, stagger: .1 }, "text")
    .from(".hero h1 .tl", { yPercent: 115, rotation: 3, duration: 1.1, stagger: .09 }, "text+=.06")
    .from(".lede .rise", { yPercent: 110, duration: .9 }, "text+=.45")
    .from(".jf-mark .tl", { yPercent: 120, rotation: -6, duration: 1.05 }, "text+=.18")
    .from(".jf-date .rise, .jf-count .rise", { yPercent: 115, duration: .9, stagger: .08 }, "text+=.4")
    .from(".hero-actions > *", { y: 30, opacity: 0, duration: .8 }, "text+=.55")
    .from(".site-nav .rise, .sound .rise", { yPercent: 110, duration: .8, stagger: .05 }, "text+=.25")
    .from(".sound", { opacity: 0, duration: .6 }, "text+=.25")
    .from(".scroll-cue", { opacity: 0, y: 20, duration: 1 }, "text+=.7")
    .call(finishIntro);
  return tl;
}

let introFinished = false;
function finishIntro() {
  if (introFinished) return;
  introFinished = true;
  root.classList.add("intro-done");
  root.classList.remove("is-loading");
  if (lenis) lenis.start();
  beams.forEach(b => { b._sweep = 0; });
  startAmbient();
  // The scrubbed dive records start values when it is built, so build it only once the stage is in its
  // final state, one frame later: a skip or ?seek jumps the intro to its end and GSAP writes some of
  // those end values lazily at the end of the frame.
  requestAnimationFrame(() => {
    setupScroll();
    if (hasST) ScrollTrigger.refresh();
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (target && target.id !== "top") requestAnimationFrame(() => target.scrollIntoView());
  });
}

/* settle everything in its lit state without the intro (reduced motion / no GSAP / hash visits) */
function litStill() {
  beams.forEach((b, i) => { b.style.opacity = 1; flares[i].style.opacity = 1; pools[i].style.opacity = .8; });
  $(".l-dark").style.opacity = .22;
  dust.level = 1;
}

/* ---------------- ambient life on the stage, only while the stage is on screen ---------------- */
let heroVisible = true, diveP = 0;
const ambient = [];
let ambientStarted = false;
function startAmbient() {
  if (ambientStarted) return;
  ambientStarted = true;
  dust.start();
  if (reducedMotion.matches || !hasGsap) return;
  startParallax();
  // beams breathe on their lamps and the lenses twinkle (each is its own composited layer: no repaint)
  const beamRot = beams.map(b => gsap.quickSetter(b, "rotation", "deg"));
  const flareScale = flares.map(f => gsap.quickSetter(f, "scale"));
  const sway = t => {
    if (diveP > .3) return;
    beams.forEach((b, i) => {
      const w = t * 6.2832 / (6.8 + i * .8) + i * 1.7;
      beamRot[i](beamBase[i] + Math.sin(w) * 2.2);
      flareScale[i](1 + Math.sin(w * 2.3 + i) * .07);
    });
  };
  gsap.ticker.add(sway);
  ambient.push(gsap.to(".fg", { rotation: i => (i % 2 ? "+=1.5" : "-=1.5"), duration: 4, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: .6 }));
  whileVisible($(".hero-pin"), () => { heroVisible = true; dust.visible = true; gsap.ticker.add(sway); ambient.forEach(t => t.resume()); },
    () => { heroVisible = false; dust.visible = false; gsap.ticker.remove(sway); ambient.forEach(t => t.pause()); });
}

/* ---------------- depth parallax: a few depth groups follow the pointer, and stop when settled ---------------- */
function startParallax() {
  if (matchMedia("(hover: none)").matches) return;
  const layers = $$(".stage [data-depth]").map(el => ({ x: gsap.quickSetter(el, "x", "px"), y: gsap.quickSetter(el, "y", "px"), d: +el.dataset.depth, cx: 0, cy: 0 }));
  let px = 0, py = 0, running = false;
  const tick = () => {
    if (!heroVisible || diveP > .001) { running = false; gsap.ticker.remove(tick); return; }
    let moving = false;
    for (const L of layers) {
      const tx = -px * L.d * 1.3, ty = -py * L.d * .7;
      const dx = (tx - L.cx) * .08, dy = (ty - L.cy) * .08;
      if (Math.abs(dx) + Math.abs(dy) > .01) moving = true;
      L.cx += dx; L.cy += dy;
      L.x(L.cx); L.y(L.cy);
    }
    if (!moving) { running = false; gsap.ticker.remove(tick); }
  };
  addEventListener("pointermove", e => {
    px = e.clientX / innerWidth - .5;
    py = e.clientY / innerHeight - .5;
    if (!running && heroVisible && diveP <= .001) { running = true; gsap.ticker.add(tick); }
  }, { passive: true });
}

/* ---------------- players: hover lights them, click plays them (when sound is on) ---------------- */
const tag = $(".player-tag"), tagText = $(".player-tag span");
function focusPlayer(i) {
  dust.focus = i;
  if (hasGsap) {
    gsap.to(beams, { opacity: (k) => i < 0 ? 1 : (k === i ? 1 : .22), duration: .45, overwrite: "auto" });
    gsap.to(flares, { opacity: (k) => i < 0 ? 1 : (k === i ? 1 : .35), duration: .45, overwrite: "auto" });
  }
  if (i < 0) { tag.classList.remove("on"); return; }
  const p = players[i];
  tagText.textContent = p.dataset.name;
  tag.style.left = `${p.offsetLeft + p.offsetWidth / 2}px`;
  tag.style.top = `${p.offsetTop - 6}px`;
  tag.classList.add("on");
}
players.forEach((p, i) => {
  p.addEventListener("pointerenter", () => root.classList.contains("intro-done") && diveP < .01 && focusPlayer(i));
  p.addEventListener("pointerleave", () => focusPlayer(-1));
  p.addEventListener("focus", () => focusPlayer(i));
  p.addEventListener("blur", () => focusPlayer(-1));
  p.addEventListener("click", () => {
    if (hasGsap) gsap.fromTo(p, { scaleY: .94, scaleX: 1.04 }, { scaleY: 1, scaleX: 1, duration: .7, ease: "elastic.out(1, .35)" });
    sound.play(i);
  });
});

/* ---------------- sound: synthesized tanpura drone + one phrase per instrument ---------------- */
const sound = (() => {
  let ctx = null, out = null, on = false, timer = 0, buffers = null;
  const SA = 138.59;                                              // C#3, a common male Sa
  function ks(freq, secs, damp = .9965, bright = .5) {             // Karplus-Strong pluck, rendered once
    const sr = ctx.sampleRate, n = Math.floor(sr * secs), N = Math.round(sr / freq);
    const buf = ctx.createBuffer(1, n, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const cur = ring[idx];
      const next = damp * (bright * cur + (1 - bright) * prev);
      prev = cur; ring[idx] = next; idx = (idx + 1) % N;
      d[i] = cur + .35 * Math.tanh(cur * 3);                       // a little jawari buzz
    }
    return buf;
  }
  function verb() {
    const sr = ctx.sampleRate, len = sr * 2.6, ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
    const cv = ctx.createConvolver(); cv.buffer = ir; return cv;
  }
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0;
    const wet = ctx.createGain(); wet.gain.value = .35;
    const v = verb();
    out.connect(ctx.destination); out.connect(v); v.connect(wet); wet.connect(ctx.destination);
    buffers = { pa: ks(SA * .75, 5.5), sa: ks(SA, 5.5), saHi: ks(SA, 5.5, .9968, .55), saLo: ks(SA / 2, 6, .997, .45) };
  }
  function pluckBuf(buf, t, gain = .32) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf; g.gain.value = gain; s.connect(g); g.connect(out); s.start(t);
  }
  function cycle() {                                               // Pa - Sa - Sa - Sa(lower), about 4.4 s
    const t = ctx.currentTime + .05, step = 1.1;
    pluckBuf(buffers.pa, t); pluckBuf(buffers.sa, t + step); pluckBuf(buffers.saHi, t + step * 2); pluckBuf(buffers.saLo, t + step * 3, .4);
    timer = setTimeout(cycle, step * 4 * 1000);
  }
  function tone(type, f, t, dur, { gain = .18, vib = 0, glideTo = 0, filter = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur * .6);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(.12, dur * .3)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    let node = o;
    if (filter) { const f2 = ctx.createBiquadFilter(); f2.type = "lowpass"; f2.frequency.value = filter; o.connect(f2); node = f2; }
    node.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
  }
  const YAMAN = [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8, 2];  // Sa Re Ga Ma# Pa Dha Ni Sa'
  const phrase = () => { const a = Math.floor(Math.random() * 4); return [YAMAN[a], YAMAN[a + 1], YAMAN[a + 2], YAMAN[a + 1]]; };
  const PLAY = [
    t => { [0, .22, .44, .55, .77].forEach((dt, k) => { tone("sine", k % 2 ? 330 : 260, t + dt, .35, { gain: .3, glideTo: k % 2 ? 300 : 230 }); if (k % 3 === 0) tone("sine", 95, t + dt, .5, { gain: .35, glideTo: 70 }); }); },
    t => { const p = phrase(); p.forEach((r, k) => tone("sawtooth", SA * 2 * r, t + k * .42, .6, { gain: .07, vib: 4, filter: 1400 })); },
    t => { phrase().forEach((r, k) => pluckBuf(ks(SA * 2 * r, 1.6, .996, .6), t + k * .2, .3)); },
    t => { const p = phrase(); tone("sawtooth", SA * 2 * p[0], t, 1.6, { gain: .08, vib: 5, glideTo: SA * 2 * p[2], filter: 1800 }); },
    t => { phrase().forEach((r, k) => tone("sine", SA * 4 * r, t + k * .3, .5, { gain: .16, vib: 6 })); },
  ];
  const btn = $(".sound"), label = $(".sound-label");
  btn.addEventListener("click", () => {
    if (!ctx) init();
    on = !on;
    btn.setAttribute("aria-pressed", String(on));
    label.textContent = on ? "Sound on" : "Sound off";
    btn.setAttribute("aria-label", on ? "Stop the tanpura drone" : "Play a tanpura drone");
    if (on) { ctx.resume(); out.gain.setTargetAtTime(.9, ctx.currentTime, .4); cycle(); }
    else { out.gain.setTargetAtTime(0, ctx.currentTime, .25); clearTimeout(timer); }
  });
  return { play(i) { if (on && ctx) PLAY[i](ctx.currentTime + .02); } };
})();

/* ---------------- scroll ---------------- */
/* The dive: the set comes apart toward the camera, the orb is centred and filled to the frame, then the
   camera keeps flying into it. Only the orb layer is scaled (by the compositor, from its one raster), so
   it softens as it grows the way a lens would. Once it covers the screen the stage behind it fades out,
   the orb swaps for a copy with a hole at its centre, and the hole widens onto the pond, which is already
   sitting under the pinned stage. */
let scrollReady = false;
let pondVeiled = false;                                            // true while the pinned stage covers the pond
function setupScroll() {
  if (scrollReady) return;
  scrollReady = true;
  if (!hasST || reducedMotion.matches) { staticFallbacks(); return; }
  setupDive();
  setupPond();
}

/* The orb past the point where it fills the frame, drawn in WebGL: the lotus disc with its halo and
   gold outline, crossfading to a copy with a clear centre (orb-portal.webp) that opens onto the pond.
   Same geometry as the page orb, so the handover is invisible. */
function portalGL() {
  const canvas = $(".portal-gl");
  const gl = canvas && canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const fs = `precision mediump float;
    uniform vec2 R; uniform vec2 C; uniform float Rad; uniform float Sc; uniform float Sw; uniform sampler2D A; uniform sampler2D B;
    void main(){
      vec2 q = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
      vec2 v = q - C; float d = length(v);
      float t = d / (Rad * 1.6);                                   // .orb-halo: inset -30%, radial-gradient(closest-side, ...)
      vec4 h0 = vec4(.314, .412, .745, 1.) * .533, h1 = vec4(.298, .165, .58, 1.) * .267;
      vec4 col = t < .52 ? h0 : (t < .7 ? mix(h0, h1, (t - .52) / .18) : mix(h1, vec4(0.), clamp((t - .7) / .3, 0., 1.)));
      vec2 uv = v / (Rad * 1.08) * .5 + .5;                        // .orb-img is scaled 1.08 inside the round clip
      vec4 o = mix(texture2D(A, uv), texture2D(B, uv), Sw) * clamp(Rad - d + .5, 0., 1.);
      col = col * (1. - o.a) + o;
      float ra = clamp(Sc + .5 - abs(d - Rad), 0., 1.) * .333;     // outline: 2px #f3a71255, offset -1px
      col = col * (1. - ra) + vec4(.953, .655, .071, 1.) * ra;
      gl_FragColor = col;
    }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {}; ["R", "C", "Rad", "Sc", "Sw", "A", "B"].forEach(k => { U[k] = gl.getUniformLocation(pr, k); });
  gl.uniform1i(U.A, 0); gl.uniform1i(U.B, 1);
  let ready = 0, shown = false;
  ["assets/layers/orb.webp", "assets/layers/orb-portal.webp"].forEach((src, i) => {
    const im = new Image();
    im.onload = () => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready++;
    };
    im.src = src;
  });
  return {
    get ready() { return ready === 2; },
    show(on) { if (on !== shown) { shown = on; canvas.style.opacity = on ? "1" : "0"; } },
    draw(cx, cy, rad, sc, sw) {
      const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.R, w, h); gl.uniform2f(U.C, cx * k, cy * k); gl.uniform1f(U.Rad, rad * k); gl.uniform1f(U.Sc, sc * k); gl.uniform1f(U.Sw, sw);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

function setupDive() {
  const pin = $(".hero-pin"), ens = $(".g-orb .ensemble"), orbWrap = $(".orb-wrap"), pondEl = $(".pond"), gOrb = $(".g-orb");
  const glp = portalGL();
  let G = null, glOn = false;
  const measure = () => {                                         // layout offsets ignore transforms, so this holds mid-dive
    const W = pin.clientWidth, H = pin.clientHeight;
    const ex = (W - ens.offsetWidth) / 2, ey = H - ens.offsetHeight;
    const d = orbWrap.offsetWidth, ox = ex + orbWrap.offsetLeft + d / 2, oy = ey + orbWrap.offsetTop + d / 2;
    const half = Math.hypot(W, H) / 2;
    // s1: the orb fills the frame; s2: it covers the corners; s3: its clear centre covers the corners
    G = { W, H, d, dx: W / 2 - ox, dy: H / 2 - oy, s1: .86 * Math.min(W, H) / d, s2: 1.04 * half / (d / 2), s3: 1.04 * half / (.035 * 1.08 * d / 2) };
  };
  measure();
  ScrollTrigger.addEventListener("refreshInit", measure);
  root.classList.add("dive-on");                                  // the pond now tucks under the pinned stage
  const flies = $$(".fly").map((el, i) => ({ el, a: +el.dataset.a * Math.PI / 180, dep: +el.dataset.d, s: .4 + i * .06, spin: i % 2 ? 1 : -1, on: false }));
  const ease2 = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let lastP = -1;

  const dive = gsap.timeline({
    scrollTrigger: { trigger: ".hero", start: "top top", end: "+=220%", scrub: .7, pin: true, anticipatePin: 1, invalidateOnRefresh: true },
    defaults: { ease: "none" },
    onUpdate: () => portal(dive.progress()),
  });
  function portal(p) {
    if (Math.abs(p - lastP) < 1e-5) return;
    lastP = p;
    diveP = p;
    pondVeiled = p < .58;
    pondEl.style.opacity = p < .46 ? "0" : "";            // fully behind the stage until then
    dust.level = p > .002 ? 0 : 1;
    if (p > .002) dust.stop(); else if (heroVisible) dust.start();
    // the camera: centre the orb and fill the frame with it, then fly in at a steady rate (exponential zoom)
    let s, k;
    if (p < .42) { k = ease2(p / .42); s = lerp(1, G.s1, k); }
    else if (p < .58) { k = 1; const u = (p - .42) / .16; s = G.s1 * Math.pow(G.s2 / G.s1, u * u); }
    else { k = 1; s = G.s2 * Math.pow(G.s3 / G.s2, (p - .58) / .42); }
    // the page orb only ever zooms to s1 (so its layer is never rastered at a huge scale); past that the
    // canvas draws it. Without WebGL the zoom stops at s2 and the orb dissolves onto the pond instead.
    const gl = glp && glp.ready && p >= .42;
    if (gl) {
      if (!glOn) { glOn = true; orbWrap.style.opacity = "0"; }
      glp.show(p < .995);
      if (p < .995) glp.draw(G.W / 2 + (gsap.getProperty(gOrb, "x") || 0), G.H / 2 + (gsap.getProperty(gOrb, "y") || 0), G.d / 2 * s, s, clamp01((p - .58) / .05));
    } else {
      if (glOn) { glOn = false; glp.show(false); }
      if (glp && glp.ready) s = Math.min(s, G.s1);
      else if (p >= .58) s = G.s2 * (1 + (p - .58) * .8);
      orbWrap.style.opacity = glp && glp.ready ? "" : String(1 - clamp01((p - .6) / .12));
      orbWrap.style.transform = `translate(${(G.dx * k).toFixed(1)}px, ${(G.dy * k).toFixed(1)}px) scale(${s.toFixed(4)})`;
    }
    // petals and leaves come out of the depth and pass the lens
    const minWH = Math.min(G.W, G.H);
    for (const f of flies) {
      const u = clamp01((p - f.s) / .3);
      if (u <= 0 || u >= 1) { if (f.on) { f.el.style.opacity = 0; f.on = false; } continue; }
      f.on = true;
      const z = 7 - 6.5 * u, inv = 1 / z;                          // z: 7 (far) to .5 (at the lens)
      const R = minWH * .4 * f.dep * inv;
      f.el.style.opacity = Math.min(1, u / .14, (1 - u) / .22).toFixed(3);
      f.el.style.transform = `translate(${(Math.cos(f.a) * R).toFixed(1)}px, ${(Math.sin(f.a) * R).toFixed(1)}px) scale(${(inv * .9).toFixed(3)}) rotate(${(f.spin * u * 50).toFixed(1)}deg)`;
    }
  }
  portal(0);

  // the words leave first, pulled apart (no blur: blurring text every frame is what made this lag)
  dive.fromTo(".hero-left", { x: 0, y: 0, opacity: 1 }, { x: () => (phone() ? 0 : -innerWidth * .08), y: () => (phone() ? -60 : 0), opacity: 0, duration: .2 }, 0)
    .fromTo(".hero-right", { x: 0, y: 0, opacity: 1 }, { x: () => (phone() ? 0 : innerWidth * .08), y: () => (phone() ? -40 : 0), opacity: 0, duration: .2 }, 0)
  // the set comes apart toward the camera
    .fromTo(".set-drape-l .piece:not(.soft)", { x: 0 }, { x: () => -.7 * $(".set-drape-l").offsetWidth, duration: .36 }, 0)
    .fromTo(".set-drape-r .piece:not(.soft)", { x: 0 }, { x: () => .7 * $(".set-drape-r").offsetWidth, duration: .36 }, 0)
    .fromTo(".set-valance .piece:not(.soft)", { yPercent: 0 }, { yPercent: -110, duration: .32 }, 0)
    .fromTo(".g-rig, .g-beams", { yPercent: 0, opacity: 1 }, { yPercent: -30, opacity: 0, duration: .25 }, 0)
    .fromTo(".fg", { yPercent: 0, scale: 1, opacity: 1 }, { yPercent: 60, scale: 1.7, opacity: 0, duration: .3, stagger: .015 }, 0)
    .fromTo(".l-dark", { opacity: .22 }, { opacity: .7, duration: .4, immediateRender: false }, 0)
    .fromTo(".orb-ring", { opacity: .92, scale: 1 }, { opacity: 0, scale: 1.12, duration: .26 }, .02)
    .fromTo(".pool", { opacity: .8 }, { opacity: 0, duration: .2 }, 0)
  // once the orb covers the frame, the stage behind it goes (opacity only: no visibility flips),
  // so its hole can open onto the pond
    .fromTo(".g-back, .g-players", { opacity: 1 }, { opacity: 0, duration: .02 }, .585)
    .fromTo(".l-dark", { opacity: .7 }, { opacity: 0, duration: .02 }, .585);
  const part = [-1, -.6, 0, .6, 1];
  players.forEach((pl, i) => dive.fromTo(pl, { x: 0, yPercent: 0, scale: 1, opacity: 1 }, { x: () => part[i] * innerWidth * .34, yPercent: i === 2 ? 45 : 14, scale: 1.3, opacity: 0, duration: .38, ease: "power1.in" }, .03 + Math.abs(part[i]) * .03));
  dive.set({}, {}, 1);
}

function setupPond() {
  // lily pads drift at their own speeds as the pond scrolls past
  gsap.utils.toArray(".lily").forEach(el => gsap.fromTo(el, { yPercent: 0 }, { yPercent: +el.dataset.speed * 6, ease: "none",
    scrollTrigger: { trigger: ".pond", start: "top bottom", end: "bottom top", scrub: true } }));

  // About: lotus stems rise out of the water
  gsap.fromTo(".al", { yPercent: 62, rotation: i => [-6, 8, -4, 6][i] }, { yPercent: 0, rotation: 0, stagger: .08, ease: "none",
    scrollTrigger: { trigger: ".about-grid", start: "top 85%", end: "center 55%", scrub: 1 } });

  // About heading: the words rise, then each photo slot opens from its centre (Annnimate inline-image-headline)
  const iih = $(".iih");
  if (iih) {
    const parts = [];
    [...iih.childNodes].forEach(n => {
      if (n.nodeType === 3) n.textContent.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) parts.push(document.createTextNode(" ")); else { const w = document.createElement("span"); w.className = "w"; w.innerHTML = `<span>${t}</span>`; parts.push(w); } });
      else { const w = document.createElement("span"); w.className = "w ws"; w.append(n); parts.push(w); }
    });
    iih.textContent = "";
    parts.forEach(p => iih.append(p));
    iih.classList.add("split");
    const words = $$(".w > span", iih).filter(el => !el.classList.contains("slot"));
    const slots = $$(".slot", iih).map(el => ({ el, img: $("img", el), t: 0 }));
    const openSlot = s => { const t = Math.max(s.t, .002), z = lerp(1.5, 1, s.t); s.el.style.transform = `scaleX(${t.toFixed(4)})`; s.img.style.transform = `scale(${(z / t).toFixed(4)}, ${z.toFixed(4)})`; };
    slots.forEach(openSlot);
    gsap.set(words, { yPercent: 110, rotation: 4 });
    gsap.timeline({ scrollTrigger: { trigger: iih, start: "top 62%" },
      onStart: () => words.forEach(el => { el.style.willChange = "transform"; }),
      onComplete: () => words.forEach(el => { el.style.willChange = ""; }) })
      .to(words, { yPercent: 0, rotation: 0, duration: 1, stagger: .04, ease: "expo.out" })
      .to(slots, { t: 1, duration: 1.2, stagger: .15, ease: "expo.inOut", onUpdate() { this.targets().forEach(openSlot); } }, .45);
  }

  // About: a focus frame steps through the founders' names (Annnimate focus-text). Four corner marks
  // move as their own layers; the only paint is one name changing colour.
  const fp = $(".focus-p");
  if (fp && !phone()) {
    const marks = [0, 1, 2, 3].map(k => { const m = document.createElement("i"); m.className = `ffc ffc-${k}`; m.setAttribute("aria-hidden", "true"); fp.append(m); return m; });
    const names = $$(".fname", fp);
    let cur = -1;
    const show = i => {
      if (i === cur) return;
      if (cur >= 0) names[cur].classList.remove("on");
      cur = i;
      if (i < 0) return;
      const n = names[i];
      n.classList.add("on");
      const x0 = n.offsetLeft - 6, y0 = n.offsetTop - 4, x1 = n.offsetLeft + n.offsetWidth - 3, y1 = n.offsetTop + n.offsetHeight - 5;
      [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([x, y], k) => gsap.to(marks[k], { x, y, duration: .55, ease: "expo.out", overwrite: true }));
    };
    ScrollTrigger.create({ trigger: fp, start: "top 72%", end: "bottom 22%",
      onToggle: self => { fp.classList.toggle("focusing", self.isActive); if (!self.isActive) show(-1); },
      onUpdate: self => show(Math.min(names.length - 1, Math.floor(self.progress * names.length))) });
  }

  // stats rise from the water, leaning out and straightening as they land (Annnimate rising-stats)
  gsap.from(".stats > div", { yPercent: 70, rotation: i => [-8, 0, 8][i], opacity: 0, duration: 1.1, stagger: .12, ease: "back.out(1.5)",
    scrollTrigger: { trigger: ".stats", start: "top 84%" } });
  $$("[data-count]").forEach(el => {
    const suf = el.dataset.suffix || "", end = +el.dataset.count, from = !suf && end > 1900 && end < 2100 ? 1900 : 0;
    const o = { v: from };
    ScrollTrigger.create({ trigger: el, start: "top 82%", once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 1.8, ease: "power3.out", onUpdate: () => { el.textContent = Math.round(o.v) + suf; } }) });
  });

  // split zoom (Janfest, Join IMG): the photo opens between the halves of the line (Annnimate text-split-zoom).
  // The line is laid out open; the words slide in over the gap and the photo box is scaled from its centre
  // with the picture counter-scaled inside, so nothing is relaid out or repainted while scrolling.
  $$(".split-zoom").forEach(h => {
    const words = $$(".sz-word", h), box = $(".sz-photo", h), img = $("img", box);
    let shift = 0;
    const fit = () => {
      const fs = parseFloat(getComputedStyle(h).fontSize), room = h.clientWidth;
      const ww = words.reduce((w, el) => w + el.offsetWidth, 0);
      h.style.setProperty("--sz-w", Math.max(60, Math.min(innerWidth * .42, 640, room - ww - fs * .3 - 24)) + "px");
      shift = box.offsetWidth / 2 + parseFloat(getComputedStyle(box).marginLeft);
    };
    fit();
    ScrollTrigger.addEventListener("refreshInit", fit);
    const o = { t: 0 };
    const apply = () => {
      const t = Math.max(o.t, .002), z = lerp(1.45, 1, o.t), sh = (1 - o.t) * shift;
      box.style.transform = `scaleX(${t.toFixed(4)})`;
      img.style.transform = `scale(${(z / t).toFixed(4)}, ${z.toFixed(4)})`;
      words[0].style.transform = `translateX(${sh.toFixed(1)}px)`;
      words[1].style.transform = `translateX(${(-sh).toFixed(1)}px)`;
    };
    apply();
    gsap.to(o, { t: 1, ease: "power2.inOut", onUpdate: apply,
      scrollTrigger: { trigger: h, start: "top 88%", end: "center 42%", scrub: .6, onRefresh: apply } });
  });

  // Janfest arch: the number climbs, the lotuses swing in, stems fading into the arch
  $$(".arch-num .days-left").forEach(el => {
    const end = +el.textContent, o = { v: 0 };
    if (!end) return;
    ScrollTrigger.create({ trigger: el, start: "top 85%", once: true,
      onEnter: () => gsap.to(o, { v: end, duration: 1.6, ease: "power2.out", onUpdate: () => { el.textContent = Math.round(o.v); } }) });
  });
  gsap.from(".arch-lotus", { scale: .3, rotation: i => (i ? -60 : 60), opacity: 0, duration: 1.4, ease: "back.out(1.5)", stagger: .12,
    scrollTrigger: { trigger: ".arch-wrap", start: "top 75%" } });

  // Kishori Amonkar: the photo opens through the jharokha arch while the picture holds still (Annnimate shape-reveal)
  const sr = $(".shape-reveal");
  if (sr) {
    const win = $(".sr-window", sr), pic = $("img", win);
    gsap.timeline({ scrollTrigger: { trigger: sr, start: "top 92%", end: "center 52%", scrub: .6 } })
      .fromTo(win, { scale: .42 }, { scale: 1, ease: "power2.out", onUpdate() { gsap.set(pic, { scale: 1 / gsap.getProperty(win, "scale") }); } })
      .fromTo($("figcaption", sr), { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .3 }, .7);
  }

  setupWse(true);

  // Events rail: horizontal on wide screens; cards away from the centre shrink and dim (Annnimate lens-rail).
  // Positions come from cached layout and the tween's own x, so the lens never reads layout mid-scroll.
  gsap.matchMedia().add("(min-width: 901px) and (min-aspect-ratio: 4/5)", () => {
    {
      const track = $(".events-track"), cards = $$(".ev", track);
      let base = [], x = 0, D = 0;
      const dist = () => Math.max(0, track.scrollWidth - track.clientWidth);
      const cache = () => { const left = track.getBoundingClientRect().left - (gsap.getProperty(track, "x") || 0); base = cards.map(el => left + el.offsetLeft + el.offsetWidth / 2); D = dist(); };
      // cards stay opaque; a dark sheet inside each one dims it, so the pond never shows through a card
      const dims = cards.map(el => el.querySelector(".ev-dim") || el.appendChild(Object.assign(document.createElement("i"), { className: "ev-dim" })));
      const setters = cards.map((el, i) => ({ s: gsap.quickSetter(el, "scale"), o: gsap.quickSetter(dims[i], "opacity") }));
      const fill = gsap.quickSetter(".rm-line i", "scaleX"), countEl = $(".rm-count b");
      const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
      let shown = -1;
      const lens = () => {
        const c = innerWidth / 2;
        let near = 0, best = Infinity;
        base.forEach((b, i) => {
          const d = Math.abs(b + x - c), k = Math.min(1, d / (innerWidth * .62));
          setters[i].s(1.02 - k * .1); setters[i].o(k * .5);
          if (d < best) { best = d; near = i; }
        });
        fill(D ? Math.min(1, -x / D) : 1);
        if (near !== shown && countEl) { shown = near; countEl.textContent = ROMAN[near] || String(near + 1); }
      };
      gsap.to(track, { x: () => -dist(), ease: "none", onUpdate() { x = gsap.getProperty(track, "x"); lens(); },
        scrollTrigger: { trigger: ".events-rail", start: "top top", end: () => "+=" + dist(), pin: true, scrub: .6, invalidateOnRefresh: true, onRefresh: () => { cache(); x = gsap.getProperty(track, "x"); lens(); } } });
      cache(); lens();
    }
    return () => { $$(".ev").forEach(el => gsap.set(el, { clearProps: "scale" })); $$(".ev-dim").forEach(el => el.remove()); };
  });

  // v4 ornaments: mandalas turn with the scroll; stickers pop on with a tilt and drift (Annnimate parallax + popping)
  $$(".orn-mandala").forEach(m => gsap.fromTo(m, { rotation: -40, scale: .9 }, { rotation: 40, scale: 1, ease: "none",
    scrollTrigger: { trigger: m.parentElement, start: "top bottom", end: "bottom top", scrub: true } }));
  $$(".sticker").forEach((st, i) => {
    const tilt = [-9, 8, -6, 10][i % 4];
    gsap.fromTo(st, { scale: 0, rotation: tilt * 3 }, { scale: 1, rotation: tilt, duration: 1.1, ease: "back.out(2.2)",
      scrollTrigger: { trigger: st, start: "top 92%" } });
    gsap.to(st, { yPercent: -40, ease: "none", scrollTrigger: { trigger: st.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  });

  // membership tickets (back to the v2 reveal the user liked): each opens out of its bottom centre while it
  // rises and straightens, then pops a touch past full size and settles (Annnimate rising-cards).
  // The clip ends past the edges so the offset shadow and the stub notches are never cut.
  $$(".ticket").forEach((t, i) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: ".tickets", start: `top ${94 - i * 4}%`, end: `top ${44 - i * 4}%`, scrub: .8 } });
    tl.fromTo(t, { clipPath: "inset(100% 50% 0% 50%)", y: 150, rotation: [-6, 0, 6][i] || 0, scale: .92 },
      { clipPath: "inset(-6% -18px -18px -6%)", y: 0, rotation: 0, scale: 1.04, ease: "power3.out", duration: .8 })
      .to(t, { scale: 1, ease: "back.out(2)", duration: .2 });
  });

  // footer: uncovered with a parallax scrub, then its words rise through their masks (Annnimate dock-footer)
  gsap.fromTo(".ft-inner", { yPercent: -28 }, { yPercent: 0, ease: "none",
    scrollTrigger: { trigger: ".site-footer", start: "top bottom", end: "bottom bottom", scrub: true } });
  gsap.from(".ft-say .m > span", { yPercent: 110, duration: 1.1, stagger: .1, ease: "expo.out", scrollTrigger: { trigger: ".ft-say", start: "top 80%" } });
  gsap.from(".ft-cols .ft-cell > *", { y: 30, opacity: 0, duration: .9, stagger: .04, ease: "expo.out", scrollTrigger: { trigger: ".ft-cols", start: "top 85%" } });
  gsap.fromTo(".ft-logo", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 2, ease: "power2.inOut",
    scrollTrigger: { trigger: ".ft-sig", start: "top 80%" } });
}

/* Events: "Seven [photo] events". The photo box grows until it fills the screen and pushes the words
   off the sides (Annnimate word-split-expand), done with one scaled frame and a counter-scaled picture. */
function setupWse(scrub) {
  const wse = $(".wse");
  if (!wse) return;
  const frame = $(".wse-frame", wse), pic = $("img", frame), line = $(".wse-line", wse);
  const [w1, w2] = $$(".wse-word", wse), gap = $(".wse-gap", wse);
  let B = null;
  const measure = () => {                                         // layout boxes in the sticky stage's space
    const W = frame.offsetWidth, H = frame.offsetHeight;
    B = { W, H, w0: gap.offsetWidth, h0: gap.offsetHeight,
      cx0: line.offsetLeft + gap.offsetLeft + gap.offsetWidth / 2 - frame.offsetLeft, cy0: line.offsetTop + gap.offsetTop + gap.offsetHeight / 2 - frame.offsetTop };
  };
  const grow = { t: 0 };
  const apply = () => {
    const e = grow.t, w = lerp(B.w0, B.W, e), h = lerp(B.h0, B.H, e);
    const cx = lerp(B.cx0, B.W / 2, e), cy = lerp(B.cy0, B.H / 2, e), z = lerp(1.3, 1, e);
    frame.style.transform = `translate(${(cx - B.W / 2).toFixed(1)}px, ${(cy - B.H / 2).toFixed(1)}px) scale(${(w / B.W).toFixed(4)}, ${(h / B.H).toFixed(4)})`;
    pic.style.transform = `scale(${(B.W / w * z).toFixed(4)}, ${(B.H / h * z).toFixed(4)})`;
    const push = (w - B.w0) / 2 * 1.15;
    w1.style.transform = `translateX(${(-push).toFixed(1)}px)`;
    w2.style.transform = `translateX(${push.toFixed(1)}px)`;
  };
  measure(); apply();
  if (!scrub) { addEventListener("resize", () => { measure(); apply(); }); return; }
  gsap.timeline({ scrollTrigger: { trigger: wse, start: "top top", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true, onRefresh: () => { measure(); apply(); } } })
    .to(grow, { t: 1, duration: .72, ease: "power2.inOut", onUpdate: apply }, .04)
    .to($(".wse-sub", wse), { opacity: 0, y: 30, duration: .14 }, .02)
    .to($(".sec-head", wse), { opacity: 0, duration: .12 }, .1)
    .fromTo($(".wse-cap", wse), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .14 }, .8)
    .set({}, {}, 1);
}

/* no GSAP or reduced motion: show every piece in its finished state */
function staticFallbacks() {
  document.documentElement.classList.add("still");               // the rail scrolls by hand instead of pinning
  setupWse(false);
  pondVeiled = false;
}

/* ---------------- pond water: three shaders from the library, ported; one opaque canvas at half size ----------------
   silk  Originkit Silk Waves (summed sines lit with exact normals) in IMG indigo with marigold glints
   pool  Originkit Curl Pool (ridged caustics on a perspective plane), lamplight on night water
   smoke Originkit Smokey Shader (domain-warped fbm), incense smoke in violet and lotus pink
   The palette darkens toward the footer (uTone) so the page changes mood as it goes, at no extra cost. */
const pond = (() => {
  const canvas = $(".pond-water");
  if (!canvas) return null;
  const still = reducedMotion.matches;
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, premultipliedAlpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const HEAD = "precision mediump float;uniform vec2 R;uniform float T;uniform vec2 M;uniform float H;uniform float D;\n";
  const SRC = {
    silk: `
    vec3 lab2rgb(vec3 c){float l=c.x+.3963377774*c.y+.2158037573*c.z;float m=c.x-.1055613458*c.y-.0638541728*c.z;float s=c.x-.0894841775*c.y-1.291485548*c.z;l=l*l*l;m=m*m*m;s=s*s*s;
      return vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s);}
    void main(){float unit=min(R.x,R.y);vec2 p=(gl_FragCoord.xy-R*.5)/unit;
      float h=0.,amp=1.,fr=1.6,nrm=0.;vec2 sl=vec2(0.);
      for(int i=0;i<5;i++){float fi=float(i);float a=fi*2.39996323+.6;vec2 dir=vec2(cos(a),sin(a));float ph=dot(p,dir)*fr+T*(.7+fi*.31)*.28;
        h+=sin(ph)*amp;sl+=dir*cos(ph)*amp*fr;nrm+=amp;amp*=.55;fr*=1.93;}
      h/=nrm;sl/=nrm;
      vec2 rel=p-(M-R*.5)/unit;float dist=length(rel);float env=exp(-(dist*dist)/(.5*.5))*H;float ring=dist*1.6*1.6-T*1.4;
      h+=sin(ring)*env*.45;sl+=(rel/max(dist,1e-4))*cos(ring)*2.56*env*.45;
      vec3 n=normalize(vec3(-sl*.5,1.));vec3 key=normalize(vec3(-.42,.58,.7));vec3 hw=normalize(key+vec3(0.,0.,1.));
      float body=dot(n,key)*.5+.5;float sp=max(dot(n,hw),0.);float gli=pow(sp,90.)+pow(sp,14.)*.12;float rim=pow(1.-n.z,4.);
      float t=clamp(mix(h*.5+.5,body,.45),0.,1.);
      vec3 tr=vec3(.16,.035,-.095),bd=vec3(.27,.05,-.15),cr=vec3(.47,.07,-.16);
      vec3 lab=t<.5?mix(tr,bd,t*2.):mix(bd,cr,t*2.-1.);
      vec3 col=lab2rgb(lab);col=mix(col,lab2rgb(cr),rim*.3);col+=gli*vec3(1.,.78,.42)*.55;
      col=pow(max(col,0.),vec3(1./2.2));
      col*=mix(1.,.55,D);
      gl_FragColor=vec4(col,1.);}`,
    pool: `
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+34.56);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
    float fbm3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vn(p);p=p*2.07+vec2(4.1,2.3);a*=.5;}return s;}
    const float HZ=.62;
    vec2 curl2(vec2 p){float e=.09;return vec2(fbm3(p+vec2(0.,e))-fbm3(p-vec2(0.,e)),-(fbm3(p+vec2(e,0.))-fbm3(p-vec2(e,0.))))/(2.*e);}
    vec2 toPlane(vec2 p){float dep=HZ-p.y;float pers=.26/(max(dep,.004)+.06);return vec2(p.x*pers*2.4,pers*2.);}
    void main(){float ar=R.x/R.y;vec2 uv=gl_FragCoord.xy/R;vec2 p=(uv-.5)*vec2(ar,1.);float t=T*.94;
      vec2 pm=(M/R-.5)*vec2(ar,1.);pm.y=min(pm.y,HZ-.06);
      vec2 qc=mix(toPlane(vec2(0.,HZ-.34)),toPlane(pm),H);
      float dep=HZ-p.y;float gate=smoothstep(-.03,.018,dep);
      vec2 q=toPlane(p);vec2 w=q+curl2(q*.55+vec2(0.,-t*1.89*.3))*2.91*.9;
      vec2 dq=q-qc;float dl=length(dq);w+=vec2(-dq.y,dq.x)*2.85*exp(-dl*dl/(9.6*9.6*.2))*H;
      float rid=1.-abs(2.*fbm3(w*.8)-1.);float web=pow(clamp(rid,0.,1.),6.5);
      float r2=1.-abs(2.*fbm3(w*1.7+5.9)-1.);web+=pow(clamp(r2,0.,1.),9.)*.5;
      float r=length(vec2((q.x-qc.x)*.52,(q.y-qc.y)*.85));float radial=clamp(1.-r/9.6,0.,1.);
      float e=gate*web*radial*radial;
      vec3 base=vec3(.30,.22,.75),high=vec3(1.,.80,.42);
      vec3 col=mix(base,high,clamp(e*1.4,0.,1.))*e*2.6*.55;
      col=clamp((col*(2.51*col+.03))/(col*(2.43*col+.59)+.14),0.,1.);
      col+=vec3(.06,.045,.14)+vec3(.05,.03,.1)*(1.-uv.y);
      col*=1.-.4*pow(clamp(length((uv-.5)*vec2(ar*.8,1.))*1.35,0.,1.),2.);
      col*=mix(1.,.55,D);
      gl_FragColor=vec4(col,1.);}`,
    smoke: `
    float hs(vec2 p){p=fract(p*vec2(127.1,311.7));p+=dot(p,p+34.45);return fract(p.x*p.y);}
    float ns(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),u.x),mix(hs(i+vec2(0.,1.)),hs(i+vec2(1.,1.)),u.x),u.y);}
    const mat2 RO=mat2(.6603,-.7509,.7509,.6603);
    float fbm4(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=RO*p*2.+vec2(3.1,1.7);a*=.5;}return s;}
    float fbm6(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*ns(p);p=RO*p*2.+vec2(3.1,1.7);a*=.5;}return s;}
    void main(){float ss=min(R.x,R.y);vec2 uv=(2.*gl_FragCoord.xy-R)/ss;vec2 mu=(2.*M-R)/ss;
      vec2 tm=uv-mu;float md=length(tm);float fo=1.-smoothstep(0.,.6,md);float core=smoothstep(0.,.21,md);vec2 rd=tm/max(md,1e-4);
      vec2 push=mix(rd,vec2(-rd.y,rd.x),.7)*fo*core*H*.6;
      vec2 p=(uv+push)*1.66;float time=T*.11;
      vec2 q=vec2(fbm4(p+time*.15),fbm4(p+vec2(5.2,1.3)-time*.1));
      vec2 r=vec2(fbm4(p+4.*q+vec2(1.7,9.2)+time*.12),fbm4(p+4.*q+vec2(8.3,2.8)-time*.09));
      float d=fbm6(p+4.*r);float n=clamp((d-.33)/(.77-.33),0.,1.);
      vec3 c0=vec3(.16,.11,.42),c1=vec3(.36,.22,.70),c2=vec3(.91,.33,.62);
      vec3 g=n<.5?mix(c0,c1,n*2.):mix(c1,c2,n*2.-1.);
      vec3 bg=vec3(.05,.04,.12);
      vec3 col=mix(bg,g,smoothstep(0.,1.,n)*.85);
      col*=mix(1.,.55,D);
      gl_FragColor=vec4(col,1.);}`,
  };
  const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
  const vsh = sh(gl.VERTEX_SHADER, vs);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const progs = {};
  let prog = null, U = null;
  function use(name) {
    if (!progs[name]) {
      const pr = gl.createProgram();
      gl.attachShader(pr, vsh); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, HEAD + SRC[name])); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); return; }
      progs[name] = pr;
    }
    prog = progs[name];
    gl.useProgram(prog);
    const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U = { R: gl.getUniformLocation(prog, "R"), T: gl.getUniformLocation(prog, "T"), M: gl.getUniformLocation(prog, "M"), H: gl.getUniformLocation(prog, "H"), D: gl.getUniformLocation(prog, "D") };
    if (!raf) draw(performance.now(), true);
  }
  const RES = .5;
  let raf = 0, visible = false, mx = .5, my = .5, tx = .5, ty = .5, hold = 0, wantHold = 0, last = 0, clock = 23;
  const pondEl = $(".pond");
  let pTop = 0, pSpan = 1;
  const measure = () => { const r = pondEl.getBoundingClientRect(); pTop = r.top + scrollY; pSpan = Math.max(1, r.height - innerHeight); };
  measure();
  addEventListener("resize", measure);
  if (hasST) ScrollTrigger.addEventListener("refresh", measure);
  addEventListener("pointermove", e => { tx = e.clientX / innerWidth; ty = 1 - e.clientY / innerHeight; wantHold = 1; }, { passive: true });
  document.addEventListener("pointerleave", () => { wantHold = 0; });
  function draw(now, once) {
    raf = 0;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (!pondVeiled || once) {
      clock += dt;
      const k = 1 - Math.exp(-5 * dt);
      mx += (tx - mx) * k; my += (ty - my) * k; hold += (wantHold - hold) * k;
      const w = Math.round(innerWidth * RES), h = Math.round(innerHeight * RES);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      const tone = clamp01((scrollY - pTop) / pSpan);
      gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, clock); gl.uniform2f(U.M, mx * w, my * h); gl.uniform1f(U.H, hold); gl.uniform1f(U.D, tone);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (visible && !document.hidden && !still) raf = requestAnimationFrame(draw);
  }
  use(root.dataset.bg);
  whileVisible(pondEl, () => { visible = true; last = 0; if (!raf) raf = requestAnimationFrame(draw); }, () => { visible = false; cancelAnimationFrame(raf); raf = 0; });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && visible && !raf) { last = 0; raf = requestAnimationFrame(draw); } });
  return { use };
})();

/* ---------------- curved marquee: words ride the curve as composited spans ----------------
   The path is sampled once into a table (in marquee px); each frame places the visible words with a
   translate + rotate. Nothing is re-laid out or repainted while it runs, and it only runs on screen. */
(() => {
  const mq = $(".marquee"), box = mq && $(".mq-words", mq);
  if (!box) return;
  const svg = $("svg", mq), path = $("#marquee-path", svg);
  const NAMES = ["Janfest", "Viraasat", "Baithak", "Aaroh", "Swar Rhythm", "Malhaar ke Prakaar"];
  const units = [];
  for (let r = 0; r < 3; r++) NAMES.forEach(n => { const el = document.createElement("span"); el.innerHTML = `${n}<i>✺</i>`; box.append(el); units.push({ el, w: 0, h: 0, at: 0, on: false }); });
  const N = 480;
  let lut = null, L = 0, total = 0, pad = 0, s = 1, off = 0;
  function measure() {
    const M = svg.getScreenCTM(), r = mq.getBoundingClientRect();
    if (!M || !r.width) return;
    s = Math.hypot(M.a, M.b);
    box.style.setProperty("--mq-s", s.toFixed(4));
    const Lu = path.getTotalLength();
    L = Lu * s;
    lut = new Float32Array((N + 1) * 2);
    for (let k = 0; k <= N; k++) {
      const p = path.getPointAtLength(Lu * k / N);
      lut[k * 2] = M.a * p.x + M.c * p.y + M.e - r.left;
      lut[k * 2 + 1] = M.b * p.x + M.d * p.y + M.f - r.top;
    }
    let acc = 0;
    units.forEach(u => { u.w = u.el.offsetWidth; u.h = u.el.offsetHeight; u.at = acc; acc += u.w; });
    total = acc;
    pad = Math.max(...units.map(u => u.w));
    place();
  }
  function place() {
    if (!lut) return;
    for (const u of units) {
      const c = ((u.at + off) % total + total) % total - pad + u.w / 2;   // centre distance along the path
      if (c < -u.w / 2 || c > L + u.w / 2) { if (u.on) { u.el.style.opacity = "0"; u.on = false; } continue; }
      const f = Math.min(N - 1, Math.max(1, c / L * N)), k = Math.floor(f), t = f - k;
      const x = lut[k * 2] + (lut[k * 2 + 2] - lut[k * 2]) * t, y = lut[k * 2 + 1] + (lut[k * 2 + 3] - lut[k * 2 + 1]) * t;
      const a = Math.atan2(lut[k * 2 + 3] - lut[k * 2 - 1], lut[k * 2 + 2] - lut[k * 2 - 2]);
      u.el.style.transform = `translate(${(x - u.w / 2).toFixed(1)}px, ${(y - u.h / 2).toFixed(1)}px) rotate(${a.toFixed(4)}rad)`;
      if (!u.on) { u.el.style.opacity = "1"; u.on = true; }
    }
  }
  document.fonts.ready.then(measure);
  addEventListener("resize", () => requestAnimationFrame(measure));
  if (hasST) ScrollTrigger.addEventListener("refresh", measure);
  if (reducedMotion.matches || !hasGsap) return;
  let lastY = scrollY, boost = 0, on = false;
  const tick = (t, dt) => {
    if (!total) return;
    const v = scrollY - lastY; lastY = scrollY;
    boost += (Math.min(Math.abs(v), 60) * .9 - boost) * .1;
    off = (off - (dt / 1000) * (70 + boost * 6) * s) % total;
    place();
  };
  whileVisible(mq, () => { if (!on) { on = true; lastY = scrollY; gsap.ticker.add(tick); } }, () => { on = false; gsap.ticker.remove(tick); });
})();

/* ---------------- Kishori photo: Originkit Image Spotlight, ported ---------------- */
$$("[data-spot]").forEach(fig => {
  const veil = $(".spot-veil", fig);
  let tx = 50, ty = 40, x = 50, y = 40, inside = false, raf = 0;
  fig.addEventListener("pointermove", e => {
    const b = fig.getBoundingClientRect();
    tx = (e.clientX - b.left) / b.width * 100; ty = (e.clientY - b.top) / b.height * 100; inside = true;
    if (!raf) raf = requestAnimationFrame(step);
  });
  fig.addEventListener("pointerleave", () => { inside = false; tx = 50; ty = 40; if (!raf) raf = requestAnimationFrame(step); });
  function step() {
    x += (tx - x) * .14; y += (ty - y) * .14;
    veil.style.setProperty("--sx", x.toFixed(2) + "%"); veil.style.setProperty("--sy", y.toFixed(2) + "%");
    raf = Math.abs(tx - x) + Math.abs(ty - y) > .1 || inside ? requestAnimationFrame(step) : 0;
  }
});

/* ---------------- demo picker (?demo): switch look and pond shader live ---------------- */
(() => {
  const form = $(".demo");
  if (!form || !params.has("demo")) return;
  form.hidden = false;
  ["look", "bg"].forEach(k => { const r = form.querySelector(`input[name=${k}][value=${root.dataset[k]}]`); if (r) r.checked = true; });
  form.addEventListener("change", e => {
    const { name, value } = e.target;
    root.dataset[name] = value;
    params.set(name, value);
    history.replaceState(null, "", "?" + params.toString() + location.hash);
    if (name === "bg" && pond) pond.use(value);
    if (name === "look") document.fonts.ready.then(() => hasST && ScrollTrigger.refresh());
  });
})();

/* ---------------- boot ---------------- */
function boot() {
  layoutBeams();
  if (!root.classList.contains("intro") || !hasGsap) {
    litStill();
    finishIntro();
    return;
  }
  const count = $(".count");

  if (seekAt !== null) {
    document.fonts.ready.then(() => {
      layoutBeams();
      drawSig(1);
      const tl = buildIntro();
      count.textContent = "100";
      tl.seek(seekAt, false).pause();
      if (seekAt >= tl.duration()) finishIntro();
      else dust.start();
    });
    return;
  }

  let shown = 0;
  const counter = { v: 0 };
  const tickTo = p => gsap.to(counter, { v: p * 100, duration: .6, ease: "power2.out", overwrite: true,
    onUpdate: () => { count.textContent = String(Math.round(counter.v)).padStart(3, "0"); drawSig(counter.v / 100); } });
  const minTime = new Promise(r => setTimeout(r, 1800));
  const cap = new Promise(r => setTimeout(r, 12000));   // start anyway on a very slow line
  let tl = null, started = false;
  const go = () => {
    if (started) return;
    started = true;
    tickTo(1);
    setTimeout(() => { if (tl) return; layoutBeams(); tl = buildIntro(); dust.start(); tl.play(); }, 700);
  };
  Promise.race([Promise.all([loadProgress(p => tickTo(Math.min(.9, shown = Math.max(p, shown)))), minTime]), cap]).then(go);

  $(".loader-skip").addEventListener("click", () => {
    if (!tl) { started = true; layoutBeams(); drawSig(1); tl = buildIntro(); }
    tl.progress(1);
  });
}

/* ---------------- header, reveals, resize ---------------- */
if ("IntersectionObserver" in window) {
  const header = $(".site-header");
  new IntersectionObserver(([s]) => {
    header.classList.toggle("is-compact", !s.isIntersecting && s.boundingClientRect.top < 0);
  }).observe($(".nav-sentinel"));
  if (!reducedMotion.matches) {
    root.classList.add("reveal-enabled");
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in-view"); io.unobserve(e.target); }
    }, { threshold: .15 });
    $$("[data-reveal]").forEach(el => io.observe(el));
    const evIo = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("in-view", e.isIntersecting)), { threshold: .12 });
    $$(".ev").forEach(el => evIo.observe(el));
  }
  setupButtons();
}

/* buttons (Annnimate jiggly-button): poked from the side the pointer comes in, squashed on press and
   wobbling back on release; the music buttons pluck a sitar phrase on hover when the sound is on. */
/* the hero title as cut-paper letters: each letter gets a small fixed tilt and lift (deterministic) */
function cutTitle() {
  $$(".hero h1 .tl").forEach((tl, w) => {
    const word = tl.textContent;
    tl.textContent = "";
    [...word].forEach((ch, i) => {
      const s = document.createElement("span");
      s.className = "cut"; s.textContent = ch;
      const r = Math.sin((w + 1) * 12.9898 + i * 78.233) * 43758.5453, f = r - Math.floor(r);
      s.style.transform = `translateY(${((f - .5) * .08).toFixed(3)}em) rotate(${((f - .5) * 7).toFixed(2)}deg)`;
      tl.append(s);
    });
  });
}
cutTitle();

function setupButtons() {
  if (!hasGsap || reducedMotion.matches) return;
  let lastNote = 0;
  $$(".btn").forEach(btn => {
    const back = () => gsap.to(btn, { x: 0, scaleX: 1, scaleY: 1, duration: 1.1, ease: "elastic.out(1, .32)", overwrite: true });
    btn.addEventListener("pointerenter", e => {
      const r = btn.getBoundingClientRect(), side = (e.clientX - r.left) / r.width < .5 ? 1 : -1;
      gsap.to(btn, { x: side * 5, scaleX: 1.04, scaleY: .96, duration: .12, ease: "power2.out", overwrite: true, onComplete: back });
      if (btn.classList.contains("btn-music") && performance.now() - lastNote > 1400) { lastNote = performance.now(); sound.play(2); }
    });
    btn.addEventListener("pointerdown", () => gsap.to(btn, { scaleX: 1.08, scaleY: .86, duration: .12, ease: "power2.out", overwrite: true }));
    ["pointerup", "pointerleave", "pointercancel"].forEach(t => btn.addEventListener(t, back));
  });
}
let resizeT = 0;
addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { layoutBeams(); dust.resize(); }, 120); });

boot();
