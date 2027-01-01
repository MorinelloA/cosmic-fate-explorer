import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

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
const time = (page: Page) => page.getByRole("slider", { name: "Time" });

/** Opens the page and waits until all of it is there */
async function open(page: Page, name: keyof typeof UNIVERSES) {
  await page.goto(UNIVERSES[name]);
  await expect(page.locator(".letters")).toBeVisible();
  for (const of of PROVED[name] ?? []) await expect(badge(page, of)).toContainText("Proved");
}

/** Looks at a universe today, at the first moment of its slider and at the last */
async function atThreeMoments(page: Page, look: () => Promise<void>) {
  await look();
  for (const [key, end] of [["Home", "min"], ["End", "max"]] as const) {
    await time(page).press(key);
    await expect.poll(() => time(page).evaluate((input: HTMLInputElement, there) => input.value === input[there], end)).toBe(true);
    await look();
  }
}

/** Where an element is on the screen, once all of it is there */
async function boxOf(element: Locator) {
  await element.scrollIntoViewIfNeeded();
  const box = await element.boundingBox();
  if (!box) throw new Error("this element isn't on the screen");
  return { ...box, middle: { x: box.x + box.width / 2, y: box.y + box.height / 2 } };
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

for (const name of Object.keys(UNIVERSES) as (keyof typeof UNIVERSES)[]) {
  test(`${name}: each number and each verdict says where it comes from`, async ({ page }) => {
    await open(page, name);
    await atThreeMoments(page, async () => {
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
      await expect(page.locator(".moment dd")).toHaveCount(6);
      await expect(page.locator(".moment")).not.toContainText(/NaN|∞|undefined/);
    });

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
    await atThreeMoments(page, async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const outside = await page.locator("body *:not(.visually-hidden, .visually-hidden *, svg *)").evaluateAll((all) =>
        all.filter((element) => element.getBoundingClientRect().right > 321).map((element) => element.outerHTML.slice(0, 100)));
      expect(outside).toEqual([]);
    });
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

test("the keyboard alone is enough to go through the time, and to come back to today", async ({ page }) => {
  await open(page, "much matter");
  const [slider, today, words] = [time(page), page.getByRole("button", { name: "Today" }), page.locator(".moment > p").first()];
  await expect(slider).toHaveAttribute("aria-valuetext", "today, 1 times today’s size");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  // A hundredth of a Hubble time
  await expect(slider).toHaveAttribute("aria-valuetext", "in 145 million years, 1.01 times today’s size");
  await page.keyboard.press("End");
  await expect(slider).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years, 0\.\d+ times today’s size$/);
  await expect(words).toHaveText(/ after the Big Bang, and .+ before the Big Crunch\. This model universe shrinks faster and faster\.$/);
  await page.keyboard.press("Home");
  await expect(slider).toHaveAttribute("aria-valuetext", /^[78]\.\d+ billion years ago, 0\.\d+ times today’s size$/);
  await expect(words).toHaveText(/ This model universe grows, but more and more slowly\.$/);

  await today.focus();
  await page.keyboard.press("Space");
  await expect(today).toHaveAttribute("aria-pressed", "true");
  await expect(today).toBeFocused();
  await expect(slider).toHaveAttribute("aria-valuetext", /^today/);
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

/** How far the middle of the marker is from the curve, in pixels */
const offTheCurve = (page: Page) => page.locator(".chart svg").evaluate((chart) => {
  const ring = chart.querySelector<SVGCircleElement>(".ring");
  if (!ring) throw new Error("there is no marker");
  const [x, y] = [ring.cx.baseVal.value, ring.cy.baseVal.value];
  return Math.min(...[...chart.querySelectorAll<SVGPathElement>(".curve")].flatMap((curve) => Array.from({ length: 2001 }, (_, i) => {
    const point = curve.getPointAtLength((i / 2000) * curve.getTotalLength());
    return Math.hypot(point.x - x, point.y - y);
  })));
});

/** Uses a mouse or a finger on the curve and on the slider below it. The marker and the thumb always end up where that was. */
async function useCurveAndSlider(page: Page, press: (x: number, y: number) => Promise<void>) {
  await open(page, "much matter");
  const slider = time(page);
  await slider.scrollIntoViewIfNeeded();
  const [chart, track] = [await boxOf(page.locator(".chart")), await boxOf(slider)];
  const marker = async () => (await boxOf(page.locator(".ring"))).middle.x;
  const thumb = async () => {
    const [value, first, last] = await slider.evaluate((input: HTMLInputElement) => [input.value, input.min, input.max].map(Number));
    if (value === undefined || first === undefined || last === undefined) throw new Error("the slider has no numbers");
    // The thumb is 20 pixels wide, and it never leaves the slider.
    return track.x + 10 + ((value - first) / (last - first)) * (track.width - 20);
  };
  for (const part of [0.2, 0.5, 0.95]) {
    for (const y of [chart.middle.y, track.middle.y]) {
      // One time from the left and one from the right, so that both have to move
      const x = chart.x + (y === track.middle.y ? part : 1 - part) * chart.width;
      await press(x, y);
      // A step of the slider is about one pixel wide here, and the slider ends one or two steps before the chart does.
      await expect.poll(async () => Math.abs((await marker()) - x)).toBeLessThan(4);
      expect(Math.abs((await thumb()) - x)).toBeLessThan(4);
      expect(await offTheCurve(page)).toBeLessThan(1);
    }
  }
}

test("a click on the curve or on the slider below it moves both", ({ page }) =>
  useCurveAndSlider(page, (x, y) => page.mouse.click(x, y)));

test("the slider for the time follows the mouse", async ({ page }) => {
  await open(page, "much matter");
  const [chart, track] = [await boxOf(page.locator(".chart")), await boxOf(time(page))];
  // From today to the very end
  await page.mouse.move((await boxOf(page.locator(".today"))).middle.x, track.middle.y);
  await page.mouse.down();
  await page.mouse.move(chart.middle.x, track.middle.y, { steps: 5 });
  await expect.poll(async () => Math.abs((await boxOf(page.locator(".ring"))).middle.x - chart.middle.x)).toBeLessThan(4);
  await page.mouse.move(chart.x + chart.width + 50, track.middle.y, { steps: 5 });
  await page.mouse.up();
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
});

test.describe("on a screen that one touches", () => {
  test.use({ hasTouch: true });
  test("a tap on the curve or on the slider below it moves both", ({ page }) =>
    useCurveAndSlider(page, (x, y) => page.touchscreen.tap(x, y)));
});

test("another universe shows the same moment, or the nearest one that it has", async ({ page }) => {
  await page.goto("/");
  await time(page).fill("1000");
  const start = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await start("Six times the matter");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 14\.5 billion years/);
  await time(page).press("End");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
  await start("Planck 2018");
  // Its chart ends after 1.5 Hubble times, but the page remembers what the visitor chose.
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 21\.8 billion years/);
  await expect(page).toHaveURL(/&moment=5\.\d+$/);
  await start("Six times the matter");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
});

test("a link shows the same page to somebody else", async ({ page, browser }) => {
  await page.goto("/");
  await page.getByRole("slider", { name: "Matter" }).fill("20000000");
  await page.getByRole("slider", { name: "Hubble constant" }).fill("7300");
  await expect(page).toHaveURL(/\?matter=2&lambda=0\.6846078&radiation=0\.0000922&hubble=73$/);
  await time(page).fill("-350");
  await expect(page).toHaveURL(/&hubble=73&moment=-0\.35$/);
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

test("a link with a wrong time says so too, until one chooses another", async ({ page }) => {
  await page.goto(`${link(2, 0)}&moment=soon`);
  await expect(page.getByRole("alert")).toContainText("a time that can’t be right");
  await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
  await time(page).press("ArrowLeft");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page).toHaveURL(/\?matter=0\.3153&.*&moment=-0\.\d+$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const [name, key] of [["Planck’s model", ""], ["much matter", "End"], ["no Big Bang", "Home"], ["on the border", "End"]] as const) {
    test(`the accessibility scan finds nothing: ${name}, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await open(page, name);
      if (key) await time(page).press(key);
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
