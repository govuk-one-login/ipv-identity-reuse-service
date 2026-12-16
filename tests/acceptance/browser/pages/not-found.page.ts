import type { Locator, Page } from "@playwright/test";
import { Locale, Translation } from "../fixtures.js";

const labels: Record<string, Translation> = {
  header: {
    en: "Page not found",
    cy: "Tudalen heb ei darganfod",
  },
  message: {
    en: "We cannot find the page you\u{2019}re looking for",
    cy: "Ni allwn ddod o hyd i\u{2019}r dudalen rydych chi\u{2019}n chwilio amdani.",
  },
  signOut: {
    en: "Sign out",
    cy: "Allgofnodi",
  },
};

export class NotFoundErrorPage {
  static readonly path = "/error/not-found";

  readonly heading: Locator;
  readonly message: Locator;
  readonly signOutLink: Locator;

  constructor(page: Page, locale: Locale = "en") {
    this.heading = page.getByRole("heading", { name: labels.header[locale], level: 1 });
    this.message = page.getByText(labels.message[locale]);
    this.signOutLink = page.getByRole("link", { name: labels.signOut[locale] });
  }
}
