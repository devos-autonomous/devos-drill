import { expect, test, type Page } from "@playwright/test";

function resultRegion(page: Page) {
  return page.locator('[aria-live="polite"]');
}

async function chooseDirection(page: Page, name: "km → mi" | "mi → km") {
  const radio = page.getByRole("radio", { name });
  if ((await radio.count()) > 0) {
    await radio.check();
  } else {
    await page.getByRole("combobox").selectOption({ label: name });
  }
}

test("AC-13: @smoke converts 100 km and reports invalid input on the served page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const field = page.getByRole("textbox", { name: "Distance" });

  await field.fill("100");
  await expect(resultRegion(page)).toHaveText("62.137 mi");

  await field.fill("abc");
  await expect(page.getByText("Enter a number such as 12.5")).toBeVisible();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(resultRegion(page)).toHaveText("");
});

test("AC-4 (e2e): switching direction re-converts without re-typing", async ({ page }) => {
  await page.goto("/");
  const field = page.getByRole("textbox", { name: "Distance" });
  await field.fill("100");
  await expect(resultRegion(page)).toHaveText("62.137 mi");
  await chooseDirection(page, "mi → km");
  await expect(resultRegion(page)).toHaveText("160.934 km");
  await expect(field).toHaveValue("100");
});

test("AC-12 (e2e): fixing an invalid value clears the error and converts", async ({ page }) => {
  await page.goto("/");
  const field = page.getByRole("textbox", { name: "Distance" });
  await field.fill("abc");
  await expect(page.getByText("Enter a number such as 12.5")).toBeVisible();
  await field.fill("5");
  await expect(page.getByText("Enter a number such as 12.5")).toHaveCount(0);
  await expect(field).not.toHaveAttribute("aria-invalid", /.*/);
  await expect(resultRegion(page)).toHaveText("3.107 mi");
});
