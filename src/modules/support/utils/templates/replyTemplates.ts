import { ensureNamespace, getLocale, i18n, type TranslationKey } from "@/i18n";
import type { Locale } from "@/i18n/preference";

export type ReplyTemplateId = "acknowledge" | "details" | "update";
export type ReplyTemplateLanguage = Locale | "both";

const templateKeys = {
  acknowledge: "support:supportCaseDetailPage.thankYouForContactingSupportWe",
  details: "support:supportCaseDetailPage.pleaseShareTheStepsThatLed",
  update: "support:supportCaseDetailPage.weAreStillInvestigatingYourRequest",
} as const satisfies Record<ReplyTemplateId, TranslationKey>;

export function isReplyTemplateId(value: string): value is ReplyTemplateId {
  return Object.hasOwn(templateKeys, value);
}

export function isReplyTemplateLanguage(
  value: string,
): value is ReplyTemplateLanguage {
  return value === "en" || value === "ar" || value === "both";
}

/** A reply goes to a customer, so its language is the agent's choice, not the interface language. */
export function defaultReplyTemplateLanguage(): ReplyTemplateLanguage {
  return getLocale();
}

/** Arabic first when both are requested, matching the customer app's right-to-left default reading order. */
export async function replyTemplateText(
  id: ReplyTemplateId,
  language: ReplyTemplateLanguage,
): Promise<string> {
  const locales: Locale[] = language === "both" ? ["ar", "en"] : [language];
  const parts = await Promise.all(
    locales.map(async (locale) => {
      await ensureNamespace("support", locale);
      return i18n.t(templateKeys[id], { lng: locale }) as string;
    }),
  );
  return parts.join("\n\n");
}
