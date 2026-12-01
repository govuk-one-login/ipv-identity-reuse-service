import * as originalModule from "@govuk-one-login/frontend-ui";

export * from "@govuk-one-login/frontend-ui";

declare module "@govuk-one-login/frontend-ui" {
  import type { HelmetOptions } from "helmet";
  export function getHelmetConfig(additions?: HelmetOptions): HelmetOptions;
  export function contactUsUrl(baseUrl: string, urlToAppend: string): string | null;

  export default originalModule.default;
}
