import { expect, test, type Page } from "@playwright/test";

const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
const PASSWORD = "correcthorse1";

async function signUpAndSetUp(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: /create account/i }).click();

  // Setup, step 1
  await expect(page.getByRole("heading", { name: "About you" })).toBeVisible();
  await page.getByLabel("What should we call you? (optional)").fill("Sam");
  await page.getByLabel("Date of birth").fill("1995-05-04");
  await page.getByRole("button", { name: "Male", exact: true }).click();
  await page.getByLabel(/^Height/).fill("178");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 2
  await page.getByLabel(/^Current weight/).fill("75");
  await page.getByRole("button", { name: "Continue" }).click();

  // Step 3
  await expect(page.getByRole("heading", { name: "Your daily target" })).toBeVisible();
  await page.getByRole("button", { name: "Use this target" }).click();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening), Sam/ })).toBeVisible();
}

async function logBanana(page: Page) {
  await page.getByRole("button", { name: "+ Add food" }).click();
  await page.getByLabel("Search foods").fill("Banana");
  await page.getByRole("button", { name: /Banana/ }).first().click();
  await page.getByRole("button", { name: "Add to diary" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Banana").first()).toBeVisible();
}

test("a new person can sign up, set a target, log food and water, and stay signed in after a reload", async ({ page }) => {
  await signUpAndSetUp(page, unique());

  // The diary shows the goal-minus-food sum with a real target.
  await expect(page.getByText("Remaining")).toBeVisible();

  await logBanana(page);

  // Water.
  await page.getByRole("button", { name: "Add 250 ml of water" }).click();
  await expect(page.getByText("250 ml", { exact: true })).toBeVisible();

  // Reload: the session must survive (this broke once when the cookie path was wrong),
  // and both the food and the water must still be there.
  await page.reload();
  await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening), Sam/ })).toBeVisible();
  await expect(page.getByText("Banana").first()).toBeVisible();
  await expect(page.getByText("250 ml", { exact: true })).toBeVisible();
});

test("settings holds only the account; profile, targets and security have their own pages", async ({ page }) => {
  await signUpAndSetUp(page, unique());
  for (const [link, heading] of [
    ["Profile", "Profile"],
    ["Daily targets", "Daily targets"],
    ["Security", "Security"],
    ["Settings", "Settings"]
  ] as const) {
    await page.getByRole("link", { name: link, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
  }
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByText("Delete account").first()).toBeVisible();
});

test("logging out removes the account's data from the screen, and the next person sees none of it", async ({ page }) => {
  await signUpAndSetUp(page, unique());
  await logBanana(page);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login/);

  // Going back to the app must not show the previous diary.
  await page.goto("/");
  await expect(page).toHaveURL(/\/login/);

  await signUpAndSetUp(page, unique());
  // "Banana" can legitimately appear as a starter suggestion, so check for
  // diary *entries* instead: each one has its own Remove button.
  await expect(page.getByText("Nothing yet").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove", exact: true })).toHaveCount(0);
  await expect(page.getByText("Banana, 1 piece")).toHaveCount(0);
});

test("a wrong password is refused with a clear message", async ({ page }) => {
  const email = unique();
  await signUpAndSetUp(page, email);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test("unknown addresses show a proper not-found page", async ({ page }) => {
  await page.goto("/definitely-not-a-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("pages that use dates show the right day for this browser", async ({ page }) => {
  await signUpAndSetUp(page, unique());
  const today = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  await page.getByRole("link", { name: "Weight", exact: true }).click();
  await expect(page.getByLabel("Date")).toHaveValue(today);
});

test("logging takes one tap: add a suggested food, undo it, then add calories without any food", async ({ page }) => {
  await signUpAndSetUp(page, unique());

  // The meal that fits the time of day is marked, and carries one-tap suggestions.
  await expect(page.getByText("Now", { exact: true })).toBeVisible();
  const suggestion = page.locator("button[aria-label*=', to ']").first();
  await expect(suggestion).toBeVisible();

  await suggestion.click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(page.getByText("kcal", { exact: false }).first()).toBeVisible();

  // Undo puts the diary back exactly as it was.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Remaining")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove", exact: true })).toHaveCount(0);

  // Calories without a food.
  await page.getByRole("button", { name: "+ Add food" }).click();
  await page.getByRole("tab", { name: "Quick calories" }).click();
  await page.getByLabel("Calories", { exact: true }).fill("650");
  await page.getByLabel("What was it? (optional)").fill("Office lunch");
  await page.getByRole("button", { name: "Add calories" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Office lunch")).toBeVisible();
  await expect(page.getByText("Calories only")).toBeVisible();

  // It counts toward the day, and survives a reload.
  await page.reload();
  await expect(page.getByText("Office lunch")).toBeVisible();
});
