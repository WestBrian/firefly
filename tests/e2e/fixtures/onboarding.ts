import { expect, test as base, type Page } from "@playwright/test";
import type { EmailAccount } from "../../fixtures/email";
import { createVerifiedAccount, newEmailAccount } from "./auth";
import { portfolioForm } from "./portfolio";
import { stockPicker } from "./stock-picker";

export const test = base.extend<{
  account: EmailAccount;
  firstPortfolioPage: Page;
}>({
  account: async ({}, expose) => {
    await expose(newEmailAccount());
  },
  firstPortfolioPage: async ({ account, page }, expose) => {
    await createVerifiedAccount(page, account);
    const picker = stockPicker(page);
    await expect(picker.search).toBeVisible();
    await expect(portfolioForm(page).create).toBeVisible();
    await expose(page);
  },
});

export { expect };
