import "server-only";

import { planTools } from "../pip/planner";
import { runTool } from "../pip/tools";
import { buildDeterministicAnswer } from "../pip/answers";
import { categoriesFact } from "../pip/facts";
import { israelToday } from "../lib/date-utils";
import { botDate, botMoney, botLocale, esc, txt } from "./format";
import type { PipToolResult } from "@/lib/pip";

export async function answerForTelegram(workspaceId: number, question: string): Promise<string> {
  const locale = botLocale();
  const categoryNames = categoriesFact(workspaceId).categories.map((category) => category.name);
  const plans = planTools({
    workspaceId,
    question,
    locale,
    today: israelToday(),
    history: [],
    categoryNames,
  });
  const results: PipToolResult[] = [];
  for (const plan of plans.slice(0, 4)) {
    try {
      results.push(
        await runTool(
          plan.name,
          { workspaceId, profileId: null, locale, today: israelToday() },
          plan.args,
        ),
      );
    } catch {
      // One unavailable tool must not blank the answer.
    }
  }
  if (!results.length)
    return txt(
      locale,
      "לא הצלחתי לקרוא את הנתונים לשאלה הזו. נסו שאלה ממוקדת יותר, או פתחו את האפליקציה.",
      "I could not read the data for that. Try a more focused question, or open the app.",
    );
  const answer = buildDeterministicAnswer({ locale, results });
  const sources = results
    .slice(0, 3)
    .map((result) => `<i>${esc(result.tool)}</i>`)
    .join(" · ");
  return `${esc(answer)}${sources ? `\n${sources}` : ""}`;
}

export async function findForTelegram(
  workspaceId: number,
  text: string,
  hide: boolean,
): Promise<string> {
  const locale = botLocale();
  const result = await runTool(
    "transactions.search",
    { workspaceId, profileId: null, locale, today: israelToday() },
    { query: text.slice(0, 120), limit: 8 },
  );
  const data = result.data as {
    total?: number;
    transactions?: { date: string; description: string; amount: number; kind: string }[];
  };
  const rows = data.transactions ?? [];
  if (!rows.length)
    return txt(
      locale,
      `לא נמצאו תנועות ל־${esc(text)}.`,
      `No transactions found for ${esc(text)}.`,
    );
  return [
    `<b>${txt(locale, "מצאתי", "Found")}: ${data.total ?? rows.length}</b>`,
    ...rows.slice(0, 8).map((row) => {
      const amount = botMoney(Math.abs(row.amount), hide, locale);
      return `• ${botDate(row.date, locale)} · ${esc(row.description)} · ${row.kind === "income" ? "+" : "−"}${amount}`;
    }),
    `<i>${txt(locale, "אין ייצוא המוני בצ׳אט.", "No bulk export in chat.")}</i>`,
  ].join("\n");
}
