import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

/** One universe for each kind of story that the page tells, as links */
const link = (matter: number, lambda: number) => `/?matter=${matter}&lambda=${lambda}&radiation=0.0000922&hubble=67.36`;
const UNIVERSES = {
  "Planck’s model": "/",
  "no dark energy": link(0.3, 0),
  "much matter": link(2, 0),
  "negative dark energy": link(0.3, -0.5),
  "no Big Bang": link(0.3, 2),
  "on the border": link(1, 0),
  "nothing but Λ": "/?matter=0&lambda=1&radiation=0&hubble=70",
  "nothing at all": "/?matter=0&lambda=0&radiation=0&hubble=70",
  "an end far away": "/?matter=0.3&lambda=-0.0000001&radiation=0.0001&hubble=50",
};
/** What the page shows as proved about them besides the fate. It comes in files of its own, after the page. */
const AGE = "the bounds of the age";
const TURNAROUND = "the size at which it turns back";
const PROVED: { readonly [name in keyof typeof UNIVERSES]?: readonly string[] } = {
  "Planck’s model": [AGE], "no dark energy": [AGE], "much matter": [AGE, TURNAROUND], "negative dark energy": [AGE, TURNAROUND],
  "on the border": [AGE],
};
const verdict = (page: Page) => page.locator("[data-fate]");
const badge = (page: Page, of: string) => page.getByRole("button", { name: new RegExp(`about ${of}$`) });

/** Opens the page and waits until all of it is there */
async function open(page: Page, name: keyof typeof UNIVERSES) {
  await page.goto(UNIVERSES[name]);
  await expect(page.locator(".letters")).toBeVisible();
  for (const of of PROVED[name] ?? []) await expect(badge(page, of)).toContainText("Proved");
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const name of Object.keys(UNIVERSES) as (keyof typeof UNIVERSES)[]) {
  test(`${name}: each number and each verdict says where it comes from`, async ({ page }) => {
    await open(page, name);
    const unlabelled = await page.locator("main").evaluate((main) => {
      const found: string[] = [];
      const texts = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const [text, parent] = [texts.currentNode.textContent ?? "", texts.currentNode.parentElement];
        // The names of the starting points have numbers too, and each heading stands above its own claims.
        const isResult = /\d|expands forever|turns back|too close to call/.test(text);
        if (isResult && !parent?.closest("[data-claim], .starts, h2")) found.push(text);
      }
      return found;
    });
    expect(unlabelled).toEqual([]);

    const words = { proved: "Proved", tested: "Tested", assumption: "Assumption", undecided: "Undecided" };
    const claims = await page.locator("[data-claim]").all();
    expect(claims.length).toBeGreaterThan(5);
    for (const claim of claims) {
      const badge = claim.locator(".badge");
      await expect(badge).toHaveCount(1);
      await expect(badge).toBeVisible();
      await expect(badge).toContainText(words[(await claim.getAttribute("data-claim")) as keyof typeof words]);
      await expect(badge).toContainText(`Tier ${await claim.getAttribute("data-tier")}`);
    }
  });

  test(`${name}: fits a screen 320 pixels wide`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    const outside = await page.locator("body *:not(.visually-hidden, .visually-hidden *, svg *)").evaluateAll((all) =>
      all.filter((element) => element.getBoundingClientRect().right > 321).map((element) => element.outerHTML.slice(0, 100)));
    expect(outside).toEqual([]);
  });
}

test("without the files of the bounds, the page shows what it calculates itself", async ({ page }) => {
  await page.route(/-map-.*\.js$/, (route) => route.abort());
  await page.goto(UNIVERSES["much matter"]);
  await expect(badge(page, "the age")).toContainText("Tested");
  await badge(page, "the age").click();
  await expect(page.getByRole("dialog")).toContainText("hasn’t arrived here");
  await page.keyboard.press("Escape");
  await expect(badge(page, TURNAROUND)).toHaveCount(0);
  await badge(page, "the reason").click();
  await expect(page.getByRole("dialog")).toContainText("hasn’t arrived here");
});

test("every badge explains itself, by keyboard as well", async ({ page }) => {
  await open(page, "much matter");
  for (const badge of await page.locator(".badge").all()) {
    await badge.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Tier A is established physics");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(badge).toBeFocused();
  }
});

test("the keyboard alone is enough to change the universe", async ({ page }) => {
  await page.goto("/");
  await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
  const dark = page.getByRole("slider", { name: "Dark energy (Λ)" });
  await dark.focus();
  await page.keyboard.press("End");
  await expect(dark).toHaveAttribute("aria-valuetext", "2.995 of the critical density");
  await page.keyboard.press("Home");
  await expect(dark).toHaveAttribute("aria-valuetext", "−1 of the critical density");
  await expect(verdict(page)).toHaveAttribute("data-fate", "turns_back");
  await expect(page.getByRole("status").filter({ hasText: "A universe with" })).toHaveText(
    "A universe with 0.3153 matter and −1 dark energy turns back.");

  const matter = page.getByRole("slider", { name: "Matter" });
  await matter.focus();
  await page.keyboard.press("ArrowRight");
  await expect(matter).toHaveAttribute("aria-valuetext", "0.32 of the critical density");

  const start = page.getByRole("button", { name: "Planck 2018", exact: true });
  await start.focus();
  await page.keyboard.press("Space");
  await expect(start).toHaveAttribute("aria-pressed", "true");
  await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
});

test("Tab reaches every control once, in the order of the page", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari leaves out links and buttons unless its settings say otherwise.");
  await page.goto("/");
  const count = await page.locator("a, button, input, summary").count();
  const seen: string[] = [];
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => {
      const all = [...document.querySelectorAll("a, button, input, summary")];
      return String(all.indexOf(document.activeElement ?? document.body));
    }));
  }
  expect(seen).toEqual(Array.from({ length: count }, (_, i) => String(i)));
});

test("a drag on the map moves both sliders", async ({ page }) => {
  await page.goto("/");
  const box = await page.locator(".map").boundingBox();
  if (!box) throw new Error("there is no map");
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  // The middle of the map, to the pixel: matter goes from 0 to 3, and Λ from -1 to 3.
  await expect.poll(() => page.getByRole("slider", { name: "Matter" }).inputValue().then(Number)).toBeCloseTo(15_000_000, -6);
  await expect.poll(() => page.getByRole("slider", { name: "Dark energy (Λ)" }).inputValue().then(Number)).toBeCloseTo(10_000_000, -6);
});

test("a link shows the same page to somebody else", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("slider", { name: "Matter" }).fill("20000000");
  await page.getByRole("slider", { name: "Hubble constant" }).fill("7300");
  await expect(page).toHaveURL(/\?matter=2&lambda=0\.6846078&radiation=0\.0000922&hubble=73$/);
  const other = await browser.newPage({ reducedMotion: "reduce" });
  await other.goto(page.url());
  await expect(other.locator(".letters")).toBeVisible();
  for (const one of [page, other]) await expect(badge(one, AGE)).toBeVisible();
  expect(await other.locator("main").innerText()).toBe(await page.locator("main").innerText());
  await other.close();
});

test("a wrong link says so, and stays in the address bar", async ({ page }) => {
  await page.goto(link(9, 0));
  await expect(page.getByRole("alert")).toContainText("isn’t on the map");
  await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
  await page.waitForTimeout(500);
  expect(page.url()).toContain("matter=9");
  await page.getByRole("button", { name: "Six times the matter" }).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).toHaveURL(/matter=2&/);
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const name of ["Planck’s model", "much matter", "no Big Bang", "on the border"] as const) {
    test(`the accessibility scan finds nothing: ${name}, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await open(page, name);
      await page.locator("summary").click();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      await page.locator(".badge").first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
    });
  }
}

test("the page asks nobody else for anything, and reports no error", async ({ page }) => {
  const [asked, errors]: [string[], string[]] = [[], []];
  page.on("request", (request) => asked.push(new URL(request.url()).host));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "No Big Bang" }).click();
  await expect(verdict(page).locator(".shrinks").first()).toBeVisible();
  await page.locator(".badge").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect([...new Set(asked)]).toEqual([new URL(page.url()).host]);
  expect(errors).toEqual([]);
});

test("the licences of the fonts and of React come with the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "licences of their own" }).click();
  for (const part of ["anybody", "atkinson-hyperlegible-next", "atkinson-hyperlegible-mono", "SIL Open Font License", "react-dom", "MIT License"]) {
    await expect(page.locator("body")).toContainText(part);
  }
});
