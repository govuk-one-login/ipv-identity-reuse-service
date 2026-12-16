import type { Locator, Page } from "@playwright/test";
import { ElementNotFoundError } from "../support/element-not-found-error.js";
import { Locale, Translation } from "../fixtures.js";

const labels: Record<string, Translation> = {
  confirmDetailsHeader: {
    en: "Confirm your details",
    cy: "Cadarnhau eich manylion",
  },
  confirmDetailsDetailsChangedLabel: {
    en: "If your details have changed",
    cy: "Os yw\u{2019}ch manylion wedi newid",
  },
  confirmDetailsChangedLinkText: {
    en: "update your details",
    cy: "diweddaru eich manylion",
  },
  confirmContinueButton: {
    en: "Confirm and continue",
    cy: "Cadarnhau a pharhau",
  },
  fullName: {
    en: "Full name",
    cy: "Enw llawn",
  },
  dateOfBirth: {
    en: "Date of birth",
    cy: "Dyddiad geni",
  },
  currentAddress: {
    en: "Current home address",
    cy: "Cyfeiriad cartref presennol",
  },
  signOut: {
    en: "Sign out",
    cy: "Allgofnodi",
  },
} as const;

export class ConfirmDetailsPage {
  static readonly path = "/confirm-details";

  readonly heading: Locator;
  readonly continueButton: Locator;
  readonly fullNameValue: Locator;
  readonly dateOfBirthValue: Locator;
  readonly addressValue: Locator;
  readonly detailsChangedSummary: Locator;
  readonly updateDetailsButton: Locator;
  readonly csrsInputValue: Locator;
  readonly signOutLink: Locator;
  readonly englishLangLink: Locator;
  readonly welshLangLink: Locator;

  constructor(page: Page, locale: Locale = "en") {
    this.heading = page.getByRole("heading", { name: labels.confirmDetailsHeader[locale], level: 1 });
    this.continueButton = page.getByRole("button", { name: labels.confirmContinueButton[locale] });
    this.detailsChangedSummary = page
      .getByRole("group")
      .getByText(labels.confirmDetailsDetailsChangedLabel[locale], { exact: true });
    this.updateDetailsButton = page.getByRole("button", { name: labels.confirmDetailsChangedLinkText[locale] });
    const summaryList = page.locator(".govuk-summary-list");
    this.fullNameValue = summaryList
      .locator(".govuk-summary-list__row", {
        hasText: labels.fullName[locale],
      })
      .locator(".govuk-summary-list__value");
    this.dateOfBirthValue = summaryList
      .locator(".govuk-summary-list__row", {
        hasText: labels.dateOfBirth[locale],
      })
      .locator(".govuk-summary-list__value");
    this.addressValue = summaryList
      .locator(".govuk-summary-list__row", {
        hasText: labels.currentAddress[locale],
      })
      .locator(".govuk-summary-list__value");
    this.csrsInputValue = page.locator('input[name="_csrf"]');
    this.signOutLink = page.getByRole("link", { name: labels.signOut[locale] });
    this.englishLangLink = page.getByRole("link", { name: "English" });
    this.welshLangLink = page.getByRole("link", { name: "Cymraeg" });
  }

  async continue(): Promise<void> {
    await this.continueButton.click();
  }

  async setCsrs(csrs: string): Promise<void> {
    if ((await this.csrsInputValue.count()) === 0) {
      throw new ElementNotFoundError('input[name="_csrf"]');
    }

    await this.csrsInputValue.evaluate((element, newValue) => {
      if (element instanceof HTMLInputElement) {
        element.value = newValue;
      }
    }, csrs);
  }

  async updateDetails(): Promise<void> {
    if (!(await this.updateDetailsButton.isVisible())) {
      await this.detailsChangedSummary.click();
    }
    await this.updateDetailsButton.click();
  }
}
