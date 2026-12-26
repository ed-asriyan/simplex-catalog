// Epic D: the relays — their page and table, filters, sorting and pages, a
// relay's page, adding a relay, and what the checks show.
//
// The stack has one chat relay. The catalog is given it under ten addresses
// — as it is, and with a name of the stack's server it can also be reached by
// (`?h=…`) — which the catalog lists as ten relays that answer alike, and an
// eleventh address nobody answers at. Added on the website and checked by the
// relays validator, the tests share them, beside the two the database starts
// with, checked once a day until yesterday, and offline at the tests' check. The relay deletes its address at
// the end, for the test of what the next check finds.
import { randomBytes } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { once } from '../harness/fixture';
import { relayAdded } from '../harness/maintainer';
import {
  add, addDialog, allowClipboard, bars, cell, changes, chooseField, clipboard, DATE_TIME, expectConditions, fact, filterBy, filters, found, heldTo, looks, messages, open, picker, qrText, rows,
  seen, values as valuesOf, WEBSITE, type Condition, type Masked,
} from '../harness/site';
import { deleteRelayAddress, stack } from '../harness/stack';
import { validate } from '../harness/validators';

const ADDED = 'The relay is added to the database. If the relay is available, it will soon appear in the table for everyone.';

interface Relays {
  /** The stack's relay as it is, and under the names of other servers. */
  ours: string[];
  /** An address nobody answers at. */
  nobody: string;
}
let listed: Relays;
/** The names of the stack's server the relay is also given under. */
const NAMES = ['jp01', 'de01', 'de02', 'de03', 'de04', 'de05', 'de06', 'de07', 'de08'];
/** The two the database starts with, nobody at their addresses: one online with every check before the tests', one offline. */
const [MAIN, FAILING] = ['Main Relay', 'Failing Relay'];

/** A relay address of the stack's server with a key of its own: nobody has a relay there. */
const unreachable = () => `https://smp.e2e.test/r#${randomBytes(32).toString('base64url')}`;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  listed = await once<Relays, Relays>(
    'relays',
    async () => {
      const own = stack().relay;
      const [address, parameters] = own.split('?');
      const c: Relays = { ours: [own, ...NAMES.map((name) => `${address}?h=${name}.e2e.test&${parameters}`)], nobody: unreachable() };
      const page = await browser.newPage();
      await open(page, '/#/relays');
      for (const url of [...c.ours, c.nobody]) expect(await add(page, 'relay', url)).toBe(ADDED);
      await validate('relays');
      await page.close();
      return { value: c, save: c };
    },
    (saved) => saved,
  );
});

// ---- helpers

/** The relays page with filters in its address; with no condition, all of them. */
async function relays(page: Page, query = 'filter=none') {
  await open(page, `/#/relays?${query}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Relays', exact: true })).toBeVisible();
  await expect(found(page)).toBeVisible();
}

const main = (page: Page) => page.getByRole('main');
/** The stack's relay alone, under all its addresses. */
const OURS = 'filter=address:contains:smp.e2e.test';
const total = (page: Page, n: number) => expect(found(page)).toHaveText(n === 1 ? '1 relay' : `${n} relays`);
const count = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^\\d+ ${name}$`) });
const title = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true });
const sortBy = (page: Page, name: string) => title(page, name).getByRole('button').click();
const pageSize = (page: Page) => page.getByRole('combobox', { name: 'Page size' });
/** What the page's address says of `name`. */
const inAddress = (page: Page, name: string) => new URLSearchParams(page.url().split('?')[1]).get(name);
/** What the rows of the table show in the column `column`, in the order shown. */
const values = (page: Page, column: string) => valuesOf(rows(page), column);

const AGO = '(a few seconds|a minute|\\d+ minutes?|an hour|\\d+ hours?) ago';
/** What a run makes anew in the table, which a screenshot masks: the relays' addresses and the times. */
const tableMasked = (page: Page): Masked[] => [[rows(page).getByText(/^https:/), '26em'], [rows(page).getByText(/ ago$/), '10em']];

async function openRelayPage(page: Page, via = 'de01') {
  await relays(page, `filter=address:contains:${via}`);
  await rows(page).getByRole('link', { name: 'relay', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/relays/[0-9a-f-]{36}$`));
  await expect(page.getByRole('heading', { level: 1, name: 'relay', exact: true })).toBeVisible();
}
const via = (name: string) => listed.ours.find((url) => url.includes(`?h=${name}.`))!;
const status = (page: Page, text: 'Online' | 'Offline') => expect(main(page).getByText(text, { exact: true }).first()).toBeVisible();
const uptimes = (page: Page) => Promise.all(['7 days', '30 days', '90 days'].map(async (period) => (await fact(page, period)).innerText()));

// ---- The page

const COLUMNS = ['Name', 'Address', 'Status', 'Uptime 7d', '30d', '90d', 'Checked', 'Added'];

// US-D1
test('the relays page: the text, the counts, the buttons, the filters and the table with its rows', async ({ page }) => {
  await relays(page);
  await expect(main(page)).toContainText('Community-run SimpleX relays. Anyone can add one anonymously, and each is checked every 12 hours.');
  // The stack's, and those the database starts with that a check has reached.
  await expect(count(page, 'online')).toHaveText(/^\s*10\s*online$/);
  await expect(count(page, 'in all')).toHaveText(/^\s*12\s*in all$/);
  await expect(page.getByRole('button', { name: 'Add relay', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'How to deploy your own relay?' })).toHaveAttribute('href', '/#/faq');
  await expect(filters(page)).toBeVisible();
  await total(page, 12);
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Columns' })).toBeVisible();
  await expect(pageSize(page)).toHaveText('50 per page');
  await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
  for (const name of COLUMNS) await expect(title(page, name)).toBeVisible();
  await expect(title(page, 'Checked')).toHaveAttribute('aria-sort', 'descending');

  await relays(page, 'filter=address:contains:de01');
  const r = rows(page);
  await expect(r).toHaveCount(1);
  for (const [column, text] of [
    ['Name', 'relay'], ['Address', `${via('de01').slice(0, 40)}…`], ['Status', 'Online'], ['Uptime 7d', '100%'], ['30d', '100%'], ['90d', '100%'],
    ['Checked', new RegExp(`^${AGO}$`)], ['Added', new RegExp(`^${AGO}$`)],
  ] as const) await expect(await cell(r, column), column).toHaveText(text);
  // An address of 40 characters or fewer is whole.
  await relays(page, 'filter=name:contains:failing');
  await expect(await cell(rows(page), 'Address')).toHaveText('tcp://dead.relay.xyz');
  await expect(await cell(rows(page), 'Status')).toHaveText('Offline');
  await expect(await cell(rows(page), 'Uptime 7d')).toHaveText('0%');
  // Every row is the stack's one relay, so the rows look alike in whatever order their checks came. The icon of a
  // relay without an image has nothing to say: it is on the screenshot.
  await relays(page, OURS);
  await looks(page, 'relays', tableMasked(page));
});

// US-D1 (the name `—` of a relay without one, and the image of a relay that has one: the stack's relay answers with a
// name and no image, so neither is caused from outside; left to the unit tests)

// US-D1
test('Copy address shows on the row hovered or focused, and the head stays in sight as the rows scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await relays(page);
  const copy = (r: Locator) => r.getByRole('button', { name: 'Copy address' });
  const [one, other] = [rows(page).nth(0), rows(page).nth(1)];
  await one.hover();
  await expect.poll(() => seen(copy(one))).toBe(true);
  await expect.poll(() => seen(copy(other))).toBe(false);
  await title(page, 'Name').hover();
  await expect.poll(() => seen(copy(one))).toBe(false);
  await other.getByRole('link').focus();
  await expect.poll(() => seen(copy(other))).toBe(true);
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(rows(page).first()).not.toBeInViewport();
  await expect(title(page, 'Name')).toBeInViewport();
});

// US-D1
test('the relays page with no relay to show says so', async ({ page }) => {
  await relays(page, 'filter=name:contains:no%20relay%20is%20named%20so');
  await total(page, 0);
  await expect(page.getByText('No relays match these filters', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Clear all filters' }).click();
  await total(page, 12);
});

// US-D2, US-D3
test('Copy address copies the relay\'s address, says so, and does not open its page', async ({ page, context }) => {
  await allowClipboard(context);
  await relays(page, 'filter=address:contains:de01');
  const url = page.url();
  await rows(page).hover();
  await rows(page).getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(via('de01'));
  expect(page.url()).toBe(url);
});

// US-D3
test('a click on a relay\'s row opens the relay\'s page', async ({ page }) => {
  await openRelayPage(page);
  await relays(page, 'filter=address:contains:de01');
  await (await cell(rows(page), 'Status')).click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/relays/[0-9a-f-]{36}$`));
  await expect(await fact(page, 'Address')).toHaveText(via('de01'));
});

// US-D4
test('How to deploy your own relay? leads to the FAQ', async ({ page }) => {
  await relays(page);
  await page.getByRole('link', { name: 'How to deploy your own relay?' }).click();
  await expect(page).toHaveURL(`${WEBSITE}/#/faq`);
  await expect(page.getByRole('heading', { level: 1, name: 'FAQ' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-D27, US-D25
  test('each relay is a card, and there is no Columns', async ({ page }) => {
    await relays(page, 'filter=address:contains:de01');
    await expect(page.getByRole('table')).toHaveCount(0);
    const card = main(page).getByRole('listitem').filter({ has: page.getByRole('link', { name: 'relay', exact: true }) });
    await expect(card).toHaveCount(1);
    await expect(card.getByText('Online', { exact: true })).toBeVisible();
    await expect(card).toContainText(/30d\s*100%/);
    await expect(card).toContainText(new RegExp(`checked ${AGO}`));
    expect(await seen(card.getByRole('button', { name: 'Copy address' }))).toBe(true);
    await expect(page.getByRole('button', { name: 'Columns' })).toHaveCount(0);
    await looks(page, 'relays-phone', [[card.getByRole('time'), '10em']]);
  });

  // US-D14
  test('a relay\'s page: its history has a bar for each of the last 45 days', async ({ page }) => {
    await relays(page, 'filter=address:contains:de01');
    await main(page).getByRole('link', { name: 'relay', exact: true }).tap();
    await expect(page.getByRole('img', { name: 'The last 45 days, none of them with an offline check' })).toBeVisible();
    await expect(bars(page)).toHaveCount(45);
    await heldTo(addressOf(page), 5);
    await looks(page, 'relay-phone', relayMasked(page));
  });
});

// US-D5: what Refresh brings is what a check found since: see the test of US-D23, at the end of the file. Its icon
// turns for as long as the table loads, too short to be caught as a person sees it.

// ---- Filters, sorting and pages

// US-D6
test('what a condition on the relays can be on', async ({ page }) => {
  await relays(page);
  await filters(page).getByRole('button', { name: 'Add filter' }).click();
  await expect(picker(page).getByRole('option')).toHaveText(['Status', 'Name', 'Address', 'Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Last check', 'Added']);
  await chooseField(page, 'Status');
  await expect(picker(page).getByRole('group', { name: 'Status' }).getByRole('checkbox')).toHaveText(['Online', 'Offline']);
});

/** Asks all the relays for `asked`, and checks how many are found and the names of those. */
async function finds(page: Page, asked: Condition, n: number, names: string[]) {
  await relays(page);
  await filterBy(page, 'Add filter', asked);
  await total(page, n);
  expect([...new Set(await values(page, 'Name'))].sort()).toEqual(names);
}

// US-D7
test('Name contains and Address contains find the relays by them, in any case', async ({ page }) => {
  await finds(page, { field: 'Name', typed: 'RELA' }, 12, [FAILING, MAIN, 'relay']);
  await finds(page, { field: 'Name', typed: 'main' }, 1, [MAIN]);
  await finds(page, { field: 'Address', typed: 'JP01' }, 1, ['relay']);
});

// US-D8
test('Status is finds the relays offline, or online, at their latest check', async ({ page }) => {
  await finds(page, { field: 'Status', ticked: ['Offline'] }, 2, [FAILING, MAIN]);
  await finds(page, { field: 'Status', ticked: ['Online'] }, 10, ['relay']);
});

// US-D9
test('Uptime at least finds the relays whose uptime over the period is at least the number', async ({ page }) => {
  // One was online in all its checks of a month but the last: under 90% of a week's, over 90% of a month's.
  await finds(page, { field: 'Uptime 7d', typed: '90' }, 10, ['relay']);
  for (const field of ['Uptime 30d', 'Uptime 90d']) await finds(page, { field, typed: '90' }, 11, [MAIN, 'relay']);
});

// US-D10
test('a link with filters opens the table with them, in the older form too', async ({ page }) => {
  await relays(page, 'filter=name:contains:relay;status:is:offline');
  await expectConditions(page, ['Name contains relay', 'Status is Offline']);
  await total(page, 2);
  await relays(page, 'filterStatus=any&filterName=main');
  await expectConditions(page, ['Name contains main']);
  await total(page, 1);
  await expect.poll(() => [inAddress(page, 'filter'), inAddress(page, 'filterStatus'), inAddress(page, 'filterName')]).toEqual(['name:contains:main', null, null]);
});

// US-D10b
test('with no filter in the address: on a first visit Status is Online, later the filters last used', async ({ page }) => {
  await open(page, '/#/relays');
  await expectConditions(page, ['Status is Online']);
  await total(page, 10);
  await filterBy(page, 'Or', { field: 'Name', typed: 'failing' });
  await total(page, 11);
  await open(page, '/#/relays');
  await expectConditions(page, ['Status is Online', 'Name contains failing']);
  await total(page, 11);
});

// US-D28, US-D28b
test('online in the counts leaves Status is Online as the only condition, and in all none', async ({ page }) => {
  await relays(page, 'filter=status:is:offline;name:contains:x|address:contains:y');
  await count(page, 'online').click();
  await expectConditions(page, ['Status is Online']);
  await total(page, 10);
  await count(page, 'in all').click();
  await expectConditions(page, []);
  await total(page, 12);
});

// US-D11
test('a column\'s title sorts the table by it from its first page, descending, then ascending', async ({ page }) => {
  await relays(page, 'filter=none&pageSize=10');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await sortBy(page, 'Status');
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

  await relays(page);
  // What tells the two the database starts with from the others, in each column: the first shown descending, and
  // the first shown ascending, where it is one of them.
  for (const [name, field, descending, ascending] of [
    ['Name', 'name', null, null], ['Address', 'url', MAIN, 'relay'], ['Status', 'is_online', 'relay', null], ['Uptime 7d', 'uptime7', 'relay', FAILING], ['30d', 'uptime30', 'relay', FAILING],
    ['90d', 'uptime90', 'relay', FAILING], ['Checked', 'last_check', null, null], ['Added', 'created_at', 'relay', FAILING],
  ] as const) {
    await sortBy(page, name);
    await expect(title(page, name)).toHaveAttribute('aria-sort', 'descending');
    await expect.poll(() => [inAddress(page, 'sortField'), inAddress(page, 'sortOrder')]).toEqual([field, 'desc']);
    if (descending) await expect.poll(async () => (await values(page, 'Name'))[0], `${name}, descending`).toBe(descending);
    const down = await values(page, 'Name');
    await sortBy(page, name);
    await expect(title(page, name)).toHaveAttribute('aria-sort', 'ascending');
    await expect.poll(() => inAddress(page, 'sortOrder')).toBe('asc');
    if (ascending) await expect.poll(async () => (await values(page, 'Name'))[0], `${name}, ascending`).toBe(ascending);
    if (name === 'Name') await expect.poll(() => values(page, 'Name')).toEqual([...down].reverse());
  }
  // A link with the sort opens the table sorted so.
  await relays(page, 'filter=none&sortField=is_online&sortOrder=asc');
  await expect(title(page, 'Status')).toHaveAttribute('aria-sort', 'ascending');
  expect((await values(page, 'Status'))[0]).toBe('Offline');
});

// US-D12
test('the page size: that many relays a page, from the first page, in the address', async ({ page }) => {
  await relays(page);
  await pageSize(page).click();
  await expect(page.getByRole('option')).toHaveText(['10', '20', '50', '100']);
  await page.getByRole('option', { name: '10', exact: true }).click();
  await expect(rows(page)).toHaveCount(10);
  expect(inAddress(page, 'pageSize')).toBe('10');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(rows(page)).toHaveCount(2);
  await pageSize(page).click();
  await page.getByRole('option', { name: '20', exact: true }).click();
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
  await page.reload();
  await expect(pageSize(page)).toHaveText('20 per page');
});

// US-D13
test('Next page and Previous page show the page from its start, each disabled when there is none that way', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await relays(page, 'filter=none&pageSize=10&sortField=created_at&sortOrder=desc');
  const [previous, next] = [page.getByRole('button', { name: 'Previous page' }), page.getByRole('button', { name: 'Next page' })];
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  expect(inAddress(page, 'pageNumber')).toBe('2');
  // The two added first.
  await expect.poll(() => values(page, 'Name')).toEqual([MAIN, FAILING]);
  await expect(rows(page).first()).toBeInViewport();
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(rows(page)).toHaveCount(10);
  await expect(rows(page).first()).toBeInViewport();
});

const columns = async (page: Page) => {
  await page.getByRole('button', { name: 'Columns' }).click();
  return page.getByRole('menu').getByRole('menuitemcheckbox');
};

// US-D25, US-D26
test('Columns lists the columns but Name; one unticked is not in the table, and is in its place once ticked again', async ({ page }) => {
  await relays(page);
  const items = await columns(page);
  await expect(items).toHaveText(['Address', 'Status', 'Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Checked', 'Added']);
  for (const item of await items.all()) await expect(item).toBeChecked();
  const titles = () => page.getByRole('columnheader', { includeHidden: true }).allInnerTexts().then((all) => all.map((t) => t.trim()).filter(Boolean));
  const all = await titles();
  await items.filter({ hasText: 'Address' }).click();
  await items.filter({ hasText: 'Uptime 30d' }).click();
  await expect(items.first()).toBeVisible();
  await expect.poll(titles).toEqual(all.filter((name) => !['Address', '30d'].includes(name)));
  await items.filter({ hasText: 'Address' }).click();
  await expect.poll(titles).toEqual(all.filter((name) => name !== '30d'));
});

// US-D26
test('the columns hidden stay hidden when the person comes back, and only for them', async ({ page, browser }) => {
  await relays(page);
  await (await columns(page)).filter({ hasText: 'Address' }).click();
  await page.keyboard.press('Escape');
  await expect(title(page, 'Address')).toHaveCount(0);
  const other = await browser.newPage();
  await relays(other);
  await expect(title(other, 'Address')).toBeVisible();
  await other.close();
  await relays(page);
  await expect(title(page, 'Status')).toBeVisible();
  await expect(title(page, 'Address')).toHaveCount(0);
});

// ---- A relay's page

/** A relay's address on its page. */
const addressOf = (page: Page) => main(page).getByRole('definition').filter({ hasText: /^https:/ });

/** What a run makes anew on a relay's page, which a screenshot masks: the times, its address and the QR code of it. */
const relayMasked = (page: Page): Masked[] => [
  [main(page).getByText(/^Checked .* ago$/), '16em'],
  [main(page).getByRole('definition').getByText(/ ago$/), '10em'],
  [addressOf(page), '0'],
  [page.getByRole('img', { name: 'QR code of the address' }), '0'],
  [changes(page).getByText(DATE_TIME), '14em'],
];

// US-D14
test('a relay\'s page: the name and status, the uptime, the address, the QR code and the history', async ({ page }) => {
  await openRelayPage(page);
  await expect(page).toHaveTitle('relay · SimpleX Catalog'); // US-A18
  await expect(main(page).getByRole('link', { name: 'Relays', exact: true })).toBeVisible();
  await status(page, 'Online');
  await expect(main(page).getByText(new RegExp(`^Checked ${AGO}$`))).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Copy address' })).toBeVisible();
  expect(await uptimes(page)).toEqual(['100%', '100%', '100%']);
  await expect(await fact(page, 'Address')).toHaveText(via('de01'));
  await expect(await fact(page, 'Added')).toHaveText(new RegExp(`^${AGO}$`));
  expect(await qrText(page.getByRole('img', { name: 'QR code of the address' }))).toBe(via('de01'));
  await expect(page.getByText('Scan it in SimpleX', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'The last 90 days, none of them with an offline check' })).toBeVisible();
  await expect(bars(page)).toHaveCount(90);
  await expect(bars(page).last()).toHaveAttribute('title', /^[A-Z][a-z]{2} \d{1,2}, \d{4}: online$/);
  await expect(changes(page)).toHaveCount(1);
  await expect(changes(page).getByRole('cell')).toHaveText([DATE_TIME, 'Online']);
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
  await looks(page, 'relay', relayMasked(page));
});

// US-D29
test('← Relays leads back to the list as I left it, at the place I left it at', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await relays(page, 'filter=name:contains:relay&sortField=last_check&sortOrder=desc&pageSize=10&pageNumber=1');
  const last = rows(page).last();
  const address = await (await cell(last, 'Address')).innerText();
  await last.scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport();
  const url = page.url();
  await last.getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await main(page).getByRole('link', { name: 'Relays', exact: true }).click();
  await expect(page).toHaveURL(url);
  await expectConditions(page, ['Name contains relay']);
  await expect(title(page, 'Checked')).toHaveAttribute('aria-sort', 'descending');
  await expect(await cell(rows(page).last(), 'Address')).toHaveText(address);
  await expect(rows(page).last()).toBeInViewport();
});

// US-D30: the stack's one relay is taken down for good (US-D23), so its status changes once: a relay with more than
// 6 changes is not caused from outside. **Show all 7** is checked on a server's page (US-B65, in volume.spec.ts).

// US-D15
test('Copy address on a relay\'s page copies its address, and says so', async ({ page, context }) => {
  await allowClipboard(context);
  await openRelayPage(page);
  await main(page).getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(via('de01'));
});

// US-D16
test('the page of a relay the catalog does not list says so, and leads to all of them', async ({ page }) => {
  await open(page, '/#/relays/00000000-0000-0000-0000-000000000000');
  await expect(main(page).getByText('Relay not found', { exact: true })).toBeVisible();
  await main(page).getByRole('link', { name: 'All relays' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Relays', exact: true })).toBeVisible();
});

// ---- Adding a relay

// US-D17
test('Add relay asks for the relay\'s address', async ({ page }) => {
  await relays(page, 'filter=name:contains:nothing-has-this');
  await page.getByRole('button', { name: 'Add relay', exact: true }).click();
  const dialog = addDialog(page, 'relay');
  await expect(dialog).toContainText('Paste its address.');
  const field = dialog.getByRole('textbox', { name: 'Address of the relay' });
  await expect(field).toHaveAttribute('placeholder', 'https://smp.example.com/r#…');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  const send = dialog.getByRole('button', { name: 'Add relay', exact: true });
  await expect(send).toBeDisabled();
  await looks(page, 'add-relay', [], true);
  await field.fill('https');
  await expect(send).toBeEnabled();
});

// US-D18
test('a relay\'s short link is added, with the hosts, port and certificate of its server or without', async ({ page }) => {
  await relays(page);
  const fingerprint = () => randomBytes(32).toString('base64url');
  const addresses = [
    unreachable(),
    // a trailing slash of the path
    `https://smp.e2e.test/r/#${fingerprint()}`,
    // all three parameters, several hosts of every kind
    `${unreachable()}?h=abcdefghijklmnop.onion,203.0.113.7,[2001:db8::1]&p=5223&c=${fingerprint()}`,
    // each alone, and in another order
    `${unreachable()}?h=smp2.e2e.test`,
    `${unreachable()}?p=5223`,
    `${unreachable()}?c=${fingerprint()}`,
    `${unreachable()}?c=${fingerprint()}&p=5223&h=smp2.e2e.test`,
    // a parameter that is not read does not matter
    `${unreachable()}?p=5223&other=1`,
    // public addresses next to the private ranges, on both sides
    ...['11.0.0.1', '172.15.255.255', '172.32.0.1', '169.253.255.255', '192.167.255.255', '192.169.0.1'].map((host) => `https://${host}/r#${fingerprint()}`),
  ];
  for (const address of addresses) {
    expect(await add(page, 'relay', address), address).toBe(ADDED);
    expect(await relayAdded(address), address).toBe(true);
  }
  // Not listed: nobody has answered for it yet (US-D22).
  await relays(page, 'filter=address:contains:abcdefghijklmnop');
  await total(page, 0);
});

// US-D19
test('an address the catalog has already is accepted the same way, and nothing changes', async ({ page }) => {
  await relays(page);
  const url = unreachable();
  expect(await add(page, 'relay', url)).toBe(ADDED);
  expect(await add(page, 'relay', url)).toBe(ADDED);
  expect(await relayAdded(url)).toBe(true);
});

// US-D20
test('an address that is not a relay\'s short link is refused with the reason, and nothing is added', async ({ page }) => {
  await relays(page);
  const key = randomBytes(32).toString('base64url');
  const fp = randomBytes(32).toString('base64url');
  const refused: [string, string][] = [
    ['smp.e2e.test/r', 'Invalid URL format'],
    ['1001', 'Invalid URL format'],
    ['just some words', 'Invalid URL format'],
    [`http://smp.e2e.test/r#${key}`, 'URL has invalid format. Schema must be HTTPS'],
    [`https://smp.e2e.test/a#${key}`, 'URL is not a relay address'],
    [`https://smp.e2e.test/r/x#${key}`, 'URL is not a relay address'],
    // the forbidden hosts: localhost, loopback, private and link-local addresses, as the link's host and among its `h`
    ...['localhost', 'LOCALHOST', '127.0.0.1', '127.255.255.254', '10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.0.5', '169.254.1.1', '[::1]', '[fc00::1]', '[fe80::1]'].map(
      (host): [string, string] => [`https://${host}/r#${key}`, 'Hostname is not allowed'],
    ),
    ...['localhost', '127.0.0.1', '10.0.0.1', '192.168.0.5', '[::1]'].map(
      (host): [string, string] => [`https://smp.e2e.test/r#${key}?h=${host}`, 'Hostname is not allowed'],
    ),
    [`https://smp.e2e.test/r#${key}?h=smp2.e2e.test,192.168.0.5&p=5223`, 'Hostname is not allowed'],
    [`https://smp.e2e.test/r#${randomBytes(20).toString('base64url')}`, 'URL has invalid format. Invalid contact data.'],
    ['https://smp.e2e.test/r', 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test:5223/r#${key}`, 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test/r?p=5223#${key}`, 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test/r#${key}?p=99999`, 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test/r#${key}?p=abc`, 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test/r#${key}?c=${randomBytes(10).toString('base64url')}`, 'URL has invalid format. Invalid contact data.'],
    [`https://smp.e2e.test/r#${key}?h=a;b&c=${fp}`, 'URL has invalid format. Invalid contact data.'],
  ];
  for (const [address, told] of refused) {
    expect(await add(page, 'relay', address), address).toBe(told);
    // The dialog stays open, with what was entered.
    await expect(addDialog(page, 'relay').getByRole('textbox')).toHaveValue(address);
    expect(await relayAdded(address), address).toBe(false);
  }
});

// US-D20b
test('an address added while the catalog cannot be reached is not, and the dialog says so', async ({ page, context }) => {
  const url = unreachable();
  await relays(page);
  await context.setOffline(true);
  expect(await add(page, 'relay', url)).toBe('The relay could not be added. Check your connection and try again.');
  await expect(addDialog(page, 'relay').getByRole('textbox')).toHaveValue(url);
  expect(await relayAdded(url)).toBe(false);
});

// US-D21
test('Cancel, or Escape, closes the dialog, and nothing is added', async ({ page }) => {
  const url = unreachable();
  await relays(page);
  for (const leave of [() => addDialog(page, 'relay').getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape')]) {
    await page.getByRole('button', { name: 'Add relay', exact: true }).click();
    await addDialog(page, 'relay').getByRole('textbox').fill(url);
    await leave();
    await expect(addDialog(page, 'relay')).toBeHidden();
  }
  await expect(messages(page)).toHaveCount(0);
  expect(await relayAdded(url)).toBe(false);
});

// ---- What the checks show

// US-D22
test('after a check a relay that answered shows Online with its name; one nobody answered for is not listed', async ({ page }) => {
  await relays(page, OURS);
  await total(page, 10);
  expect(new Set(await values(page, 'Name'))).toEqual(new Set(['relay']));
  expect(new Set(await values(page, 'Status'))).toEqual(new Set(['Online']));
  expect(await relayAdded(listed.nobody)).toBe(true);
  await relays(page, `filter=address:contains:${listed.nobody.split('#')[1]}`);
  await total(page, 0);
  // The image the relay answered with: the stack's relay has none.
});

// US-D23, US-D24, US-D5 come last: they take the relay down and check again, which every relay's history shows.
test('after a check that finds no one at the relay\'s address it shows Offline with the name it had, and its uptime and history say so', async ({ page }) => {
  test.setTimeout(600_000);
  await relays(page, OURS);
  deleteRelayAddress();
  await validate('relays');
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect.poll(async () => [...new Set(await values(page, 'Status'))]).toEqual(['Offline']);
  await total(page, 10);
  expect(new Set(await values(page, 'Name'))).toEqual(new Set(['relay']));
  for (const period of ['Uptime 7d', '30d', '90d']) expect(new Set(await values(page, period))).toEqual(new Set(['50%']));
  for (const checked of await values(page, 'Checked')) expect(checked).toMatch(new RegExp(`^${AGO}$`));
  await looks(page, 'relays-offline', tableMasked(page));

  await openRelayPage(page);
  await status(page, 'Offline');
  expect(await uptimes(page)).toEqual(['50%', '50%', '50%']);
  await expect(changes(page)).toHaveCount(2);
  await expect(changes(page).nth(0).getByRole('cell')).toHaveText([DATE_TIME, 'Offline']);
  await expect(changes(page).nth(1).getByRole('cell')).toHaveText([DATE_TIME, 'Online']);
  await expect(bars(page).last()).toHaveAttribute('title', /: offline( for a part of the day)?$/);
});
