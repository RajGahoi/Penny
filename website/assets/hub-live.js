// The isometric balance tile: money drifts in and out, the net-worth figure moves slowly, and a coin
// crosses the map on each tick. Static under reduced motion or the pause switch, and only while visible.
const net = document.querySelector(".t-val-a");
if (net) {
  const mobileValue = document.querySelector("[data-live-balance-mobile]");
  const mobileDelta = document.querySelector("[data-live-delta-mobile]");
  const mobileCard = document.querySelector("[data-live-mobile]");
  const hero = document.querySelector(".hero");
  const wrap = document.querySelector(".hub-scene-wrap");
  const he = document.documentElement.lang.startsWith("he");
  const nf = new Intl.NumberFormat(he ? "he-IL" : "en-US", { maximumFractionDigits: 0 });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const changes = [1200, -850, 2400, -1400, 950, -2100, 1600, -1800];
  const base = 486000;
  let balance = base;
  let index = 0;

  const set = (v) => {
    const text = `₪${nf.format(Math.round(v))}`;
    net.textContent = text;
    if (mobileValue) mobileValue.textContent = text;
  };
  const paused = () =>
    reduced.matches ||
    document.documentElement.classList.contains("motion-off") ||
    document.hidden ||
    hero?.classList.contains("is-paused");

  const animate = (from, to) => {
    const start = performance.now();
    const duration = 1600;
    const step = (now) => {
      if (paused()) {
        set(to);
        return;
      }
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      set(from + (to - from) * eased);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const svgNS = "http://www.w3.org/2000/svg";
  let flow = null;
  const svgAttr = (el, attrs) => {
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    return el;
  };
  const coin = (up) => {
    if (!wrap || paused()) return;
    if (!flow) {
      flow = document.createElementNS(svgNS, "svg");
      flow.setAttribute("class", "hub-flow");
      flow.setAttribute("viewBox", "-760 -480 1520 960");
      flow.setAttribute("preserveAspectRatio", "none");
      flow.setAttribute("aria-hidden", "true");
      wrap.append(flow);
    }
    const tags = [...wrap.querySelectorAll(".hub-tag")];
    if (!tags.length) return;
    const tag = tags[Math.floor(Math.random() * tags.length)];
    const px = parseFloat(tag.style.getPropertyValue("--x")) || 50;
    const py = parseFloat(tag.style.getPropertyValue("--y")) || 50;
    const sx = (px / 100) * 1520 - 760;
    const sy = (py / 100) * 960 - 480;
    const dx = -sy * 0.24;
    const dy = sx * 0.24;
    const cx = sx * 0.5 + dx;
    const cy = sy * 0.5 + dy;
    const path = up ? `M${sx} ${sy} Q${cx} ${cy} 0 0` : `M0 0 Q${cx} ${cy} ${sx} ${sy}`;

    const streak = document.createElementNS(svgNS, "g");
    streak.setAttribute("class", "flow-streak");
    const line = document.createElementNS(svgNS, "path");
    line.setAttribute("class", "flow-line");
    line.setAttribute("d", path);
    line.setAttribute("pathLength", "100");
    const halo = document.createElementNS(svgNS, "circle");
    halo.setAttribute("class", "flow-halo");
    halo.setAttribute("r", "15");
    const core = document.createElementNS(svgNS, "circle");
    core.setAttribute("class", "flow-core");
    core.setAttribute("r", "5");
    for (const dot of [halo, core]) {
      const motion = document.createElementNS(svgNS, "animateMotion");
      svgAttr(motion, { dur: "1900ms", path, fill: "freeze" });
      dot.append(motion);
      const fade = document.createElementNS(svgNS, "animate");
      svgAttr(fade, { attributeName: "opacity", values: "0;1;0.9;0", keyTimes: "0;0.18;0.8;1", dur: "1900ms", fill: "freeze" });
      dot.append(fade);
    }
    streak.append(line, halo, core);
    for (const [r, begin] of [[3.4, "-120ms"], [2.4, "-240ms"]]) {
      const tail = document.createElementNS(svgNS, "circle");
      tail.setAttribute("class", "flow-tail");
      tail.setAttribute("r", String(r));
      tail.setAttribute("opacity", r > 3 ? "0.5" : "0.28");
      const motion = document.createElementNS(svgNS, "animateMotion");
      svgAttr(motion, { dur: "1900ms", path, fill: "freeze", begin });
      tail.append(motion);
      streak.append(tail);
    }

    flow.append(streak);
    setTimeout(() => streak.remove(), 2300);
  };

  const tick = () => {
    if (paused()) return;
    const change = changes[index++ % changes.length];
    const up = change > 0;
    const next = balance + change;
    animate(balance, next);
    balance = next;
    net.classList.remove("is-up", "is-down");
    net.classList.add(up ? "is-up" : "is-down");
    if (mobileDelta) {
      mobileDelta.textContent = `${up ? "+" : "−"}₪${nf.format(Math.abs(change))} ${he ? "היום" : "today"}`;
      mobileDelta.classList.toggle("is-up", up);
      mobileDelta.classList.toggle("is-down", !up);
      mobileCard?.classList.remove("is-up", "is-down");
      mobileCard?.classList.add(up ? "is-up" : "is-down");
    }
    setTimeout(() => {
      net.classList.remove("is-up", "is-down");
      mobileCard?.classList.remove("is-up", "is-down");
    }, 900);
    coin(up);
    setTimeout(() => coin(up), 260);
  };

  set(balance);
  if (!reduced.matches) {
    setTimeout(tick, 2400);
    setInterval(tick, 4200);
  }
}




