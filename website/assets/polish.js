// Finishing touches for the home page. Without this file nothing is missing: the headline shows whole and cards have no pointer light.

// Split the headline into words so they can arrive one by one. The heading keeps its full text as its accessible name.
const title = document.querySelector(".home .hero h1");
if (title && !title.querySelector(".w")) {
  title.setAttribute("aria-label", title.textContent.trim().replace(/\s+/g, " "));
  let count = 0;
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const text of texts) {
    const fragment = document.createDocumentFragment();
    for (const part of text.textContent.split(/(\s+)/)) {
      if (!part.trim()) {
        fragment.append(part);
        continue;
      }
      const word = document.createElement("b");
      word.className = "w";
      word.setAttribute("aria-hidden", "true");
      word.style.setProperty("--w", count++);
      word.textContent = part;
      fragment.append(word);
    }
    text.replaceWith(fragment);
  }
}

// Cards light up under the pointer. One listener for the page; the CSS reads --mx/--my.
if (matchMedia("(hover: hover)").matches) {
  const lit = ".plate, .coverage-card, .ingest-panel, .project-links a";
  document.addEventListener("pointermove", (event) => {
    const card = event.target.closest?.(lit);
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - box.left}px`);
    card.style.setProperty("--my", `${event.clientY - box.top}px`);
  }, { passive: true });
}
