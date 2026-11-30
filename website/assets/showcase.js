const navBar = document.querySelector(".nav-bar:has(.nav-shortcuts)");
if (navBar && "ResizeObserver" in window) {
  const nav = navBar.closest(".nav");
  new ResizeObserver(([entry]) => {
    nav.classList.toggle("has-wrapped-actions", entry.contentRect.height > 64);
  }).observe(navBar);
}

const vault = document.getElementById("sample-vault");
if (vault) {
  const tabs = vault.querySelector(".vault-tabs");
  const wide = matchMedia("(min-width: 900px)");
  const setOrientation = () => tabs.setAttribute("aria-orientation", wide.matches ? "vertical" : "horizontal");
  wide.addEventListener("change", setOrientation);
  setOrientation();

  document.querySelector(".vault-cta")?.addEventListener("click", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    if (location.hash !== "#sample-vault") history.pushState(null, "", "#sample-vault");
    vault.scrollIntoView({ block: "nearest" });
    vault.querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  });
}

const policy = document.getElementById("policy-dialog");
if (policy && vault) {
  vault.querySelector("[data-policy-open]")?.addEventListener("click", () => {
    for (const field of policy.querySelectorAll("[data-policy-value]")) {
      field.textContent = vault.querySelector(`[data-scene-value="${field.dataset.policyValue}"]`).textContent;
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

const importFlow = document.querySelector("[data-import-flow]");
if (importFlow) {
  const sources = [...importFlow.querySelectorAll("[data-flow-source]")];
  const origin = importFlow.querySelector("[data-flow-origin]");
  const he = document.documentElement.lang === "he";
  const money = new Intl.NumberFormat(he ? "he-IL" : "en-IL");
  const samples = {
    bank: [
      ["GROCERY 043", -126, ["מכולת שכונתית", "Local grocery"], ["מזון", "Groceries"]],
      ["FUEL 021", -182, ["תחנת דלק", "Fuel"], ["תחבורה", "Transport"]],
    ],
    web: [
      ["CAFE 019", -38, ["בית קפה", "Local café"], ["אוכל בחוץ", "Dining out"]],
      ["NETFLIX.COM", -55, ["נטפליקס", "Netflix"], ["מנויים", "Subscriptions"]],
    ],
    file: [
      ["PAYROLL NOV", 7200, ["משכורת נובמבר", "November salary"], ["משכורת", "Salary"]],
      ["HOME POLICY", -155, ["ביטוח דירה", "Home insurance"], ["ביטוח", "Insurance"]],
    ],
  };
  const fields = ["", "-extra"].map((suffix) => ({
    labels: Object.fromEntries(["raw", "name", "category", "step"]
      .map((key) => [key, importFlow.querySelector(`[data-flow-${key}${suffix}]`)])),
    amounts: importFlow.querySelectorAll(`[data-flow-amount${suffix}]`),
  }));
  const balance = importFlow.querySelector("[data-flow-balance]");
  const finalBalance = importFlow.querySelector("[data-flow-balance-final]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const opening = 24680;
  let balances = [opening - 126, opening - 126 - 182];

  function paintBalance(value) {
    balance.textContent = "₪" + money.format(value);
  }

  function showSource(source) {
    for (const button of sources) button.setAttribute("aria-pressed", String(button === source));
    origin.textContent = source.textContent;
    const rows = samples[source.dataset.flowSource];
    balances = [opening + rows[0][1], opening + rows[0][1] + rows[1][1]];
    rows.forEach(([raw, amount, names, categories], index) => {
      const { labels, amounts } = fields[index];
      const category = categories[he ? 0 : 1];
      labels.raw.textContent = raw;
      labels.name.textContent = names[he ? 0 : 1];
      labels.category.textContent = category;
      labels.step.textContent = (he ? "סיווג לקטגוריה " : "Categorized as ") + category;
      for (const label of amounts) {
        label.textContent = (amount < 0 ? "−" : "+") + "₪" + money.format(Math.abs(amount));
      }
    });
    finalBalance.textContent = "₪" + money.format(balances[1]);
    paintBalance(reduced.matches || importFlow.classList.contains("is-quiet") ? balances[1] : opening);
    importFlow.classList.remove("is-flowing");
    importFlow.getBoundingClientRect();
    importFlow.classList.add("is-flowing");
  }

  // Use the same clock for the row highlights and the running balance.
  function advanceBalance(event) {
    if (event.animationName !== "ingest-accent" || event.pseudoElement) return;
    const { flowBalanceStep } = event.target.dataset;
    if (flowBalanceStep !== undefined) paintBalance([opening, ...balances][Number(flowBalanceStep)]);
  }

  importFlow.addEventListener("animationstart", advanceBalance);
  importFlow.addEventListener("animationiteration", advanceBalance);
  reduced.addEventListener("change", () => paintBalance(balances[1]));
  for (const source of sources) source.addEventListener("click", () => showSource(source));
  if ("IntersectionObserver" in window) {
    const stages = [...importFlow.querySelectorAll(".ingest-card")];
    const inView = new Set();
    importFlow.classList.add("is-quiet");
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) inView.add(target);
        else inView.delete(target);
      }
      importFlow.classList.toggle("is-quiet", inView.size === 0);
      if (inView.size) importFlow.classList.add("is-flowing");
    });
    for (const stage of stages) observer.observe(stage);
  } else {
    importFlow.classList.add("is-flowing");
  }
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
