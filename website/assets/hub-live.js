// The isometric balance tile: money drifts in and out, the net-worth figure moves slowly, and a coin
// crosses the map on each tick. Static under reduced motion or the pause switch, and only while visible.
const net = document.querySelector(".t-val-a");
if (net) {
  const mobileValue = document.querySelector("[data-live-balance-mobile]");
  const mobileDelta = document.querySelector("[data-live-delta-mobile]");
  const mobileCard = document.querySelector("[data-live-mobile]");
  const hero = document.querySelector(".hero");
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
  };

  set(balance);
  if (!reduced.matches) {
    setTimeout(tick, 2400);
    setInterval(tick, 4200);
  }
}




