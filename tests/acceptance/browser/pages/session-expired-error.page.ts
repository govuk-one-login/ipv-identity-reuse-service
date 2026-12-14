import type { Locator, Page } from "@playwright/test";
import { Locale, Translation } from "../fixtures.js";

const labels: Record<string, Translation> = {
  header: {
    en: "Session expired",
    cy: "Sesiwn wedi dod i ben",
  },
  message: {
    en: "Go back to the service you were trying to use and start again. You can look for the service using your search engine or find it from the GOV.UK homepage.",
    cy: "Ewch yn \u{F4}l i\u{2019}r gwasanaeth roeddech yn ceisio ei ddefnyddio a dechrau eto. Gallwch chwilio am y gwasanaeth gan ddefnyddio eich peiriant chwilio neu dewch o hyd iddo o hafan GOV.UK.",
  },
  signOut: {
    en: "Sign out",
    cy: "Allgofnodi",
  },
};

export class SessionExpiredErrorPage {
  static readonly path = "/error/session-expired";

  readonly heading: Locator;
  readonly message: Locator;
  readonly signOutLink: Locator;

  constructor(page: Page, locale: Locale = "en") {
    this.heading = page.getByRole("heading", { name: labels.header[locale], level: 1 });
    this.message = page.getByText(labels.message[locale]);
    this.signOutLink = page.getByRole("link", { name: labels.signOut[locale] });
  }
}
