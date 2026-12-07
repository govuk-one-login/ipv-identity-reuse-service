import type { BrowserContext, Page } from "@playwright/test";
import { expect, test } from "./fixtures.js";
import { ConfirmDetailsPage } from "./pages/confirm-details.page.js";
import type { AuthorizationRequestField, OrchestrationStubPage } from "./pages/orchestration-stub.page.js";
import { UnrecoverableErrorPage } from "./pages/unrecoverable-error.page.js";
import { SessionExpiredErrorPage } from "./pages/session-expired-error.page.js";
import { CallbackPage } from "./pages/callback.page.js";
import { generateRandomTestUserId } from "../shared/utils/user-subject-id.js";
import { createStoredIdentityWithVot } from "../shared/helpers/identity-helper.js";
import { getDidControllerName, getSigningKeyId } from "../shared/utils/ssm-utilities.js";
import {
  createAndPostDcmawPassportCredential,
  createAndPostFraudCheckCredential,
  createAndPostSecurityCheckCredential,
} from "../shared/helpers/credential-helpers.js";
import { sisBaseUrl, sisPrivateApiUrl } from "./support/environment.js";
import { StoredIdentityClaims } from "../../../src/domain/stored-identity/stored-identity-types.js";
import { KENNETH_DECERQUEIRA } from "@govuk-one-login/ipv-trust-and-reuse-test-credentials/names";
import { KENNETH_DECERQUEIRA_BIRTH_DATE } from "@govuk-one-login/ipv-trust-and-reuse-test-credentials/birthdates";
import { KENNETH_DECERQUERIA_ADDRESS } from "@govuk-one-login/ipv-trust-and-reuse-test-credentials/addresses";
import { BadRequestErrorPage } from "./pages/bad-request-error.page.js";
import { NotFoundErrorPage } from "./pages/not-found.page.js";
import { randomBytes } from "node:crypto";

const AN_HOUR = 60 * 60;
const TEN_MINUTES = 10 * 60;

const unixSecondsFromNow = (offsetSeconds: number): string => {
  const nowInSeconds = Math.floor(Date.now() / 1000);
  return String(nowInSeconds + offsetSeconds);
};

type RejectedRequest = {
  scenario: string;
  field: AuthorizationRequestField;
  value: string;
};

const rejectedRequests: ReadonlyArray<RejectedRequest> = [
  {
    scenario: "the client_id is not a registered client",
    field: "clientId",
    value: "not-orchestrator",
  },
  {
    scenario: "the issuer is not the registered orchestrator",
    field: "issuer",
    value: "not-orchestrator",
  },
  {
    scenario: "the audience is another service",
    field: "audience",
    value: "https://example.com",
  },
  {
    scenario: "the not-before is in the future",
    field: "notBefore",
    value: unixSecondsFromNow(AN_HOUR),
  },
  {
    scenario: "the expiry is in the past",
    field: "expiry",
    value: unixSecondsFromNow(-TEN_MINUTES),
  },
];

const claims: StoredIdentityClaims = {
  "https://vocab.account.gov.uk/v1/coreIdentity": {
    name: [KENNETH_DECERQUEIRA],
    birthDate: [KENNETH_DECERQUEIRA_BIRTH_DATE],
  },
  "https://vocab.account.gov.uk/v1/address": [KENNETH_DECERQUERIA_ADDRESS],
};

const createTestIdentity = async (claims?: StoredIdentityClaims) => {
  const userId = generateRandomTestUserId();
  const credentialJwts = [
    await createAndPostDcmawPassportCredential(userId, new Date()),
    await createAndPostFraudCheckCredential(userId, new Date()),
    await createAndPostSecurityCheckCredential(userId, new Date(), ["A01"]),
  ];
  await createStoredIdentityWithVot(
    userId,
    credentialJwts,
    "P2",
    await getDidControllerName(),
    await getSigningKeyId(),
    undefined,
    "P3",
    claims
  );
  return { userId, credentialJwts };
};

const navigateToConfirmDetails = async (
  page: Page,
  orchestrationStub: OrchestrationStubPage,
  confirmDetails: ConfirmDetailsPage,
  sisPublicUrl: string,
  sisPrivateUrl: string,
  userId: string
) => {
  await orchestrationStub.goto();
  await expect(orchestrationStub.heading).toBeVisible();

  await orchestrationStub.setPublicUrl(sisPublicUrl);
  await orchestrationStub.setPrivateUrl(sisPrivateUrl);
  await orchestrationStub.setUserId(userId);
  await orchestrationStub.uncheckCreateIdentity();
  await orchestrationStub.continue();

  await expect(confirmDetails.heading).toBeVisible();
  await expect(page).toHaveURL((url) => {
    return url.pathname === ConfirmDetailsPage.path;
  });
};

const trackSessionExpiredStatus = (page: Page): (() => number | undefined) => {
  let statusCode: number | undefined;
  page.on("response", (response) => {
    if (new URL(response.url()).pathname === SessionExpiredErrorPage.path) {
      statusCode = response.status();
    }
  });
  return () => statusCode;
};

const tamperSessionCookie = async (context: BrowserContext): Promise<void> => {
  const cookies = await context.cookies();
  const sessionCookie = cookies.find((cookie) => cookie.name === "identity_reuse_service_session");
  await context.addCookies([
    {
      ...sessionCookie!,
      value: "tampered-session-id-value",
    },
  ]);
};

test.describe("Authorization workflow", () => {
  let sisPublicUrl: string;
  let sisPrivateUrl: string;

  test.beforeAll(async () => {
    sisPublicUrl = await sisBaseUrl();
    sisPrivateUrl = await sisPrivateApiUrl();
  });

  test("takes the user, with a valid identity, from orchestration to the confirm your details page and back the stub", async ({
    context,
    page,
    orchestrationStub,
    confirmDetails,
    identityResponse,
  }) => {
    const { userId, credentialJwts } = await createTestIdentity(claims);

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await expect(confirmDetails.fullNameValue).toHaveText("KENNETH DECERQUEIRA");
    await expect(confirmDetails.dateOfBirthValue).toHaveText("8 July 1965");
    await expect(confirmDetails.addressValue).toContainText("8, HADLEY ROAD");
    await expect(confirmDetails.signOutLink).toBeVisible();

    await expect
      .poll(async () => {
        const cookies = await context.cookies();
        return cookies.some((cookie) => cookie.name === "di-device-intelligence");
      })
      .toBeTruthy();

    await confirmDetails.continue();
    await expect(identityResponse.heading).toBeVisible();
    await expect(identityResponse.identityJson).toBeVisible();
    const userIdentity = await identityResponse.readIdentity();

    expect(userIdentity).toStrictEqual({
      sub: userId,
      vot: "P3",
      vtm: expect.stringMatching(/https:\/\/oidc.\w*.account.gov.uk\/trustmark/),
      "https://vocab.account.gov.uk/v1/credentialJWT": expect.arrayContaining(credentialJwts),
      "https://vocab.account.gov.uk/v1/returnCode": [{ code: "A" }],
      ...claims,
    });
  });

  test("rejects if the user tries to go back after the session has been deleted", async ({
    page,
    orchestrationStub,
    confirmDetails,
    identityResponse,
    sessionExpiredError,
  }) => {
    const { userId, credentialJwts } = await createTestIdentity(claims);

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await expect(confirmDetails.fullNameValue).toHaveText("KENNETH DECERQUEIRA");
    await expect(confirmDetails.dateOfBirthValue).toHaveText("8 July 1965");
    await expect(confirmDetails.addressValue).toContainText("8, HADLEY ROAD");

    await confirmDetails.continue();
    await expect(identityResponse.heading).toBeVisible();
    await expect(identityResponse.identityJson).toBeVisible();
    const userIdentity = await identityResponse.readIdentity();

    expect(userIdentity).toStrictEqual({
      sub: userId,
      vot: "P3",
      vtm: expect.stringMatching(/https:\/\/oidc.\w*.account.gov.uk\/trustmark/),
      "https://vocab.account.gov.uk/v1/credentialJWT": expect.arrayContaining(credentialJwts),
      "https://vocab.account.gov.uk/v1/returnCode": [{ code: "A" }],
      ...claims,
    });

    await page.goBack();

    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
    await expect(sessionExpiredError.signOutLink).toBeVisible();
    await expect(page).toHaveURL((url) => {
      return url.pathname === SessionExpiredErrorPage.path;
    });
  });

  test("rejects a request to confirm-details with no session cookie", async ({
    page,
    context,
    sessionExpiredError,
  }) => {
    await context.clearCookies();
    const getSessionExpiredStatus = trackSessionExpiredStatus(page);

    await page.goto(sisPublicUrl + ConfirmDetailsPage.path);

    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
    await expect(page).toHaveURL((url) => {
      return url.pathname === SessionExpiredErrorPage.path;
    });
    expect(getSessionExpiredStatus()).toBe(401);
  });

  test("rejects a request to /oauth2/callback with no session cookie", async ({
    page,
    context,
    sessionExpiredError,
  }) => {
    await context.clearCookies();
    const getSessionExpiredStatus = trackSessionExpiredStatus(page);

    await page.goto(sisPublicUrl + CallbackPage.path);

    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
    await expect(page).toHaveURL((url) => {
      return url.pathname === SessionExpiredErrorPage.path;
    });
    expect(getSessionExpiredStatus()).toBe(401);
  });

  test("rejects an invalid CSRS value", async ({ page, orchestrationStub, confirmDetails, badRequestError }) => {
    const { userId } = await createTestIdentity(claims);

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await expect(confirmDetails.fullNameValue).toHaveText("KENNETH DECERQUEIRA");
    await expect(confirmDetails.dateOfBirthValue).toHaveText("8 July 1965");
    await expect(confirmDetails.addressValue).toContainText("8, HADLEY ROAD");

    await confirmDetails.setCsrs("INVALID CRSR VALUE");
    await confirmDetails.continue();

    await expect(page).toHaveURL((url) => url.origin === sisPublicUrl && url.pathname === BadRequestErrorPage.path);
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
  });

  test("redirects user from confirm-details to session-expired page when session cookie is deleted and continue is pressed", async ({
    page,
    context,
    orchestrationStub,
    confirmDetails,
    sessionExpiredError,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await context.clearCookies();

    await confirmDetails.continue();

    await expect(page).toHaveURL((url) => url.pathname === SessionExpiredErrorPage.path);
    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
  });

  test("redirects user from confirm-details to session-expired page when session cookie is deleted and update your details is pressed", async ({
    page,
    context,
    orchestrationStub,
    confirmDetails,
    sessionExpiredError,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await context.clearCookies();

    await confirmDetails.updateDetails();

    await expect(page).toHaveURL((url) => url.pathname === SessionExpiredErrorPage.path);
    await expect(sessionExpiredError.heading).toBeVisible();
    await expect(sessionExpiredError.message).toBeVisible();
  });

  test("redirects user from confirm-details to bad-request page when session cookie is manipulated and continue is pressed", async ({
    page,
    context,
    orchestrationStub,
    confirmDetails,
    badRequestError,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await tamperSessionCookie(context);

    await confirmDetails.continue();
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === BadRequestErrorPage.path);
  });

  test("redirects user from confirm-details to bad-request page when session cookie is manipulated and page is refreshed", async ({
    page,
    context,
    orchestrationStub,
    confirmDetails,
    badRequestError,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await tamperSessionCookie(context);

    await page.reload();
    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === BadRequestErrorPage.path);
  });

  test("rejects a request to /oauth2/callback when session cookie is manipulated", async ({
    page,
    context,
    orchestrationStub,
    confirmDetails,
    badRequestError,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await tamperSessionCookie(context);

    await page.goto(sisPublicUrl + CallbackPage.path);

    await expect(badRequestError.heading).toBeVisible();
    await expect(badRequestError.message).toBeVisible();
    await expect(page).toHaveURL((url) => url.pathname === BadRequestErrorPage.path);
  });

  test.describe("rejects an untrustworthy authorization request", () => {
    for (const { scenario, field, value } of rejectedRequests) {
      test(`sends the user to the unrecoverable error page when ${scenario}`, async ({
        page,
        orchestrationStub,
        unrecoverableError,
      }) => {
        await orchestrationStub.goto();
        await orchestrationStub.field(field).fill(value);

        await orchestrationStub.setPublicUrl(sisPublicUrl);
        await orchestrationStub.setPrivateUrl(sisPrivateUrl);
        await orchestrationStub.continue();

        await expect(unrecoverableError.heading).toBeVisible();
        await expect(unrecoverableError.message).toBeVisible();
        await expect(page).toHaveURL((url) => {
          return url.pathname === UnrecoverableErrorPage.path;
        });
      });
    }
  });

  test.describe("rejects an authorization request without required parameters", () => {
    const badRequests: ReadonlyArray<{ scenario: string; queryParams: string }> = [
      { scenario: "the request parameter is missing", queryParams: "client_id=orchestrator" },
      { scenario: "the client_id parameter is missing", queryParams: "request=jar" },
    ];

    for (const { scenario, queryParams } of badRequests) {
      test(`sends the user to the bad request error page when ${scenario}`, async ({ page, badRequestError }) => {
        await page.goto(sisPublicUrl + "/oauth2/authorize?" + queryParams);
        await expect(page).toHaveURL((url) => url.origin === sisPublicUrl && url.pathname === BadRequestErrorPage.path);
        await expect(badRequestError.heading).toBeVisible();
        await expect(badRequestError.message).toBeVisible();
      });
    }
  });

  test("user with a valid identity goes to confirm details page, clicks update details and is successfully redirected", async ({
    context,
    page,
    orchestrationStub,
    confirmDetails,
  }) => {
    const { userId } = await createTestIdentity();

    await navigateToConfirmDetails(page, orchestrationStub, confirmDetails, sisPublicUrl, sisPrivateUrl, userId);

    await expect(confirmDetails.fullNameValue).toHaveText("KENNETH DECERQUEIRA");

    const updateSubmit = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        new URL(request.url()).pathname === ConfirmDetailsPage.path &&
        (request.postData() ?? "").includes("action=update-details")
    );

    await expect
      .poll(async () => {
        const cookies = await context.cookies();
        return cookies.some((cookie) => cookie.name === "di-device-intelligence");
      })
      .toBeTruthy();

    await confirmDetails.updateDetails();
    await updateSubmit;

    await expect(page).toHaveURL((url) => {
      const parameters = url.searchParams;
      return (
        parameters.get("error") === "access_denied" &&
        parameters.get("error_description") === "record_update_requested" &&
        parameters.get("state") === "sample-state" &&
        !parameters.has("code")
      );
    });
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
});
