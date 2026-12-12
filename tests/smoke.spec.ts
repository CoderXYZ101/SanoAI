/**
 * Smoke tests against the Firebase emulators (see playwright.config.ts): register, load the demo records, open each module,
 * open a doctor link signed out, and hit a Free plan limit. Only synthetic data; requests that leave this computer are blocked.
 * Headings are deliberately not matched word for word, so copy edits do not break these tests.
 */
import { expect, test, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";

const AUTH_EMULATOR = "http://127.0.0.1:9099";
const PROJECT = "demo-sanoai";
const BASE_URL = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";

// a fresh throwaway account on the local emulator for every run
const run = Date.now().toString(36);
const account = { name: "Smoke Tester", email: `smoke-${run}@example.test`, password: `Smoke-${run}-Pass9` };

const MODULES = ["/dashboard", "/assistant", "/records", "/timeline", "/doctors", "/pharmacy", "/blind-spots", "/deficiency", "/cross-specialty", "/simulator", "/brief", "/diary", "/uncertainty", "/pricing", "/settings"];

test.describe.configure({ mode: "serial" });

let context: BrowserContext;
let page: Page;
let shareUrl = "";
const pageErrors: string[] = [];

async function localContext(browser: Browser) {
  const c = await browser.newContext({ baseURL: BASE_URL });
  await c.route(
    (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
    (route) => route.abort(),
  );
  c.on("page", (p) => p.on("pageerror", (e) => pageErrors.push(`${new URL(p.url()).pathname}: ${e.message}`)));
  return c;
}

/** The link the emulator would have emailed. */
async function verificationLink(request: APIRequestContext, email: string) {
  let link = "";
  await expect
    .poll(async () => {
      const res = await request.get(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT}/oobCodes`);
      const { oobCodes = [] } = (await res.json()) as { oobCodes?: { email: string; requestType: string; oobLink: string }[] };
      link = oobCodes.find((c) => c.email === email && c.requestType === "VERIFY_EMAIL")?.oobLink ?? "";
      return link;
    })
    .not.toBe("");
  return link;
}

async function createLink(label: string) {
  await page.goto("/doctors");
  await page.locator("#sl-label").fill(label);
  await page.getByRole("checkbox", { name: /I consent/ }).check();
  await page.getByRole("button", { name: "Create secure link" }).click();
}

test.beforeAll(async ({ browser }) => {
  context = await localContext(browser);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  page = await context.newPage();
});

test.afterAll(async () => {
  await context?.close();
});

test.afterEach(() => {
  expect(pageErrors.splice(0), "uncaught errors in the page").toEqual([]);
});

test("register and verify the email address", async ({ request }) => {
  await page.goto("/register");
  await page.locator("#name").fill(account.name);
  await page.locator("#email").fill(account.email);
  await page.locator("#password").fill(account.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();

  const res = await request.get(await verificationLink(request, account.email));
  expect(res.ok()).toBeTruthy();
  await page.getByRole("button", { name: /verified/i }).click();
  await expect(page.getByRole("button", { name: "Try with a sample patient" })).toBeVisible();
});

test("load the demo records", async () => {
  await page.getByRole("button", { name: "Try with a sample patient" }).click();
  await expect(page.getByText("Reports read")).toBeVisible();
  await page.goto("/records");
  await expect(page.getByText("5 stored")).toBeVisible();
});

test("open every module", async () => {
  test.setTimeout(300_000);
  for (const path of MODULES) {
    await test.step(path, async () => {
      await page.goto(path);
      await expect.soft(page.locator("main h1").first(), `${path} heading`).toBeVisible();
      await expect.soft(page.locator('main [role="status"]'), `${path} finished loading`).toHaveCount(0);
      await expect.soft(page.getByText("Something didn't work"), `${path} error box`).toHaveCount(0);
    });
  }
});

test("a doctor link opens without signing in", async ({ browser }) => {
  await createLink("Smoke test link");
  await page.getByRole("button", { name: "Copy link" }).click();
  shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toContain("/share?id=");

  const visitor = await localContext(browser);
  try {
    const view = await visitor.newPage();
    await view.goto(shareUrl);
    await expect(view.getByRole("heading", { name: "Smoke test link" })).toBeVisible();
    await expect(view.getByText("Shared with patient consent")).toBeVisible();
  } finally {
    await visitor.close();
  }
});

test("the Free plan allows only one doctor link", async () => {
  await createLink("Second link");
  await expect(page.getByText(/plan includes up to 1 secure doctor link/i)).toBeVisible();
  await expect(page.getByRole("link", { name: "See plans" })).toBeVisible();
});
