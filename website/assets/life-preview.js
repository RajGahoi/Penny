const scenes = [
["משפחה", "A family", "הוצאות הבית, חיסכון וביטוחים", "Household expenses, savings and insurance", 24680, 5847, 214800, 71600, 42, 1860],
["דירה ראשונה ושותפים", "Moving in with roommates", "חלוקת שכירות וחשבונות משותפים", "Split rent and shared bills", 9400, 2600, 10300, 3400, 56, 980],
["זוגיות וחתונה", "Couples and weddings", "הוצאות משותפות לצד חשבונות אישיים", "Shared expenses alongside personal accounts", 18300, 5100, 63000, 21000, 31, 1520],
["פרידה וגירושין", "Separation and divorce", "מיפוי חשבונות, הלוואות וחסכונות משותפים", "List shared accounts, loans and savings", 15800, 3150, 52500, 12500, 24, 1640],
["אחרי אובדן", "After a loss", "ריכוז פוליסות, חשבונות ומסמכים לעיון בקצב שלכם", "Gather policies, accounts and documents at your own pace", 16200, 2900, 78000, 18000, 61, 1710],
["לידה ותינוק", "Birth and a new baby", "תכנון הוצאות וחופשת לידה", "Plan expenses and parental leave", 21300, 4600, 39000, 9400, 35, 1940],
["ילדים ובני נוער", "Children and teens", "מעקב אחר חיסכון והוצאות הילדים", "Track children's savings and expenses", 12400, 3500, 68000, 14800, 18, 2050],
["צבא, שחרור ולימודים", "Military service and studies", "הוצאות לימודים והתארגנות אחרי השחרור", "Plan study costs and the transition after service", 6100, 1700, 2400, 0, 72, 820],
["עבודה ראשונה", "A first job", "תקציב ממשכורת ראשונה ומעקב אחרי הפקדות", "Budget a first salary and track contributions", 8400, 2050, 7100, 1500, 65, 1040],
["בית ומשכנתא", "Buying a home", "הוצאות הבית לצד החזר המשכנתא", "Track home costs and mortgage payments", 22400, 5400, 89000, 23500, 48, 2280],
["המשפחה גדלה", "A growing family", "מעקב אחר הוצאות חדשות ותקציב משפחתי", "Track new expenses and the family budget", 19400, 4700, 72000, 19300, 29, 2020],
["שינוי בעבודה", "A change at work", "בדיקת תזרים בזמן שינוי בהכנסה", "Review cash flow as income changes", 14100, 3300, 58000, 14600, 38, 1610],
["עצמאות ועסק", "Freelance and business", "הפרדה בין הוצאות הבית להוצאות העסק", "Separate household and business expenses", 27100, 6400, 46000, 24000, 52, 1810],
["מחלה או נכות", "Illness or disability", "ריכוז הוצאות ומסמכי ביטוח", "Gather expenses and insurance documents", 13600, 3100, 46800, 10200, 77, 1970],
["דאגה להורים", "Caring for parents", "סידור תשלומים ומסמכים במקום אחד", "Organize payments and documents in one place", 20100, 4500, 84500, 28000, 63, 1880],
["לקראת פרישה", "Preparing to retire", "בדיקת יתרות הפנסיה וחסכונות נוספים", "Review pension balances and other savings", 25700, 4400, 121000, 30800, 33, 1730],
["פרישה", "Retirement", "תכנון הוצאות לפי ההכנסה בתקופת הפרישה", "Plan expenses around retirement income", 19300, 3100, 103000, 32000, 47, 1580],
["סדר לבני המשפחה", "Preparing a family record", "מיפוי חשבונות, פוליסות ומסמכים למשפחה", "List accounts, policies and documents for the family", 21800, 4800, 94000, 29200, 84, 1820],
];

const vault = document.querySelector(".sample-vault");
if (vault) {
  const he = document.documentElement.lang === "he";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const face = vault.querySelector(".vault-scene-copy");
  const clock = vault.querySelector(".vault-progress");
  const sceneTitle = vault.querySelector("[data-scene-title]");
  const note = vault.querySelector("[data-scene-note]");
  const numbers = new Intl.NumberFormat(he ? "he-IL" : "en-IL");
  const metrics = {};
  for (const element of vault.querySelectorAll("[data-scene-value]")) {
    (metrics[element.dataset.sceneValue] ??= []).push(element);
  }
  let index = 0;

  const cashChart = vault.querySelector("[data-cash-chart]");
  const pensionBar = vault.querySelector("[data-pension-bar]");
  const renewalLine = vault.querySelector("[data-renewal-line]");
  const renewalPoint = vault.querySelector("[data-renewal-point]");
  const cashLine = cashChart.querySelector(".vault-chart-line");
  const cashArea = cashChart.querySelector(".vault-chart-area");
  const baseline = cashChart.querySelector("[data-vault-baseline]");
  const scenario = vault.querySelector("[data-vault-scenario]");
  const expenseInput = scenario.querySelector("input");
  const expenseValue = scenario.querySelector("[data-vault-expense-value]");
  const expenseStatus = scenario.querySelector("[data-vault-expense-status]");
  let cashValues;
  let finishScene;
  let sceneVisible = !("IntersectionObserver" in window);
  let expenseTouched = false;
  let autoExpenseActive = false;
  let autoExpenseToken = 0;

  function money(value) {
    const rounded = Math.round(value);
    return (rounded < 0 ? "−₪" : "₪") + numbers.format(Math.abs(rounded));
  }

  function paintForecast(cash, bill) {
    const expense = Number(expenseInput.value);
    const balance = cash - bill - expense;
    const value = money(balance);
    for (const element of metrics.forecast) {
      element.textContent = value;
      element.toggleAttribute("data-negative", balance < 0);
    }
    const unit = 38 / (bill + Number(expenseInput.max));
    const afterBill = (16 + unit * bill).toFixed(2);
    const afterExpense = (16 + unit * (bill + expense)).toFixed(2);
    const start = `M0 16H76C90 16 99 ${afterBill} 112 ${afterBill}`;
    const forecast = expense ? `${start}H172C185 ${afterBill} 194 ${afterExpense} 208 ${afterExpense}H270` : start + "H270";
    baseline.setAttribute("d", start + "H270");
    baseline.toggleAttribute("data-visible", expense > 0);
    cashLine.setAttribute("d", forecast);
    cashArea.setAttribute("d", forecast + "V58H0Z");
    return value;
  }

  function setExpense(value) {
    expenseInput.value = String(value);
    const min = Number(expenseInput.min) || 0;
    const max = Number(expenseInput.max) || 100;
    expenseInput.style.setProperty("--range-progress", `${((value - min) / (max - min)) * 100}%`);
    expenseInput.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function canAnimateExpense() {
    return sceneVisible && !document.hidden && !reduced.matches && !expenseTouched &&
      !document.documentElement.classList.contains("motion-off");
  }

  function waitForExpense(ms, token) {
    return new Promise((resolve) => window.setTimeout(() => resolve(token === autoExpenseToken), ms));
  }

  function animateExpense(from, to, duration, token) {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = Number(expenseInput.step) || 250;
      function frame(now) {
        if (token !== autoExpenseToken || !canAnimateExpense()) return resolve(false);
        const progress = Math.min(1, (now - start) / duration);
        const eased = progress * progress * (3 - 2 * progress);
        const value = Math.round((from + (to - from) * eased) / step) * step;
        if (value !== Number(expenseInput.value)) setExpense(value);
        if (progress === 1) return resolve(true);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }

  async function runExpenseDemo(token) {
    const minimum = Number(expenseInput.min) || 0;
    const step = Number(expenseInput.step) || 250;
    const steps = Math.floor((Number(expenseInput.max) - minimum) / step);
    while (token === autoExpenseToken && canAnimateExpense()) {
      if (!(await waitForExpense(700 + Math.random() * 500, token))) break;
      const next = minimum + (1 + Math.floor(Math.random() * steps)) * step;
      if (!(await animateExpense(Number(expenseInput.value), next, 900, token))) break;
      if (!(await waitForExpense(850 + Math.random() * 450, token))) break;
      if (!(await animateExpense(next, minimum, 760, token))) break;
      if (!(await waitForExpense(750 + Math.random() * 650, token))) break;
    }
    if (token === autoExpenseToken) autoExpenseActive = false;
  }

  function syncExpenseDemo() {
    if (canAnimateExpense()) {
      if (autoExpenseActive) return;
      autoExpenseActive = true;
      vault.classList.add("is-expense-auto");
      runExpenseDemo(++autoExpenseToken);
      return;
    }
    if (autoExpenseActive) {
      autoExpenseActive = false;
      autoExpenseToken++;
      vault.classList.remove("is-expense-auto");
      if (!expenseTouched && Number(expenseInput.value)) setExpense(0);
    }
  }

  function paintTitle([heTitle, enTitle, heNote, enNote]) {
    sceneTitle.textContent = he ? heTitle : enTitle;
    note.textContent = he ? heNote : enNote;
  }

  function paintValues([cash, bill, pension, fund, days, premium]) {
    cashValues = [cash, bill];
    const values = { cash, bill, pension, fund, savings: pension + fund, premium };
    for (const [key, value] of Object.entries(values)) {
      const text = money(value);
      for (const element of metrics[key]) element.textContent = text;
    }
    const wholeDays = Math.round(days);
    for (const element of metrics.renewal) {
      element.textContent = he ? `בעוד ${wholeDays} ימים` : `In ${wholeDays} days`;
    }
    paintForecast(cash, bill);
    pensionBar.setAttribute("width", String(268 * pension / (pension + fund)));
    const renewalX = 6 + 258 * days / 90;
    renewalLine.setAttribute("d", `M6 29H${renewalX}`);
    renewalPoint.setAttribute("cx", String(renewalX));
  }

  function animateScene(from, to) {
    const outgoing = face.cloneNode(true);
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.classList.add("scene-outgoing");
    paintTitle(to);
    face.before(outgoing);
    const timing = { duration: 630, easing: "cubic-bezier(.22,.68,.24,1)", fill: "both" };
    const exit = outgoing.animate([
      { transform: "translateY(0) rotateX(0deg)", opacity: 1 },
      { transform: "translateY(-95%) rotateX(83deg)", opacity: 0 },
    ], timing);
    const enter = face.animate([
      { transform: "translateY(90%) rotateX(-83deg)", opacity: 0 },
      { transform: "translateY(0) rotateX(0deg)", opacity: 1 },
    ], timing);
    const start = from.slice(4);
    const end = to.slice(4);
    let frame;

    function finish() {
      if (finishScene !== finish) return;
      finishScene = undefined;
      cancelAnimationFrame(frame);
      exit.cancel();
      enter.cancel();
      outgoing.remove();
      paintValues(end);
      vault.removeEventListener("focusin", onFocus);
      reduced.removeEventListener("change", finish);
    }

    function onFocus(event) {
      if (event.target.matches(":focus-visible")) finish();
    }

    function render() {
      const { progress } = enter.effect.getComputedTiming();
      paintValues(end.map((value, i) => start[i] + (value - start[i]) * (progress ?? 0)));
      frame = requestAnimationFrame(render);
    }

    finishScene = finish;
    vault.addEventListener("focusin", onFocus);
    reduced.addEventListener("change", finish);
    enter.finished.then(finish, () => {});
    frame = requestAnimationFrame(render);
  }

  if ("IntersectionObserver" in window) {
    vault.classList.add("is-scene-offscreen");
    new IntersectionObserver(([entry]) => {
      sceneVisible = entry.intersectionRatio >= 0.35;
      vault.classList.toggle("is-scene-offscreen", !sceneVisible);
      syncExpenseDemo();
    }, { threshold: 0.35 }).observe(vault);
  }
  paintTitle(scenes[index]);
  paintValues(scenes[index].slice(4));
  scenario.hidden = false;
  expenseInput.addEventListener("input", () => {
    finishScene?.();
    const expense = Number(expenseInput.value);
    const min = Number(expenseInput.min) || 0;
    const max = Number(expenseInput.max) || 100;
    expenseInput.style.setProperty("--range-progress", `${((expense - min) / (max - min)) * 100}%`);
    const label = money(expense);
    expenseValue.textContent = label;
    expenseInput.setAttribute("aria-valuetext", label);
    vault.classList.toggle("has-vault-scenario", expense > 0);
    paintForecast(...cashValues);
  });
  expenseInput.addEventListener("change", () => {
    expenseStatus.textContent = expenseStatus.dataset.prefix + " " + paintForecast(...cashValues);
  });
  expenseInput.addEventListener("focus", () => {
    expenseTouched = true;
    syncExpenseDemo();
  }, { once: true });
  expenseInput.addEventListener("pointerdown", () => {
    expenseTouched = true;
    syncExpenseDemo();
  }, { once: true });
  document.addEventListener("visibilitychange", syncExpenseDemo);
  document.addEventListener("penny:motion-change", syncExpenseDemo);
  reduced.addEventListener("change", syncExpenseDemo);
  syncExpenseDemo();

  clock.addEventListener("animationiteration", (event) => {
    if (event.animationName !== "vault-tick" || reduced.matches || document.hidden ||
        document.querySelector("#policy-dialog[open]") || vault.querySelector(":focus-visible") ||
        vault.classList.contains("is-scene-offscreen") ||
        (vault.classList.contains("has-vault-scenario") && !vault.classList.contains("is-expense-auto"))) return;
    const from = scenes[index];
    index = (index + 1) % scenes.length;
    animateScene(from, scenes[index]);
  });
  vault.classList.add("has-scene-timer");
}
