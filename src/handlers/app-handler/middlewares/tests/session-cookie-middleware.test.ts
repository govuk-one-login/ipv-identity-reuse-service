import { describe, it, expect, vi } from "vitest";
import { sessionIdMiddleware } from "../session-middleware.js";
import { createExpressRequest } from "../../tests/test-utilities.js";
import { getSessionDetails } from "../../../../api/oauth-internal-api.js";
import logger from "../../../../utilities/logger.js";

vi.mock("../../../../api/oauth-internal-api.js");
vi.mock("../../../../utilities/logger.js");

describe("sessionMiddleware", () => {
  it("should add the session to the request if session is not present", async () => {
    const { request, response, next } = createExpressRequest({ cookies: {}, signedCookies: {} });

    await sessionIdMiddleware(request, response, next);

    expect(request.session).toStrictEqual({});
    expect(next).toHaveBeenCalled();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("should add the session to the request if session present", async () => {
    const { request, response, next } = createExpressRequest();

    expect(request.signedCookies).toEqual({
      identity_reuse_service_session: "test-session-id",
    });

    vi.mocked(getSessionDetails).mockResolvedValue({
      clientSessionId: "client-session-id",
      subject: "subject",
    });

    await sessionIdMiddleware(request, response, next);

    expect(request.session).toStrictEqual({
      sessionId: "test-session-id",
    });
    expect(next).toHaveBeenCalledWith();
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("should not store the token in the session if it does not exist", async () => {
    const { request, response, next } = createExpressRequest();

    expect(request.signedCookies).toEqual({
      identity_reuse_service_session: "test-session-id",
    });

    vi.mocked(getSessionDetails).mockResolvedValue({
      clientSessionId: "client-session-id",
      subject: "subject",
      sessionData: {
        vot: "P3",
        storedIdentitySha256: "sha256",
      },
    });

    await sessionIdMiddleware(request, response, next);

    expect(request.session).toStrictEqual({
      sessionId: "test-session-id",
    });
    expect(next).toHaveBeenCalledWith();
    expect(logger.error).not.toHaveBeenCalled();
  });
});
