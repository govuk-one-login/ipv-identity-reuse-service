import {
  redirectToErrorPageExpress,
  redirectToOauthCallBackExpress,
  redirectToSessionExpiredPageExpress,
} from "../../../api/sis-api.js";
import { SessionInvalidError, StoredIdentityValidationError } from "../../../utilities/errors.js";
import { getSessionDetails, updateSessionData } from "../../../api/oauth-internal-api.js";
import logger from "../../../utilities/logger.js";
import { createStoredIdentityHash } from "../../../domain/stored-identity/stored-identity-hashing.js";
import { getConfiguration } from "../../../configuration/configuration.js";
import type { StoredIdentityValidationResult } from "../../../domain/stored-identity/stored-identity-types.js";
import {
  getIdentityFromCredentialStore,
  validateStoredIdentity,
} from "../../../domain/stored-identity/stored-identity-validator.js";
import mainPageTemplate from "./get-confirm-details-page.njk";
import { extractUserDetails } from "./user-details-content.js";
import { RequestHandler } from "express";
import { getReuseDecision, ReuseDecision } from "../../../domain/reuse/reuse-decision.js";
import "csrf-sync";
import basePageTemplate from "../base.njk";
import { ContentIds } from "../analytics.js";
import { EVCSIdentityResponse } from "../../../api/evcs-api.js";
import { IdentityVectorOfTrust } from "@govuk-one-login/data-vocab/credentials.js";

const isStoredIdentityValid = ({
  kidValid,
  signatureValid,
  isValid,
  storedIdentityRecord,
}: StoredIdentityValidationResult) => kidValid && signatureValid && isValid && storedIdentityRecord;

export const handler: RequestHandler = async (request, response) => {
  const sessionId = request.signedCookies.identity_reuse_service_session;
  let clientSessionId: string | undefined;

  if (!sessionId) {
    logger.error("Session ID parameter is missing");
    return redirectToSessionExpiredPageExpress(response);
  }

  if (!request.csrfToken) {
    logger.error("csrf-sync is not initialised. Missing token generator on request");
    return redirectToErrorPageExpress(response);
  }

  try {
    const sessionDetails = await getSessionDetails(sessionId);
    clientSessionId = sessionDetails.clientSessionId;
    const { storageAccessToken, vtr } = sessionDetails;
    if (!storageAccessToken) {
      logger.error("No storageAccessToken returned from session endpoint");
      return redirectToErrorPageExpress(response);
    }

    if (!vtr) {
      logger.error("No vtr value returned from session endpoint");
      return redirectToErrorPageExpress(response);
    }

    const identityResponse = await getIdentityFromCredentialStore(`Bearer ${storageAccessToken}`);
    if (!identityResponse) {
      logger.error("Record validation failed for existing user");
      await updateSessionData(sessionId, { errorDescription: "record_unavailable" }, clientSessionId);
      return redirectToOauthCallBackExpress(response);
    }

    const validationResult = await validateStoredIdentity(identityResponse);
    if (!isStoredIdentityValid(validationResult)) {
      logger.error("Record validation failed for existing user", {
        kidValid: validationResult.kidValid,
        signatureValid: validationResult.signatureValid,
        isValid: validationResult.isValid,
      });
      await updateSessionData(sessionId, { errorDescription: "record_unavailable" }, clientSessionId);

      return redirectToOauthCallBackExpress(response);
    }

    const csrfToken = request.csrfToken?.(true) ?? "";
    if (!(await calculateAndStoreReuseDecision(sessionId, identityResponse, vtr, csrfToken, clientSessionId))) {
      return redirectToOauthCallBackExpress(response);
    }

    const userDetails = extractUserDetails(validationResult.storedIdentityRecord);

    return response.header("content-type", "text/html").render(mainPageTemplate, {
      basePageTemplate,
      contentId: ContentIds.GetConfirmDetails,
      csrfToken,
      currentUrl: new URL(`${request.protocol}://${request.get("host")}${request.originalUrl}`),
      ga4ContainerId: process.env.GOOGLE_ANALYTICS_4_GTM_CONTAINER_ID ?? "",
      isPageDataSensitive: true,
      progressSpinnerButtonTimeout: process.env.PROGRESS_SPINNER_BUTTON_TIMEOUT,
      signOutLink: process.env.SIGN_OUT_LINK ?? "",
      userDetails,
    });
  } catch (error) {
    if (error instanceof SessionInvalidError) {
      logger.error("SessionInvalidError exception", { error: error.message });
      return redirectToSessionExpiredPageExpress(response);
    } else if (error instanceof StoredIdentityValidationError) {
      logger.error("Stored identity record is missing required user details");
      await updateSessionData(sessionId, { errorDescription: "record_unavailable" }, clientSessionId);

      return redirectToOauthCallBackExpress(response);
    } else {
      logger.error(`Error in lambdaHandler event: ${error}`);
    }
    return redirectToErrorPageExpress(response);
  }
};

const calculateAndStoreReuseDecision = async (
  sessionId: string,
  identityResponse: EVCSIdentityResponse,
  vtr: IdentityVectorOfTrust[],
  csrfToken: string,
  clientSessionId: string
) => {
  const storedIdentityJwt = identityResponse.si.vc;
  const storedIdentityVcJwts: string[] = identityResponse.vcs.map((vcObject) => vcObject.vc);

  const reuseDecision: ReuseDecision = getReuseDecision(
    storedIdentityJwt,
    storedIdentityVcJwts,
    identityResponse.si.unsignedVot,
    vtr,
    await getConfiguration()
  );

  let sessionDataUpdate: Record<string, string | null> = { errorDescription: "record_unavailable" };

  if (reuseDecision.isReusable) {
    const hash = createStoredIdentityHash(storedIdentityJwt, reuseDecision.rawData.vot, storedIdentityVcJwts);
    sessionDataUpdate = { vot: reuseDecision.rawData.vot, storedIdentitySha256: hash, csrfToken };
  }

  await updateSessionData(sessionId, sessionDataUpdate, clientSessionId);

  return reuseDecision.isReusable;
};
