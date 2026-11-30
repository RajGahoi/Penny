// Scroll reveals and pausing ambient motion while it is off screen.
// Without this file the page is complete, and reduced motion leaves everything visible.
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
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    for (const group of groups) io.observe(group);
    root.classList.add("reveal-ready");
  }
}

const vaultStage = hero?.querySelector(".vault-stage");
if (vaultStage && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  let frame = 0;

  function resetLight() {
    cancelAnimationFrame(frame);
    frame = 0;
    vaultStage.style.removeProperty("--light-x");
    vaultStage.style.removeProperty("--light-y");
  }

  vaultStage.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reduced.matches || frame) return;
    frame = requestAnimationFrame(() => {
      const { x, y, width, height } = vaultStage.getBoundingClientRect();
      vaultStage.style.setProperty("--light-x", `${(event.clientX - x) / width * 42 - 21}px`);
      vaultStage.style.setProperty("--light-y", `${(event.clientY - y) / height * 34 - 17}px`);
      frame = 0;
    });
  });
  vaultStage.addEventListener("pointerleave", resetLight);
  reduced.addEventListener("change", resetLight);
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
if ("IntersectionObserver" in window) {
  for (const section of document.querySelectorAll("#privacy, #telegram")) {
    new IntersectionObserver(([entry]) => section.classList.toggle("is-quiet", !entry.isIntersecting)).observe(section);
  }
}

// Open linked disclosures when navigating directly to them.
const openHashTarget = () => {
  const id = location.hash.slice(1);
  const target = id ? document.getElementById(id) : null;
  if (target?.tagName === "DETAILS") target.open = true;
};
addEventListener("hashchange", openHashTarget);
openHashTarget();
