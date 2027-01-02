import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";

const link = (matter: number, lambda: number, hubble = 67.36) => `/?matter=${matter}&lambda=${lambda}&radiation=0.0000922&hubble=${hubble}`;
/** What a link has besides, if it isn't Planck's model that the page compares the first universe with */
const beside = (...other: Parameters<typeof link>) => link(...other).replace("/?", "&").replaceAll(/(\w+)=/g, "other-$1=");
/** One universe for each kind of story that the page tells, as links */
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
  "a younger one beside it, which ends earlier": link(0.3, -0.5, 55) + beside(2, 0, 100),
  "one on the border beside it": link(2, 0) + beside(1, 0),
};
/** What the page shows as proved about them besides the fate. It comes in files of its own, after the page. */
const AGE = "the bounds of the age";
const TURNAROUND = "the size at which it turns back";
const PROVED: { readonly [name in keyof typeof UNIVERSES]?: readonly string[] } = {
  "Planck’s model": [AGE], "no dark energy": [AGE], "much matter": [AGE, TURNAROUND], "negative dark energy": [AGE, TURNAROUND],
  "on the border": [AGE], "a younger one beside it, which ends earlier": [AGE, TURNAROUND], "one on the border beside it": [AGE, TURNAROUND],
};
const verdict = (page: Page) => page.locator("[data-fate]");
const badge = (page: Page, of: string) => page.getByRole("button", { name: new RegExp(`about ${of}$`) });
const time = (page: Page) => page.getByRole("slider", { name: "Time" });
/** The three ways to choose the universe of the grey curves */
const list = (page: Page) => page.getByRole("combobox", { name: "Compare with" });
const keep = (page: Page) => page.getByRole("button", { name: "Keep the current universe" });
const swap = (page: Page) => page.getByRole("button", { name: "Swap the two" });
/** The window with the result as text, and what is in it */
const asText = (page: Page) => page.getByRole("button", { name: "Show the result as text" });
const text = (page: Page) => page.getByRole("dialog", { name: "This result as text" }).getByRole("textbox", { name: "The text" });
const copyText = (page: Page) => page.getByRole("button", { name: "Copy the text" });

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

/** What the browser has copied. The page has no field that one can write into, so it gets one for that. */
async function pasted(page: Page): Promise<string> {
  await page.evaluate(() => {
    document.getElementById("pasted")?.remove();
    document.body.append(Object.assign(document.createElement("textarea"), { id: "pasted" }));
  });
  await page.locator("#pasted").focus();
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.locator("#pasted")).not.toHaveValue("");
  return page.locator("#pasted").inputValue();
}

test.beforeEach(async ({ page, context, browserName }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // Without a window, Chromium doesn't take a click as the permission to copy something.
  if (browserName === "chromium") await context.grantPermissions(["clipboard-write"]);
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
          // The names of some universes have numbers too, and each heading stands above its own claims.
          const isResult = /\d|expands forever|turns back|too close to call/.test(text);
          if (isResult && !parent?.closest("[data-claim], .starts, option, h2")) found.push(text);
        }
        return found;
      });
      expect(unlabelled).toEqual([]);
      await expect(page.locator(".moment dd")).toHaveCount(6);
      for (const part of [".moment", ".compare"]) await expect(page.locator(part)).not.toContainText(/NaN|∞|undefined/);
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

  test(`${name}: fits a screen 320 pixels wide, with the table and the tips of the charts`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, name);
    await page.locator("summary").click();
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      const outside = await page.locator("body *:not(.visually-hidden, .visually-hidden *, svg *)").evaluateAll((all) =>
        all.filter((element) => element.getBoundingClientRect().right > 321 || element.getBoundingClientRect().left < -1)
          .map((element) => element.outerHTML.slice(0, 100)));
      expect(outside).toEqual([]);
    };
    await atThreeMoments(page, fits);
    for (const chart of ["size", "rate"]) {
      const { x, width, middle } = await boxOf(page.locator(`.chart.${chart}`));
      for (const end of [x + 1, x + width - 1]) {
        await page.mouse.move(end, middle.y);
        await expect(page.locator(`.chart.${chart} > .tip`)).toContainText("km/s per megaparsec");
        await expect(page.locator(".tip")).toHaveCount(1);
        // The line through that time is in both charts.
        const places = await page.locator(".cross").evaluateAll((lines) => lines.map((line) => {
          const { left, right } = line.getBoundingClientRect();
          return (left + right) / 2;
        }));
        expect(places).toEqual([expect.closeTo(end, 1), places[0]]);
        await fits();
      }
    }
  });
}

test("both curves fit into one window with the slider below them, and into a wide one with the numbers too", async ({ page }) => {
  for (const [width, height, last] of [[1280, 800, ".moment dl"], [390, 844, ".time"]] as const) {
    await page.setViewportSize({ width, height });
    for (const name of ["Planck’s model", "much matter", "no Big Bang", "on the border"] as const) {
      await open(page, name);
      const [top, bottom] = [await page.locator(".chart.size").boundingBox(), await page.locator(last).boundingBox()];
      if (!top || !bottom) throw new Error("there are no curves");
      expect(bottom.y + bottom.height - top.y).toBeLessThan(height);
    }
  }
});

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
    await expect(dialog.locator("p").first()).toHaveText(/^“(Proved|Tested|Assumption|Undecided)” means /);
    await expect(dialog).toContainText("Tier A is established physics");
    if ((await badge.innerText()).startsWith("Proved")) {
      await expect(dialog).toContainText("AnTT, has accepted it, under the assumptions in what you have to trust. A proof is about the model.");
      await expect(dialog.getByRole("link", { name: "what you have to trust" })).toHaveAttribute("href", /\/TRUST\.md$/);
    }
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
  // In both charts, today has a dot of its own, and now it is in the middle of the marker.
  for (const chart of ["size", "rate"]) {
    const [dot, ring] = [await boxOf(page.locator(`.chart.${chart} .today`)), await boxOf(page.locator(`.chart.${chart} .ring`))];
    expect(Math.hypot(dot.middle.x - ring.middle.x, dot.middle.y - ring.middle.y)).toBeLessThan(0.5);
  }
});

test("Tab reaches every control once, in the order of the page", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari leaves out links and buttons unless its settings say otherwise.");
  await page.goto("/");
  const count = await page.locator("a, button, input, select, summary").count();
  const seen: string[] = [];
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => {
      const all = [...document.querySelectorAll("a, button, input, select, summary")];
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

/** How far the middle of a marker is from its curve, in pixels. Where the curve has left the chart, an arrow shows to which side. */
const offTheCurve = (chart: Locator) => chart.locator("svg").evaluate((chart) => {
  const ring = chart.querySelector<SVGCircleElement>("circle.ring");
  if (!ring) {
    const arrow = chart.querySelector("path.ring")?.getAttribute("d");
    // It begins at one end and goes on to its tip.
    return arrow?.includes("l8-9") ? "up" : arrow?.includes("l8 9") ? "down" : "nowhere";
  }
  const [x, y] = [ring.cx.baseVal.value, ring.cy.baseVal.value];
  return Math.min(...[...chart.querySelectorAll<SVGPathElement>(".curve")].flatMap((curve) => Array.from({ length: 2001 }, (_, i) => {
    const point = curve.getPointAtLength((i / 2000) * curve.getTotalLength());
    return Math.hypot(point.x - x, point.y - y);
  })));
});

/** Uses a mouse or a finger on both curves and on the slider below them. Both markers and the thumb always end up where that was. */
async function useCurvesAndSlider(page: Page, press: (x: number, y: number) => Promise<void>) {
  await open(page, "much matter");
  const [slider, size, rate] = [time(page), page.locator(".chart.size"), page.locator(".chart.rate")];
  await slider.scrollIntoViewIfNeeded();
  const [chart, flat, track] = [await boxOf(size), await boxOf(rate), await boxOf(slider)];
  expect([flat.x, flat.width]).toEqual([chart.x, chart.width]);
  const marker = async (chart: Locator) => (await boxOf(chart.locator(".ring"))).middle.x;
  const thumb = async () => {
    const [value, first, last] = await slider.evaluate((input: HTMLInputElement) => [input.value, input.min, input.max].map(Number));
    if (value === undefined || first === undefined || last === undefined) throw new Error("the slider has no numbers");
    // The thumb is 20 pixels wide, and it never leaves the slider.
    return track.x + 10 + ((value - first) / (last - first)) * (track.width - 20);
  };
  for (const part of [0.2, 0.45, 0.95]) {
    for (const { middle: { y } } of [chart, flat, track]) {
      // From the left and from the right in turn, so that all three have to move
      const x = chart.x + (y === flat.middle.y ? 1 - part : part) * chart.width;
      await press(x, y);
      // A step of the slider is about one pixel wide here, and the slider ends one or two steps before the chart does.
      await expect.poll(async () => Math.abs((await marker(size)) - x)).toBeLessThan(4);
      expect(Math.abs((await marker(rate)) - (await marker(size)))).toBeLessThan(0.5);
      expect(Math.abs((await thumb()) - x)).toBeLessThan(4);
      expect(await offTheCurve(size)).toBeLessThan(1);
      // Near the Big Bang and the Big Crunch, the rate is too high or too low for the chart.
      if (part === 0.95) expect(await offTheCurve(rate)).toBe(y === flat.middle.y ? "up" : "down");
      else expect(await offTheCurve(rate)).toBeLessThan(1);
    }
  }
}

test("a click on a curve or on the slider below them moves all three", ({ page }) =>
  useCurvesAndSlider(page, (x, y) => page.mouse.click(x, y)));

test("the slider for the time follows the mouse", async ({ page }) => {
  await open(page, "much matter");
  const size = page.locator(".chart.size");
  const [chart, track] = [await boxOf(size), await boxOf(time(page))];
  // From today to the very end
  await page.mouse.move((await boxOf(size.locator(".today"))).middle.x, track.middle.y);
  await page.mouse.down();
  await page.mouse.move(chart.middle.x, track.middle.y, { steps: 5 });
  await expect.poll(async () => Math.abs((await boxOf(size.locator(".ring"))).middle.x - chart.middle.x)).toBeLessThan(4);
  await page.mouse.move(chart.x + chart.width + 50, track.middle.y, { steps: 5 });
  await page.mouse.up();
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
});

test.describe("on a screen that one touches", () => {
  test.use({ hasTouch: true });
  test("a tap on a curve or on the slider below them moves all three", ({ page }) =>
    useCurvesAndSlider(page, (x, y) => page.touchscreen.tap(x, y)));

  test("a tap copies the result as text", async ({ page }) => {
    await open(page, "no dark energy");
    await asText(page).tap();
    const shown = await text(page).inputValue();
    await copyText(page).tap();
    await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Copied");
    await page.getByRole("button", { name: "Close" }).tap();
    expect(await pasted(page)).toBe(shown);
  });

  test("a tap keeps a universe, or swaps the two", async ({ page }) => {
    await open(page, "much matter");
    await keep(page).tap();
    await page.getByRole("button", { name: "No dark energy" }).tap();
    await swap(page).tap();
    await expect(page.locator(".subject")).toHaveText("A universe with 2 matter and 0 dark energy");
    await expect(list(page)).toHaveValue("No dark energy");
  });
});

test.describe("two universes side by side", () => {
  test("come from the list, from the one that one keeps, and from a swap, by keyboard as well", async ({ page }) => {
    await page.goto("/");
    await expect(list(page)).toHaveValue("Planck 2018");
    await expect(keep(page)).toHaveAttribute("aria-pressed", "true");
    // Nothing can be compared with itself.
    await expect(page.locator(".chart .other")).toHaveCount(0);
    await expect(swap(page)).toHaveCount(0);

    await list(page).focus();
    for (const name of ["Planck 2018 and galaxies", "No dark energy"]) {
      await page.keyboard.press("ArrowDown");
      await expect(list(page)).toHaveValue(name);
    }
    const fate = page.locator(".compare .claim").first();
    await expect(fate).toContainText("A universe with 0.3 matter and 0 dark energy expands forever.");
    await expect(page.locator(".chart .other")).toHaveCount(2);
    await expect(page.locator(".over-time > p").first()).toContainText("next to “No dark energy”.");
    await expect(page.getByRole("img", { name: /^A curve .* a grey one of “No dark energy”\. / })).toHaveCount(2);

    await page.getByRole("button", { name: "Dark energy that pulls" }).click();
    await expect(keep(page)).toHaveAttribute("aria-pressed", "false");
    await keep(page).focus();
    await page.keyboard.press("Enter");
    await expect(keep(page)).toHaveAttribute("aria-pressed", "true");
    await expect(list(page)).toHaveValue("Dark energy that pulls");
    await expect(page.locator(".chart .other")).toHaveCount(0);

    await page.getByRole("slider", { name: "Matter" }).fill("20000000");
    await page.getByRole("slider", { name: "Dark energy (Λ)" }).fill("20000000");
    await expect(fate).toContainText("A universe with 0.3 matter and −0.5 dark energy turns back.");
    await expect(page.locator(".subject")).toHaveText("A universe with 2 matter and 2 dark energy");
    await swap(page).focus();
    await page.keyboard.press("Space");
    await expect(page.locator(".subject")).toHaveText("A universe with 0.3 matter and −0.5 dark energy");
    await expect(fate).toContainText("A universe with 2 matter and 2 dark energy expands forever.");
    await expect(swap(page)).toBeFocused();
    await expect(list(page)).toHaveValue("");
    await expect(page.getByRole("status").filter({ hasText: "A universe with" })).toHaveText(
      "A universe with 0.3 matter and −0.5 dark energy turns back.");
  });

  test("are the same again after two swaps, and the moment too", async ({ page }) => {
    await page.goto(`${link(2, 0, 73)}&moment=1.234${beside(0.3, -0.5, 61.3)}`);
    await expect(page.locator(".letters")).toBeVisible();
    await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 16\.5 billion years/);
    // What is proved comes later than the rest. Without it, the text would change by itself.
    for (const of of [AGE, TURNAROUND]) await expect(badge(page, of)).toContainText("Proved");
    const [address, text] = [page.url(), await page.locator("main").innerText()];
    await swap(page).click();
    await expect(page).toHaveURL(/\?matter=0\.3&lambda=-0\.5&radiation=0\.0000922&hubble=61\.3&moment=1\.036&other-matter=2&/);
    await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 16\.5 billion years/);
    await swap(page).click();
    await expect(page).toHaveURL(address);
    await swap(page).dblclick();
    await page.waitForTimeout(500);
    expect(page.url()).toBe(address);
    expect(await page.locator("main").innerText()).toBe(text);
  });

  test("show after a swap what the page said about the grey one, even if the visitor chose a later moment before", async ({ page }) => {
    // The first one shows 1.5 Hubble times after today, and the second one 5.7.
    await page.goto(`${link(0.3, 0)}&moment=5${beside(2, 0)}`);
    await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 21\.8 billion years/);
    const numbers = await page.locator(".compare dd").allInnerTexts();
    await swap(page).click();
    await expect(page.locator(".subject")).toHaveText("A universe with 2 matter and 0 dark energy");
    await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 21\.8 billion years/);
    expect((await page.locator(".moment dd").allInnerTexts()).slice(0, 2)).toEqual(numbers);
  });

  test("are those at the end of the way, if somebody clicks while the marker moves there", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.clock.install({ time: 0 });
    await page.goto("/");
    await expect(page.locator(".letters")).toBeVisible();
    // From here on, time only goes on when the test says so. The marker takes 700 milliseconds, and there is a picture every 16.
    await page.clock.pauseAt(600_000);
    const matter = async () => Number(await page.getByRole("slider", { name: "Matter" }).inputValue()) / 1e7;
    const halfWay = async (name: string) => {
      await page.getByRole("button", { name, exact: true }).click();
      await page.clock.runFor(22 * 16);
      await expect.poll(matter).toBeCloseTo(1.15, 1);
    };
    await halfWay("A lot of matter");
    await keep(page).click();
    await expect(list(page)).toHaveValue("A lot of matter");
    await page.clock.runFor(400);
    await expect.poll(matter).toBe(2);
    await expect(keep(page)).toHaveAttribute("aria-pressed", "true");
    await halfWay("No Big Bang");
    await swap(page).click();
    await expect(list(page)).toHaveValue("No Big Bang");
    await expect(page.locator(".subject")).toHaveText("A universe with 2 matter and 0 dark energy");
    await page.clock.runFor(900);
    await expect(page.locator(".subject")).toHaveText("A universe with 2 matter and 0 dark energy");
  });

  test("have a theorem each, about the tile of their own", async ({ page }) => {
    await page.goto(link(2, 0) + beside(0.3, 2));
    const theorem = async (of: string) => {
      await badge(page, of).click();
      const lines = await page.getByRole("dialog").locator("code").allInnerTexts();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      return lines;
    };
    const both = async () => [await theorem("the verdict"), await theorem("the fate of the grey one")];
    const numbersOf = async (name: string) => {
      await badge(page, "the numbers of the grey one").click();
      await expect(page.getByRole("dialog").getByRole("heading")).toHaveText(`What the grey curves show: ${name}`);
      await page.keyboard.press("Escape");
    };
    const [own, grey] = await both();
    expect(own?.[1]).toMatch(/^box_\d+ : Everywhere TurnsBack /);
    expect(grey?.[1]).toMatch(/^box_\d+ : Everywhere ExpandsForever /);
    await numbersOf("No Big Bang");
    await swap(page).click();
    expect(await both()).toEqual([grey, own]);
    await numbersOf("A lot of matter");
  });

  test("have their own Hubble constants: Planck’s curve begins 13.8 billion years ago, whatever the other one’s is", async ({ page }) => {
    for (const hubble of [50, 67.36, 80]) {
      // This one is older, so the grey curve begins on its chart.
      await page.goto(link(0.05, 0.9, hubble));
      await expect(page.locator(".letters")).toBeVisible();
      const chart = page.locator(".chart.size");
      const { x, middle } = await boxOf(chart);
      const begin = await chart.locator("path.other").evaluate((path: SVGPathElement) => path.getPointAtLength(0).x);
      await page.mouse.move(x + begin, middle.y);
      const ago = async () => Number(/([\d.]+) billion years ago/.exec(await page.locator(".tip").innerText())?.[1]);
      // A pixel is less than a tenth of a billion years.
      await expect.poll(async () => Math.abs(await ago() - 13.795)).toBeLessThan(0.15);
    }
  });

  test("have a dot each at the chosen moment, as high as the numbers say", async ({ page }) => {
    await page.goto(link(2, 0, 100) + beside(0.3, -0.5, 55));
    await expect(page.locator(".letters")).toBeVisible();
    for (const moment of [-50, 800, 2000, 3500]) {
      await time(page).fill(String(moment));
      const numbers = (await page.locator(".compare dd").allInnerTexts()).map((text) => Number.parseFloat(text.replace("−", "-")));
      for (const [i, [chart, today]] of ([["size", 1], ["rate", 100]] as const).entries()) {
        const { grey, ring, unit, off } = await page.locator(`.chart.${chart} svg`).evaluate((svg) => {
          const place = (name: string) => {
            const dot = svg.querySelector<SVGCircleElement>(`circle.${name}`);
            return { x: dot?.cx.baseVal.value ?? NaN, y: dot?.cy.baseVal.value ?? NaN };
          };
          const [grey, zero] = [place("beside"), svg.querySelector<SVGLineElement>(".axis")?.y1.baseVal.value ?? NaN];
          const curve = svg.querySelector<SVGPathElement>("path.other");
          const off = Math.min(...Array.from({ length: 4001 }, (_, i) => {
            const point = curve?.getPointAtLength((i / 4000) * curve.getTotalLength());
            return Math.hypot((point?.x ?? NaN) - grey.x, (point?.y ?? NaN) - grey.y);
          }));
          return { grey: { x: grey.x, y: zero - grey.y }, ring: place("ring"), unit: zero - place("today").y, off };
        });
        // Today's dot is at the size 1, and at the Hubble constant of the chosen universe.
        expect(Math.abs(grey.y - ((numbers[i] ?? NaN) / today) * unit)).toBeLessThan(1);
        expect(Math.abs(grey.x - ring.x)).toBeLessThan(0.01);
        expect(off).toBeLessThan(0.5);
      }
    }
  });

  test("have names that touch nothing, in a wide window and on two phones", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".letters")).toBeVisible();
    let named = 0;
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      // Each universe with a name beside each other one. In the page itself, that is much faster than with a mouse.
      const found = await page.evaluate(async () => {
        const [chart, select] = [document.querySelector(".chart.size"), document.querySelector("select")];
        const buttons = [...document.querySelectorAll<HTMLButtonElement>(".starts button")];
        if (!chart || !select || buttons.length !== 7) throw new Error("the page has changed");
        const drawn = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const found: { pair: string; touched: (string | null)[] }[] = [];
        for (const one of buttons) for (const two of buttons) {
          one.click();
          select.value = two.textContent;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          await drawn();
          const pair = `${one.textContent} and ${two.textContent}`;
          // One name is enough for both charts.
          if (document.querySelector(".chart.rate .other-name")) found.push({ pair, touched: ["the chart below"] });
          const [name, around] = [chart.querySelector(".other-name")?.getBoundingClientRect(), chart.getBoundingClientRect()];
          if (!name) continue;
          // Above the chart are 10 pixels, and below it 30. Where a curve has left the chart, nobody sees it.
          const on = ({ x, y }: DOMPoint) => y >= 10 && y <= around.height - 30 && around.left + x > name.left && around.left + x < name.right
            && around.top + y > name.top + 2 && around.top + y < name.bottom - 2;
          // A universe that never shrinks has an empty curve for that.
          const curves = [...chart.querySelectorAll<SVGPathElement>(".other:not([d='']), .curve:not([d=''])")].filter((curve) =>
            Array.from({ length: 1001 }, (_, i) => curve.getPointAtLength((i / 1000) * curve.getTotalLength())).some(on));
          // Around the letters, a text has some room of its own.
          const texts = [...chart.querySelectorAll("text")].filter((text) => {
            const box = text.getBoundingClientRect();
            return box.left < name.right && name.left < box.right && box.top + 4 < name.bottom - 2 && name.top + 2 < box.bottom - 4;
          });
          const outside = name.left < around.left - 1 || name.right > around.right + 1 || name.top < around.top - 12;
          found.push({ pair, touched: [
            ...curves.map((curve) => curve.getAttribute("class")), ...texts.map((text) => text.textContent), ...(outside ? ["the edge"] : []),
          ] });
        }
        return found;
      });
      expect({ width, found: found.filter(({ touched }) => touched.length > 0) }).toEqual({ width, found: [] });
      named += found.length;
    }
    // There are 126 pairs of different ones. The two with Planck's numbers lie on each other.
    expect(named).toBeGreaterThan(105);
  });
});

test("another universe shows the same moment, or the nearest one that it has", async ({ page }) => {
  await page.goto("/");
  await time(page).fill("1000");
  const start = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await start("A lot of matter");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 14\.5 billion years/);
  await time(page).press("End");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
  await start("Planck 2018");
  // Its chart ends after 1.5 Hubble times, but the page remembers what the visitor chose.
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 21\.8 billion years/);
  await expect(page).toHaveURL(/&moment=5\.\d+$/);
  await start("A lot of matter");
  await expect(time(page)).toHaveAttribute("aria-valuetext", /^in 82\.\d+ billion years/);
});

test("where a curve crosses a line, the tip has the number that stands beside that line", async ({ page }) => {
  // With these Hubble constants, a number that belongs to another one is far off.
  await page.goto(link(2, 0, 100) + beside(0.3, -0.5, 55));
  await expect(page.locator(".letters")).toBeVisible();
  const numberIn = (text: string) => (text === "today’s size" ? 1 : Number.parseFloat(text.replace("Grey: ", "").replace("−", "-")));
  for (const [name, curves, line] of [
    [/^A curve of the size of this universe/, ".curve", "strong:nth-child(1)"], [/^A curve of its expansion rate/, ".curve", "strong:nth-child(2)"],
    [/^A curve of the size of this universe/, ".other", "span:last-child"], [/^A curve of its expansion rate/, ".other", "span:last-child"],
  ] as const) {
    const chart = page.getByRole("img", { name });
    const { x, y } = await boxOf(chart);
    const crossings = await chart.evaluate((svg, curves) => {
      const points = [...svg.querySelectorAll<SVGPathElement>(curves)].flatMap((curve) =>
        Array.from({ length: 4001 }, (_, i) => curve.getPointAtLength((i / 4000) * curve.getTotalLength())));
      const heights = [...svg.querySelectorAll<SVGLineElement>(".grid, .axis")].map((line) => line.y1.baseVal.value);
      const nearest = <T,>(all: T[], distance: (one: T) => number) => all.toSorted((a, b) => distance(a) - distance(b))[0] as T;
      // The times below the first chart belong to no line.
      return [...svg.querySelectorAll("text")].filter((text) => /^[−\d.]+( ×)?$|size/.test(text.textContent)).map((text) => {
        // Digits are 9 pixels high. So this is the middle of the text, and that stands on its line or hangs below it.
        const height = nearest(heights, (one) => Math.abs(one - Number(text.getAttribute("y")) + 4.5));
        return { text: text.textContent, x: nearest(points, (point) => Math.abs(point.y - height)).x, y: height };
      });
    }, curves);
    expect(crossings.length).toBe(3);
    const [first, last] = [crossings[0], crossings.at(-1)];
    if (!first || !last) throw new Error("there are no lines");
    const perPixel = Math.abs((numberIn(last.text) - numberIn(first.text)) / (last.y - first.y));
    for (const crossing of crossings) {
      await page.mouse.move(x + crossing.x, y + crossing.y);
      // A busy browser takes a moment to draw the tip.
      const shown = async () => numberIn(await page.locator(`.tip ${line}`).innerText());
      await expect.poll(async () => Math.abs(await shown() - numberIn(crossing.text)) / perPixel).toBeLessThan(2);
    }
  }
});

test("the arrow for an expansion rate off the chart hides no number", async ({ page }) => {
  // These last so long that even today’s rate is above the chart.
  for (const [width, lambda] of [[1280, -0.01], [1280, -0.005], [320, -0.01], [320, -0.03]] as const) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(link(0.3, lambda));
    await expect(page.locator(".letters")).toBeVisible();
    await atThreeMoments(page, async () => {
      const hidden = await page.locator(".chart.rate svg").evaluate((chart) => {
        const arrow = chart.querySelector<SVGPathElement>("path.ring")?.getBBox();
        if (!arrow) return ["there is no arrow"];
        // Its stroke is 3 pixels wide, and digits are 9 pixels high.
        const [left, right, top, bottom] = [arrow.x - 1.5, arrow.x + arrow.width + 1.5, arrow.y - 1.5, arrow.y + arrow.height + 1.5];
        return [...chart.querySelectorAll("text")].filter((text) => {
          const [{ x, width }, y] = [text.getBBox(), Number(text.getAttribute("y"))];
          return left < x + width && x < right && top < y && y - 9 < bottom;
        }).map((text) => text.textContent);
      });
      expect(hidden).toEqual([]);
    });
  }
});

test("the tip goes away if the next universe doesn’t have that time", async ({ page }) => {
  await open(page, "much matter");
  const chart = page.locator(".chart.size");
  const { x, width, middle } = await boxOf(chart);
  // Not with the mouse itself: when the page scrolls below it, some browsers say that it has moved.
  await chart.dispatchEvent("pointermove", { clientX: x + 0.8 * width, clientY: middle.y });
  await expect(page.locator(".tip")).toContainText("in 64.");
  await page.getByRole("button", { name: "Planck 2018", exact: true }).press("Enter");
  await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
  await expect(page.locator(".tip")).toHaveCount(0);
  await expect(page.locator(".cross")).toHaveCount(0);
});

test("a link shows the same page to somebody else, with both universes", async ({ page, browser }) => {
  const other = await browser.newPage({ reducedMotion: "reduce" });
  const expectTheSame = async () => {
    await other.goto(page.url());
    await expect(other.locator(".letters")).toBeVisible();
    for (const one of [page, other]) await expect(badge(one, AGE)).toBeVisible();
    for (const part of ["main", ".compare"]) expect(await other.locator(part).innerText()).toBe(await page.locator(part).innerText());
    expect(await list(other).inputValue()).toBe(await list(page).inputValue());
    for (const path of [".chart.size .other", ".chart.rate .other"]) {
      expect(await other.locator(path).getAttribute("d")).toBe(await page.locator(path).getAttribute("d"));
    }
  };
  await page.goto("/");
  await page.getByRole("slider", { name: "Matter" }).fill("20000000");
  await page.getByRole("slider", { name: "Hubble constant" }).fill("7300");
  await expect(page).toHaveURL(/\?matter=2&lambda=0\.6846078&radiation=0\.0000922&hubble=73$/);
  await time(page).fill("-350");
  await expect(page).toHaveURL(/&hubble=73&moment=-0\.35$/);
  await expectTheSame();
  await list(page).selectOption("No Big Bang");
  await expect(page).toHaveURL(/&moment=-0\.35&other-matter=0\.3&other-lambda=2&other-radiation=0\.0000922&other-hubble=67\.36$/);
  await expectTheSame();
  // One without a name, and with another Hubble constant
  await keep(page).click();
  await page.getByRole("slider", { name: "Hubble constant" }).fill("6000");
  await page.getByRole("slider", { name: "Dark energy (Λ)" }).fill("-5000000");
  await expect(page).toHaveURL(/lambda=-0\.5&radiation=0\.0000922&hubble=60&moment=-0\.35&other-matter=2&other-lambda=0\.6846078&.*&other-hubble=73$/);
  await expect(list(page)).toHaveValue("");
  await expectTheSame();
  await other.close();
});

test("the button for the link copies the address of the page that one sees", async ({ page, baseURL }) => {
  const path = `${link(2, 0)}&moment=1.5${beside(0.3, -0.5, 73)}`;
  await page.goto(path);
  await page.getByRole("button", { name: "Copy a link to both universes" }).click();
  await expect(page.locator(".share [role=status]")).toHaveText("Copied");
  expect(await pasted(page)).toBe(baseURL + path);
});

test.describe("the result as text", () => {
  test("is about the page that one sees, and can be copied with the mouse and by keyboard", async ({ page, baseURL }) => {
    await open(page, "much matter");
    await time(page).fill("1500");
    const ways = [(button: Locator) => button.click(), async (button: Locator) => {
      await button.focus();
      await page.keyboard.press("Enter");
    }];
    for (const press of ways) {
      await press(asText(page));
      const shown = await text(page).inputValue();
      await expect(text(page)).not.toBeEditable();
      expect(shown).toContain(`\nThe page: ${baseURL}${link(2, 0)}&moment=1.5\n`);
      for (const words of ["[Proved, Tier A] A universe with 2 matter and 0 dark energy turns back.", "[Proved, Tier A] It is 0.5704 to 0.5713 Hubble",
        "[Proved, Tier A] It turns back at 1.989 to 2.072 times", "## This universe in 21.8 billion years", "## Compared with Planck’s model"]) {
        expect(shown).toContain(words);
      }
      await press(copyText(page));
      await expect(page.getByRole("dialog").getByRole("status")).toHaveText("Copied");
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await pasted(page)).toBe(shown);
    }
  });

  test("is selected if the browser doesn’t allow copying, so that one can do it by hand", async ({ page }) => {
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error("not allowed"));
    });
    await open(page, "much matter");
    await asText(page).click();
    await copyText(page).click();
    await expect(page.getByRole("dialog").getByRole("status")).toContainText("the text is selected now");
    const shown = await text(page).inputValue();
    await page.keyboard.press("ControlOrMeta+C");
    await page.keyboard.press("Escape");
    expect(await pasted(page)).toBe(shown);
    await page.getByRole("button", { name: "Copy a link to both universes" }).click();
    await expect(page.locator(".share [role=status]")).toHaveText(page.url());
  });

  test("stays open if one selects a part of it and lets go beside the window, and a click there closes it", async ({ page }) => {
    await open(page, "much matter");
    await asText(page).click();
    const [field, dialog] = [await boxOf(text(page)), await boxOf(page.getByRole("dialog"))];
    const beside = [dialog.x + dialog.width + 40, field.middle.y] as const;
    await page.mouse.move(field.x + 30, field.y + 30);
    await page.mouse.down();
    await page.mouse.move(...beside, { steps: 5 });
    await page.mouse.up();
    await expect(text(page)).toBeVisible();
    // How much is selected differs. In WebKit it goes up to the beginning of the text while the mouse is beside the window.
    expect(await text(page).evaluate((field: HTMLTextAreaElement) => field.selectionEnd - field.selectionStart)).toBeGreaterThan(0);
    await page.mouse.click(...beside);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("fits two phones, and its two buttons are in the window with it", async ({ page }) => {
    for (const [width, height] of [[320, 568], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await open(page, "one on the border beside it");
      await asText(page).click();
      const dialog = await boxOf(page.getByRole("dialog"));
      for (const part of [copyText(page), text(page), page.getByRole("button", { name: "Close" })]) {
        const { x, y, width, height } = await boxOf(part);
        // Scrolling stops at whole pixels.
        expect(Math.min(x - dialog.x, dialog.x + dialog.width - x - width)).toBeGreaterThanOrEqual(0);
        expect(Math.min(y - dialog.y, dialog.y + dialog.height - y - height)).toBeGreaterThan(-2);
      }
      expect(await text(page).evaluate((field) => field.scrollWidth - field.clientWidth)).toBe(0);
      // A finger needs room beside the text to scroll the window.
      expect((await boxOf(text(page))).height).toBeLessThan(0.7 * dialog.height);
    }
  });
});

test("a link from before shows Planck’s model beside it, and the address stays as it is", async ({ page, baseURL }) => {
  for (const path of [link(2, 0), `${link(0.3, -0.5, 73)}&moment=1.5`]) {
    await page.goto(path);
    await expect(list(page)).toHaveValue("Planck 2018");
    await expect(page.locator(".chart.size .other-name")).toHaveText("Planck’s model");
    await expect(page.locator(".compare")).toContainText("its Big Bang was 13.8 billion years ago");
    await page.waitForTimeout(500);
    expect(page.url()).toBe(baseURL + path);
  }
});

test("“back” leads to where one was on the page, and the address has the universes that are there now", async ({ page, baseURL }) => {
  await page.goto(link(2, 0) + beside(0.3, -0.5, 55));
  const [top, proofs] = [page.getByRole("link", { name: "What is proved here" }), page.locator("#proofs")];
  await expect(proofs).not.toBeInViewport();
  await top.click();
  await expect(proofs).toBeInViewport();
  await swap(page).click();
  const swapped = baseURL + link(0.3, -0.5, 55) + beside(2, 0);
  await expect(page).toHaveURL(`${swapped}#proofs`);
  await page.goBack();
  await expect(page).toHaveURL(swapped);
  await expect(top).toBeInViewport();
  await expect(page.locator(".subject")).toHaveText("A universe with 0.3 matter and −0.5 dark energy");
  await page.goForward();
  await expect(page).toHaveURL(`${swapped}#proofs`);
});

test("a wrong link says so, and stays in the address bar", async ({ page, baseURL }) => {
  // Either of the two can be wrong, or only a part of the second one is there.
  for (const wrong of [link(9, 0), link(2, 0) + beside(9, 0), `${link(2, 0)}&other-matter=2`]) {
    await page.goto(wrong);
    await expect(page.getByRole("alert")).toContainText("isn’t on the map");
    await expect(verdict(page)).toHaveAttribute("data-fate", "expands_forever");
    await expect(page.locator(".other")).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(page.url()).toBe(baseURL + wrong);
    await page.getByRole("button", { name: "A lot of matter" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page).toHaveURL(/\?matter=2&lambda=0&radiation=0\.0000922&hubble=67\.36$/);
  }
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
  for (const [name, key] of [["Planck’s model", ""], ["much matter", "End"], ["no Big Bang", "Home"], ["on the border", "End"],
    ["one on the border beside it", "End"]] as const) {
    test(`the accessibility scan finds nothing: ${name}, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await open(page, name);
      if (key) await time(page).press(key);
      await page.locator("summary").click();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      for (const button of [page.locator(".badge").first(), asText(page)]) {
        await button.click();
        await expect(page.getByRole("dialog")).toBeVisible();
        expect((await new AxeBuilder({ page }).include("dialog").analyze()).violations).toEqual([]);
        await page.keyboard.press("Escape");
      }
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
