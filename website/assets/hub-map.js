// The map: Penny as a board in the spirit of a property board game. Every part of the app is a lot on the ring,
// with a colour strip along its outer edge and something built on it; Penny itself stands in the middle.
// Islands come from the chips in the page (id, grid cell, icon, colour, short label), so the chips and cards
// work on their own without this script. Plain SVG in a true 30° isometric projection, no library.
const hub = document.querySelector("[data-hub]");

if (hub) {
  const rtl = document.documentElement.dir === "rtl";
  const he = document.documentElement.lang.startsWith("he");
  const variant = hub.dataset.variant || "board";
  const chips = [...hub.querySelectorAll("[data-island]")];
  const scene = hub.querySelector(".hub-scene");

  const C = Math.cos(Math.PI / 6),
    S = 0.5;
  const G = 165; // grid cell
  const ISO = `matrix(${C} ${S} ${-C} ${S} 0 0)`;
  const r1 = (n) => Math.round(n * 10) / 10;
  const P = (x, y, z = 0) => [r1((x - y) * C), r1((x + y) * S - z)];
  const pts = (a) => a.map((p) => P(...p).join(",")).join(" ");
  const poly = (cls, a) => `<polygon class="${cls}" points="${pts(a)}"/>`;
  const at = (x, y, z = 0) => `translate(${P(x, y, z).join(" ")})`;
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

  // Shaded solids. Light comes from the upper left: top lightest, the +y face (lower left) mid, the +x face darkest.
  const box = (x, y, z, w, d, h, c) =>
    `<g class="m" style="--c:var(${c})">` +
    poly("fl", [
      [x, y + d, z],
      [x + w, y + d, z],
      [x + w, y + d, z + h],
      [x, y + d, z + h],
    ]) +
    poly("fr", [
      [x + w, y, z],
      [x + w, y + d, z],
      [x + w, y + d, z + h],
      [x + w, y, z + h],
    ]) +
    poly("ft", [
      [x, y, z + h],
      [x + w, y, z + h],
      [x + w, y + d, z + h],
      [x, y + d, z + h],
    ]) +
    "</g>";
  const cyl = (x, y, z, r, h, c) => {
    const [cx, cy] = P(x, y, z),
      rx = r1(r * C * Math.SQRT2),
      ry = r1(r * S * Math.SQRT2),
      ty = r1(cy - h);
    return (
      `<g class="m" style="--c:var(${c})"><path class="fl" d="M${cx - rx} ${cy}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}V${ty}A${rx} ${ry} 0 0 0 ${cx - rx} ${ty}Z"/>` +
      `<ellipse class="ft" cx="${cx}" cy="${ty}" rx="${rx}" ry="${ry}"/></g>`
    );
  };
  const coins = (x, y, n, c) =>
    Array.from({ length: n }, (_, i) => cyl(x, y, i * 6, 13, 5, c)).join("");
  // A face inset on the +y side of a box, for screens, doors and pages.
  const inset = (x, y, z, w, h, cls, m = 4) =>
    poly(cls, [
      [x + m, y, z + m],
      [x + w - m, y, z + m],
      [x + w - m, y, z + h - m],
      [x + m, y, z + h - m],
    ]);
  const byDepth = (parts) =>
    parts
      .sort((a, b) => a[0] - b[0])
      .map((p) => p[1])
      .join("");

  // Rounded slab: stacked plane rects make the sides, a split gradient shades left and right faces.
  const slab = (h, depth, cls, r = 16) => {
    let s = "";
    for (let d = depth; d > 0; d -= 2)
      s += `<rect class="${cls}-side" x="${-h}" y="${-h}" width="${2 * h}" height="${2 * h}" rx="${r}" transform="translate(0 ${d}) ${ISO}"/>`;
    return (
      s +
      `<rect class="${cls}-top" x="${-h}" y="${-h}" width="${2 * h}" height="${2 * h}" rx="${r}" transform="${ISO}"/>`
    );
  };
  // Hebrew mirrors the whole scene: M swaps plane x and y, FRAME maps a local drawing the mirrored way.
  const M = (x, y) => (rtl ? [y, x] : [x, y]);
  const FRAME = rtl ? `matrix(${-C} ${S} ${C} ${S} 0 0)` : ISO;
  // Text lying on a surface. `along` is where reading starts, `row` the baseline offset. English runs down
  // the right-hand axis; Hebrew runs down the left-hand axis from the right, so it reads like the mirror image.
  const RISO = `matrix(${C} ${-S} ${C} ${S} 0 0)`;
  const planeText = (along, row, z, cls, text) =>
    rtl
      ? `<g transform="${at(row, along, z)} ${RISO}"><text class="${cls}" direction="rtl" text-anchor="start">${esc(text)}</text></g>`
      : `<g transform="${at(along, row, z)} ${ISO}"><text class="${cls}" text-anchor="start">${esc(text)}</text></g>`;

  const paper = "--island-paper";
  const edge = "--island-edge";
  const accent = "--island-accent";
  const ledgerLines = (x, y, z, lengths) =>
    lengths.map((width, i) => box(x, y + i * 10, z, width, 2, 0.6, i === 0 ? accent : edge)).join("");

  const ICONS = {
    bank: () =>
      box(-36, -27, 0, 72, 57, 5, edge) +
      [-25, -9, 7, 23].map((x) => box(x, 12, 5, 7, 7, 27, paper)).join("") +
      box(-35, -23, 32, 70, 49, 6, paper) +
      box(-31, 23, 32, 62, 3, 4, accent),
    folder: () =>
      box(-34, -26, 0, 68, 57, 4, edge) +
      box(-30, -21, 4, 61, 48, 4, paper) +
      box(-24, -17, 8, 59, 48, 3, paper) +
      ledgerLines(-17, -10, 11, [42, 34, 42, 28]) +
      box(18, 12, 11, 18, 17, 5, accent),
    list: () =>
      box(-36, -25, 0, 72, 55, 5, edge) +
      box(-33, -23, 5, 66, 50, 3, paper) +
      [-14, -3, 8, 19].map((y, i) =>
        box(-26, y, 8, 5, 4, 1, i === 0 ? accent : edge) +
        box(-16, y + 1, 8, 24, 2, 0.6, edge) +
        box(15, y + 1, 8, 11, 2, 0.6, i === 0 ? accent : edge)
      ).join(""),
    chip: () =>
      box(-28, -28, 0, 56, 56, 10, "--k-purple") +
      [-20, -6, 8]
        .map(
          (v) => box(28, v + 2, 1, 8, 6, 3, "--k-stone") + box(v + 2, 28, 1, 6, 8, 3, "--k-stone"),
        )
        .join("") +
      box(-16, -16, 10, 32, 32, 6, "--k-paper") +
      box(-6, -6, 16, 12, 12, 10, "--k-green"),
    chat: () =>
      box(-30, -25, 0, 63, 41, 5, edge) +
      box(-36, -7, 5, 64, 34, 7, paper) +
      box(-27, 27, 5, 9, 6, 4, paper) +
      [-20, -7, 6].map((x) => cyl(x, 9, 12, 3.5, 1.5, accent)).join(""),
    jars: () =>
      box(-36, -26, 0, 72, 55, 4, edge) +
      [-21, 0, 21].map((x, i) => {
        const height = [13, 22, 30][i];
        return box(x - 7, -8, 4, 14, 20, height, i === 2 ? accent : paper);
      }).join(""),
    calendar: () =>
      box(-36, -26, 0, 72, 56, 5, paper) +
      box(-36, -26, 5, 72, 11, 1, edge) +
      Array.from({ length: 12 }, (_, i) =>
        box(-26 + (i % 4) * 14, -9 + Math.floor(i / 4) * 12, 5, 8, 6, 1, i === 6 ? accent : edge)
      ).join(""),
    table: () =>
      [
        [-28, -20],
        [22, -20],
        [-28, 14],
        [22, 14],
      ]
        .map(([x, y]) => box(x, y, 0, 5, 5, 18, "--k-stone"))
        .join("") +
      box(-32, -24, 18, 64, 44, 4, "--k-orange") +
      byDepth([
        [-14, coins(-12, -6, 3, "--k-gold")],
        [10, coins(6, 4, 5, "--k-gold")],
        [22, coins(16, 10, 2, "--k-gold")],
      ]),
    coins: () =>
      byDepth([
        [-6, coins(-20, 14, 4, "--k-gold")],
        [0, coins(14, -14, 7, "--k-gold")],
        [38, coins(18, 20, 3, "--k-gold")],
      ]),
    bars: () =>
      box(-36, -24, 0, 72, 53, 5, edge) +
      byDepth([[-25, -4, 10], [-9, -4, 19], [7, -4, 29], [23, -4, 41]].map(([x, y, height], i) =>
        [x + y, box(x - 5, y, 5, 10, 13, height, i === 3 ? accent : paper)]
      )) +
      cyl(-20, 18, 5, 8, 4, paper) + cyl(-20, 18, 9, 8, 4, accent),
    peak: () =>
      box(-34, -30, 0, 68, 60, 10, "--k-green") +
      box(-24, -20, 10, 48, 40, 10, "--k-green") +
      box(-14, -10, 20, 28, 20, 10, "--k-green") +
      box(-2, -2, 30, 4, 4, 34, "--k-stone") +
      box(2, -2, 50, 22, 2, 14, "--k-pink"),
    safe: () =>
      box(-28, -28, 0, 56, 56, 48, "--k-stone") +
      inset(-28, 28, 0, 56, 48, "door", 7) +
      (() => {
        const [cx, cy] = P(0, 28, 24);
        return `<ellipse class="dial" cx="${cx}" cy="${cy}" rx="7" ry="7"/>`;
      })(),
    calc: () => {
      let keys = [];
      for (let i = 0; i < 9; i++) {
        const x = -22 + (i % 3) * 16,
          y = -6 + Math.floor(i / 3) * 14;
        keys.push([x + y, box(x, y, 10, 11, 9, 3, i === 8 ? "--k-orange" : "--k-paper")]);
      }
      return (
        box(-30, -34, 0, 60, 74, 10, "--k-blue") +
        box(-22, -28, 10, 44, 16, 3, "--k-screen") +
        byDepth(keys)
      );
    },
    house: () => {
      const [x0, x1, y0, y1, zw, zr] = [-30, 30, -24, 24, 28, 50];
      return (
        box(x0, y0, 0, 60, 48, zw, "--k-paper") +
        inset(x0 + 22, y1, 0, 16, 22, "door", 0) +
        `<g class="m" style="--c:var(--k-paper)">${poly("fr", [
          [x1, y0, zw],
          [x1, y1, zw],
          [x1, 0, zr],
        ])}</g>` +
        `<g class="m" style="--c:var(--k-pink)">${poly("ft", [
          [x0 - 4, y0 - 4, zw - 2],
          [x1 + 4, y0 - 4, zw - 2],
          [x1 + 4, 0, zr],
          [x0 - 4, 0, zr],
        ])}${poly("fl", [
          [x0 - 4, y1 + 4, zw - 2],
          [x1 + 4, y1 + 4, zw - 2],
          [x1 + 4, 0, zr],
          [x0 - 4, 0, zr],
        ])}</g>`
      );
    },
    lock: () =>
      box(-28, -22, 0, 56, 48, 33, paper) +
      inset(-25, 27, 3, 50, 27, "vault-door", 2) +
      `<g transform="${at(4, 28, 16)} matrix(${C} ${S} 0 -1 0 0)"><circle class="vault-dial" r="6"/><path class="vault-dial" d="M-8 0h16M0-8v16"/></g>`,
    desk: () =>
      box(-14, -12, 0, 28, 24, 4, "--k-stone") +
      box(-3, -3, 4, 6, 6, 14, "--k-stone") +
      box(-40, -3, 18, 80, 7, 48, "--k-stone") +
      inset(-40, 4, 18, 80, 48, "screen") +
      box(22, 18, 0, 20, 16, 11, "--k-blue") +
      box(22, 18, 11, 20, 16, 11, "--k-blue") +
      box(-36, 20, 0, 14, 4, 28, "--k-purple") +
      inset(-36, 24, 0, 14, 28, "screen", 2),
    doc: () =>
      box(-26, -3, 0, 52, 6, 66, "--k-paper") +
      [14, 24, 34, 44]
        .map((z) =>
          poly("line", [
            [-18, 3, z],
            [18, 3, z],
            [18, 3, z + 2],
            [-18, 3, z + 2],
          ]),
        )
        .join(""),
    phone: () => box(-17, -3, 0, 34, 7, 64, "--k-stone") + inset(-17, 4, 0, 34, 64, "screen", 3),
  };

  const H = 62,
    DEPTH = 10; // island half-size and thickness
  const money = new Intl.NumberFormat(he ? "he-IL" : "en-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  });

  const islands = chips.map((chip) => {
    let [gx, gy] = chip.dataset.cell.split(",").map(Number);
    if (rtl) [gx, gy] = [gy, gx]; // mirror across the vertical axis
    const [sx, sy] = P(gx * G, gy * G);
    return {
      id: chip.dataset.island,
      gx,
      gy,
      sx,
      sy,
      soon: chip.classList.contains("soon"),
      icon: chip.dataset.icon,
      short: chip.dataset.short,
      c: chip.dataset.c,
      chip,
    };
  });

  const mat = (x, y, z = 0) => at(...M(x, y), z); // a point given in English-layout plane coordinates
  const mbox = (x, y, z, w, d, h, c) => (rtl ? box(y, x, z, d, w, h, c) : box(x, y, z, w, d, h, c));

  const islandSvg = (it) => {
    return (
      `<g class="isl${it.soon ? " soon" : ""}" data-id="${it.id}" transform="translate(${it.sx} ${it.sy})">` +
      `<g class="bob"><ellipse class="shadow" cx="0" cy="${DEPTH + 26}" rx="120" ry="54"/>` +
      `<g class="lift">${slab(H, it.soon ? 0 : DEPTH, it.soon ? "soon" : "isl", 22)}` +
      `<g transform="${at(-7, -16)}">${ICONS[it.icon]?.() ?? ""}</g>` +
      (variant === "hero" ? planeText(-47, 47, 0, "island-label", it.short) : "") +
      (it.soon
        ? `<g transform="${mat(H - 6, -H + 6)}"><rect class="badge-bg" x="${he ? -23 : -26}" y="-30" width="${he ? 46 : 52}" height="22" rx="11"/><text class="badge-t" y="-15" text-anchor="middle">${he ? "בקרוב" : "SOON"}</text></g>`
        : "") +
      `</g></g></g>`
    );
  };

  // The hub: a large slab with four tiles of a sample month, and the Penny mark.
  const T = he
    ? { worth: "שווי נקי", left: "יתרה לתקציב", budget: "ניצול תקציב" }
    : { worth: "Net worth", left: "Budget left", budget: "Budget used" };
  const tile = (cx, cy) => `<g transform="${mat(cx, cy, 6)}">${slab(64, 6, "tile", 14)}</g>`;
  const spark = [10, 14, 12, 20, 24, 22, 30, 36, 34, 42];
  const sparkPts = spark.map((v, i) => [-50 + i * 11, 40 - v]);
  const barRow = [6, 10, 8, 13, 11, 16].map((height, i) => {
    const bar = mbox(-120 + i * 16, 102, 0, 10, 10, height, i === 5 ? "--k-green" : "--k-purple");
    return `<g class="t-bar" data-height="${height}">${bar}</g>`;
  }).join("");
  const boardSvg =
    `<g class="hub-core"><ellipse class="shadow" cx="0" cy="40" rx="245" ry="135"/>` +
    slab(150, 24, "hub", 26) +
    tile(-74, -74) +
    tile(74, -74) +
    tile(-74, 74) +
    tile(74, 74) +
    // Net worth: label, value, sparkline lying on the tile.
    planeText(74 - 50, -74 - 44, 6, "t-lbl", T.worth) +
    planeText(74 - 50, -74 - 20, 6, "t-val t-val-a", money.format(486000)) +
    `<g transform="${mat(74, -74 + 2, 6)} ${FRAME}"><path class="t-area" d="M${sparkPts.map((p) => p.join(" ")).join("L")}L${sparkPts.at(-1)[0]} 44L-50 44Z"/><polyline class="t-line" points="${sparkPts.map((p) => p.join(",")).join(" ")}"/><circle class="t-point" cx="${sparkPts.at(-1)[0]}" cy="${sparkPts.at(-1)[1]}" r="3.5"/></g>` +
    // Left this month: label, value and a little bar row.
    planeText(-74 - 50, 74 - 44, 6, "t-lbl", T.left) +
    planeText(-74 - 50, 74 - 20, 6, "t-val t-val-b", money.format(5700)) +
    `<g transform="${at(0, 0, 6)}">${barRow}</g>` +
    // Budget: label, value and a ring.
    planeText(74 - 50, 74 - 44, 6, "t-lbl", T.budget) +
    planeText(74 - 50, 74 - 20, 6, "t-val t-val-c", "72%") +
    `<g transform="${mat(74 + 28, 74 + 24, 6)} ${ISO}"><circle class="ring-bg" r="18"/><circle class="ring" r="18" pathLength="100" stroke-dasharray="72 100" transform="rotate(-90)"/></g>` +
    // The vault identifies the selected source without replacing the other metrics.
    (variant === "hero"
      ? planeText(-74 - 52, -74 + 29, 6, "hub-source-label", "") +
        planeText(-74 - 52, -74 + 46, 6, "hub-source-detail", "")
      : "") +
    // The Penny mark, floating a little.
    `<g class="mark-float"><g transform="${at(...M(-78, -88), 32)}">${slab(30, 26, "mark", 10)}<g transform="${ISO}"><rect class="eye" x="-11" y="-8" width="7" height="16" rx="3.5"/><rect class="eye" x="4" y="-8" width="7" height="16" rx="3.5"/></g></g></g>` +
    `</g>`;

  const back = islands.filter((it) => it.gx + it.gy < 0);
  const front = islands.filter((it) => it.gx + it.gy >= 0);
  const order = (a) => a.sort((p, q) => p.gx + p.gy - (q.gx + q.gy));

  const sources = ["import", "banks", "forecasts", "budgets"];
  const links = islands
    .map((it) => {
      const elbow = P(it.gx * G * 0.65, it.gy * G * 0.82);
      const d = `M${it.sx} ${it.sy}L${elbow.join(" ")}L0 0`;
      const index = sources.indexOf(it.id);
      const pulse = index < 0 ? "" : `<path class="route-pulse" pathLength="100" style="--delay:${index * 1.5}s" d="${d}"/>`;
      const selectionPulse = variant === "hero"
        ? `<path class="selection-pulse" data-pulse-for="${it.id}" pathLength="100" d="${d}"/>`
        : "";
      return `<path class="link${it.soon ? " soon" : ""}" data-route-for="${it.id}" d="${d}"/>${pulse}${selectionPulse}`;
    })
    .join("");

  // The board itself: one plate under the whole ring.
  const E = 2 * G + H + 26,
    PLATE = 18;
  const plate =
    poly("board-l", [
      [-E, E, -DEPTH - 8],
      [E, E, -DEPTH - 8],
      [E, E, -DEPTH - 8 - PLATE],
      [-E, E, -DEPTH - 8 - PLATE],
    ]) +
    poly("board-r", [
      [E, -E, -DEPTH - 8],
      [E, E, -DEPTH - 8],
      [E, E, -DEPTH - 8 - PLATE],
      [E, -E, -DEPTH - 8 - PLATE],
    ]) +
    poly("board-t", [
      [-E, -E, -DEPTH - 8],
      [E, -E, -DEPTH - 8],
      [E, E, -DEPTH - 8],
      [-E, E, -DEPTH - 8],
    ]);

  const viewBox = variant === "hero" ? "-690 -410 1380 820" : "-760 -480 1520 960";
  scene.innerHTML =
    `<svg viewBox="${viewBox}" role="presentation" focusable="false">` +
    `<defs>` +
    `<pattern id="hub-grid" width="50" height="50" patternUnits="userSpaceOnUse" patternTransform="${ISO}"><path d="M50 0H0V50" class="grid"/></pattern>` +
    `<radialGradient id="hub-fade"><stop offset="0.35" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
    `<mask id="hub-mask"><rect x="-760" y="-480" width="1520" height="960" fill="url(#hub-fade)"/></mask>` +
    `<radialGradient id="hub-glow"><stop offset="0" class="glow-in"/><stop offset="1" class="glow-out"/></radialGradient>` +
    `<radialGradient id="isl-shadow"><stop offset="0" class="sh-in"/><stop offset="1" class="sh-out"/></radialGradient>` +
    `<linearGradient id="side-isl" x1="0" y1="1" x2="1" y2="0"><stop offset=".5" class="s-l"/><stop offset=".5" class="s-r"/></linearGradient>` +
    `<linearGradient id="side-hub" x1="0" y1="1" x2="1" y2="0"><stop offset=".5" class="s-l"/><stop offset=".5" class="s-r"/></linearGradient>` +
    `<linearGradient id="side-mark" x1="0" y1="1" x2="1" y2="0"><stop offset=".5" class="m-l"/><stop offset=".5" class="m-r"/></linearGradient>` +
    `</defs>` +
    `<rect x="-760" y="-480" width="1520" height="960" fill="url(#hub-grid)" mask="url(#hub-mask)"/>` +
    `<ellipse class="glow" cx="0" cy="40" rx="460" ry="250" fill="url(#hub-glow)"/>` +
    (variant === "hero" ? "" : plate) +
    `<g class="links">${links}</g>` +
    order(back)
      .map((it) => islandSvg(it))
      .join("") +
    `<g${variant === "hero" ? ' transform="scale(1.32)"' : ""}>` + boardSvg + `</g>` +
    order(front)
      .map((it) => islandSvg(it))
      .join("") +
    `</svg>`;

  {
    const wrap = hub.querySelector(".hub-scene-wrap");
    let tags = wrap?.querySelector(".hub-tags");
    if (wrap && !tags && variant !== "hero") {
      tags = document.createElement("div");
      tags.className = "hub-tags";
      wrap.append(tags);
    }
    if (tags && variant !== "hero") {
      tags.setAttribute("aria-hidden", "true");
      tags.innerHTML = islands
        .map((it) => {
          const left = r1(((it.sx + 760) / 1520) * 100);
          const top = r1(((it.sy + 480 + 54) / 960) * 100);
          return `<span class="hub-tag${variant === "hero" ? "" : " hub-tag-small"}" style="--x:${left}%;--y:${top}%">${esc(it.short)}</span>`;
        })
        .join("");
    }
  }

  // Selection: chips are the keyboard path (roving focus, arrow keys); islands answer to the pointer.
  const groups = new Map([...scene.querySelectorAll(".isl")].map((g) => [g.dataset.id, g]));
  const sourceLabel = scene.querySelector(".hub-source-label");
  const sourceDetail = scene.querySelector(".hub-source-detail");
  const routes = [...scene.querySelectorAll("[data-route-for]")];
  const pulses = [...scene.querySelectorAll("[data-pulse-for]")];
  const select = (id, focus, animate = true) => {
    for (const c of chips) {
      const on = c.dataset.island === id;
      c.setAttribute("aria-pressed", on);
      c.tabIndex = on ? 0 : -1;
      document.getElementById(c.getAttribute("aria-controls")).hidden = !on;
      if (on && focus) c.focus();
    }
    for (const [gid, g] of groups) g.classList.toggle("on", gid === id);
    if (!sourceLabel) return;
    const source = chips.find((chip) => chip.dataset.island === id);
    sourceLabel.textContent = source.dataset.short;
    sourceDetail.textContent = source.dataset.sample;
    for (const route of routes) route.classList.toggle("on", route.dataset.routeFor === id);
    if (!animate) return;
    hub.classList.add("has-selection");
    for (const pulse of pulses) pulse.classList.remove("is-traveling");
    const pulse = pulses.find((path) => path.dataset.pulseFor === id);
    if (pulse) {
      // Repeated clicks replay the same path.
      pulse.getBoundingClientRect();
      pulse.classList.add("is-traveling");
    }
  };
  chips.forEach((c, i) => {
    c.addEventListener("click", () => select(c.dataset.island));
    c.addEventListener("keydown", (e) => {
      const flip = rtl ? -1 : 1;
      const step = { ArrowRight: flip, ArrowLeft: -flip, ArrowDown: 1, ArrowUp: -1 }[e.key];
      let to = null;
      if (e.key === "Home") to = chips[0];
      else if (e.key === "End") to = chips.at(-1);
      else if (step) to = chips[(i + step + chips.length) % chips.length];
      if (!to) return;
      e.preventDefault();
      select(to.dataset.island, true);
    });
    c.addEventListener("pointerenter", () => groups.get(c.dataset.island)?.classList.add("hover"));
    c.addEventListener("pointerleave", () =>
      groups.get(c.dataset.island)?.classList.remove("hover"),
    );
  });
  for (const [id, g] of groups) g.addEventListener("click", () => select(id));
  select(
    chips.find((c) => c.getAttribute("aria-pressed") === "true")?.dataset.island ??
      chips[0].dataset.island,
    false,
    false,
  );
  hub.classList.add("ready");
  hub.closest(".hero-board")?.classList.add("is-enhanced");
}

