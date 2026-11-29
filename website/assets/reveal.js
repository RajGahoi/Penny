// Scroll reveals and pausing ambient motion while it is off screen.
// Everything here is progressive: without this file the page is complete, and reduced motion wins over the switch.
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const hero = document.querySelector(".hero");
const groups = [...document.querySelectorAll("[data-reveal]")];

for (const group of groups) {
  [...group.querySelectorAll("[data-reveal-item]")].forEach((item, i) =>
    item.style.setProperty("--i", Math.min(i, 4)),
  );
}

const showAll = () => {
  for (const group of groups) group.classList.add("is-in");
};

const paint = () => {
  root.classList.toggle("motion-off", reduced.matches);
  if (reduced.matches) showAll();
};

paint();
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
