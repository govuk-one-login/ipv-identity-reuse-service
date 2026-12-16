import type { Locator, Page } from "@playwright/test";
import { Locale, Translation } from "../fixtures.js";

const labels: Record<string, Translation> = {
  heading: {
    en: "Sorry, there is a problem",
    cy: "Mae\u{2019}n ddrwg gennym, mae problem",
  },
  message: {
    en: "We cannot confirm your identity right now.",
    cy: "Ni allwn gadarnhau eich hunaniaeth ar hyn o bryd.",
  },
  signOut: {
    en: "Sign out",
    cy: "Allgofnodi",
  },
};

export class UnrecoverableErrorPage {
  static readonly path = "/error/unrecoverable";

  readonly heading: Locator;
  readonly message: Locator;
  readonly signOutLink: Locator;

  constructor(page: Page, locale: Locale = "en") {
    this.heading = page.getByRole("heading", { name: labels.heading[locale], level: 1 });
    this.message = page.getByText(labels.message[locale]);
    this.signOutLink = page.getByRole("link", { name: labels.signOut[locale] });
  }
}
