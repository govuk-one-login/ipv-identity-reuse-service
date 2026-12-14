import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { test as base } from "@playwright/test";
import { ConfirmDetailsPage } from "./pages/confirm-details.page.js";
import { IdentityResponsePage } from "./pages/identity-response.page.js";
import { OrchestrationStubPage } from "./pages/orchestration-stub.page.js";
import { UnrecoverableErrorPage } from "./pages/unrecoverable-error.page.js";
import { BadRequestErrorPage } from "./pages/bad-request-error.page.js";
import { SessionExpiredErrorPage } from "./pages/session-expired-error.page.js";
import { NotFoundErrorPage } from "./pages/not-found.page.js";

const HAR_FILENAME = "network.har";

export type Translation = { en: string; cy: string };
export type Locale = keyof Translation;

type ReuseJourneyPages = {
  locale: Locale;
  orchestrationStub: OrchestrationStubPage;
  confirmDetails: ConfirmDetailsPage;
  unrecoverableError: UnrecoverableErrorPage;
  identityResponse: IdentityResponsePage;
  badRequestError: BadRequestErrorPage;
  sessionExpiredError: SessionExpiredErrorPage;
  notFoundError: NotFoundErrorPage;
};

export const test = base.extend<ReuseJourneyPages>({
  locale: ["en", { scope: "test" }],

  contextOptions: async ({ contextOptions }, use, testInfo) => {
    const harPath = testInfo.outputPath(HAR_FILENAME);

    await use({ ...contextOptions, recordHar: { path: harPath, content: "embed" } });

    if (!existsSync(harPath)) {
      return;
    }
    if (testInfo.status === testInfo.expectedStatus) {
      await rm(harPath, { force: true });
      return;
    }
    await testInfo.attach(HAR_FILENAME, { path: harPath, contentType: "application/json" });
  },

  orchestrationStub: async ({ page }, use) => {
    await use(new OrchestrationStubPage(page));
  },

  confirmDetails: async ({ page, locale }, use) => {
    await use(new ConfirmDetailsPage(page, locale));
  },

  unrecoverableError: async ({ page, locale }, use) => {
    await use(new UnrecoverableErrorPage(page, locale));
  },

  sessionExpiredError: async ({ page, locale }, use) => {
    await use(new SessionExpiredErrorPage(page, locale));
  },

  notFoundError: async ({ page, locale }, use) => {
    await use(new NotFoundErrorPage(page, locale));
  },

  identityResponse: async ({ page }, use) => {
    await use(new IdentityResponsePage(page));
  },

  badRequestError: async ({ page, locale }, use) => {
    await use(new BadRequestErrorPage(page, locale));
  },
});

export { expect } from "@playwright/test";
