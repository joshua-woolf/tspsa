import { expect, test } from "@playwright/test";

test("configure, compare and inspect real results", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Example run")).toBeVisible();
  await expect(page.getByLabel("Dataset").locator("option")).toHaveCount(83);
  await page.getByLabel("Dataset").selectOption("berlin52.tsp");
  await page.getByRole("checkbox", { name: "Linear" }).check();
  await page.getByRole("checkbox", { name: "Swap", exact: true }).check();
  await page.getByRole("button", { name: "Parameters" }).click();
  await page.getByLabel("Max iterations").fill("2001");
  await page.getByRole("button", { name: "Apply settings" }).click();
  await page.getByRole("button", { name: "Run 4 combinations" }).click();
  const picker = page.getByLabel("Compare results");
  await expect(picker.locator("option")).toHaveCount(4);
  await picker.selectOption("0");
  await expect(picker.locator("option:checked")).toContainText("Linear + Swap");
  await expect(page.getByRole("img", { name: /52 cities in berlin52/ })).toBeVisible();
  await page.getByRole("button", { name: "Temperature" }).click();
  await expect(page.getByRole("img", { name: "temperature over 2,001 iterations" })).toBeVisible();
  await page.getByRole("button", { name: "Expand tour" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Zoom in" }).click();
  await expect(dialog.getByRole("button", { name: "Zoom out" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Parameters" }).click();
  await page.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(page.getByLabel("Max iterations")).toHaveValue("10000000");
});

test("progress arrives before completion and a stopped batch can be rerun", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Example run")).toBeVisible();
  await page.getByLabel("Dataset").selectOption("vm1748.tsp");
  await page.getByRole("checkbox", { name: "Adaptive Step" }).check();
  await page.getByRole("checkbox", { name: "Exponential" }).uncheck();
  await page.getByRole("button", { name: "Run solver" }).click();
  await expect(page.getByRole("status")).toContainText("iterations");
  await page.getByRole("button", { name: "Stop solver" }).click();
  await expect(page.getByRole("status")).toContainText("stopped");
  await page.getByRole("button", { name: "Reset configuration" }).click();
  await page.getByRole("button", { name: "Run solver" }).click();
  await expect(page.getByText("Completed")).toBeVisible();
});

test("mobile controls, theme and parameter validation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await expect(page.getByRole("img", { name: /Closed tour/ })).toBeInViewport();
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page.getByRole("button", { name: "Configuration" }).click();
  await page.getByRole("checkbox", { name: "Exponential" }).uncheck();
  await expect(page.getByRole("button", { name: "Run solver" })).toBeDisabled();
  await page.getByRole("button", { name: "Parameters" }).click();
  await page.getByLabel("Initial temperature").fill("-1");
  await page.getByRole("button", { name: "Apply settings" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.reload();
  await expect(page.getByRole("button", { name: "Use light theme" })).toBeVisible();
});
