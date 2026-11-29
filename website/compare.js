// The comparison table: group rows and a small filter that hides the groups you don't care about.
// Without this file the full table is still there, just unfiltered.
const table = document.querySelector("#compare .compare:not(.mini) table");
if (table) {
  const rows = [...table.tBodies[0].rows];
  let group = "all";
  for (const row of rows) {
    if (row.classList.contains("group")) {
      group = row.dataset.group || "all";
      continue;
    }
    row.dataset.group = group;
  }
  const buttons = [...document.querySelectorAll("[data-compare-filter]")];
  const apply = (filter) => {
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.compareFilter === filter));
    }
    for (const row of rows) {
      row.hidden = filter !== "all" && row.dataset.group !== filter;
    }
  };
  for (const button of buttons) {
    button.addEventListener("click", () => apply(button.dataset.compareFilter));
  }
  apply("all");
}
