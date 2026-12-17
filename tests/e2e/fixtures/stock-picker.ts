import type { Locator, Page } from "@playwright/test";

export function stockPicker(page: Page) {
  const results = page.getByRole("list", { name: "Stock search results" });

  return {
    search: page.getByRole("searchbox", {
      name: "Choose stocks",
      exact: true,
    }),
    results,
    option(name: string | RegExp): Locator {
      return results.getByRole("checkbox", { name });
    },
    selected: page.getByRole("list", { name: "Selected stocks" }),
  };
}
