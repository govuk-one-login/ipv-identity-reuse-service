import { expect, Page } from "@playwright/test";
import { StoredIdentityClaims } from "../../../../src/domain/stored-identity/stored-identity-types.js";
import {
  createAndPostDcmawPassportCredential,
  createAndPostFraudCheckCredential,
  createAndPostSecurityCheckCredential,
} from "../../shared/helpers/credential-helpers.js";
import { createStoredIdentityWithVot } from "../../shared/helpers/identity-helper.js";
import { getDidControllerName, getSigningKeyId } from "../../shared/utils/ssm-utilities.js";
import { generateRandomTestUserId } from "../../shared/utils/user-subject-id.js";
import { OrchestrationStubPage } from "../pages/orchestration-stub.page.js";
import { ConfirmDetailsPage } from "../pages/confirm-details.page.js";

export const createTestIdentity = async (claims?: StoredIdentityClaims) => {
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

export const navigateToConfirmDetails = async (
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
