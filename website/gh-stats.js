// Live GitHub numbers (stars, total installer downloads, latest version) for every [data-gh-stats] box on the page.
// Cached for an hour per visitor (GitHub allows 60 unauthenticated calls an hour); hidden if GitHub can't be reached.
const REPO = "Sergey-Bar/Penny";
const KEY = "penny-gh-stats";
const boxes = document.querySelectorAll("[data-gh-stats]");
// Coding agents commit under ordinary user accounts, so GitHub lists them as people. They are not contributors here.
const AI_ACCOUNTS = new Set(["claude", "copilot", "codex", "cursoragent", "devin-ai-integration", "google-labs-jules", "openhands-agent", "sweep-ai", "aider"]);

async function load() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (cached && Date.now() - cached.at < 3_600_000) return cached;
  } catch {}
  const get = (path) => fetch(`https://api.github.com/repos/${REPO}${path}`, { headers: { Accept: "application/vnd.github+json" } }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)));
  const [repo, releases] = await Promise.all([get(""), get("/releases?per_page=100")]);
  const stats = {
    at: Date.now(),
    stars: repo.stargazers_count,
    downloads: releases.reduce((s, r) => s + r.assets.filter((a) => !/sha256sums/i.test(a.name)).reduce((t, a) => t + a.download_count, 0), 0),
    version: releases.find((r) => !r.draft && !r.prerelease)?.tag_name ?? null,
  };
  try { sessionStorage.setItem(KEY, JSON.stringify(stats)); } catch {}
  return stats;
}

if (boxes.length) {
  load()
    .then((s) => {
      const fmt = new Intl.NumberFormat(document.documentElement.lang, { notation: s.downloads >= 10_000 ? "compact" : "standard" });
      for (const box of boxes) {
        for (const el of box.querySelectorAll("[data-gh]")) {
          if (!(el.dataset.gh in s)) continue; // filled elsewhere (the contributor count)
          const v = s[el.dataset.gh];
          if (v == null) el.closest("li, .fact")?.remove();
          else el.textContent = typeof v === "number" ? fmt.format(v) : v;
        }
        box.hidden = false;
      }
    })
    .catch(() => {}); // no numbers beats wrong numbers
}

// Contributors: the list in the page is a snapshot; this replaces it with the current one from GitHub, so a new
// contributor shows up without a site change. Bots are left out. Cached like the numbers above; on failure the snapshot stays.
const people = document.querySelector("[data-contributors]");
const PEOPLE_KEY = "penny-gh-people-2";

async function loadPeople() {
  try {
    const cached = JSON.parse(sessionStorage.getItem(PEOPLE_KEY) || "null");
    if (cached && Date.now() - cached.at < 3_600_000) return cached.list;
  } catch {}
  const r = await fetch(`https://api.github.com/repos/${REPO}/contributors?per_page=100`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) throw new Error(r.status);
  const list = (await r.json())
    .filter((c) => c.type === "User" && !AI_ACCOUNTS.has(c.login.toLowerCase()))
    .map((c) => ({ login: c.login, avatar: c.avatar_url, count: c.contributions }));
  try { sessionStorage.setItem(PEOPLE_KEY, JSON.stringify({ at: Date.now(), list })); } catch {}
  return list;
}

if (people) {
  const he = document.documentElement.lang.startsWith("he");
  const snapshot = new Map(
    [...people.querySelectorAll("a")].flatMap((a) => {
      const login = decodeURIComponent(a.href.split("/").pop() || "");
      const li = a.closest("li");
      return login && li ? [[login.toLowerCase(), li]] : [];
    }),
  );
  loadPeople()
    .then((list) => {
      if (!list.length) return;
      for (const el of document.querySelectorAll('[data-gh="contributors"]')) el.textContent = list.length.toLocaleString(he ? "he" : "en");
      const seen = new Set(list.map((c) => c.login.toLowerCase()));
      const items = list.map((c) => {
        const li = document.createElement("li");
        const a = Object.assign(document.createElement("a"), { href: `https://github.com/${encodeURIComponent(c.login)}` });
        const img = Object.assign(document.createElement("img"), { src: `${c.avatar}&s=128`, width: 64, height: 64, alt: "", loading: "lazy", decoding: "async" });
        const name = Object.assign(document.createElement("b"), { textContent: c.login });
        const n = Object.assign(document.createElement("small"), { textContent: `${c.count.toLocaleString(he ? "he" : "en")} ${he ? "תרומות" : "contributions"}` });
        a.append(img, name, n);
        li.append(a);
        return li;
      });
      // Keep a snapshot entry until GitHub's cached contributors API catches up with the merge.
      for (const [login, li] of snapshot) if (!seen.has(login)) items.push(li);
      people.replaceChildren(...items);
    })
    .catch(() => {}); // the snapshot in the page stays
}
