import { expect, it } from "vitest";
import enTranslations from "../../locales/en/translation.json" with { type: "json" };
import cyTranslations from "../../locales/cy/translation.json" with { type: "json" };

const ignoreList = new Set([
  "$.pages.notFound.content.oneLoginContactLink",
  "$.pages.notFound.content.govUkHomepageButtonLink",
  "$.pages.sessionExpired.content.govUkHomepageButtonLink",
  "$.pages.sessionExpired.content.oneLoginContactLink",
  "$.pages.unrecoverable.content.govUkHomepageButtonLink",
  "$.pages.unrecoverable.content.oneLoginContactLink",
]);

it("should heave the same keys in en and cy translations", () => {
  type TranslationRecord = Record<string, string | object>;

  const traverse = (path: string, enObject: TranslationRecord, cyObject: TranslationRecord) => {
    const enKeys = new Set(Object.keys(enObject));
    const cyKeys = new Set(Object.keys(cyObject));

    expect(enKeys, `${path} keys must match`).toStrictEqual(cyKeys);

    for (const key of enKeys) {
      expect(typeof enObject[key], `${path}.${key} must match`).toEqual(typeof cyObject[key]);

      if (typeof enObject[key] === "object") {
        traverse(`${path}.${key}`, enObject[key] as TranslationRecord, cyObject[key] as TranslationRecord);
      } else if (ignoreList.has(`${path}.${key}`)) {
        continue;
      }
      expect(enObject[key], `${path}.${key} must be translated`).not.toEqual(cyObject[key]);
    }
  };

  traverse("$", enTranslations, cyTranslations);
});
