// Pip, the app's pet, living on the site as it does in the app: its eyes follow the pointer, a press squeezes it,
// its antenna can be pulled, it reacts to what you do on the page, and it can be renamed, recoloured, resized and dressed.
// The face is BoopFace (MIT, see assets/boopface/LICENSE), the same component the app uses. Loaded when the browser is idle.
import "./boopface/boopface-lite.js";

const HIDE = "penny.site.pip.hidden";
const KEY = "penny.site.pip";
const he = document.documentElement.lang.startsWith("he");
const root = document.documentElement;
const SIZES = { s: 44, m: 56, l: 88 };
const PHONE = { s: 36, m: 44, l: 64 };
// The app's swatches (src/lib/pet.ts), with their names in both languages.
const COLORS = [
  ["#0a84ff", "כחול", "Blue"], ["#30d158", "ירוק", "Green"], ["#ff9f0a", "כתום", "Orange"], ["#ff375f", "ורוד", "Pink"],
  ["#bf5af2", "סגול", "Purple"], ["#64d2ff", "תכלת", "Teal"], ["#ffd60a", "צהוב", "Yellow"], ["#5e5ce6", "אינדיגו", "Indigo"],
  ["#00c7be", "מנטה", "Mint"], ["#a2845e", "חום", "Tan"], ["#ff6482", "ורוד עמוק", "Rose"], ["#8e8e93", "אפור", "Gray"],
];
// One look per series (src/lib/pet-skins.ts); the colour then picks the shade inside it.
const LOOKS = [
  ["101", "זכוכית", "Glaze"], ["201", "זכוכית קרח", "Ice glass"], ["301", "סוכריית גומי", "Gummy"], ["401", "סוכריה", "Candy glass"],
  ["501", "אקריליק", "Acrylic"], ["601", "ג׳לי", "Jelly"], ["701", "גרדיאנט", "Gradient"], ["801", "זכוכית מחוספסת", "Frosted glass"],
  ["901", "מתכת", "Metal"], ["1001", "אבנים וקרמיקה", "Gems and ceramics"], ["1101", "עץ", "Wood"], ["1201", "כדורים", "Balls"],
  ["1301", "שקוף וזוהר", "Clear and shimmer"], ["1401", "בד ועור", "Fabric and leather"], ["1501", "ממתקים ופירות", "Sweets and fruit"],
  ["1601", "טבע", "Nature"], ["1701", "דוגמאות וטכנולוגיה", "Patterns and tech"],
];
const HEX = /^#[0-9a-f]{6}$/i;

const store = (area, key, value) => {
  try {
    if (value === undefined) return area.getItem(key);
    area.setItem(key, value);
  } catch {
    // storage is blocked: Pip keeps working, it just forgets on the next page
  }
  return null;
};

/** What was saved, checked field by field: anything unexpected falls back to the default. */
function load() {
  let r = {};
  try {
    r = JSON.parse(store(localStorage, KEY) || "{}") || {};
  } catch {
    r = {}; // a damaged entry is the same as none
  }
  return {
    name: typeof r.name === "string" ? r.name.slice(0, 24) : "",
    color: HEX.test(r.color) ? r.color : "",
    size: Object.hasOwn(SIZES, r.size) ? r.size : "m",
    skin: LOOKS.some((l) => l[0] === r.skin) ? r.skin : "",
    roundness: Number.isFinite(r.roundness) ? Math.min(100, Math.max(0, Math.round(r.roundness))) : null,
  };
}

if (store(sessionStorage, HIDE) !== "1") {
  const T = he
    ? {
        fallback: "פיפ", label: (n) => `${n}, חיית המחמד של האפליקציה. לחיצה פותחת אותו`, hide: "להסתיר", custom: "להתאים אישית",
        title: (n) => `להתאים את ${n}`, close: "סגירה", name: "שם", color: "צבע", theme: "כחול, ברירת המחדל", other: "צבע אחר", size: "גודל",
        sizes: { s: "קטן", m: "בינוני", l: "גדול" }, look: "מראה", plain: "חלק", lookHint: "מראה מיוחד נטען בפעם הראשונה שבוחרים בו.",
        head: "צורת הראש", square: "מרובע", round: "עגול", reset: "איפוס",
        play: "לחיצה כפולה מסובבת לו את העיניים, לחיצה ארוכה במרכז מכווצת אותו, ואפשר למשוך לו באנטנה.",
        lines: (n) => [
          `היי, אני ${n}. באפליקציה אני עוקב אחרי התקציב ואומר מה דורש טיפול.`,
          "העיניים שלי עוקבות אחרי העכבר.",
          "כשמקלידים, העיניים שלי הופכות לסמן.",
          "דקה בלי תזוזה ואני משתעמם.",
        ],
      }
    : {
        fallback: "Pip", label: (n) => `${n}, the app's pet. Click to open`, hide: "Hide", custom: "Customize",
        title: (n) => `Customize ${n}`, close: "Close", name: "Name", color: "Color", theme: "Blue, the default", other: "Other color", size: "Size",
        sizes: { s: "Small", m: "Medium", l: "Large" }, look: "Look", plain: "Plain", lookHint: "A special look loads the first time you pick one.",
        head: "Head shape", square: "Square", round: "Round", reset: "Reset",
        play: "Double-click to spin its eyes, press and hold its middle to squeeze it, and pull its antenna.",
        lines: (n) => [
          `Hi, I'm ${n}. In the app I watch the budget and say what needs attention.`,
          "My eyes follow your pointer.",
          "While you type, my eyes turn into a cursor.",
          "A minute with nothing happening and I get bored.",
        ],
      };

  let pet = load();
  const name = () => pet.name || T.fallback;
  const still = () => root.classList.contains("motion-off") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Pip's own blue unless another colour is picked: it reads on the light page and on the dark one.
  // A fixed value, not a CSS variable: the face paints its colour as an SVG fill, and the home page turns --link to ink.
  const BLUE = "#2f6bff";
  const ink = () => BLUE;
  const el = (tag, props, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };

  const wrap = el("div", { className: "pip-pet" });
  const btn = el("button", { type: "button", className: "pip-btn" });
  btn.setAttribute("aria-haspopup", "dialog");
  const face = document.createElement("boop-face");
  for (const [k, v] of Object.entries({ "auto-sleep": "0", "wake-on": "activity", "aria-hidden": "true" })) face.setAttribute(k, v);
  btn.append(face);

  // The bubble: one line, and the two things you can do with Pip.
  const line = el("p", { className: "pip-line" });
  line.setAttribute("role", "status");
  const openBtn = el("button", { type: "button", className: "pip-link", textContent: T.custom });
  const hideBtn = el("button", { type: "button", className: "pip-link", textContent: T.hide });
  const bubble = el("div", { className: "pip-bubble", hidden: true }, line, el("div", { className: "pip-row" }, openBtn, hideBtn));

  // The customizer: the same choices the app gives (name, colour, size, look, head shape).
  const heading = el("h2", { className: "pip-title", id: "pip-title" });
  const closeBtn = el("button", { type: "button", className: "pip-close", innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' });
  closeBtn.setAttribute("aria-label", T.close);
  const nameInput = el("input", { type: "text", maxLength: 24, placeholder: T.fallback, autocomplete: "off", name: "pip-name" });
  const swatches = el("div", { className: "pip-swatches" });
  swatches.setAttribute("role", "radiogroup");
  swatches.setAttribute("aria-label", T.color);
  const swatch = (value, label) => {
    const b = el("button", { type: "button", className: "pip-swatch" });
    b.dataset.color = value;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", label);
    b.style.background = value || BLUE;
    return b;
  };
  swatches.append(swatch("", T.theme), ...COLORS.map(([hex, h, e]) => swatch(hex, he ? h : e)));
  const custom = el("input", { type: "color", className: "pip-color" });
  const sizes = el("div", { className: "pip-seg" });
  sizes.setAttribute("role", "radiogroup");
  sizes.setAttribute("aria-label", T.size);
  for (const s of Object.keys(SIZES)) {
    const b = el("button", { type: "button", textContent: T.sizes[s] });
    b.dataset.size = s;
    b.setAttribute("role", "radio");
    sizes.append(b);
  }
  const look = el("select", { name: "pip-look" }, el("option", { value: "", textContent: T.plain }), ...LOOKS.map(([id, h, e]) => el("option", { value: id, textContent: he ? h : e })));
  const head = el("input", { type: "range", min: 0, max: 100, step: 5, name: "pip-head" });
  const resetBtn = el("button", { type: "button", className: "pip-link", textContent: T.reset });
  const field = (label, ...kids) => el("label", { className: "pip-field" }, el("span", { textContent: label }), ...kids);
  const group = (label, ...kids) => el("div", { className: "pip-field" }, el("span", { textContent: label }), ...kids);
  const panel = el(
    "section",
    { className: "pip-panel", hidden: true },
    el("div", { className: "pip-head" }, heading, closeBtn),
    field(T.name, nameInput),
    group(T.color, swatches, el("label", { className: "pip-other" }, custom, T.other)),
    group(T.size, sizes),
    field(T.look, look, el("small", { textContent: T.lookHint })),
    field(T.head, head, el("small", { className: "pip-ends" }, el("span", { textContent: T.square }), el("span", { textContent: T.round }))),
    el("p", { className: "pip-hint", textContent: T.play }),
    resetBtn,
  );
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "pip-title");
  wrap.append(panel, bubble, btn);
  document.body.append(wrap);

  // A look's shade closest to the chosen colour, so the colour still matters under a skin.
  // shortcut: plain RGB distance (the app compares in OKLCH), switch if two shades ever pick wrongly.
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const shade = (full, series, color) => {
    const ids = full.SKIN_SERIES.find((s) => s.skins.includes(series))?.skins ?? [series];
    if (!pet.color) return series;
    const want = rgb(color);
    let best = series;
    let bestD = Infinity;
    for (const id of ids) {
      const base = full.SKINS[id]?.base;
      const hex = base?.[Math.floor(base.length / 2)];
      if (!HEX.test(hex || "")) continue;
      const d = rgb(hex).reduce((sum, v, i) => sum + (v - want[i]) ** 2, 0);
      if (d < bestD) [best, bestD] = [id, d];
    }
    return best;
  };

  let skinJob = 0;
  /** Puts the saved choices on the face and into the controls. */
  function apply() {
    const px = innerWidth < 560 ? PHONE[pet.size] : SIZES[pet.size]; // a phone has less room, so every size is a step smaller
    const color = pet.color || ink();
    wrap.style.setProperty("--pip", px + "px");
    face.setAttribute("size", String(px));
    face.setAttribute("color", color);
    face.setAttribute("motion", still() ? "reduce" : "auto");
    btn.setAttribute("aria-label", T.label(name()));
    heading.textContent = T.title(name());
    if (document.activeElement !== nameInput) nameInput.value = pet.name;
    custom.value = pet.color || BLUE;
    look.value = pet.skin;
    head.value = String(pet.roundness ?? 50);
    for (const b of swatches.children) b.setAttribute("aria-checked", String(b.dataset.color === pet.color));
    for (const b of sizes.children) b.setAttribute("aria-checked", String(b.dataset.size === pet.size));
    if (pet.roundness != null) face.setHeadRoundness?.(pet.roundness);
    const job = ++skinJob;
    if (!pet.skin) {
      face.setSkin?.(null);
      face.removeAttribute("skin");
      return;
    }
    // The full build with the skin painters, fetched only once a look is picked (as in the app).
    import("./boopface/boopface.js")
      .then((full) => full.loadSkins().then(() => full))
      .then((full) => job === skinJob && face.setAttribute("skin", shade(full, pet.skin, color)))
      .catch(() => {}); // the painters failed to load: Pip stays in its flat colour
  }
  const save = (next) => {
    pet = { ...pet, ...next };
    store(localStorage, KEY, JSON.stringify(pet));
    apply();
  };

  // Reactions: play one, then settle back.
  let settle;
  const react = (action, ms = 2600) => {
    void face.play?.(action);
    clearTimeout(settle);
    settle = setTimeout(() => void face.play?.("idle"), ms);
  };

  customElements.whenDefined("boop-face").then(() => {
    face.setPointerFollow?.(true);
    face.setPressSqueeze?.(true);
    face.setAntennaDrag?.(true);
    apply();
  });
  apply();

  let n = 0;
  let timer;
  const closeBubble = () => {
    bubble.hidden = true;
    clearTimeout(timer);
  };
  const closePanel = (focus) => {
    if (panel.hidden) return;
    panel.hidden = true;
    if (focus) btn.focus();
  };
  btn.addEventListener("click", () => {
    if (!panel.hidden) return closePanel();
    react("love");
    const lines = T.lines(name());
    line.textContent = lines[n++ % lines.length];
    bubble.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(closeBubble, 9000);
  });
  btn.addEventListener("dblclick", () => react("random"));
  openBtn.addEventListener("click", () => {
    closeBubble();
    panel.hidden = false;
    nameInput.focus();
  });
  closeBtn.addEventListener("click", () => closePanel(true));
  hideBtn.addEventListener("click", () => {
    store(sessionStorage, HIDE, "1");
    wrap.remove();
  });
  nameInput.addEventListener("input", () => save({ name: nameInput.value.trim().slice(0, 24) }));
  swatches.addEventListener("click", (e) => {
    const b = e.target.closest("[data-color]");
    if (b) save({ color: b.dataset.color });
  });
  custom.addEventListener("input", () => save({ color: custom.value }));
  sizes.addEventListener("click", (e) => {
    const b = e.target.closest("[data-size]");
    if (b) save({ size: b.dataset.size });
  });
  look.addEventListener("change", () => save({ skin: look.value }));
  head.addEventListener("input", () => save({ roundness: Number(head.value) }));
  resetBtn.addEventListener("click", () => {
    save({ name: "", color: "", size: "m", skin: "", roundness: 50 });
    react("affirm");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!panel.hidden) closePanel(true);
    else if (!bubble.hidden) {
      closeBubble();
      btn.focus();
    }
  });
  document.addEventListener("click", (e) => !wrap.contains(e.target) && closePanel());

  // Life on the page, as in the app (src/components/home/pip-life.tsx).
  // The site's theme or motion setting changed: follow it, with a surprised look for a new theme.
  new MutationObserver((records) => {
    apply();
    if (records.some((r) => r.attributeName === "data-theme")) react("surprise");
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "class"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
  // What you do on the page: a copied command or a download is a success, switching a tab gets a nod.
  document.addEventListener("click", (e) => {
    if (wrap.contains(e.target)) return;
    if (e.target.closest("[data-copy], [data-dl]")) react("success");
    else if (e.target.closest('[role="tab"]')) react("affirm");
  });
  // Typing in any field: the eyes become text cursors; a pause brings them back.
  let typing = false;
  let stop;
  window.addEventListener("keydown", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement) || !/^(INPUT|TEXTAREA)$/.test(t.tagName) || e.ctrlKey || e.metaKey || e.key?.length !== 1) return;
    if (!typing) {
      typing = true;
      void face.input?.(true);
    }
    clearTimeout(stop);
    stop = setTimeout(() => {
      typing = false;
      void face.input?.(false);
    }, 1500);
  });
  // Scrolling: a new mood for every screenful read, in turn, and a happy one at the end of the page.
  const MOODS = ["inspect", "affirm", "surprise", "love", "wary", "random", "success"];
  let lastY = scrollY;
  let travelled = 0;
  let mood = 0;
  let atEnd = false;
  window.addEventListener(
    "scroll",
    () => {
      travelled += Math.abs(scrollY - lastY);
      lastY = scrollY;
      const end = scrollY + innerHeight >= root.scrollHeight - 40;
      if (end && !atEnd) react("success", 3200);
      else if (travelled > innerHeight * 0.8 && !end) react(MOODS[mood++ % MOODS.length]);
      else return void (atEnd = end);
      atEnd = end;
      travelled = 0;
    },
    { passive: true },
  );
  // A minute with no pointer, key or scroll: bored glances, until something happens again.
  let idle;
  const arm = () => {
    clearTimeout(idle);
    idle = setTimeout(() => react("bored", 6000), 60_000);
  };
  for (const ev of ["pointermove", "keydown", "scroll"]) window.addEventListener(ev, arm, { passive: true });
  arm();
}
