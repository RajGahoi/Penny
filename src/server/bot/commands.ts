import "server-only";

import { loadInsights } from "../insights/data";
import { forecastCards } from "../insights/forecast";
import { getLastSyncRun } from "../db/queries/sync-runs";
import { listInbox } from "../documents/repository";
import { isBusinessModeOn } from "../db/queries/business-profile";
import { buildCoachDigest } from "../coach/digest";
import { buildSnapshot, formatFull, formatShort } from "./snapshot";
import { agendaCard, coverageCard, moreCard, todayCard } from "./today";
import { inboxListText } from "./inbox";
import { answerForTelegram, findForTelegram } from "./ask";
import { businessMonthMessage, deadlinesMessage, vatMessage } from "./business";
import { botLocale, txt } from "./format";

export interface BotConfig {
  chatId: number;
  billingDay: number;
  /** "Hide amounts in Telegram": amounts become dots, since messages sit on Telegram's servers. */
  hideAmounts?: boolean;
}

export interface BotDeps {
  /** Undefined until the app has been set up. */
  workspaceId: number | undefined;
  today: string;
  runSync: () => Promise<string>;
  isSyncRunning?: () => boolean;
}

const showMoney = (n: number) => `₪${Math.round(n).toLocaleString("en-US")}`;
export const HIDDEN_AMOUNT = "•••";

/** Reply-keyboard labels; tapping one sends its text, mapped back to a command. */
export const SHORT_LABEL = "תמונת מצב מצומצמת";
export const FULL_LABEL = "תמונת מצב מלאה";
export const MENU_LABEL = "☰ תפריט";
const ALIASES: Record<string, string> = {
  [MENU_LABEL]: "/short",
  [SHORT_LABEL]: "/short",
  [FULL_LABEL]: "/full",
  קצר: "/short",
  מלא: "/full",
};

/** Inline tabs under every card; tapping one edits the same message instead of sending a new one. */
export const MENU_TABS: [label: string, cmd: string][] = [
  ["✨ היום", "/today"],
  ["📥 Inbox", "/inbox"],
  ["📅 יומן", "/agenda"],
  ["🛡 כיסוי", "/coverage"],
  ["📋 עוד", "/more"],
];
export const MENU_PREFIX = "m:";

/** One row of five; the open tab is marked so the card reads like a tab bar. */
export function menuMarkup(active?: string) {
  // Categorize opens its own card flow (bot/categorize.ts), not a text reply.
  const data = (cmd: string) => (cmd === "/categorize" ? "c:s:0" : MENU_PREFIX + cmd);
  const btn = ([label, cmd]: [string, string]) => ({
    text: cmd === active ? `· ${label} ·` : label,
    callback_data: data(cmd),
  });
  return { inline_keyboard: [MENU_TABS.map(btn)] };
}

/** Telegram's "/" menu, in Hebrew. */
export const BOT_COMMANDS = [
  { command: "menu", description: "תפריט ותמונת מצב" },
  { command: "today", description: "הפעולה של היום" },
  { command: "inbox", description: "מסמכים שממתינים" },
  { command: "agenda", description: "30 הימים הקרובים" },
  { command: "coverage", description: "כיסוי הנתונים" },
  { command: "month", description: "הוצאות החודש" },
  { command: "forecast", description: "חיובי אשראי צפויים" },
  { command: "subs", description: "מנויים" },
  { command: "categorize", description: "סיווג עסקאות" },
  { command: "sync", description: "סנכרון עכשיו" },
  { command: "ask", description: "לשאול את Pip" },
  { command: "find", description: "חיפוש תנועות" },
  { command: "vat", description: "אומדן מע״מ" },
  { command: "deadlines", description: "מועדי מע״מ ומס" },
  { command: "business", description: "החודש העסקי" },
  { command: "accountant", description: "חבילת רואה חשבון" },
];

const HELP = [
  "בחרו תמונת מצב בכפתורים למטה, או:",
  "/short - תמונת מצב מצומצמת",
  "/full - תמונת מצב מלאה",
  "/month - this month's spending",
  "/subs - detected subscriptions",
  "/forecast - next 3 card bills",
  "/status - last sync",
  "/sync - sync now",
].join("\n");

// Telegram rejects messages over 4096 characters.
const TELEGRAM_LIMIT = 4000;

/** Splits a reply into Telegram-sized parts, on line breaks where possible. */
export function splitMessage(text: string, max = TELEGRAM_LIMIT): string[] {
  const parts: string[] = [];
  let current: string | null = null;
  for (const line of text.split("\n")) {
    // Split by code point so an emoji is never cut in half.
    const chars = Array.from(line);
    const pieces: string[] = [];
    for (let i = 0; i < chars.length; i += max) pieces.push(chars.slice(i, i + max).join(""));
    if (pieces.length === 0) pieces.push("");
    for (const piece of pieces) {
      if (current !== null && current.length + 1 + piece.length <= max) {
        current += `\n${piece}`;
      } else {
        if (current !== null) parts.push(current);
        current = piece;
      }
    }
  }
  if (current !== null) parts.push(current);
  // Telegram rejects an empty message.
  return parts.filter((p) => p.trim().length > 0);
}

const CADENCE_HE: Record<string, string> = { weekly: "בשבוע", monthly: "בחודש", yearly: "בשנה" };

/** Returns the reply text, or null when the message is not from the configured chat. */
export async function handleCommand(
  text: string,
  fromChatId: number,
  cfg: BotConfig,
  deps: BotDeps,
): Promise<string | null> {
  if (fromChatId !== cfg.chatId) return null;
  const cmd = ALIASES[text.trim()] ?? text.trim().split(/\s+/)[0].toLowerCase().replace(/@.*$/, "");
  const money = cfg.hideAmounts ? () => HIDDEN_AMOUNT : showMoney;
  const hide = !!cfg.hideAmounts;
  const workspaceId = deps.workspaceId;
  if (workspaceId === undefined) return "האפליקציה עוד לא מוגדרת. סיימו את ההגדרה באפליקציה.";

  switch (cmd) {
    case "/start":
    case "/menu":
    case "/short":
      return formatShort(buildSnapshot(workspaceId, deps.today), hide);
    case "/full":
      return formatFull(buildSnapshot(workspaceId, deps.today), hide);
    case "/month": {
      const i = loadInsights(workspaceId, deps.today);
      const lines = i.topCategories.map((c) => `${c.name}: ${money(c.total)}`);
      return [`הוצאות החודש: ${money(i.monthTotal)}`, ...lines].join("\n");
    }
    case "/subs": {
      const i = loadInsights(workspaceId, deps.today);
      if (i.series.length === 0) return "עוד לא זוהו מנויים.";
      return i.series
        .map((s) => {
          const change = s.priceChange
            ? ` (המחיר עלה מ־${money(s.priceChange.from)} ל־${money(s.priceChange.to)})`
            : "";
          return `${s.merchant} ${money(s.expectedAmount)} ${CADENCE_HE[s.cadence] ?? s.cadence}${s.status === "candidate" ? " (אולי)" : ""}${change}`;
        })
        .join("\n");
    }
    case "/forecast": {
      const i = loadInsights(workspaceId, deps.today, cfg.billingDay);
      const forecast = forecastCards({
        today: deps.today,
        cards: i.cards,
        series: i.series,
        installments: i.installments,
      });
      if (forecast.length === 0) return "עוד אין פעילות בכרטיסים.";
      return forecast
        .map(
          (f) =>
            `${f.date} כרטיס ${f.account?.slice(-4)}: ${money(f.total)} (נקלט ${money(f.parts.posted)}, קבועות ${money(f.parts.recurring)}, תשלומים ${money(f.parts.installments)}, אחר ${money(f.parts.discretionary)})`,
        )
        .join("\n");
    }
    case "/today": {
      const digest = await buildCoachDigest(workspaceId, deps.today);
      return todayCard(digest, hide).text;
    }
    case "/agenda": {
      const digest = await buildCoachDigest(workspaceId, deps.today);
      return agendaCard(digest).text;
    }
    case "/coverage": {
      const digest = await buildCoachDigest(workspaceId, deps.today);
      return coverageCard(digest).text;
    }
    case "/inbox": {
      const documents = listInbox(workspaceId, { limit: 20 });
      return inboxListText(workspaceId, documents);
    }
    case "/more":
      return moreCard().text;
    case "/ask": {
      const question = text.trim().split(/\s+/).slice(1).join(" ");
      if (!question)
        return txt(
          botLocale(),
          "שאלו: /ask כמה הוצאתי השבוע",
          "Ask: /ask how much did I spend this week",
        );
      return answerForTelegram(workspaceId, question);
    }
    case "/find": {
      const query = text.trim().split(/\s+/).slice(1).join(" ");
      if (!query) return txt(botLocale(), "חפשו: /find שופרסל", "Search: /find supermarket");
      return findForTelegram(workspaceId, query, hide);
    }
    case "/vat":
      return vatMessage(workspaceId, hide);
    case "/deadlines":
      return deadlinesMessage(workspaceId);
    case "/business":
      return isBusinessModeOn(workspaceId)
        ? businessMonthMessage(workspaceId, hide)
        : txt(
            botLocale(),
            "מצב עסקי כבוי. הפעילו אותו באפליקציה.",
            "Business mode is off. Enable it in the app.",
          );
    case "/accountant":
      return txt(
        botLocale(),
        "חבילת רואה החשבון נשלחת כקובץ כשאפשר. אם לא, פתחו עסק באפליקציה.",
        "The accountant package is sent as a file when possible. Otherwise open Business in the app.",
      );
    case "/status": {
      const run = getLastSyncRun(workspaceId);
      return run
        ? `סנכרון אחרון: ${run.status === "completed" ? "הצליח" : run.status === "failed" ? "נכשל" : "רץ"} ב־${run.startedAt}`
        : "עוד לא היה סנכרון.";
    }
    case "/sync":
      // Two syncs at once hit the bank twice and race on the same rows.
      if (deps.isSyncRunning?.()) return "סנכרון כבר רץ עכשיו, נסו שוב כשיסתיים.";
      return deps.runSync();
    default:
      return HELP;
  }
}
