// Page behaviour shared by both languages: the mobile menu, tab sets and copy buttons.
const he = document.documentElement.lang.startsWith("he");

// Mobile menu: a disclosure. Escape or picking a link closes it and returns focus to the button.
const menuBtn = document.querySelector(".menu-btn");
const menu = menuBtn && document.getElementById(menuBtn.getAttribute("aria-controls"));
if (menuBtn && menu) {
  const set = (open, focus) => {
    menuBtn.setAttribute("aria-expanded", open);
    menu.hidden = !open;
    if (!open && focus) menuBtn.focus();
  };
  menuBtn.addEventListener("click", () => set(menuBtn.getAttribute("aria-expanded") !== "true"));
  menu.addEventListener("click", (e) => e.target.closest("a") && set(false));
  document.addEventListener("keydown", (e) => e.key === "Escape" && !menu.hidden && set(false, true));
  matchMedia("(min-width: 1041px)").addEventListener("change", (e) => e.matches && set(false));
}

// Tabs: one panel at a time; arrow keys move between tabs (mirrored in RTL), Home and End jump.
for (const list of document.querySelectorAll('[role="tablist"]')) {
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const pick = (t, focus) => {
    for (const x of tabs) {
      const on = x === t;
      x.setAttribute("aria-selected", on);
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    }
    if (focus) t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => pick(t));
    t.addEventListener("keydown", (e) => {
      const vertical = list.getAttribute("aria-orientation") === "vertical";
      const flip = document.dir === "rtl" ? -1 : 1;
      const dir = { ArrowRight: flip, ArrowLeft: -flip, ...(vertical && { ArrowDown: 1, ArrowUp: -1 }) }[e.key];
      if (e.key === "Home") pick(tabs[0], true);
      else if (e.key === "End") pick(tabs.at(-1), true);
      else if (dir) pick(tabs[(i + dir + tabs.length) % tabs.length], true);
      else return;
      e.preventDefault();
    });
  });
}

// Copy buttons next to install commands.
for (const btn of document.querySelectorAll("[data-copy]")) {
  const label = btn.textContent;
  btn.setAttribute("aria-live", "polite"); // so "Copied" is read out
  btn.addEventListener("click", async () => {
    const text = btn.parentElement.querySelector("pre").textContent.trim();
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = he ? "הועתק" : "Copied";
    } catch {
      btn.textContent = he ? "לא הועתק" : "Copy failed";
    }
    setTimeout(() => (btn.textContent = label), 1800);
  });
}

// Popovers in the top bar (features, language and theme): each is a <details>, closed by a click outside it,
// by Escape, or by opening the other one.
const pops = [...document.querySelectorAll(".nav-bar details")];
document.addEventListener("click", (e) => {
  for (const d of pops) if (!d.contains(e.target)) d.open = false;
});
document.addEventListener("keydown", (e) => {
  const d = e.key === "Escape" && pops.find((x) => x.open);
  if (!d) return;
  d.open = false;
  d.querySelector("summary").focus();
});

// Language: following any link to the other language is a pick, and so is choosing one in the control.
// Auto forgets the pick and reloads, so lang.js in <head> can send the visitor where their browser points.
const LANG = "penny.site.lang";
const saveLang = (v) => {
  try {
    if (v) localStorage.setItem(LANG, v);
    else localStorage.removeItem(LANG);
  } catch {} // storage blocked: the pick lasts for this click only
};
const markLang = (v) => {
  for (const b of document.querySelectorAll("[data-lang-control] [data-lang]"))
    if (b.dataset.lang === v) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  const current = document.documentElement.lang.startsWith("en") ? "English" : "עברית";
  for (const el of document.querySelectorAll("[data-lang-value]")) el.textContent = current;
};
let savedLang = null;
try { savedLang = localStorage.getItem(LANG); } catch {}
for (const b of document.querySelectorAll('[data-lang="auto"]')) b.hidden = false;
markLang(savedLang === "he" || savedLang === "en" ? savedLang : "auto");
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[hreflang], [data-lang]");
  if (!a) return;
  const v = a.dataset.lang || a.hreflang;
  if (v === "auto") { saveLang(null); location.reload(); return; }
  saveLang(v);
  a.closest("details.pref-menu")?.removeAttribute("open");
  if (a.dataset.lang && v === document.documentElement.lang) { e.preventDefault(); markLang(v); } // already here
});

// Close a preference dropdown when the click lands outside it, and let Escape close it too.
document.addEventListener("click", (e) => {
  for (const d of document.querySelectorAll("details.pref-menu[open]"))
    if (!d.contains(e.target)) d.open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  for (const d of document.querySelectorAll("details.pref-menu[open]")) d.open = false;
});
// The automated-tests list is a real dialog: hidden by default, opened only from the proof strip.
const testsDialog = document.getElementById("tests-dialog");
if (testsDialog) {
  for (const trigger of document.querySelectorAll("[data-tests-open]"))
    trigger.addEventListener("click", () => {
      if (typeof testsDialog.showModal === "function") testsDialog.showModal();
      else testsDialog.setAttribute("open", "");
    });
  testsDialog.querySelector("[data-tests-close]")?.addEventListener("click", () => testsDialog.close());
  testsDialog.addEventListener("click", (e) => {
    if (e.target === testsDialog) testsDialog.close();
  });
}
// The download sheet: one entry point, the right file for this machine, every option in one place.
const downloadDialog = document.getElementById("download-dialog");
if (downloadDialog) {
  const ua = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  const mac = /mac/i.test(ua);
  const os = /android|iphone|ipad/i.test(navigator.userAgent) || (mac && navigator.maxTouchPoints > 1) ? null
    : mac ? "mac" : /linux|x11|cros|chrome os/i.test(ua) ? "linux" : /win/i.test(ua) ? "win" : null;
  const options = downloadDialog.querySelector(".download-options");
  if (os && options) {
    const matching = [...options.querySelectorAll(`[data-os="${os}"]`)];
    options.prepend(...matching);
  }
  for (const trigger of document.querySelectorAll("[data-download-open]"))
    trigger.addEventListener("click", (event) => {
      if (typeof downloadDialog.showModal !== "function") return; // no dialog: keep the install-page fallback
      event.preventDefault();
      downloadDialog.showModal();
    });
  downloadDialog.querySelector("[data-download-close]")?.addEventListener("click", () => downloadDialog.close());
  downloadDialog.addEventListener("click", (e) => {
    if (e.target === downloadDialog) downloadDialog.close();
  });
  for (const option of downloadDialog.querySelectorAll(".download-option"))
    option.addEventListener("click", () => setTimeout(() => downloadDialog.close(), 120));
}

// Site-wide accessibility controls. The menu is a non-modal dialog so visitors can
// keep their place and continue browsing while settings are applied immediately.
const a11yKey = "penny.site.a11y";
const motionKey = "penny.site.motion";
const a11yRoot = document.documentElement;
const reduceMotionQuery = matchMedia("(prefers-reduced-motion: reduce)");
const accessibilityText = he ? {
  open: "כלי נגישות", close: "סגירת כלי הנגישות", title: "התאמות נגישות", size: "גודל הטקסט",
  smaller: "הקטנת הטקסט", larger: "הגדלת הטקסט", reset: "איפוס התאמות", contrast: "ניגודיות גבוהה",
  underline: "קו תחתון לקישורים", motion: "הפחתת תנועה", motionSystem: "מופעל לפי הגדרות המכשיר",
  top: "חזרה לראש העמוד", down: "המשך למטה",
} : {
  open: "Accessibility tools", close: "Close accessibility tools", title: "Accessibility settings", size: "Text size",
  smaller: "Decrease text size", larger: "Increase text size", reset: "Reset settings", contrast: "High contrast",
  underline: "Underline links", motion: "Reduce motion", motionSystem: "Set by your device",
  top: "Back to top", down: "Continue down",
};
let a11y = { size: 0, contrast: false, underline: false };
try {
  const saved = JSON.parse(localStorage.getItem(a11yKey) || "{}");
  a11y = { ...a11y, ...saved, size: Math.max(0, Math.min(3, Number(saved.size) || 0)) };
} catch {}
const isMotionOff = () => {
  try { return localStorage.getItem(motionKey) === "off" || reduceMotionQuery.matches; }
  catch { return reduceMotionQuery.matches; }
};
function applyAccessibility() {
  a11yRoot.style.setProperty("--a11y-scale", String(1 + a11y.size * 0.125));
  a11yRoot.style.fontSize = `${100 + a11y.size * 12.5}%`;
  a11yRoot.classList.toggle("a11y-contrast", a11y.contrast);
  a11yRoot.classList.toggle("a11y-underline", a11y.underline);
  a11yRoot.classList.toggle("motion-off", isMotionOff());
  document.dispatchEvent(new Event("penny:motion-change"));
  try { localStorage.setItem(a11yKey, JSON.stringify(a11y)); } catch {}
  const size = panel?.querySelector("[data-a11y-size]");
  if (size) size.textContent = `${100 + a11y.size * 12.5}%`;
  const contrast = panel?.querySelector('[data-a11y="contrast"]');
  const underline = panel?.querySelector('[data-a11y="underline"]');
  const motion = panel?.querySelector('[data-a11y="motion"]');
  if (contrast) contrast.checked = a11y.contrast;
  if (underline) underline.checked = a11y.underline;
  if (motion) {
    motion.checked = isMotionOff();
    motion.disabled = reduceMotionQuery.matches;
    motion.title = motion.disabled ? accessibilityText.motionSystem : "";
  }
}
const a11yButton = document.createElement("button");
a11yButton.type = "button";
a11yButton.className = "a11y-trigger";
a11yButton.setAttribute("aria-label", accessibilityText.open);
a11yButton.setAttribute("aria-expanded", "false");
a11yButton.setAttribute("aria-controls", "site-a11y-panel");
a11yButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="7" r="1" fill="currentColor" stroke="none"/><path d="M12 10v8m-5-6 5 2 5-2m-8 7 3-4 3 4"/></svg>';
const panel = document.createElement("section");
panel.id = "site-a11y-panel";
panel.className = "a11y-panel";
panel.setAttribute("role", "dialog");
panel.setAttribute("aria-labelledby", "site-a11y-title");
panel.hidden = true;
panel.innerHTML = `<div class="a11y-panel-head"><h2 id="site-a11y-title">${accessibilityText.title}</h2><button type="button" class="a11y-close" aria-label="${accessibilityText.close}">×</button></div><div class="a11y-size"><span>${accessibilityText.size}</span><div><button type="button" data-a11y-smaller aria-label="A−, ${accessibilityText.smaller}">A−</button><output data-a11y-size aria-live="polite">100%</output><button type="button" data-a11y-larger aria-label="A+, ${accessibilityText.larger}">A+</button></div></div><label class="a11y-option"><input type="checkbox" data-a11y="contrast"><span>${accessibilityText.contrast}</span></label><label class="a11y-option"><input type="checkbox" data-a11y="underline"><span>${accessibilityText.underline}</span></label><label class="a11y-option"><input type="checkbox" data-a11y="motion"><span>${accessibilityText.motion}</span></label><button type="button" class="a11y-reset" data-a11y-reset>${accessibilityText.reset}</button>`;
document.body.append(a11yButton, panel);
const setA11yOpen = (open, restoreFocus = false) => {
  panel.hidden = !open;
  a11yButton.setAttribute("aria-expanded", String(open));
  a11yButton.setAttribute("aria-label", open ? accessibilityText.close : accessibilityText.open);
  if (open) panel.querySelector("button:not(:disabled)")?.focus();
  else if (restoreFocus) a11yButton.focus();
};
a11yButton.addEventListener("click", () => setA11yOpen(panel.hidden));
panel.querySelector(".a11y-close").addEventListener("click", () => setA11yOpen(false, true));
document.addEventListener("click", (event) => {
  if (!panel.hidden && !panel.contains(event.target) && !event.target.closest(".a11y-trigger")) setA11yOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.altKey && event.key.toLowerCase() === "a" && !/input|textarea|select/i.test(event.target.tagName)) {
    event.preventDefault();
    setA11yOpen(panel.hidden);
  } else if (event.key === "Escape" && !panel.hidden) setA11yOpen(false, true);
});
panel.querySelector("[data-a11y-smaller]").addEventListener("click", () => { a11y.size = Math.max(0, a11y.size - 1); applyAccessibility(); });
panel.querySelector("[data-a11y-larger]").addEventListener("click", () => { a11y.size = Math.min(3, a11y.size + 1); applyAccessibility(); });
panel.querySelector('[data-a11y="contrast"]').addEventListener("change", (event) => { a11y.contrast = event.target.checked; applyAccessibility(); });
panel.querySelector('[data-a11y="underline"]').addEventListener("change", (event) => { a11y.underline = event.target.checked; applyAccessibility(); });
panel.querySelector('[data-a11y="motion"]').addEventListener("change", (event) => {
  try {
    if (event.target.checked) localStorage.setItem(motionKey, "off");
    else localStorage.removeItem(motionKey);
  } catch {}
  applyAccessibility();
});
panel.querySelector("[data-a11y-reset]").addEventListener("click", () => {
  a11y = { size: 0, contrast: false, underline: false };
  try { localStorage.removeItem(motionKey); } catch {}
  applyAccessibility();
});
reduceMotionQuery.addEventListener("change", applyAccessibility);
applyAccessibility();

// Count-up figures start only when seen and finish at the real, readable value.
const counters = [...document.querySelectorAll("[data-count]")];
const formatCount = new Intl.NumberFormat(he ? "he-IL" : "en-US");
function countUp(element) {
  const target = Number(element.dataset.count);
  const suffix = element.dataset.countSuffix || "";
  if (reduceMotionQuery.matches || a11yRoot.classList.contains("motion-off")) {
    element.textContent = `${formatCount.format(target)}${suffix}`;
    return;
  }
  const start = performance.now();
  const duration = 1050;
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 4);
    element.textContent = `${formatCount.format(Math.round(target * eased))}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
if ("IntersectionObserver" in window) {
  const countObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) {
      countUp(entry.target);
      countObserver.unobserve(entry.target);
    }
  }, { threshold: 0.45 });
  counters.forEach((counter) => countObserver.observe(counter));
} else counters.forEach(countUp);

// A predictable way back to the top on long pages.
const backToTop = document.createElement("button");
backToTop.type = "button";
backToTop.className = "back-to-top";
backToTop.setAttribute("aria-label", accessibilityText.top);
backToTop.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
backToTop.hidden = true;
document.body.append(backToTop);
const scrollCue = document.querySelector(".scroll-cue");
let scrollQueued = false;
addEventListener("scroll", () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    backToTop.hidden = scrollY < 500;
    if (scrollCue) scrollCue.hidden = scrollY > 360;
    scrollQueued = false;
  });
}, { passive: true });
backToTop.hidden = scrollY < 500;
if (scrollCue) scrollCue.hidden = scrollY > 360;
backToTop.addEventListener("click", () => scrollTo({ top: 0, behavior: a11yRoot.classList.contains("motion-off") ? "auto" : "smooth" }));
