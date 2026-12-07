import { configure } from "@codegenie/serverless-express";
import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import nunjucks from "nunjucks";
import logger from "../../utilities/logger.js";
import { csrfSynchronisedProtection, retrieveCsrfToken } from "./middlewares/csrf-middleware.js";
import { handler as getAuthorizeHandler } from "./get-authorize-handler/get-authorize-handler.js";
import { handler as getCallbackHandler } from "./get-callback-handler/get-callback-handler.js";
import { handler as getConfirmDetailsHandler } from "./get-confirm-details-handler/get-confirm-details-handler.js";
import { handler as getUnrecoverableHandler } from "./get-unrecoverable-error-handler/get-unrecoverable-error-handler.js";
import { handler as postConfirmDetailsHandler } from "./post-confirm-details-handler/post-confirm-details-handler.js";
import { helmetConfiguration } from "./helmet.js";
import { setLocalVariablesMiddleware } from "./middlewares/local-variables-middleware.js";
import { loggerMiddleware } from "./middlewares/logger-middleware.js";
import { sessionIdMiddleware } from "./middlewares/session-middleware.js";
import { requireSecureSessionCookie } from "./middlewares/session-secure-cookie-middleware.js";
import { getSessionCookieSecret } from "../../configuration/configuration.js";
import * as frontendUi from "@govuk-one-login/frontend-ui";
import { frontendUiTranslationEn } from "@govuk-one-login/frontend-ui";
import translations from "../../../locales/en/translation.json" with { type: "json" };

const sessionCookieSecret = await getSessionCookieSecret();

// Configure Express.js
const app = express()
  .disable("x-powered-by")
  .set("view engine", "njk")
  .use(setLocalVariablesMiddleware)
  .use(helmet(helmetConfiguration))
  .use(cookieParser(sessionCookieSecret))
  .use(express.urlencoded({ extended: true }))
  .use(loggerMiddleware)
  .use(sessionIdMiddleware)
  .get("/confirm-details", requireSecureSessionCookie, csrfSynchronisedProtection, getConfirmDetailsHandler)
  .post(
    "/confirm-details",
    requireSecureSessionCookie,
    retrieveCsrfToken,
    csrfSynchronisedProtection,
    postConfirmDetailsHandler
  )
  .get("/error/:error", getUnrecoverableHandler)
  .get("/oauth2/authorize", getAuthorizeHandler)
  .get("/oauth2/callback", requireSecureSessionCookie, getCallbackHandler);

app.locals.translations = { ...frontendUiTranslationEn, ...translations };

// Configure nunjucks
const govukFrontendDistribution = path.join(path.dirname(require.resolve("govuk-frontend/package.json")), "dist");
nunjucks
  .configure(
    [process.env.LAMBDA_TASK_ROOT || "", govukFrontendDistribution, path.join(govukFrontendDistribution, "../..")],
    { express: app }
  )
  .addGlobal("addLanguageParam", frontendUi.addLanguageParam)
  .addGlobal("contactUsUrl", frontendUi.contactUsUrl)
  .addGlobal("environment", process.env.ENVIRONMENT)
  .addFilter("GDSDate", (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  });

export const handler = configure({
  app,
  log: {
    info: (message, ...additional) => {
      logger.info(message, { additional });
    },
    warn: (message, ...additional) => {
      logger.warn(message, { additional });
    },
    error: (message, ...additional) => {
      logger.error(message, { additional });
    },
    debug: (message, ...additional) => {
      logger.debug(message, { additional });
    },
    verbose: (message, ...additional) => {
      logger.info(message, { additional });
    },
  },
});
