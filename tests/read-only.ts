import type { Page } from "@playwright/test";

export function keepBrowsersReadOnly(page: Page) {
  return page.route("**/api/v1/stories/*/chapters/*/read", (route) => route.abort("blockedbyclient"));
}
