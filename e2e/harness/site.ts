// The website as a person uses it: opening a page, answering its dialogs and
// reading its messages, building the filters of a list, reading its table and
// the page of one thing, following a link that opens another website, and what
// the clipboard holds.
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { WEBSITE } from './stack';

export { WEBSITE };

/** Opens the page at `address`, `/#/servers`, as typing it in the address bar does. */
export async function open(page: Page, address: string) {
  await stubOtherWebsites(page.context());
  // A change of the address after # is not a new page: the website would keep
  // what it showed, so a page is always opened from a blank one.
  await page.goto('about:blank');
  await page.goto(`${WEBSITE}${address}`);
}

/** What the page tells of something just done, at its bottom, for a few seconds: each message it shows now. */
export const messages = (page: Page) => page.getByRole('region', { name: /^Notifications/ }).getByRole('listitem');

/** The dialog the page asks for the address of a new `kind` in. */
export const addDialog = (page: Page, kind: Kind) => page.getByRole('dialog', { name: `Add a ${kind}` });
export type Kind = 'server' | 'bot' | 'relay';

/**
 * Enters `address` in the dialog of `Add <kind>` of the page the person is on, opening it when it is not open, and
 * returns what they are told: the message at the bottom of the page, the dialog closed, when it is taken; the reason
 * under the field, the dialog open, when it is refused.
 */
export async function add(page: Page, kind: Kind, address: string): Promise<string> {
  const dialog = addDialog(page, kind);
  if (!(await dialog.isVisible())) {
    // The message of an address added before would be read for this one's.
    if (await messages(page).count()) await page.reload();
    await page.getByRole('button', { name: `Add ${kind}`, exact: true }).click();
  }
  await dialog.getByRole('textbox', { name: `Address of the ${kind}` }).fill(address);
  await dialog.getByRole('button', { name: `Add ${kind}`, exact: true }).click();
  const refused = dialog.getByRole('alert').filter({ hasText: /./ });
  await expect(refused.or(messages(page))).toBeVisible({ timeout: 30_000 });
  if (await refused.isVisible()) return refused.innerText();
  await expect(dialog).toBeHidden();
  return messages(page).innerText();
}

// ---- The filters of a list: the conditions above it, and what opens to add one or to change it

/** A condition as a person builds it: its field, what is asked of it, and the values ticked or the one typed. */
export interface Condition {
  field: string;
  /** What is asked, `is not`; what is chosen when the field is, when absent. */
  asked?: string;
  ticked?: string[];
  /** The one of a yes or no. */
  chosen?: 'Yes' | 'No';
  typed?: string;
}

/** The conditions of the list and their buttons. */
export const filters = (page: Page) => page.getByRole('group', { name: 'Filters', exact: true });
/** The condition the list shows as `text`, `Status is Online`. */
export const condition = (page: Page, text: string) => filters(page).getByRole('button', { name: text, exact: true });
/** What opens to choose a field, or to say what is asked of the one chosen. */
export const picker = (page: Page) => page.getByRole('dialog');

/** Chooses the field of a new condition, once its list is open. */
export async function chooseField(page: Page, field: string) {
  await picker(page).getByRole('option', { name: field, exact: true }).click();
  await expect(picker(page).getByRole('button', { name: 'Back to fields' })).toBeVisible();
}

/** Says what is asked of the field that is open and its values; those ticked before and not named are unticked. */
export async function fillCondition(page: Page, { field, asked, ticked, chosen, typed }: Condition) {
  const open = picker(page);
  if (asked) await open.getByRole('radio', { name: asked, exact: true }).click();
  if (ticked) {
    const values = open.getByRole('group', { name: field, exact: true });
    const before = values.getByRole('checkbox', { checked: true });
    for (let left = await before.count(); left > 0; left--) await before.first().click();
    for (const value of ticked) await values.getByRole('checkbox', { name: value, exact: true }).click();
  }
  if (chosen) await open.getByRole('group', { name: field, exact: true }).getByRole('radio', { name: chosen, exact: true }).click();
  if (typed !== undefined) await open.getByRole('textbox', { name: field, exact: true }).or(open.getByRole('spinbutton', { name: field, exact: true })).fill(typed);
}

/** Adds a condition by the button `by`, the last of its name: to the last group, or, by **Or**, as a new one. */
export async function filterBy(page: Page, by: 'Add filter' | 'And' | 'Or', asked: Condition) {
  await filters(page).getByRole('button', { name: by, exact: true }).last().click();
  await chooseField(page, asked.field);
  await fillCondition(page, asked);
  await picker(page).getByRole('button', { name: 'Apply' }).click();
  await expect(picker(page)).toBeHidden();
}

/** Fails unless the list has these conditions, whatever their order and their groups. */
export async function expectConditions(page: Page, expected: string[]) {
  const shown = filters(page).getByRole('button', { name: /^(?!(Remove .* filter|Add filter|And|Or|Clear all)$)/ });
  await expect.poll(async () => (await shown.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim()).sort()).toEqual([...expected].sort());
}

/** The groups of conditions the page's address holds, the conditions of each sorted; `none` for no condition. */
export const filterInAddress = (page: Page): string[][] | 'none' | null => {
  const filter = new URLSearchParams(page.url().split('#')[1]?.split('?')[1] ?? '').get('filter');
  if (filter === null || filter === 'none') return filter as 'none' | null;
  return filter.split('|').map((group) => group.split(';').sort());
};

/** How many the list says it finds: `37 servers`, `1 bot`. */
export const found = (page: Page) => page.getByRole('main').getByRole('status').filter({ hasText: /^\d+ (server|bot|relay)s?$/ });

// ---- What a list or a page shows

/** The rows of the table, without its head. */
export const rows = (page: Page) => page.getByRole('row').filter({ has: page.getByRole('cell') });

/** What the table's row `row` shows in the column `column`. */
export async function cell(row: Locator, column: string): Promise<Locator> {
  const titles = (await row.page().getByRole('columnheader').allInnerTexts()).map((title) => title.trim());
  if (!titles.includes(column)) throw new Error(`the table has no column ${column}, but ${titles.join(', ')}`);
  return row.getByRole('cell').nth(titles.indexOf(column));
}

/** What the table's rows `rows` show in the column `column`, in the order shown, all read at one instant: a table that changes meanwhile is not half of each. */
export async function values(rows: Locator, column: string): Promise<string[]> {
  const titles = (await rows.page().getByRole('columnheader').allInnerTexts()).map((title) => title.trim());
  if (!titles.includes(column)) throw new Error(`the table has no column ${column}, but ${titles.join(', ')}`);
  return rows.evaluateAll((all, i) => all.map((row) => (row as HTMLTableRowElement).cells[i].innerText.trim()), titles.indexOf(column));
}

/** What the page of one thing says of `name`, among what it lists of it: `Location`, `7 days`. */
export async function fact(page: Page, name: string): Promise<Locator> {
  const terms = page.getByRole('main').getByRole('term');
  await expect(terms.filter({ hasText: new RegExp(`^${name}$`) })).toBeVisible();
  const names = (await terms.allInnerTexts()).map((term) => term.trim());
  return page.getByRole('main').getByRole('definition').nth(names.indexOf(name));
}

/** The changes of the status of a page's **Availability history**, the latest first. */
export const changes = (page: Page) =>
  page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Changed' }) }).getByRole('row').filter({ has: page.getByRole('cell') });

/** The bars of a page's **Availability history**, one a day, the last one today's. */
export const bars = (page: Page) => page.getByRole('img', { name: /^The last \d+ days/ }).getByTitle(/^[A-Z][a-z]{2} \d{1,2}, \d{4}/);

/** Whether a person sees it: it is there, and not only for the pointer to bring out. */
export const seen = (target: Locator) =>
  target.evaluate((element) => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }));

/** How light what the locator or the window shows is, 0 to 255: its ground, which a quarter of its pixels are darker than, and what is around a shape is lighter. */
export async function lightness(of: Locator | Page): Promise<number> {
  const { data } = PNG.sync.read(await of.screenshot());
  const all: number[] = [];
  for (let i = 0; i < data.length; i += 4) all.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
  return all.sort((a, b) => a - b)[Math.floor(all.length / 4)];
}

/** Whether two things of one size look the same: an edge may fall otherwise between the pixels of one place and another. */
export async function lookAlike(one: Locator, other: Locator): Promise<boolean> {
  const [a, b] = [PNG.sync.read(await one.screenshot()), PNG.sync.read(await other.screenshot())];
  if (a.width !== b.width || Math.abs(a.height - b.height) > 1) return false;
  const length = Math.min(a.data.length, b.data.length);
  let apart = 0;
  for (let i = 0; i < length; i++) apart += Math.abs(a.data[i] - b.data[i]);
  return apart / length < 1;
}

/** The contexts whose other websites are stubbed already. */
const stubbed = new WeakSet<BrowserContext>();

/**
 * Stands in for every website but the catalog's, which the stack does not reach: a page of one (a link opened, the
 * sponsor button's frame) is a blank page, and an image of one (the icons, the Liberapay button) is one grey image, so
 * a page shows the same every run; the world map is the stack's own (`stubMap`). Done once a context, by `open`.
 */
export async function stubOtherWebsites(context: BrowserContext) {
  if (stubbed.has(context)) return;
  stubbed.add(context);
  await stubMap(context);
  await context.route(
    (url) => url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
    (route) => {
      const type = route.request().resourceType();
      if (type === 'document') return route.fulfill({ contentType: 'text/html', body: '<title>another website</title>' });
      if (type === 'image') return route.fulfill({ contentType: 'image/png', body: GREY });
      // Whatever else is another route's (the world map's), or the network's.
      return route.fallback();
    },
  );
}

/** A grey pixel, which an image of another website is drawn as, at its own size. */
const GREY = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4AWM4ceLEfwAIDANY7Y81AQAAAABJRU5ErkJggg==', 'base64');

/** Clicks `target` and returns the address of the new tab it opens. */
export async function opensTab(page: Page, target: ReturnType<Page['locator']>): Promise<string> {
  const [tab] = await Promise.all([page.context().waitForEvent('page'), target.click()]);
  await tab.waitForLoadState('domcontentloaded');
  const url = tab.url();
  await tab.close();
  return url;
}

/** Lets the page read the clipboard, and what it copied. */
export async function clipboard(page: Page): Promise<string> {
  return page.evaluate(() => navigator.clipboard.readText());
}
export async function allowClipboard(context: BrowserContext) {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
}

/**
 * The world map of the servers page is drawn from a file the website loads from a
 * CDN: the tests give it a map of their own with four countries, Germany, Japan,
 * Brazil and the Netherlands, so it draws the same wherever the tests run.
 */
export async function stubMap(context: BrowserContext) {
  // The ring of a country goes clockwise, as the map's projection (d3) draws what is inside it.
  const square = (lon: number, lat: number) => [[lon, lat], [lon, lat + 8], [lon + 8, lat + 8], [lon + 8, lat], [lon, lat]];
  const topology = {
    type: 'Topology',
    objects: {
      countries: {
        type: 'GeometryCollection',
        geometries: [
          { type: 'Polygon', id: '276', arcs: [[0]] }, // Germany
          { type: 'Polygon', id: '392', arcs: [[1]] }, // Japan
          { type: 'Polygon', id: '076', arcs: [[2]] }, // Brazil
          { type: 'Polygon', id: '528', arcs: [[3]] }, // the Netherlands
        ],
      },
    },
    arcs: [square(6, 47), square(130, 32), square(-56, -14), square(-20, 47)],
  };
  await context.route('**/countries-110m.json', (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(topology) }));
}

/** Types `text` into a field as a person does, key by key, in place of what it holds. */
export async function typeInto(field: ReturnType<Page['locator']>, text: string) {
  await field.click();
  await field.press('ControlOrMeta+a');
  if (text === '') await field.press('Backspace');
  else await field.pressSequentially(text);
}

/** What the QR code the locator shows says, read from how it is drawn; `null` when it is no QR code. */
export async function qrText(qr: Locator): Promise<string | null> {
  const png = PNG.sync.read(await qr.screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
}

/** A date and time as the availability history shows it: `Nov 27, 2026 12:01 AM`. */
export const DATE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}\s+\d{1,2}:\d{2} [AP]M$/;

/** A value a run makes anew, masked on a screenshot, and the least width it takes there (`10em`). */
export type Masked = [Locator, string];

/**
 * Gives what a run makes anew a height of `lines` lines, the most it can take: on a phone it wraps into more or
 * fewer of them by its letters, and what is beneath it would move.
 */
export const heldTo = (target: Locator, lines: number) =>
  target.evaluate((element, count) => { (element as HTMLElement).style.height = `${count}lh`; }, lines);

/**
 * Compares the page with its approved screenshot `<name>.png`: the whole page, or what the window shows when
 * `window` (a layer opened over the page as tall as the window). Each masked element is given its least width
 * first, more than its value can take, so it is as wide every run: its mask covers that value and no more, and
 * nothing beside it moves. One of a size of its own, an image, is given `0` and stays as it is.
 */
export async function looks(page: Page, name: string, masked: Masked[] = [], window = false) {
  for (const [locator, width] of masked) {
    if (width === '0') continue;
    await locator.evaluateAll((elements, least) => {
      for (const element of elements as HTMLElement[]) {
        const display = getComputedStyle(element).display;
        if (display === 'inline') element.style.display = 'inline-block';
        if (display === 'block') element.style.width = 'max-content';
        element.style.minWidth = least;
      }
    }, width);
  }
  // The header stays at the top of the window: the whole page is taken from its start.
  if (!window) await page.evaluate(() => scrollTo(0, 0));
  await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: !window, mask: masked.map(([locator]) => locator) });
}
