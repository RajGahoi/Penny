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

if (privacyMap) {
  const svg = privacyMap.querySelector(".bm-lines");
  const core = privacyMap.querySelector(".bm-core");
  const routes = [...privacyMap.querySelectorAll(".bm-node")].map((node, index) => {
    const line = document.createElementNS(svgNS, "path");
    line.classList.add("bm-line");
    const pulse = document.createElementNS(svgNS, "path");
    pulse.classList.add("route-pulse");
    pulse.setAttribute("pathLength", "100");
    pulse.style.setProperty("--delay", index * 1.4 + "s");
    if (index > 0) pulse.classList.add("bm-optional");
    svg.append(line, pulse);
    return { node, line, pulse, incoming: index === 0 };
  });

  const center = (rect, origin) => ({
    x: rect.left + rect.width / 2 - origin.left,
    y: rect.top + rect.height / 2 - origin.top,
  });

  function layoutRoutes() {
    const frame = svg.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    svg.setAttribute("viewBox", `0 0 ${frame.width} ${frame.height}`);
    const computer = center(core.getBoundingClientRect(), frame);
    for (const { node, line, pulse, incoming } of routes) {
      const service = center(node.getBoundingClientRect(), frame);
      const [start, end] = incoming ? [service, computer] : [computer, service];
      const middle = (start.y + end.y) / 2;
      const path = `M${start.x} ${start.y} C${start.x} ${middle} ${end.x} ${middle} ${end.x} ${end.y}`;
      line.setAttribute("d", path);
      pulse.setAttribute("d", path);
    }
  }

  layoutRoutes();
  if ("ResizeObserver" in window) new ResizeObserver(layoutRoutes).observe(privacyMap);
  else window.addEventListener("resize", layoutRoutes);
}
