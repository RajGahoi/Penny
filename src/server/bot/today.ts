import "server-only";

import { buildCoachDigest, type CoachDigest } from "../coach/digest";
import { recordDecision } from "../coach/decisions";
import { setInsightState } from "../db/queries/insight-state";
import { getDb } from "../db";
import { addDaysISO } from "@/lib/insight-lifecycle";
import { israelToday } from "../lib/date-utils";
import { botDate, botMoney, botLocale, esc, txt, type BotMarkup } from "./format";

const PREFIX = "i1";

export function insightMarkup(locale: "he" | "en"): BotMarkup {
  return {
    inline_keyboard: [
      [
        { text: txt(locale, "✅ בוצע", "✅ Done"), callback_data: `${PREFIX}:d:0` },
        { text: txt(locale, "😴 שבוע", "😴 Snooze 7d"), callback_data: `${PREFIX}:s:0` },
        { text: txt(locale, "✖️ הסתר", "✖️ Dismiss"), callback_data: `${PREFIX}:x:0` },
      ],
    ],
  };
}

export function todayCard(
  digest: CoachDigest,
  hide: boolean,
): { text: string; markup?: BotMarkup } {
  const locale = botLocale();
  const lines = [`<b>${txt(locale, "היום", "Today")}</b> · ${botDate(digest.today, locale)}`];
  const action = digest.nextAction;
  if (action) {
    lines.push(`\n<b>${esc(action.title)}</b>`);
    lines.push(esc(action.why));
    if (action.evidence[0])
      lines.push(
        `<i>${txt(locale, "מקור", "Source")}: ${esc(action.evidence[0].formula ?? action.evidence[0].label)}</i>`,
      );
    lines.push(
      `${txt(locale, "ודאות", "Confidence")}: ${Math.round(action.confidence * 100)}%${
        action.impactIls != null ? ` · ${botMoney(action.impactIls, hide, locale)}` : ""
      }`,
    );
  } else {
    lines.push(
      txt(locale, "\nאין פעולה דחופה. אפשר לנשום.", "\nNo urgent action. You can breathe."),
    );
  }
  lines.push(
    `\n${txt(locale, "Inbox", "Inbox")}: ${digest.inboxCount} · ${txt(locale, "חריגים", "Overdue")}: ${digest.overdue.length} · ${txt(locale, "כיסוי", "Coverage")}: ${digest.coverage?.score ?? 0}%`,
  );
  if (digest.agenda.length) {
    lines.push(`\n<b>${txt(locale, "השבועות הקרובים", "Next weeks")}</b>`);
    for (const event of digest.agenda.slice(0, 3))
      lines.push(`• ${botDate(event.date, locale)} · ${esc(event.title)}`);
  }
  return {
    text: lines.join("\n"),
    markup: action ? insightMarkup(locale) : undefined,
  };
}

export function agendaCard(digest: CoachDigest): { text: string; markup?: BotMarkup } {
  const locale = botLocale();
  if (!digest.agenda.length)
    return { text: txt(locale, "אין אירועים ב-30 הימים הקרובים.", "Nothing in the next 30 days.") };
  const lines = [`<b>${txt(locale, "יומן · 30 יום", "Agenda · 30 days")}</b>`];
  for (const event of digest.agenda.slice(0, 12)) {
    const amount = event.amount != null ? ` · ${botMoney(event.amount, false, locale)}` : "";
    lines.push(
      `• ${botDate(event.date, locale)} · ${esc(event.title)} · ${esc(event.source)}${amount}`,
    );
  }
  return { text: lines.join("\n"), markup: menuTabs(locale) };
}

export function coverageCard(digest: CoachDigest): { text: string; markup?: BotMarkup } {
  const locale = botLocale();
  const coverage = digest.coverage;
  const lines = [
    `<b>${txt(locale, "כיסוי נתונים", "Data coverage")}: ${coverage?.score ?? 0}%</b>`,
  ];
  if (!coverage || coverage.complete) {
    lines.push(txt(locale, "כל הדומיינים מכוסים.", "All domains are covered."));
  } else {
    lines.push(
      `${txt(locale, "חסר", "Missing")}: ${coverage.missing.map((item) => esc(item)).join(", ")}`,
    );
    lines.push(
      txt(
        locale,
        "הייבוא הבא שהכי יקדם אתכם נמצא ב-Inbox.",
        "The next import that helps most is in Inbox.",
      ),
    );
  }
  return {
    text: lines.join("\n"),
    markup: {
      inline_keyboard: [
        [{ text: txt(locale, "📥 פתח Inbox", "📥 Open Inbox"), callback_data: "m:/inbox" }],
      ],
    },
  };
}

function menuTabs(locale: "he" | "en"): BotMarkup {
  return {
    inline_keyboard: [
      [
        { text: txt(locale, "היום", "Today"), callback_data: "m:/today" },
        { text: txt(locale, "Inbox", "Inbox"), callback_data: "m:/inbox" },
        { text: txt(locale, "יומן", "Agenda"), callback_data: "m:/agenda" },
        { text: txt(locale, "כיסוי", "Coverage"), callback_data: "m:/coverage" },
        { text: txt(locale, "עוד", "More"), callback_data: "m:/more" },
      ],
    ],
  };
}

export { menuTabs };

export function moreCard(): { text: string; markup?: BotMarkup } {
  const locale = botLocale();
  const lines = [
    `<b>${txt(locale, "עוד", "More")}</b>`,
    "/short · /full · /month · /forecast · /subs · /categorize",
    "/status · /sync · /find <text>",
    "/vat · /deadlines · /business · /accountant",
    txt(locale, "/ask <שאלה> או פשוט לכתוב שאלה", "/ask <question>, or just type a question"),
  ];
  return { text: lines.join("\n"), markup: menuTabs(locale) };
}

export interface InsightCallbackResult {
  text: string;
  markup?: BotMarkup;
  alert?: string;
}

/** The index is always 0: the current next action, rebuilt before it is acted on. */
export async function insightCallback(
  workspaceId: number,
  data: string,
): Promise<InsightCallbackResult | null> {
  const locale = botLocale();
  const [prefix, action, index] = data.split(":");
  if (prefix !== PREFIX) return null;
  if (index !== "0") return { text: txt(locale, "פג תוקף. פתחו את היום.", "Expired. Open Today.") };
  const digest = await buildCoachDigest(workspaceId, israelToday());
  if (!digest.nextAction)
    return { text: txt(locale, "אין פעולה פתוחה עכשיו.", "There is no open action now.") };
  const key = digest.nextAction.key;
  if (action === "d") {
    getDb()
      .prepare("INSERT OR IGNORE INTO dismissed_suggestions (workspace_id, key) VALUES (?, ?)")
      .run(workspaceId, key);
    setInsightState(workspaceId, key, "done");
    recordDecision(workspaceId, {
      insightKey: key,
      action: "done",
      expectedImpact: digest.nextAction.impactIls,
    });
  } else if (action === "s") {
    setInsightState(workspaceId, key, "snoozed", addDaysISO(israelToday(), 7));
    recordDecision(workspaceId, {
      insightKey: key,
      action: "snoozed",
      expectedImpact: digest.nextAction.impactIls,
    });
  } else if (action === "x") {
    getDb()
      .prepare("INSERT OR IGNORE INTO dismissed_suggestions (workspace_id, key) VALUES (?, ?)")
      .run(workspaceId, key);
    setInsightState(workspaceId, key, "dismissed");
    recordDecision(workspaceId, {
      insightKey: key,
      action: "dismissed",
      expectedImpact: digest.nextAction.impactIls,
    });
  } else {
    return { text: txt(locale, "פג תוקף. פתחו את היום.", "Expired. Open Today.") };
  }
  const next = await buildCoachDigest(workspaceId, israelToday());
  return todayCard(next, false);
}
