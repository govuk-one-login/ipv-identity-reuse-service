import { getSessionCookie } from "../../../utilities/cookie-utilities.js";
import { RequestHandler } from "express";

export const sessionIdMiddleware: RequestHandler = (request, response, next) => {
  request.session = request.session ?? {};

  const sessionCookie = getSessionCookie(request, "identity_reuse_service_session");
  if (sessionCookie.status === "valid") {
    const sessionId = sessionCookie.sessionId;
    request.session.sessionId = sessionId;
  }

  next();
};
