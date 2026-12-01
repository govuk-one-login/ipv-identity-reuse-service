import { getHelmetConfig } from "@govuk-one-login/frontend-ui";
import { RequestHandler } from "express";

const styleSourceHandler: RequestHandler = (_request, response) => `'nonce-${response.locals.cspNonce}'`;

export const helmetConfiguration = getHelmetConfig({
  contentSecurityPolicy: {
    directives: {
      styleSrc: ["'self'", styleSourceHandler],
    },
  },
});
