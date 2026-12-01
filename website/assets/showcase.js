const navBar = document.querySelector(".nav-bar:has(.nav-shortcuts)");
if (navBar && "ResizeObserver" in window) {
  const nav = navBar.closest(".nav");
  new ResizeObserver(([{ contentRect, target }]) => {
    nav.classList.toggle("has-wrapped-actions", contentRect.height > 64);
    const height = target.offsetHeight + parseFloat(getComputedStyle(nav).paddingTop);
    document.body.style.setProperty("--home-nav-height", `${height}px`);
  }).observe(navBar);
}

const vault = document.getElementById("sample-vault");
if (vault) {
  const tabs = vault.querySelector(".vault-tabs");
  const wide = matchMedia("(min-width: 900px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const setOrientation = () => tabs.setAttribute("aria-orientation", wide.matches ? "vertical" : "horizontal");
  wide.addEventListener("change", setOrientation);
  setOrientation();

  let activeTab = tabs.querySelector('[aria-selected="true"]');
  let effects = [];
  let inView = !("IntersectionObserver" in window);
  let pending = true;

  function playChart() {
    effects.forEach((effect) => effect.cancel());
    effects = [];
    pending = !inView;
    if (!inView || reduced.matches) return;

    const panel = document.getElementById(activeTab.getAttribute("aria-controls"));
    const timing = { duration: 720, easing: "cubic-bezier(.24,.68,.32,1)", fill: "backwards" };
    const line = panel.querySelector(".vault-chart-line");
    const bar = panel.querySelector(".vault-bar-primary");
    const detail = panel.querySelector(".vault-chart-area, .vault-renewal-point");
    if (line) effects.push(line.animate([
      { strokeDasharray: "100", strokeDashoffset: "100" },
      { strokeDasharray: "100", strokeDashoffset: "0" },
    ], timing));
    if (bar) effects.push(bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], timing));
    if (detail) effects.push(detail.animate([{ opacity: 0 }, { opacity: 1 }], { ...timing, delay: 300, duration: 350 }));
  }

  new MutationObserver(() => {
    const nextTab = tabs.querySelector('[aria-selected="true"]');
    if (!nextTab || nextTab === activeTab) return;
    activeTab = nextTab;
    playChart();
  }).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-selected"] });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      if (inView && pending) playChart();
    }, { threshold: .35 }).observe(vault);
  } else {
    playChart();
  }
  reduced.addEventListener("change", () => effects.forEach((effect) => effect.cancel()));

}

const policy = document.getElementById("policy-dialog");
if (policy && vault) {
  vault.querySelector("[data-policy-open]")?.addEventListener("click", () => {
    for (const field of policy.querySelectorAll("[data-policy-value]")) {
      field.textContent = vault.querySelector(`.vault-panel [data-scene-value="${field.dataset.policyValue}"]`).textContent;
    }
    policy.showModal();
  });
  policy.addEventListener("click", (event) => {
    if (event.target === policy) policy.close();
  });
}

const shotDialog = document.getElementById("shot-dialog");
if (shotDialog && typeof shotDialog.showModal === "function") {
  const preview = shotDialog.querySelector("img");
  const title = shotDialog.querySelector("h2");
  const frame = shotDialog.querySelector(".shot-frame");
  const size = shotDialog.querySelector("[data-shot-size]");
  for (const link of document.querySelectorAll("[data-preview-shot]")) {
    link.addEventListener("click", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      const source = link.querySelector("img");
      preview.src = source.currentSrc || link.href;
      preview.alt = source.alt;
      title.textContent = source.alt;
      shotDialog.classList.remove("is-actual-size");
      size.setAttribute("aria-pressed", "false");
      shotDialog.showModal();
      frame.scrollTo(0, 0);
    });
  }
  size.addEventListener("click", () => {
    const active = shotDialog.classList.toggle("is-actual-size");
    size.setAttribute("aria-pressed", String(active));
    frame.scrollTo(0, 0);
  });
  shotDialog.addEventListener("click", (event) => {
    if (event.target === shotDialog) shotDialog.close();
  });
}

const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="6" width="3.500" height="12" rx="1"/><rect x="13.500" y="6" width="3.500" height="12" rx="1"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.500 6.200v11.600a.800.800 0 0 0 1.200.700l9.300-5.800a.800.800 0 0 0 0-1.400L9.700 5.500a.800.800 0 0 0-1.200.700z"/></svg>';
const importFlow = document.querySelector("[data-import-flow]");
if (importFlow) {
  const he = document.documentElement.lang === "he";
  const money = new Intl.NumberFormat(he ? "he-IL" : "en-IL");
  const values = [-126, -182, -55, -109];
  const captions = he
    ? { waiting: "ממתין לתנועות", loading: "קולט תנועות ל־Penny", recognizing: "מזהה בתי עסק", rules: "מחיל את הכללים שלכם", matching: "מתאים העברות והחזרים", categories: "מסווג תנועות", transactions: "התנועות סווגו", settled: "התמונה מעודכנת" }
    : { waiting: "Waiting for transactions", loading: "Loading transactions into Penny", recognizing: "Recognizing merchants", rules: "Applying your rules", matching: "Matching transfers and refunds", categories: "Sorting transactions", transactions: "Transactions sorted", settled: "Your picture is up to date" };
  const phaseOrder = ["waiting", "loading", "recognizing", "rules", "matching", "categories", "transactions", "settled"];
  const phaseDuration = [1000, 3500, 1500, 1500, 1500, 1500, 2300, 2800];
  const phaseIndex = (phase) => phaseOrder.indexOf(phase);
  const phaseDetails = he ? {
    waiting: ["ממתין לתנועה חדשה", ""],
    loading: ["4 תנועות", "נקלטות ב־Penny"],
    recognizing: ["NETFLIX.COM", "נטפליקס"],
    rules: ["שופרסל · 043", "מזון"],
    matching: ["העברה לחיסכון", "שני צדדים מותאמים"],
    categories: ["בזק · 109", "תקשורת"],
    transactions: ["4 תנועות", "סווגו ונבדקו"],
    settled: ["עו״ש עודכן", "₪24,208"],
  } : {
    waiting: ["Waiting for a new transaction", ""],
    loading: ["4 transactions", "Loading into Penny"],
    recognizing: ["NETFLIX.COM", "Netflix"],
    rules: ["SHUFERSAL · 043", "Groceries"],
    matching: ["Transfer to savings", "Both sides matched"],
    categories: ["BEZEQ · 109", "Utilities"],
    transactions: ["4 transactions", "Sorted and checked"],
    settled: ["Checking updated", "₪24,208"],
  };
  const activeItems = { recognizing: "2", rules: "0", matching: "3", categories: "1" };
  const views = [...importFlow.querySelectorAll("[data-output-view]")];
  const checks = [...importFlow.querySelectorAll("[data-flow-check]")];
  const story = importFlow.querySelector(".ingest-story");
  const caption = importFlow.querySelector("[data-flow-caption]");
  const detail = importFlow.querySelector("[data-flow-detail]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const opening = 24680;
  const finalBalance = opening + values.reduce((sum, value) => sum + value, 0);
  let timer;
  let flowVisible = !("IntersectionObserver" in window);
  let flowPaused = false;

  function setPhase(phase) {
    story.dataset.flowPhase = phase;
    story.style.setProperty("--flow-progress", phaseIndex(phase) / (phaseOrder.length - 1));
    story.dataset.flowActiveItem = activeItems[phase] || "none";
    story.dataset.flowFocus = phaseIndex(phase) < phaseIndex("loading") ? "input" : phaseIndex(phase) < phaseIndex("transactions") ? "engine" : "output";
    caption.textContent = captions[phase];
    if (detail) {
      const [raw, result] = phaseDetails[phase];
      detail.querySelector("code").textContent = raw;
      detail.querySelector("b").textContent = result;
      detail.classList.toggle("is-empty", !result);
    }
    const index = phaseIndex(phase);
    const firstStep = phaseIndex("recognizing");
    const firstOutput = phaseIndex("transactions");
    for (const check of checks) {
      const step = Number(check.dataset.flowCheck);
      check.dataset.state = index < firstStep ? "pending" : index >= firstOutput || step < index - firstStep ? "complete" : step === index - firstStep ? "active" : "pending";
    }
    const output = phase === "settled" ? "accounts" : index >= firstOutput ? "transactions" : "waiting";
    for (const view of views) view.hidden = view.dataset.outputView !== output;
  }

  function updateMode() {
    clearTimeout(timer);
    if (reduced.matches || document.documentElement.classList.contains("motion-off")) {
      setPhase("settled");
      return;
    }
    // Off screen the story rests at its start, so it always plays from the beginning when scrolled to.
    if (!flowVisible) {
      setPhase("waiting");
      return;
    }
    if (flowPaused) return; // stays on the phase it was showing
    let index = 0;
    const tick = () => {
      setPhase(phaseOrder[index]);
      timer = setTimeout(() => {
        index = (index + 1) % phaseOrder.length;
        tick();
      }, phaseDuration[index]);
    };
    tick();
  }

  function syncFlow() {
    const running = flowVisible && !flowPaused;
    importFlow.classList.toggle("is-quiet", !running);
    for (const svg of importFlow.querySelectorAll("svg:has(animateMotion)")) {
      if (running) svg.unpauseAnimations();
      else svg.pauseAnimations();
    }
    updateMode();
  }
  const flowNote = importFlow.querySelector(".ingest-sample-note");
  if (flowNote) {
    const pause = Object.assign(document.createElement("button"), { type: "button", className: "demo-pause" });
    const paint = () => {
      pause.innerHTML = flowPaused ? PLAY_ICON : PAUSE_ICON;
      pause.setAttribute("aria-label", he ? (flowPaused ? "המשך ההדגמה" : "השהיית ההדגמה") : (flowPaused ? "Resume the demo" : "Pause the demo"));
    };
    pause.addEventListener("click", () => {
      flowPaused = !flowPaused;
      paint();
      syncFlow();
    });
    paint();
    flowNote.prepend(pause);
  }
  for (const element of importFlow.querySelectorAll("[data-flow-balance]")) element.textContent = "₪" + money.format(finalBalance);
  for (const element of importFlow.querySelectorAll("[data-flow-change]")) element.textContent = "−₪" + money.format(Math.abs(finalBalance - opening));
  reduced.addEventListener("change", updateMode);
  new MutationObserver(updateMode).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  if (!flowVisible) {
    new IntersectionObserver(([entry]) => {
      flowVisible = entry.isIntersecting;
      syncFlow();
    }, { threshold: 0.3 }).observe(importFlow);
  }
  updateMode();
}

const ai = document.querySelector("#ai .ai-demo");
if (ai) {
  const he = document.documentElement.lang === "he";
  const examples = he ? {
    budget: ["כמה נשאר בתקציב האוכל?", "נשארו ₪320. הוצאתם ₪2,480 מתוך תקציב של ₪2,800."],
    forecast: ["כמה יישאר אחרי חיוב האשראי הקרוב?", "צפויים להישאר ₪18,833, מתוך יתרה של ₪24,680 אחרי חיוב של ₪5,847."],
    bills: ["אילו חיובים צפויים השבוע?", "בדוגמה מופיעים שני חיובים: אינטרנט ב־₪109 וטלפון ב־₪59. יחד ₪168."],
    statement: ["מה מופיע בדף החשבון לדוגמה?", "שלוש תנועות לסקירה: משכורת של ₪7,200 ושתי הוצאות בסך ₪235. אחרי אישור, אפשר לייבא אותן לחשבון שבחרתם."],
  } : {
    budget: ["How much is left in our food budget?", "₪320 left. You spent ₪2,480 out of a ₪2,800 budget."],
    forecast: ["What will be left after the next card bill?", "The expected balance is ₪18,833, from ₪24,680 after a ₪5,847 bill."],
    bills: ["What payments are due this week?", "The sample shows two bills: ₪109 for internet and ₪59 for phone service. That’s ₪168 in total."],
    statement: ["What’s in this sample statement?", "Three transactions to review: ₪7,200 in salary and two expenses totaling ₪235. Once reviewed, they can be imported to the account you choose."],
  };
  const statement = ai.querySelector(".ai-statement");
  const buttons = [...ai.querySelectorAll("[data-ai-example]")];
  const answer = ai.querySelector(".ai-a");
  const question = ai.querySelector(".ai-q");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
      [question.textContent, answer.textContent] = examples[button.dataset.aiExample];
      statement.hidden = button.dataset.aiExample !== "statement";
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches &&
          !document.documentElement.classList.contains("motion-off")) {
        answer.getAnimations().forEach((motion) => motion.cancel());
        answer.animate([{ opacity: 0.35, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], {
          duration: 220,
          easing: "ease-out",
        });
      }
    });
  }
  ai.querySelector(".ai-prompts").hidden = false;
}
