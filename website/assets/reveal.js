// Scroll reveals, the motion pause switch, and pausing the hero's ambient motion while it is off screen.
// Everything here is progressive: without this file the page is complete, and reduced motion wins over the switch.
const root = document.documentElement;
const he = root.lang.startsWith("he");
const storedKey = "penny.site.motion";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const toggle = document.querySelector("[data-motion-toggle]");
const hero = document.querySelector(".hero");
const groups = [...document.querySelectorAll("[data-reveal]")];

for (const group of groups) {
  [...group.querySelectorAll("[data-reveal-item]")].forEach((item, i) =>
    item.style.setProperty("--i", Math.min(i, 4)),
  );
}

let stored = "on";
try {
  if (localStorage.getItem(storedKey) === "off") stored = "off";
} catch {}

const showAll = () => {
  for (const group of groups) group.classList.add("is-in");
};

const paint = () => {
  const off = reduced.matches || stored === "off";
  root.classList.toggle("motion-off", off);
  if (off) showAll();
  if (!toggle) return;
  toggle.hidden = reduced.matches;
  toggle.setAttribute("aria-pressed", String(off));
  const label = off
    ? he
      ? "הפעלת תנועה"
      : "Resume motion"
    : he
      ? "עצירת תנועה"
      : "Pause motion";
  toggle.setAttribute("aria-label", label);
  toggle.title = label;
};

paint();

if (toggle) {
  toggle.addEventListener("click", () => {
    stored = stored === "off" ? "on" : "off";
    try {
      localStorage.setItem(storedKey, stored);
    } catch {}
    paint();
  });
}

reduced.addEventListener("change", paint);

if (groups.length) {
  if (!("IntersectionObserver" in window) || reduced.matches) showAll();
  else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
    );
    for (const group of groups) io.observe(group);
  }
}

if (hero && "IntersectionObserver" in window) {
  let onScreen = true;
  const sync = () => hero.classList.toggle("is-paused", !onScreen || document.hidden);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener("visibilitychange", sync);
}

// Pause the decorative data and chat motion while their sections are off screen.
for (const section of document.querySelectorAll("#privacy, #telegram")) {
  new IntersectionObserver(([entry]) => section.classList.toggle("is-quiet", !entry.isIntersecting)).observe(section);
}

// A link to #ai opens the AI tab, and #tests opens the test details.
const openHashTarget = () => {
  const id = location.hash.slice(1);
  if (id === "ai") document.getElementById("t-ai")?.click();
  const target = id ? document.getElementById(id) : null;
  if (target?.tagName === "DETAILS") target.open = true;
};
addEventListener("hashchange", openHashTarget);
openHashTarget();
