import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import config from "../../../playwright.config";

export default defineConfig({
  ...config,
  projects: config.projects?.map((project) => ({
    ...project,
    testDir: resolve(process.cwd(), project.testDir ?? "."),
  })),
  globalSetup: "./doctor",
});
