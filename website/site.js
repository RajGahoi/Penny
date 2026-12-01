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
    t.addEventListener("click", () => {
      pick(t);
      // A tab that names a hash can be linked to and shared.
      if (t.dataset.tabHash) history.replaceState(null, "", `#${t.dataset.tabHash}`);
    });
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
  const openFromHash = () => {
    const linked = tabs.find((x) => x.dataset.tabHash && `#${x.dataset.tabHash}` === location.hash);
    if (linked) pick(linked);
  };
  addEventListener("hashchange", openFromHash);
  openFromHash();
}

// A control elsewhere on the page can open a tab (the offer tiles do).
for (const opener of document.querySelectorAll("[data-tab-target]")) {
  opener.addEventListener("click", () => {
    const tab = document.getElementById(opener.dataset.tabTarget);
    tab?.click();
    tab?.scrollIntoView({ block: "start", behavior: "smooth" });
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
const pops = [...document.querySelectorAll(".nav details")];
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
  open: "תפריט נגישות", close: "סגירת תפריט הנגישות", title: "התאמות נגישות", size: "גודל הטקסט",
  contrast: "ניגודיות", standard: "רגילה", contrastLight: "גבוהה, בהירה", contrastDark: "גבוהה, כהה",
  spacing: "ריווח שורות ואותיות", readableFont: "גופן קריא", links: "הדגשת קישורים", headings: "הדגשת כותרות",
  bigCursor: "סמן גדול", stopMotion: "עצירת אנימציות", focus: "מסגרת מיקוד בולטת",
  hideImages: "הסתרת תמונות וקישוטים", readingGuide: "סרגל קריאה", reset: "איפוס הכול",
  motionSystem: "ההפחתה פעילה לפי הגדרות המכשיר", top: "חזרה לראש העמוד", down: "המשך למטה",
} : {
  open: "Accessibility menu", close: "Close accessibility menu", title: "Accessibility settings", size: "Text size",
  contrast: "Contrast", standard: "Standard", contrastLight: "High, light", contrastDark: "High, dark",
  spacing: "Wider line and letter spacing", readableFont: "Readable font", links: "Highlight links", headings: "Highlight headings",
  bigCursor: "Big cursor", stopMotion: "Stop animations", focus: "Strong focus outline",
  hideImages: "Hide images and decoration", readingGuide: "Reading guide", reset: "Reset all",
  motionSystem: "Set by your device", top: "Back to top", down: "Continue down",
};
const A11Y_DEFAULT = {
  textScale: 100, contrast: "off", spacing: false, readableFont: false, links: false, headings: false,
  bigCursor: false, stopMotion: false, focus: false, hideImages: false, readingGuide: false,
};
const a11yToggles = ["spacing", "readableFont", "links", "headings", "bigCursor", "stopMotion", "focus", "hideImages", "readingGuide"];
const textScales = [100, 115, 130, 150];
let a11y = { ...A11Y_DEFAULT };
try {
  const saved = JSON.parse(localStorage.getItem(a11yKey) || "{}");
  a11y = {
    ...A11Y_DEFAULT,
    ...saved,
    textScale: textScales.includes(saved.textScale) ? saved.textScale : textScales[Math.max(0, Math.min(3, Number(saved.size) || 0))],
    contrast: typeof saved.contrast === "string" ? saved.contrast : saved.contrast ? "light" : "off",
    links: saved.links ?? saved.underline ?? false,
  };
  if (localStorage.getItem(motionKey) === "off") a11y.stopMotion = true;
} catch {}
const isMotionOff = () => {
  try { return a11y.stopMotion || localStorage.getItem(motionKey) === "off" || reduceMotionQuery.matches; }
  catch { return reduceMotionQuery.matches; }
};
function applyAccessibility() {
  a11yRoot.style.setProperty("--a11y-scale", String(a11y.textScale / 100));
  a11yRoot.style.fontSize = `${a11y.textScale}%`;
  for (const scale of textScales) a11yRoot.classList.toggle(`a11y-text-${scale}`, scale === a11y.textScale && scale !== 100);
  a11yRoot.classList.toggle("a11y-hc", a11y.contrast !== "off");
  a11yRoot.classList.toggle("a11y-hc-light", a11y.contrast === "light");
  a11yRoot.classList.toggle("a11y-hc-dark", a11y.contrast === "dark");
  for (const key of a11yToggles) a11yRoot.classList.toggle(`a11y-${({ readableFont: "font", bigCursor: "cursor", stopMotion: "no-motion", hideImages: "no-images", readingGuide: "guide" })[key] || key}`, Boolean(a11y[key]));
  a11yRoot.classList.toggle("motion-off", isMotionOff());
  document.dispatchEvent(new Event("penny:motion-change"));
  try {
    localStorage.setItem(a11yKey, JSON.stringify(a11y));
    if (a11y.stopMotion) localStorage.setItem(motionKey, "off");
    else localStorage.removeItem(motionKey);
  } catch {}
  for (const input of panel?.querySelectorAll("[data-a11y]") || []) {
    const key = input.dataset.a11y;
    if (input.type === "checkbox") {
      input.checked = key === "stopMotion" ? isMotionOff() : Boolean(a11y[key]);
      input.disabled = key === "stopMotion" && reduceMotionQuery.matches;
      input.title = input.disabled ? accessibilityText.motionSystem : "";
    } else input.checked = String(input.value) === String(a11y[key]);
  }
}
const a11yButton = document.createElement("button");
a11yButton.type = "button";
a11yButton.className = "a11y-trigger";
a11yButton.setAttribute("aria-label", accessibilityText.open);
a11yButton.setAttribute("aria-expanded", "false");
a11yButton.setAttribute("aria-controls", "site-a11y-panel");
a11yButton.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="4.600" r="1.900" fill="currentColor" stroke="none"/><path d="M4.500 9c2.500.700 5 1.050 7.500 1.050S17 9.700 19.500 9M12 10.050V15m0 0-3.200 5.500M12 15l3.200 5.500"/></svg>';
const panel = document.createElement("section");
panel.id = "site-a11y-panel";
panel.className = "a11y-panel";
panel.setAttribute("role", "dialog");
panel.setAttribute("aria-labelledby", "site-a11y-title");
panel.hidden = true;
panel.innerHTML = `<div class="a11y-panel-head"><h2 id="site-a11y-title">${accessibilityText.title}</h2><button type="button" class="a11y-close" aria-label="${accessibilityText.close}">×</button></div>
  <fieldset class="a11y-group"><legend>${accessibilityText.size}</legend><div class="a11y-choice-row">${textScales.map((scale) => `<label><input type="radio" name="site-a11y-size" data-a11y="textScale" value="${scale}"><span>${scale}%</span></label>`).join("")}</div></fieldset>
  <fieldset class="a11y-group"><legend>${accessibilityText.contrast}</legend><div class="a11y-choice-row a11y-contrast-choices"><label><input type="radio" name="site-a11y-contrast" data-a11y="contrast" value="off"><span>${accessibilityText.standard}</span></label><label><input type="radio" name="site-a11y-contrast" data-a11y="contrast" value="light"><span>${accessibilityText.contrastLight}</span></label><label><input type="radio" name="site-a11y-contrast" data-a11y="contrast" value="dark"><span>${accessibilityText.contrastDark}</span></label></div></fieldset>
  <div class="a11y-toggle-list">${a11yToggles.map((key) => `<label class="a11y-option"><input type="checkbox" data-a11y="${key}"><span>${accessibilityText[key]}</span></label>`).join("")}</div><button type="button" class="a11y-reset" data-a11y-reset>${accessibilityText.reset}</button>`;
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
panel.querySelectorAll("[data-a11y]").forEach((input) => input.addEventListener("change", () => {
  const pref = input.dataset.a11y;
  if (pref === "textScale") a11y.textScale = Number(input.value);
  else if (pref === "contrast") a11y.contrast = input.value;
  else if (input.type === "checkbox") a11y[pref] = input.checked;
  applyAccessibility();
}));
panel.querySelector("[data-a11y-reset]").addEventListener("click", () => { a11y = { ...A11Y_DEFAULT }; applyAccessibility(); });
const readingGuide = document.createElement("div");
readingGuide.className = "a11y-reading-guide";
readingGuide.setAttribute("aria-hidden", "true");
document.body.append(readingGuide);
document.addEventListener("pointermove", (event) => {
  if (a11y.readingGuide) readingGuide.style.top = `${event.clientY + 14}px`;
}, { passive: true });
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

// Reading progress along the top edge, and the flag that retires the hero's scroll invitation.
const progress = Object.assign(document.createElement("div"), { className: "scroll-progress" });
progress.setAttribute("aria-hidden", "true");
document.body.append(progress);
let progressQueued = false;
const paintProgress = () => {
  progressQueued = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.setProperty("--scroll", String(max > 0 ? Math.min(1, scrollY / max) : 0));
  document.documentElement.classList.toggle("has-scrolled", scrollY > 80);
};
addEventListener(
  "scroll",
  () => {
    if (progressQueued) return;
    progressQueued = true;
    requestAnimationFrame(paintProgress);
  },
  { passive: true },
);
paintProgress();

// Pip, the app's pet: fetched only once the page is idle, so it never competes with the content.
(window.requestIdleCallback || setTimeout)(() => import(new URL("assets/pip.js?v=7", import.meta.url)).catch(() => {}));
