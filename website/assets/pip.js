// Pip, the app's pet, as a small companion on the site: its eyes follow the pointer, a press squeezes it,
// its antenna can be pulled, and a click makes it react and say a line. Loaded when the browser is idle.
// The face is BoopFace (MIT, see assets/boopface/LICENSE), the same component the app uses.
import "./boopface/boopface-lite.js";

const HIDE = "penny.site.pip.hidden";
const he = document.documentElement.lang.startsWith("he");
const root = document.documentElement;
const hidden = () => {
  try {
    return sessionStorage.getItem(HIDE) === "1";
  } catch {
    return false; // storage is blocked: Pip simply shows
  }
};

if (!hidden()) {
  const text = he
    ? {
        label: "פיפ, חיית המחמד של האפליקציה. לחיצה גורמת לו להגיב",
        hide: "להסתיר את פיפ",
        lines: [
          "היי, אני פיפ. באפליקציה אני עוקב אחרי התקציב ואומר מה דורש טיפול.",
          "העיניים שלי עוקבות אחרי העכבר.",
          "לחיצה ארוכה ואני מתכווץ.",
          "אפשר למשוך לי באנטנה. אני פחות אוהב את זה.",
        ],
      }
    : {
        label: "Pip, the app's pet. Click to make it react",
        hide: "Hide Pip",
        lines: [
          "Hi, I'm Pip. In the app I watch the budget and say what needs attention.",
          "My eyes follow your pointer.",
          "Press and hold, and I squeeze.",
          "You can pull my antenna. I'm not a fan.",
        ],
      };
  const still = () => root.classList.contains("motion-off") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The face paints its colour as an SVG fill, so it needs a resolved colour, not a CSS variable.
  // Black on a light page and white on a dark one, like the site's own buttons.
  const ink = () => {
    const probe = Object.assign(document.createElement("i"), { style: "color: var(--accent)" });
    document.body.append(probe);
    const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
    probe.remove();
    return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  };

  const wrap = Object.assign(document.createElement("div"), { className: "pip-pet" });
  const btn = Object.assign(document.createElement("button"), { type: "button", className: "pip-btn" });
  btn.setAttribute("aria-label", text.label);
  const face = document.createElement("boop-face");
  for (const [k, v] of Object.entries({ size: "52", color: ink(), motion: still() ? "reduce" : "auto", "auto-sleep": "0", "aria-hidden": "true" }))
    face.setAttribute(k, v);
  btn.append(face);
  const bubble = Object.assign(document.createElement("div"), { className: "pip-bubble", hidden: true });
  const line = Object.assign(document.createElement("p"), { className: "pip-line" });
  line.setAttribute("role", "status");
  const close = Object.assign(document.createElement("button"), { type: "button", className: "pip-hide", textContent: text.hide });
  bubble.append(line, close);
  wrap.append(bubble, btn);
  document.body.append(wrap);

  new MutationObserver(() => face.setAttribute("color", ink())).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => face.setAttribute("color", ink()));

  customElements.whenDefined("boop-face").then(() => {
    face.setPointerFollow?.(true);
    face.setPressSqueeze?.(true);
    face.setAntennaDrag?.(true);
  });

  const ACTIONS = ["love", "success", "surprise", "inspect", "affirm"];
  let n = 0;
  let timer;
  btn.addEventListener("click", () => {
    void face.play?.(ACTIONS[n % ACTIONS.length]);
    line.textContent = text.lines[n % text.lines.length];
    n++;
    bubble.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => (bubble.hidden = true), 7000);
  });
  close.addEventListener("click", () => {
    try {
      sessionStorage.setItem(HIDE, "1");
    } catch {
      // storage is blocked: Pip is hidden for this page only
    }
    wrap.remove();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || bubble.hidden) return;
    bubble.hidden = true;
    btn.focus();
  });
}
