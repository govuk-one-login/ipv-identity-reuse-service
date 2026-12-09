import { describe, expect, it, vi } from "vitest";
import { Context } from "aws-lambda";
import { getSessionCookieSecret } from "../../../configuration/configuration.js";
import {
  APIGatewayProxyEventBase,
  APIGatewayProxyResult,
  APIGatewayAuthorizerResultContext,
  APIGatewayEventRequestContextWithAuthorizer,
} from "aws-lambda";
import { handler as getUnrecoverableHandler } from "../get-unrecoverable-error-handler/get-unrecoverable-error-handler.js";
import { RequestHandler } from "express";
import { hasTranslationFilter, translateFilter } from "../app-handler.js";
import { i18n } from "i18next";

vi.mock("../../../configuration/configuration.js");
vi.mock("../get-unrecoverable-error-handler/get-unrecoverable-error-handler.js");

describe("express", () => {
  it.each([
    ["/error/session-expired", undefined, "session-expired", "en"],
    ["/error/session-expired", "en", "session-expired", "en"],
    ["/error/session-expired", "cy", "session-expired", "cy"],
  ])(
    "should call %s with language %s and return %s with language %s",
    async (path: string, language: string | undefined, content: string, expectedLanguage: string) => {
      vi.stubEnv("LAMBDA_TASK_ROOT", process.cwd());
      vi.mocked(getSessionCookieSecret).mockResolvedValue("session-cookie-secret");

      const mockHandler: RequestHandler = vi.fn((request, response) => {
        response.header("content-type", "text/html").status(404).send(content);
      });

      vi.mocked(getUnrecoverableHandler).mockImplementation(mockHandler);

      const event = createTestEvent({
        resource: path,
        path,
        queryStringParameters: {
          ...(language && { lng: language }),
        },
        multiValueQueryStringParameters: {
          ...(language && { lng: [language] }),
        },
      });

      const { handler } = await import("../app-handler.js");
      const result: APIGatewayProxyResult = await handler(event, {} as Context, vi.fn());
      expect(result).toEqual(
        expect.objectContaining({
          statusCode: 404,
          isBase64Encoded: false,
          body: content,
          multiValueHeaders: expect.objectContaining({
            "content-language": [expectedLanguage],
            "set-cookie": [expect.stringContaining(`lng=${expectedLanguage}`)],
          }),
        })
      );

      expect(mockHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          i18n: expect.any(Object),
          language: expectedLanguage,
        }),
        expect.anything(),
        expect.anything()
      );
    }
  );
});

describe("translateFilter", () => {
  it.each([
    ["pages.confirmDetails.content.continueButton", "en", "Confirm and continue"],
    ["pages.confirmDetails.content.continueButton", "cy", "Cadarnhau a pharhau"],
  ])("should", (key: string, language: string, expectedValue: string) => {
    const result = translateFilter.call({ ctx: { i18n: { language } as i18n } }, key, {} as never);
    expect(result).toEqual(expectedValue);
  });
});

describe("hasTranslationFilter", () => {
  it.each([true, false])("should return %b if does not exist", (value: boolean) => {
    const exists: i18n["exists"] = vi.fn().mockReturnValue(value) as unknown as i18n["exists"];
    const result = hasTranslationFilter.call(
      { ctx: { i18n: { exists } as i18n } },
      "pages.confirmDetails.content.continueButton"
    );
    expect(result).toEqual(value);
  });
});

const createTestEvent = <T = APIGatewayAuthorizerResultContext>(request: Partial<APIGatewayProxyEventBase<T>>) => ({
  resource: "/error/not-found",
  path: "/error/not-found",
  httpMethod: "GET",
  headers: {
    cookie: "",
    Host: "account.gov.uk",
  },
  multiValueHeaders: {
    cookie: [],
    Host: ["account.gov.uk"],
  },
  queryStringParameters: {
    lng: "cy",
  },
  multiValueQueryStringParameters: {
    lng: ["cy"],
  },
  requestContext: {} as APIGatewayEventRequestContextWithAuthorizer<APIGatewayAuthorizerResultContext>,
  body: undefined,
  isBase64Encoded: false,
  pathParameters: undefined,
  stageVariables: undefined,
  ...request,
});
