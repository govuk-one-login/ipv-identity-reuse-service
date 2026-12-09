import { Request, Response, NextFunction } from "express";
import { vi } from "vitest";

export const createExpressRequest = (
  requestOverrides?: Partial<Request>,
  responseOverrides?: Partial<Response>,
  sessionId?: string
): { request: Request; response: Response; next: NextFunction } => {
  const request: Request = {
    body: {},
    signedCookies: {
      identity_reuse_service_session: sessionId || "test-session-id",
    },
    host: "example.com",
    protocol: "https",
    originalUrl: "/",
    get: vi.fn((key: string) => (request as unknown as Record<string, string>)[key]),
    i18n: {
      language: "en",
    },
    ...requestOverrides,
  } as unknown as Request;
  const response = {
    locals: { sessionId: sessionId || "test-session-id" },
  } as Record<string, unknown>;
  const chainable = [
    "append",
    "attachment",
    "clearCookie",
    "contentType",
    "cookie",
    "format",
    "header",
    "links",
    "location",
    "render",
    "sendStatus",
    "set",
    "status",
    "type",
    "vary",
    "on",
  ];

  for (const method of chainable) {
    response[method] = vi.fn(() => response);
  }

  Object.assign(response, responseOverrides);

  const next = vi.fn();

  request.csrfToken = vi.fn().mockReturnValue("csrf-token-sample");

  return { request, response: response as unknown as Response, next };
};
