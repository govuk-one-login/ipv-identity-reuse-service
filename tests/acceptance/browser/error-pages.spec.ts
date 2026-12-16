import { randomBytes } from "node:crypto";
import { expect, test } from "./fixtures.js";
import { BadRequestErrorPage } from "./pages/bad-request-error.page.js";
import { NotFoundErrorPage } from "./pages/not-found.page.js";
import { SessionExpiredErrorPage } from "./pages/session-expired-error.page.js";
import { UnrecoverableErrorPage } from "./pages/unrecoverable-error.page.js";
import { sisBaseUrl } from "./support/environment.js";

test.describe("Error page /error/not-found", () => {
  let sisPublicUrl: string;

  test.beforeAll(async () => {
    sisPublicUrl = await sisBaseUrl();
  });

  test("not found page is displayed if we navigate to the not found page", async ({ page, notFoundError }) => {
    await page.goto(`${sisPublicUrl}/${NotFoundErrorPage.path}`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();

    await expect(page).toHaveURL((url) => {
      return url.pathname === NotFoundErrorPage.path;
    });
  });

  test("not found page is displayed if the resource is not found", async ({ page, notFoundError }) => {
    const randomResourceName = randomBytes(16).toString("hex");

    await page.goto(`${sisPublicUrl}/${randomResourceName}`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();

    await expect(page).toHaveURL((url) => {
      return url.pathname === NotFoundErrorPage.path;
    });
  });

  test("the page should be in English by default", async ({ page, notFoundError }) => {
    await page.goto(`${sisPublicUrl}${NotFoundErrorPage.path}`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();
  });

  test("the page should appear in English if lng=en", async ({ page, notFoundError }) => {
    await page.goto(`${sisPublicUrl}${NotFoundErrorPage.path}?lng=en`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();
  });

  test("the page should appear in English if lng=cy", async ({ page }) => {
    const notFoundError = new NotFoundErrorPage(page, "cy");

    await page.goto(`${sisPublicUrl}${NotFoundErrorPage.path}?lng=cy`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();
  });
});

test.describe("Error page /error/session-expired", () => {
  let sisPublicUrl: string;

  test.beforeAll(async () => {
    sisPublicUrl = await sisBaseUrl();
  });

  test("the page should be in English by default", async ({ page, sessionExpiredError }) => {
    await page.goto(`${sisPublicUrl}${SessionExpiredErrorPage.path}`, { waitUntil: "load" });
    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
  });

  test("the page should appear in English if lng=en", async ({ page, sessionExpiredError }) => {
    await page.goto(`${sisPublicUrl}${SessionExpiredErrorPage.path}?lng=en`, { waitUntil: "load" });
    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
  });

  test("the page should appear in English if lng=cy", async ({ page }) => {
    const notFoundError = new SessionExpiredErrorPage(page, "cy");

    await page.goto(`${sisPublicUrl}${SessionExpiredErrorPage.path}?lng=cy`, { waitUntil: "load" });
    await expect(notFoundError.heading).toBeVisible();
    await expect(notFoundError.message).toBeVisible();
  });
});

test.describe("Error page /error/unrecoverable", () => {
  let sisPublicUrl: string;

  test.beforeAll(async () => {
    sisPublicUrl = await sisBaseUrl();
  });

  test("the page should be in English by default", async ({ page, unrecoverableError }) => {
    await page.goto(`${sisPublicUrl}${UnrecoverableErrorPage.path}`, { waitUntil: "load" });
    await expect(unrecoverableError.heading).toBeVisible();
    await expect(unrecoverableError.message).toBeVisible();
  });

  test("the page should appear in English if lng=en", async ({ page, unrecoverableError }) => {
    await page.goto(`${sisPublicUrl}${UnrecoverableErrorPage.path}?lng=en`, { waitUntil: "load" });
    await expect(unrecoverableError.heading).toBeVisible();
    await expect(unrecoverableError.message).toBeVisible();
  });

  test("the page should appear in English if lng=cy", async ({ page }) => {
    const unrecoverableError = new UnrecoverableErrorPage(page, "cy");

    await page.goto(`${sisPublicUrl}${UnrecoverableErrorPage.path}?lng=cy`, { waitUntil: "load" });
    await expect(unrecoverableError.heading).toBeVisible();
    await expect(unrecoverableError.message).toBeVisible();
  });
});

test.describe("Error page /error/bad-request", () => {
  let sisPublicUrl: string;

  test.beforeAll(async () => {
    sisPublicUrl = await sisBaseUrl();
  });

  test("the page should be in English by default", async ({ page, badRequestError }) => {
    await page.goto(`${sisPublicUrl}${BadRequestErrorPage.path}`, { waitUntil: "load" });
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
  });

  test("the page should appear in English if lng=en", async ({ page, badRequestError }) => {
    await page.goto(`${sisPublicUrl}${BadRequestErrorPage.path}?lng=en`, { waitUntil: "load" });
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
  });

  test("the page should appear in English if lng=cy", async ({ page }) => {
    const badRequestError = new BadRequestErrorPage(page, "cy");

    await page.goto(`${sisPublicUrl}${BadRequestErrorPage.path}?lng=cy`, { waitUntil: "load" });
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
  });
});
