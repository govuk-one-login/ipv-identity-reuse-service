import { describe, expect, it, vi } from "vitest";
import { getTokenFromRequest, retrieveCsrfToken } from "../csrf-middleware.js";
import { createExpressRequest } from "../../tests/test-utilities.js";
import { getSessionDetails } from "../../../../api/oauth-internal-api.js";

vi.mock("../../../../api/oauth-internal-api.js");

describe("getTokenFromRequest", () => {
  it("should throw an error if the body is missing", () => {
    const { request } = createExpressRequest({ body: undefined });

    expect(() => getTokenFromRequest(request)).throws(Error);
  });

  it("should extract the csrf token from the body", () => {
    const { request } = createExpressRequest({ body: { _csrf: "sample-csrf-token" } });

    expect(getTokenFromRequest(request)).toStrictEqual("sample-csrf-token");
  });

  it("should return undefined if no csrf token in body", () => {
    const { request } = createExpressRequest({ body: {} });

    expect(getTokenFromRequest(request)).toBeUndefined();
  });
});

describe("retrieveCsrfToken", () => {
  it("should just return if sessionId not set", async () => {
    const { request, response, next } = createExpressRequest({});

    expect(request.session).toBeUndefined();

    await retrieveCsrfToken(request, response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(getSessionDetails).not.toHaveBeenCalled();
    expect(request.session).toStrictEqual({});
  });

  it("should call getSessionDetails and set the token", async () => {
    const { request, response, next } = createExpressRequest({
      session: {
        sessionId: "sample-session-id",
      },
    });

    vi.mocked(getSessionDetails).mockResolvedValue({
      storageAccessToken: "sample-token",
      clientSessionId: "client-session-id",
      subject: "test-subject",
      sessionData: {
        csrfToken: "sample-csrf-token",
        vot: "P2",
        storedIdentitySha256: "sha-256",
      },
    });

    expect(request.session).toStrictEqual({ sessionId: "sample-session-id" });

    await retrieveCsrfToken(request, response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(getSessionDetails).toHaveBeenCalled();
    expect(request.session).toStrictEqual({ sessionId: "sample-session-id", csrfToken: "sample-csrf-token" });
  });

  it("should handle getSessionDetails returning no CSRF", async () => {
    const { request, response, next } = createExpressRequest({
      session: {
        sessionId: "sample-session-id",
      },
    });

    vi.mocked(getSessionDetails).mockResolvedValue({
      storageAccessToken: "sample-token",
      clientSessionId: "client-session-id",
      subject: "test-subject",
      sessionData: {
        vot: "P2",
        storedIdentitySha256: "sha-256",
      },
    });

    expect(request.session).toStrictEqual({ sessionId: "sample-session-id" });

    await retrieveCsrfToken(request, response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(getSessionDetails).toHaveBeenCalled();
    expect(request.session).toStrictEqual({ sessionId: "sample-session-id", csrfToken: undefined });
  });
});
