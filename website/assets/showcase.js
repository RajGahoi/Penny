const svgNS = "http://www.w3.org/2000/svg";
const privacyMap = document.querySelector(".boundary-map");
const vault = document.getElementById("sample-vault");
if (vault) {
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

if (privacyMap) {
  const svg = privacyMap.querySelector(".bm-lines");
  const core = privacyMap.querySelector(".bm-core");
  const defs = document.createElementNS(svgNS, "defs");
  defs.innerHTML = ["in", "out"].map((direction) => `<marker id="route-arrow-${direction}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path class="bm-arrow ${direction}" d="M0 0 L8 4 L0 8Z"/></marker>`).join("");
  svg.append(defs);

  const routes = [...privacyMap.querySelectorAll(".bm-node")].flatMap((node) => {
    const direction = node.dataset.flowDirection;
    return (direction === "both" ? ["in", "out"] : [direction]).map((direction) => {
      const line = document.createElementNS(svgNS, "path");
      line.classList.add("bm-line", direction);
      line.setAttribute("marker-end", `url(#route-arrow-${direction})`);
      const pulse = document.createElementNS(svgNS, "path");
      pulse.classList.add("route-pulse");
      pulse.setAttribute("pathLength", "100");
      if (direction === "out") pulse.classList.add("bm-optional");
      svg.append(line, pulse);
      return { node, line, pulse, direction };
    });
  });
  routes.forEach(({ pulse }, i) => pulse.style.setProperty("--delay", i * 0.9 + "s"));

  function routePath(start, end, frame, offset) {
    const dx = end.left + end.width / 2 - start.left - start.width / 2;
    const dy = end.top + end.height / 2 - start.top - start.height / 2;
    const bound = (rect) => 1 / Math.max(Math.abs(dx) / (rect.width / 2), Math.abs(dy) / (rect.height / 2));
    const length = Math.hypot(dx, dy);
    if (!length) return "";
    const shiftX = -dy / length * offset;
    const shiftY = dx / length * offset;
    const point = (rect, distance) => [
      rect.left + rect.width / 2 - frame.left + dx * distance + shiftX,
      rect.top + rect.height / 2 - frame.top + dy * distance + shiftY,
    ];
    return `M${point(start, bound(start) + 5 / length).join(" ")} L${point(end, -bound(end) - 7 / length).join(" ")}`;
  }

  function layoutRoutes() {
    const frame = svg.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    svg.setAttribute("viewBox", `0 0 ${frame.width} ${frame.height}`);
    const computer = core.getBoundingClientRect();
    for (const { node, line, pulse, direction } of routes) {
      const service = node.getBoundingClientRect();
      const [start, end] = direction === "in" ? [service, computer] : [computer, service];
      const path = routePath(start, end, frame, node.dataset.flowDirection === "both" ? 7 : 0);
      line.setAttribute("d", path);
      pulse.setAttribute("d", path);
    }
  }

  layoutRoutes();
  if ("ResizeObserver" in window) new ResizeObserver(layoutRoutes).observe(privacyMap);
  else window.addEventListener("resize", layoutRoutes);
}

const importFlow = document.querySelector("[data-import-flow]");
if (importFlow) {
  const sources = [...importFlow.querySelectorAll("[data-flow-source]")];
  const origin = importFlow.querySelector("[data-flow-origin]");
  const he = document.documentElement.lang === "he";
  const money = new Intl.NumberFormat(he ? "he-IL" : "en-IL");
  const samples = {
    bank: ["GROCERY 043", -126, ["מכולת שכונתית", "Local grocery"], ["מזון", "Groceries"]],
    web: ["CAFE 019", -38, ["בית קפה", "Local café"], ["אוכל בחוץ", "Dining out"]],
    file: ["PAYROLL NOV", 7200, ["משכורת נובמבר", "November salary"], ["משכורת", "Salary"]],
  };
  const labels = Object.fromEntries(["raw", "name", "category", "step", "balance"]
    .map((key) => [key, importFlow.querySelector(`[data-flow-${key}]`)]));
  const amountLabels = importFlow.querySelectorAll("[data-flow-amount]");

  function showSource(source) {
    for (const button of sources) button.setAttribute("aria-pressed", String(button === source));
    origin.textContent = source.textContent;
    const [raw, amount, names, categories] = samples[source.dataset.flowSource];
    const category = categories[he ? 0 : 1];
    labels.raw.textContent = raw;
    labels.name.textContent = names[he ? 0 : 1];
    labels.category.textContent = category;
    labels.step.textContent = (he ? "סיווג לקטגוריה " : "Categorized as ") + category;
    labels.balance.textContent = "₪" + money.format(24680 + amount);
    for (const label of amountLabels) {
      label.textContent = (amount < 0 ? "−" : "+") + "₪" + money.format(Math.abs(amount));
    }
    importFlow.classList.remove("is-flowing");
    importFlow.getBoundingClientRect();
    importFlow.classList.add("is-flowing");
  }
  for (const source of sources) source.addEventListener("click", () => showSource(source));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      importFlow.classList.toggle("is-quiet", !entry.isIntersecting);
      if (entry.isIntersecting) importFlow.classList.add("is-flowing");
    }).observe(importFlow);
  } else {
    importFlow.classList.add("is-flowing");
  }
}
