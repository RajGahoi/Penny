// The comparison table: group rows and a small filter that hides the groups you don't care about.
// Without this file the full table is still there, just unfiltered.
const table = document.querySelector("#compare .compare:not(.mini) table");
if (table) {
  const rows = [...table.tBodies[0].rows];
  const wrapper = table.closest(".compare");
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

  const productChoice = document.querySelector("[data-compare-product]");
  if (productChoice) {
    const headers = [...table.tHead.rows[0].cells];
    for (const [index, header] of headers.entries()) {
      if (index < 2) continue;
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = header.textContent.trim();
      productChoice.append(option);
    }
    productChoice.value = "2";

    const mobile = matchMedia("(max-width: 760px)");
    const updateProductView = () => {
      const compact = mobile.matches;
      const selected = Number(productChoice.value);
      wrapper.classList.toggle("compare-mobile-view", compact);
      for (const row of table.rows) {
        if (row.classList.contains("group")) {
          row.cells[0].colSpan = compact ? 3 : headers.length;
          continue;
        }
        for (const [index, cell] of [...row.cells].entries()) {
          cell.hidden = compact && index >= 2 && index !== selected;
        }
      }
    };
    productChoice.addEventListener("change", updateProductView);
    mobile.addEventListener("change", updateProductView);
    updateProductView();
  }
}
