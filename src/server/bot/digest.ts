import "server-only";

import type { Bot } from "grammy";
import { buildCoachDigest } from "../coach/digest";
import { digestKindDue, parseDigestSettings, type DigestSettings } from "@/lib/digest-schedule";
import { getWorkspaceSetting, setWorkspaceSetting, getAppSettings } from "../db/queries/settings";
import { isKeyLocked } from "../lib/encryption";
import { redactError } from "../lib/redact";
import { israelToday } from "../lib/date-utils";
import { splitMessage } from "./commands";
import { agendaCard, coverageCard, menuTabs, todayCard } from "./today";
import { botLocale, txt } from "./format";

const KEY = "telegram_digest";
const SENT_DAILY = "telegram_digest_sent_daily";
const SENT_WEEKLY = "telegram_digest_sent_weekly";

export function getDigestSettings(workspaceId: number): DigestSettings {
  const raw = getWorkspaceSetting(workspaceId, KEY);
  if (!raw) return parseDigestSettings(null);
  try {
    return parseDigestSettings(JSON.parse(raw));
  } catch {
    return parseDigestSettings(null);
  }
}

export function setDigestSettings(workspaceId: number, value: unknown): DigestSettings {
  const settings = parseDigestSettings(value);
  setWorkspaceSetting(workspaceId, KEY, JSON.stringify(settings));
  return settings;
}

/**
 * One sender for the daily action and the weekly review. The sent date is stored in the database,
 * so a restart or two app instances do not repeat a digest, and quiet hours silence both.
 */
export async function sendScheduledDigest(
  bot: Bot,
  chatId: number,
  workspaceId: number,
  now = new Date(),
): Promise<void> {
  if (isKeyLocked()) return;
  const settings = getDigestSettings(workspaceId);
  const app = getAppSettings(workspaceId);
  const quiet = {
    enabled: app.notifyQuietEnabled,
    start: app.notifyQuietStart,
    end: app.notifyQuietEnd,
  };
  const kind = digestKindDue(
    now,
    settings,
    {
      daily: getWorkspaceSetting(workspaceId, SENT_DAILY),
      weekly: getWorkspaceSetting(workspaceId, SENT_WEEKLY),
    },
    quiet,
  );
  if (!kind) return;
  const locale = botLocale();
  const digest = await buildCoachDigest(workspaceId, israelToday(), kind === "weekly" ? 30 : 7);
  if (kind === "daily" && !digest.nextAction && !digest.inboxCount && !digest.overdue.length)
    return;
  const card = todayCard(digest, false);
  const sections = [card.text];
  if (kind === "weekly") {
    sections.push(agendaCard(digest).text);
    sections.push(coverageCard(digest).text);
    if (digest.businessTasks.length)
      sections.push(
        [
          `<b>${txt(locale, "עסק", "Business")}</b>`,
          ...digest.businessTasks.map(
            (task) => `• ${task.title}${task.due ? ` · ${task.due}` : ""}`,
          ),
        ].join("\n"),
      );
  }
  const header = txt(
    locale,
    kind === "weekly" ? "🗓️ סקירה שבועית" : "☀️ הפעולה היומית",
    kind === "weekly" ? "🗓️ Weekly review" : "☀️ Today's action",
  );
  // Remember first: a failed send is not retried into a flood.
  setWorkspaceSetting(workspaceId, kind === "weekly" ? SENT_WEEKLY : SENT_DAILY, israelToday());
  const parts = splitMessage(`${header}\n\n${sections.join("\n\n")}`);
  for (const [index, part] of parts.entries()) {
    try {
      await bot.api.sendMessage(chatId, part, {
        parse_mode: "HTML",
        reply_markup: index === parts.length - 1 ? menuTabs(locale) : undefined,
      });
    } catch (error) {
      console.error("[digest]", redactError(error));
      return;
    }
  }
}
