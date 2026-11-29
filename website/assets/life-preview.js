const scenes = [
  ["משפחה", "A family", "הוצאות הבית, חיסכון וביטוחים", "Household expenses, savings and insurance", 24680, 5847, 214800, 71600],
  ["דירה ראשונה ושותפים", "Moving in with roommates", "חלוקת שכירות וחשבונות משותפים", "Split rent and shared bills", 9400, 2600, 10300, 3400],
  ["זוגיות וחתונה", "Couples and weddings", "הוצאות משותפות לצד חשבונות אישיים", "Shared expenses alongside personal accounts", 18300, 5100, 63000, 21000],
  ["פרידה וגירושין", "Separation and divorce", "מיפוי חשבונות, הלוואות וחסכונות משותפים", "List shared accounts, loans and savings", 15800, 3150, 52500, 12500],
  ["אחרי אובדן", "After a loss", "ריכוז פוליסות, חשבונות ומסמכים לעיון בקצב שלכם", "Gather policies, accounts and documents at your own pace", 16200, 2900, 78000, 18000],
  ["לידה ותינוק", "Birth and a new baby", "תכנון הוצאות וחופשת לידה", "Plan expenses and parental leave", 21300, 4600, 39000, 9400],
  ["ילדים ובני נוער", "Children and teens", "מעקב אחר חיסכון והוצאות הילדים", "Track children's savings and expenses", 12400, 3500, 68000, 14800],
  ["צבא, שחרור ולימודים", "Military service and studies", "הוצאות לימודים והתארגנות אחרי השחרור", "Plan study costs and the transition after service", 6100, 1700, 2400, 0],
  ["עבודה ראשונה", "A first job", "תקציב ממשכורת ראשונה ומעקב אחרי הפקדות", "Budget a first salary and track contributions", 8400, 2050, 7100, 1500],
  ["בית ומשכנתא", "Buying a home", "הוצאות הבית לצד החזר המשכנתא", "Track home costs and mortgage payments", 22400, 5400, 89000, 23500],
  ["המשפחה גדלה", "A growing family", "מעקב אחר הוצאות חדשות ותקציב משפחתי", "Track new expenses and the family budget", 19400, 4700, 72000, 19300],
  ["שינוי בעבודה", "A change at work", "בדיקת תזרים בזמן שינוי בהכנסה", "Review cash flow as income changes", 14100, 3300, 58000, 14600],
  ["עצמאות ועסק", "Freelance and business", "הפרדה בין הוצאות הבית להוצאות העסק", "Separate household and business expenses", 27100, 6400, 46000, 24000],
  ["מחלה או נכות", "Illness or disability", "ריכוז הוצאות ומסמכי ביטוח", "Gather expenses and insurance documents", 13600, 3100, 46800, 10200],
  ["דאגה להורים", "Caring for parents", "סידור תשלומים ומסמכים במקום אחד", "Organize payments and documents in one place", 20100, 4500, 84500, 28000],
  ["לקראת פרישה", "Preparing to retire", "בדיקת יתרות הפנסיה וחסכונות נוספים", "Review pension balances and other savings", 25700, 4400, 121000, 30800],
  ["פרישה", "Retirement", "תכנון הוצאות לפי ההכנסה בתקופת הפרישה", "Plan expenses around retirement income", 19300, 3100, 103000, 32000],
  ["סדר לבני המשפחה", "Preparing a family record", "מיפוי חשבונות, פוליסות ומסמכים למשפחה", "List accounts, policies and documents for the family", 21800, 4800, 94000, 29200],
];

const vault = document.querySelector(".sample-vault");
if (vault) {
  const he = document.documentElement.lang === "he";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = vault.querySelector("[data-scene-toggle]");
  const face = vault.querySelector(".vault-scene-copy");
  const sceneTitle = vault.querySelector("[data-scene-title]");
  const note = vault.querySelector("[data-scene-note]");
  const numbers = new Intl.NumberFormat(he ? "he-IL" : "en-IL");
  const metrics = Object.fromEntries([...vault.querySelectorAll("[data-scene-value]")]
    .map((element) => [element.dataset.sceneValue, element]));
  let index = 0;
  let manuallyPaused = false;
  let visible = !("IntersectionObserver" in window);

  function render() {
    const [heTitle, enTitle, heNote, enNote, cash, bill, pension, fund] = scenes[index];
    const outgoing = face.cloneNode(true);
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.classList.add("scene-outgoing");
    sceneTitle.textContent = he ? heTitle : enTitle;
    note.textContent = he ? heNote : enNote;
    const values = { cash, bill, forecast: cash - bill, pension, fund, savings: pension + fund };
    for (const [key, value] of Object.entries(values)) metrics[key].textContent = "₪" + numbers.format(value);
    face.before(outgoing);
    const timing = { duration: 630, easing: "cubic-bezier(.22,.68,.24,1)" };
    outgoing.animate([
      { transform: "translateY(0) rotateX(0deg)", opacity: 1 },
      { transform: "translateY(-95%) rotateX(83deg)", opacity: 0 },
    ], timing).finished.then(() => outgoing.remove(), () => outgoing.remove());
    face.animate([
      { transform: "translateY(90%) rotateX(-83deg)", opacity: 0 },
      { transform: "translateY(0) rotateX(0deg)", opacity: 1 },
    ], timing);
    const panel = vault.querySelector(".vault-panel:not([hidden])");
    panel?.querySelector(".vault-metric strong")?.animate([
      { opacity: .45 }, { opacity: 1 },
    ], { duration: 460, easing: "ease-out" });
  }

  function paintToggle() {
    const label = manuallyPaused
      ? (he ? "הפעלת החלפת שלבי החיים" : "Resume life-stage rotation")
      : (he ? "השהיית החלפת שלבי החיים" : "Pause life-stage rotation");
    toggle.hidden = reduced.matches;
    toggle.setAttribute("aria-pressed", String(manuallyPaused));
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }

  toggle.addEventListener("click", () => {
    manuallyPaused = !manuallyPaused;
    paintToggle();
  });
  reduced.addEventListener("change", paintToggle);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { threshold: 0.35 }).observe(vault);
  }
  paintToggle();

  setInterval(() => {
    if (!visible || manuallyPaused || reduced.matches || document.hidden ||
        document.documentElement.classList.contains("motion-off")) return;
    index = (index + 1) % scenes.length;
    render();
  }, 5200);
}
