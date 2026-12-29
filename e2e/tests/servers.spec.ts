// Epic B: the servers — their page, table, filters, labels, bulk mode, a server's
// page, adding a server, and what the catalog's check of them shows.
//
// The tests share one catalog set up once (beforeAll): servers added on the
// website, then checked by the servers validator, and some added after it, which
// stay unchecked. What a test changes — labels, filters — is its own browser's.
//
// What a run makes red, grey or green is on the approved screenshots.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  informingServer, downServer, i2pServer, onionServer, portServer, smpServer, token, xftpServer, yggServer, smpIdentity, strangerServer, unknownServer, type Address,
} from '../harness/hosts';
import { serverAdded } from '../harness/maintainer';
import {
  add, addDialog, allowClipboard, bars, cell, changes, chooseField, clipboard, condition, DATE_TIME, expectConditions, fact, filterBy, filterInAddress, filters,
  found, heldTo, lightness, lookAlike, looks, messages, open, opensTab, picker, qrText, rows, seen, stubMap, values as valuesOf, WEBSITE, type Condition, type Masked,
} from '../harness/site';
import { COMPLAINTS, serverGoesOffline } from '../harness/stack';
import { once } from '../harness/fixture';
import { validate } from '../harness/validators';

const ADDED = 'The server is added to the database. If the server is available, it will soon appear in the table for everyone.';

/** A certificate fingerprint: 32 bytes in base64url. */
const fingerprint = () => randomBytes(32).toString('base64url');

interface Catalog {
  online: Address; // answers, in Germany, and shares its identity with `sibling`
  sibling: Address;
  xftp: Address; // answers, in Germany
  xftpJp: Address; // the same XFTP server, in Japan: the same identity as `xftp`
  stranger: Address; // answers nothing as its identity is not the stack's: offline, with an identity of its own
  jp: Address; // answers, in Japan
  br: Address; // answers, in Brazil
  down: Address; // found in the Netherlands, does not answer
  tor: Address;
  i2p: Address;
  ygg: Address;
  unchecked: Address; // on a name nobody has: never checked
  long: Address; // the same, on a name of more than 30 characters
}
let catalog: Catalog;

/**
 * A server the database starts with, whose latest check found its info page: the stack has no HTTPS server whose
 * certificate the validator trusts, so every server the tests add is checked to have none.
 */
const INFORMING = { host: 'smp1.asriyan.me', identity: '64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E' };
/** One it starts with, online from 30 days ago until 4 days ago, and offline since. */
const LAPSED = 'xftp.example.com';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(900_000);
  catalog = await once<Catalog, Catalog>(
    'servers',
    async () => {
      const page = await browser.newPage();
      const c: Catalog = {
        online: smpServer('DE'), sibling: smpServer('DE'), xftp: xftpServer('DE'), xftpJp: xftpServer('JP'), stranger: strangerServer('JP'), jp: smpServer('JP'), br: smpServer('BR'),
        down: downServer(), tor: onionServer(), i2p: i2pServer(), ygg: yggServer(), unchecked: unknownServer(), long: unknownServer('a-server-with-quite-a-long-name'),
      };
      await open(page, '/#/servers?filter=none');
      for (const a of [c.online, c.sibling, c.xftp, c.xftpJp, c.stranger, c.jp, c.br, c.down, c.tor, c.i2p, c.ygg]) {
        expect(await add(page, 'server', a.uri)).toBe(ADDED);
      }
      await validate('servers');
      for (const a of [c.unchecked, c.long]) expect(await add(page, 'server', a.uri)).toBe(ADDED);
      await page.close();
      return { value: c, save: c };
    },
    (saved) => saved,
  );
});

// ---- helpers: the page as a person reads it

/** The servers of the stack, whatever their status. */
const OURS = 'filter=host:contains:e2e.test';

/** The servers page with filters in its address, so it shows what the test is about; with no condition, all of them. */
async function servers(page: Page, query = 'filter=none') {
  await open(page, `/#/servers?${query}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Servers', exact: true })).toBeVisible();
  await expect(found(page)).toBeVisible();
}

/** How a list shows a host: its last 30 characters when it is longer, with its port, if it has one, and an IPv6 address in brackets. */
const shown = (host: string) =>
  new RegExp(`^${host.length > 30 ? '…' : ''}\\[?${host.slice(-30).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]?(:\\d+)?$`);
const row = (page: Page, host: string) => page.getByRole('row').filter({ has: page.getByRole('link', { name: shown(host) }) });
/** The card of a server, where the table is a list of them. */
const card = (page: Page, host: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('link', { name: shown(host) }) });

/** The hosts of the rows of the table, in the order shown. */
async function hosts(page: Page): Promise<string[]> {
  await expect(rows(page).first()).toBeVisible();
  // The other link of a row, to the info page, is an icon.
  return (await rows(page).getByRole('link').allInnerTexts()).map((text) => text.trim()).filter(Boolean);
}
/** What the rows of the table show in the column `column`, in the order shown. */
const values = (page: Page, column: string) => valuesOf(rows(page), column);

/** What the table shows once nothing is loading and `host` is (or is not) in it. */
const shows = (page: Page, host: string) => expect(row(page, host)).toHaveCount(1);
const hides = (page: Page, host: string) => expect(row(page, host)).toHaveCount(0);

/** Ticks the check boxes of the rows of these servers, or unticks them. */
async function tick(page: Page, servers: Address[], on = true) {
  for (const { host } of servers) await row(page, host).getByRole('checkbox', { name: `Select ${host}` }).setChecked(on);
}

/** Sets a label on the row of a server, or clears it. */
async function label(page: Page, { host }: Address, name: 'Mark as added' | 'Mark as ignored' | 'Added' | 'Ignored') {
  await row(page, host).hover();
  await row(page, host).getByRole('button', { name, exact: true }).click();
}
const labelled = (page: Page, { host }: Address, name: string) => expect(row(page, host).getByRole('button', { name, exact: true })).toHaveCount(1);

/**
 * The servers page as its screenshots take it: the stack's servers alone, by host, whatever else the address asks
 * for. By the time of the latest check the order is that in which the validator checked them, which no run repeats,
 * and the other servers' uptimes move with the hour.
 */
async function screenshotted(page: Page, filter = 'host:contains:e2e.test') {
  await servers(page, `filter=${filter}&sortField=host&sortOrder=asc`);
  await expect(rows(page).first()).toBeVisible();
}

/**
 * What a run makes anew on the servers page, which a screenshot masks, under a dialog too: the counts, and in the
 * table the times, and the marks, made from the stack's identities.
 */
const tableMasked = (page: Page): Masked[] => {
  const beneath = { includeHidden: true };
  return [
    [page.getByRole('button', { name: /^\d+ (online|on Tor|countries)$/, ...beneath }), '6em'],
    [page.getByRole('cell', beneath).filter({ has: page.getByRole('checkbox', beneath) }).locator('svg'), '0'],
    [page.getByRole('main', beneath).getByRole('time', beneath), '10em'],
  ];
};
/** The servers page with an empty table, for the screenshot of a layer that would be over what a run makes anew. */
const NOTHING = 'filter=host:contains:nothing-has-this';

async function openServerPage(page: Page, { host }: { host: string }) {
  await servers(page, `filter=host:contains:${host}`);
  await row(page, host).getByRole('link', { name: shown(host) }).click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/servers/[0-9a-f-]{36}$`));
  await expect(page.getByRole('heading', { level: 1, name: shown(host) })).toBeVisible();
}
const main = (page: Page) => page.getByRole('main');
const qr = (page: Page) => page.getByRole('img', { name: 'QR code of the address' });

// ---- The page

// US-B1
test('the servers page: the text, the counts, the add button, the filters and the table', async ({ page, context }) => {
  await stubMap(context);
  await servers(page);
  await expect(main(page)).toContainText('Community-run SMP and XFTP servers. Anyone can add one anonymously, and each is checked every 12 hours.');
  await expect(page.getByRole('link', { name: 'SMP', exact: true })).toHaveAttribute('href', 'https://simplex.chat/docs/server.html#overview');
  await expect(page.getByRole('link', { name: 'XFTP', exact: true })).toHaveAttribute('href', 'https://simplex.chat/docs/xftp-server.html#overview');
  // Online at their latest check, in a country: the seven of the catalog, in three countries, and those the database starts with.
  const count = async (name: RegExp) => parseInt(await page.getByRole('button', { name }).innerText(), 10);
  await expect(page.getByRole('button', { name: /^\d+ online$/ })).toBeVisible();
  expect(await count(/^\d+ online$/)).toBeGreaterThanOrEqual(7);
  // The stack has no Tor network: a server on it is found there, and offline.
  expect(await count(/^\d+ on Tor$/)).toBe(0);
  expect(await count(/^\d+ countries$/)).toBeGreaterThanOrEqual(3);
  await expect(page.getByRole('button', { name: 'Add server', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'How to deploy your own server?' })).toHaveAttribute('href', '/#/faq');
  await expect(map(page)).toBeVisible();
  await expect(filters(page)).toBeVisible();
  await expect(found(page)).toHaveText(/^\d+ servers$/);
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Columns' })).toBeVisible();
  await expect(page.getByRole('columnheader', { name: 'Checked', exact: true })).toHaveAttribute('aria-sort', 'descending');
  await expect(pageSize(page)).toHaveText('50 per page');
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();
  await page.getByRole('button', { name: 'More actions' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Import labels', 'Export labels']);
  await screenshotted(page);
  await looks(page, 'servers', tableMasked(page));
});

const map = (page: Page) => page.getByRole('group', { name: 'Servers online by country' });
const country = (page: Page, name: string) => map(page).getByRole('button', { name: new RegExp(`^${name}, \\d+ servers?$`) });
const pageSize = (page: Page) => page.getByRole('combobox', { name: 'Page size' });

// The world map: the stack's own, with Germany, Japan, Brazil and the Netherlands (the website loads it from a CDN).
test.describe('the world map', () => {
  test.beforeEach(async ({ context }) => {
    await stubMap(context);
  });

  // US-B2
  test('the countries with servers online are coloured, the more servers the darker, and the others are not', async ({ page }) => {
    await servers(page);
    for (const name of ['Germany', 'Japan', 'Brazil']) await expect(country(page, name)).toBeVisible();
    // Germany has more of the catalog's servers online (three) than Japan (two), and Japan than Brazil (one).
    const [de, jp, br] = [await lightness(country(page, 'Germany')), await lightness(country(page, 'Japan')), await lightness(country(page, 'Brazil'))];
    expect(de).toBeLessThan(jp);
    expect(jp).toBeLessThan(br);
    // The Netherlands have a server, offline.
    await expect(map(page).getByRole('button', { name: /^Netherlands/ })).toHaveCount(0);
  });

  // US-B3
  test('hovering a coloured country shows its flag, its name and the number of its servers online', async ({ page }) => {
    await servers(page);
    await country(page, 'Japan').hover();
    // Both an SMP and an XFTP server of the catalog are online in Japan.
    await expect(page.getByRole('tooltip')).toHaveText(/^🇯🇵 Japan\s*·\s*2 servers$/);
    await country(page, 'Brazil').hover();
    await expect(page.getByRole('tooltip')).toHaveText(/^🇧🇷 Brazil\s*·\s*1 server$/);
  });

  // US-B4
  test('clicking a coloured country asks every group for the servers online there, its other conditions kept', async ({ page }) => {
    await servers(page, 'filter=status:is:offline;host:contains:e2e.test;location:not:tor|type:is:xftp');
    await country(page, 'Japan').click();
    await expectConditions(page, ['Host contains e2e.test', 'Status is Online', 'Location is 🇯🇵 Japan', 'Type is XFTP', 'Status is Online', 'Location is 🇯🇵 Japan']);
    await expect(found(page)).toHaveText('2 servers');
    await shows(page, catalog.jp.host);
    await shows(page, catalog.xftpJp.host);
  });
});

const COLUMNS = ['Type', 'Location', 'Status', 'Uptime 7d', '30d', '90d', 'Checked', 'Added', 'Labels'];

/** Fails unless the row of `host` shows these, by column. */
async function expectRow(page: Page, host: string, expected: Record<string, string | RegExp>) {
  await shows(page, host);
  for (const [column, text] of Object.entries(expected)) await expect(await cell(row(page, host), column), `${host}: ${column}`).toHaveText(text);
}

const AGO = /^(a few seconds|a minute|\d+ minutes?|an hour|\d+ hours?) ago$/;

// US-B5
test('the servers table: a row of a server online, one offline and one not checked yet', async ({ page }) => {
  await servers(page, 'filter=host:contains:.test');
  for (const name of ['Server', ...COLUMNS]) await expect(page.getByRole('columnheader', { name, exact: true })).toBeVisible();
  await expectRow(page, catalog.online.host, {
    Type: 'SMP', Location: '🇩🇪 Germany', Status: 'Online', 'Uptime 7d': '100%', '30d': '100%', '90d': '100%', Checked: AGO, Added: AGO,
  });
  await expectRow(page, catalog.xftp.host, { Type: 'XFTP', Status: 'Online' });
  await expectRow(page, catalog.down.host, { Location: '🇳🇱 Netherlands', Status: 'Offline', 'Uptime 7d': '0%', '30d': '0%', '90d': '0%' });
  await expectRow(page, catalog.unchecked.host, { Location: '', Status: 'Unknown', 'Uptime 7d': 'N/A', '30d': 'N/A', '90d': 'N/A', Checked: '', Added: AGO });
  // A host of more than 30 characters shows its last 30, whole on hover.
  expect(catalog.long.host.length).toBeGreaterThan(30);
  await expect(row(page, catalog.long.host).getByRole('link')).toHaveText(`…${catalog.long.host.slice(-30)}`);
  await expect(row(page, catalog.online.host).getByRole('link')).toHaveText(catalog.online.host);
  // No info page was found on it.
  await expect(row(page, catalog.online.host).getByRole('link', { name: 'Open info page' })).toHaveCount(0);
});

// US-B5
test('the mark of a server is the same for the servers of one identity, and another for another', async ({ page }) => {
  await servers(page, OURS);
  // The mark is a picture with nothing to say: it is compared as it is seen, no row hovered.
  const mark = ({ host }: Address) => row(page, host).getByRole('cell').first();
  expect(await lookAlike(mark(catalog.online), mark(catalog.sibling))).toBe(true);
  expect(await lookAlike(mark(catalog.online), mark(catalog.stranger))).toBe(false);
});

// US-B5, US-B30
test('Copy address, the check box and the labels show on the row hovered or focused; one ticked shows every box', async ({ page }) => {
  await servers(page, OURS);
  const [one, other] = [row(page, catalog.online.host), row(page, catalog.sibling.host)];
  const hidden = (r: Locator, host: string) => [
    r.getByRole('button', { name: 'Copy address' }), r.getByRole('button', { name: 'Mark as added' }), r.getByRole('button', { name: 'Mark as ignored' }), r.getByRole('checkbox', { name: `Select ${host}` }),
  ];
  await page.getByRole('heading', { level: 1 }).hover();
  for (const control of hidden(one, catalog.online.host)) await expect.poll(() => seen(control)).toBe(false);
  await one.hover();
  for (const control of hidden(one, catalog.online.host)) await expect.poll(() => seen(control)).toBe(true);
  for (const control of hidden(other, catalog.sibling.host)) await expect.poll(() => seen(control)).toBe(false);
  await page.getByRole('heading', { level: 1 }).hover();
  await other.getByRole('link').focus();
  for (const control of hidden(other, catalog.sibling.host)) await expect.poll(() => seen(control)).toBe(true);
  await tick(page, [catalog.online]);
  await page.getByRole('heading', { level: 1 }).hover();
  for (const { host } of [catalog.online, catalog.sibling, catalog.xftp]) await expect.poll(() => seen(row(page, host).getByRole('checkbox'))).toBe(true);
});

// US-B5
test('the head of the table stays in sight as the rows scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await servers(page);
  await rows(page).last().scrollIntoViewIfNeeded();
  await expect(rows(page).first()).not.toBeInViewport();
  await expect(page.getByRole('columnheader', { name: 'Status', exact: true })).toBeInViewport();
  await expect(page.getByRole('checkbox', { name: 'Select every server on the page' })).toBeInViewport();
});

// US-B5, US-B49
test('the location column shows Tor, I2P and Yggdrasil for the servers on them', async ({ page }) => {
  await servers(page);
  await expectRow(page, catalog.tor.host, { Location: '🧅 Tor' });
  await expectRow(page, catalog.i2p.host, { Location: '🧄 I2P' });
  await expectRow(page, catalog.ygg.host, { Location: '🌿 Yggdrasil' });
});

// US-B6
test('Copy address copies the server\'s whole address, and says so', async ({ page, context }) => {
  await allowClipboard(context);
  await servers(page, OURS);
  await row(page, catalog.online.host).hover();
  await row(page, catalog.online.host).getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(catalog.online.uri);
});

/** The one server of INFORMING: the database starts with another of its host, of another identity. */
const INFORMING_ONE = `filter=host:contains:${INFORMING.host};identity:contains:${INFORMING.identity}`;

// US-B7. A server reached over Tor, I2P or Yggdrasil has no info page here: none of those networks is in the stack.
// Nor has a server on a port that is not the default: no check the tests can cause finds an info page (US-B50), so
// the port in its address is left to the unit tests.
test('Open info page opens the server\'s info page in a new tab', async ({ page }) => {
  await servers(page, INFORMING_ONE);
  await expect(found(page)).toHaveText('1 server');
  expect(await opensTab(page, row(page, INFORMING.host).getByRole('link', { name: 'Open info page' }))).toBe(`https://${INFORMING.host}/`);
});

// US-B8
test('a server\'s row, anywhere but its controls, opens the server\'s page', async ({ page }) => {
  await openServerPage(page, catalog.online);
  await servers(page, OURS);
  await (await cell(row(page, catalog.online.host), 'Type')).click();
  await expect(page).toHaveURL(new RegExp(`${WEBSITE}/#/servers/[0-9a-f-]{36}$`));
  await expect(page.getByRole('heading', { level: 1, name: catalog.online.host })).toBeVisible();
});

// US-B8
test('the row\'s check box, labels and icons do not open the server\'s page', async ({ page, context }) => {
  await allowClipboard(context);
  await servers(page, INFORMING_ONE);
  const url = page.url();
  const r = row(page, INFORMING.host);
  await r.hover();
  await r.getByRole('checkbox').check();
  await r.getByRole('button', { name: 'Mark as added' }).click();
  await r.getByRole('button', { name: 'Mark as ignored' }).click();
  await r.getByRole('button', { name: 'Copy address' }).click();
  await opensTab(page, r.getByRole('link', { name: 'Open info page' }));
  expect(page.url()).toBe(url);
  await expect(r).toBeVisible();
});

// US-B9
test('How to deploy your own server? leads to the FAQ', async ({ page }) => {
  await servers(page);
  await page.getByRole('link', { name: 'How to deploy your own server?' }).click();
  await expect(page).toHaveURL(`${WEBSITE}/#/faq`);
  await expect(page.getByRole('heading', { level: 1, name: 'FAQ' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-B59, US-B30, US-B57
  test('each server is a card, its controls in sight, and there is no Columns', async ({ page, context }) => {
    await stubMap(context);
    await servers(page, `${OURS}&sortField=host&sortOrder=asc`);
    await expect(page.getByRole('table')).toHaveCount(0);
    const online = card(page, catalog.online.host);
    await expect(online).toContainText(/30d\s*100%/);
    for (const text of ['Online', 'SMP', '🇩🇪 Germany']) await expect(online.getByText(text, { exact: true })).toBeVisible();
    await expect(online).toContainText(/checked (a few seconds|a minute|\d+ minutes|an hour|\d+ hours) ago/);
    for (const control of [
      online.getByRole('checkbox', { name: `Select ${catalog.online.host}` }), online.getByRole('button', { name: 'Mark as added' }), online.getByRole('button', { name: 'Mark as ignored' }),
    ]) expect(await seen(control)).toBe(true);
    await expect(page.getByRole('button', { name: 'Columns' })).toHaveCount(0);
    await looks(page, 'servers-phone', [
      [main(page).getByRole('listitem').locator('svg:left-of(a)'), '0'],
      [main(page).getByRole('time'), '10em'],
      [page.getByRole('button', { name: /^\d+ (online|on Tor|countries)$/ }), '6em'],
    ]);
    await online.getByRole('link', { name: catalog.online.host }).tap();
    await expect(page.getByRole('heading', { level: 1, name: catalog.online.host })).toBeVisible();
  });
});

// ---- Filters

// US-B10
test('what a condition on the servers can be on', async ({ page }) => {
  await servers(page);
  await filters(page).getByRole('button', { name: 'Add filter' }).click();
  await expect(picker(page).getByRole('option')).toHaveText([
    'Status', 'Type', 'Location', 'Host', 'Identity', 'Info page', 'Complaints address', 'Label', 'Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Last check', 'Added',
  ]);
  for (const [field, choices] of [['Status', ['Online', 'Offline', 'Unknown']], ['Type', ['SMP', 'XFTP']], ['Info page', ['Yes', 'No']], ['Complaints address', ['Yes', 'No']], ['Label', ['Added', 'Ignored', 'None']]] as const) {
    await chooseField(page, field);
    const values = picker(page).getByRole('group', { name: field, exact: true });
    const boxes = values.getByRole('checkbox').or(values.getByRole('radio'));
    await expect(boxes).toHaveCount(choices.length);
    for (const [i, choice] of choices.entries()) await expect(boxes.nth(i)).toHaveAccessibleName(choice);
    await picker(page).getByRole('button', { name: 'Back to fields' }).click();
  }
});

/** Opens the stack's servers and those never checked, asks them for `asked`, and checks which are found of those named. */
async function finds(page: Page, asked: Condition, named: string, yes: Address[], no: Address[]) {
  await servers(page, 'filter=host:contains:.test');
  await filterBy(page, 'And', asked);
  await expect(condition(page, named)).toBeVisible();
  for (const { host } of yes) await shows(page, host);
  for (const { host } of no) await hides(page, host);
}

// US-B11
test('Host contains finds the servers by their host, in any case', async ({ page }) => {
  const { host } = catalog.online;
  await finds(page, { field: 'Host', typed: host.toUpperCase() }, `Host contains ${host.toUpperCase()}`, [catalog.online], [catalog.sibling, catalog.xftp]);
});

// US-B12
test('Identity contains finds the servers by their identity, in any case', async ({ page }) => {
  const part = smpIdentity().slice(2, 12).toUpperCase();
  await finds(page, { field: 'Identity', typed: part }, `Identity contains ${part}`, [catalog.online, catalog.sibling], [catalog.xftp, catalog.stranger]);
});

// US-B13
test('Type is finds the SMP servers, or the XFTP servers', async ({ page }) => {
  await finds(page, { field: 'Type', ticked: ['SMP'] }, 'Type is SMP', [catalog.online, catalog.down], [catalog.xftp]);
  await finds(page, { field: 'Type', ticked: ['XFTP'] }, 'Type is XFTP', [catalog.xftp], [catalog.online, catalog.down]);
});

// US-B14, US-B14b
test('Status is finds the servers online, offline, or not checked yet', async ({ page }) => {
  await finds(page, { field: 'Status', ticked: ['Online'] }, 'Status is Online', [catalog.online], [catalog.down, catalog.unchecked]);
  await finds(page, { field: 'Status', ticked: ['Offline'] }, 'Status is Offline', [catalog.down, catalog.stranger], [catalog.online, catalog.unchecked]);
  await finds(page, { field: 'Status', ticked: ['Unknown'] }, 'Status is Unknown', [catalog.unchecked, catalog.long], [catalog.online, catalog.down]);
});

// US-B15
test('Info page is finds the servers with an info page, or without one', async ({ page }) => {
  await servers(page);
  await filterBy(page, 'Add filter', { field: 'Info page', chosen: 'Yes' });
  await expect(row(page, INFORMING.host).first()).toBeVisible();
  await hides(page, catalog.online.host);
  await servers(page);
  await filterBy(page, 'Add filter', { field: 'Info page', chosen: 'No' });
  await shows(page, catalog.online.host);
  await hides(page, INFORMING.host);
});

// US-B16, US-B10
test('Location lists the locations of the servers, Tor, Yggdrasil and I2P first, then the countries by name, with a search', async ({ page }) => {
  await screenshotted(page);
  await filters(page).getByRole('button', { name: 'And', exact: true }).click();
  await chooseField(page, 'Location');
  const boxes = picker(page).getByRole('group', { name: 'Location' }).getByRole('checkbox');
  await expect(boxes.nth(3)).toBeVisible();
  const names = (await boxes.allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
  expect(names.slice(0, 3)).toEqual(['🧅 Tor', '🌿 Yggdrasil', '🧄 I2P']);
  const countries = names.slice(3).map((name) => name.slice(name.indexOf(' ') + 1));
  expect(countries).toEqual([...countries].sort((a, b) => a.localeCompare(b, 'en')));
  expect(countries).toEqual(expect.arrayContaining(['Brazil', 'Germany', 'Japan', 'Netherlands']));
  await looks(page, 'location-condition', tableMasked(page), true);
  await picker(page).getByPlaceholder('Search…').fill('germ');
  await expect(boxes).toHaveCount(1);
  await expect(boxes).toHaveAccessibleName('Germany');
});

// US-B17
test('Location is not hides the servers there', async ({ page }) => {
  await finds(page, { field: 'Location', asked: 'is not', ticked: ['Germany'] }, 'Location is not 🇩🇪 Germany', [catalog.jp, catalog.br, catalog.down], [catalog.online, catalog.xftp]);
});

// US-B18
test('Location is any of finds the servers in either', async ({ page }) => {
  await finds(
    page, { field: 'Location', ticked: ['Germany', 'Japan'] }, 'Location is any of 🇩🇪 Germany, 🇯🇵 Japan', [catalog.online, catalog.xftp, catalog.jp], [catalog.br, catalog.down, catalog.unchecked],
  );
});

// US-B20
test('Label is finds the servers I labelled so, and None those I did not', async ({ page }) => {
  await servers(page, OURS);
  await label(page, catalog.online, 'Mark as added');
  await label(page, catalog.xftp, 'Mark as ignored');
  await finds(page, { field: 'Label', ticked: ['Added'] }, 'Label is Added', [catalog.online], [catalog.xftp, catalog.sibling]);
  await finds(page, { field: 'Label', ticked: ['None'] }, 'Label is None', [catalog.sibling], [catalog.online, catalog.xftp]);
});

// US-B21
test('Uptime at least finds the servers whose uptime over the period is at least the number', async ({ page }) => {
  for (const field of ['Uptime 7d', 'Uptime 30d', 'Uptime 90d']) {
    await finds(page, { field, typed: '90' }, `${field} at least 90%`, [catalog.online], [catalog.down, catalog.unchecked]);
  }
  // Its uptime over 30 days is about 87%, 26 of them, and over 7 about 43%, three.
  await servers(page, `filter=host:contains:${LAPSED}`);
  await filterBy(page, 'And', { field: 'Uptime 30d', typed: '80' });
  await expect(found(page)).toHaveText('1 server');
  await filterBy(page, 'And', { field: 'Uptime 7d', typed: '80' });
  await expect(found(page)).toHaveText('0 servers');
});

// US-B22
test('a link with filters in its address opens the table with them set', async ({ page }) => {
  await servers(page, 'filter=type:is:xftp;status:is:online;location:not:jp,tor|host:contains:smp1.asriyan');
  await expectConditions(page, ['Type is XFTP', 'Status is Online', 'Location is not any of 🇯🇵 Japan, 🧅 Tor', 'Host contains smp1.asriyan']);
  await shows(page, catalog.xftp.host);
  await hides(page, catalog.xftpJp.host);
  await hides(page, catalog.online.host);
  await expect(row(page, INFORMING.host).first()).toBeVisible();
});

// US-B22c
test('a link with filters in the older form opens the table with the conditions they say, and its address becomes the present one', async ({ page }) => {
  await servers(page, 'filterProtocol=smp&filterStatus=true&filterCountriesList=DE&filterCountriesInclusive=true');
  await expectConditions(page, ['Type is SMP', 'Status is Online', 'Location is 🇩🇪 Germany']);
  await shows(page, catalog.online.host);
  await hides(page, catalog.xftp.host);
  await hides(page, catalog.jp.host);
  await expect.poll(() => (filterInAddress(page) as string[][])?.map((group) => group.map((c) => c.toLowerCase()))).toEqual([['location:is:de', 'status:is:online', 'type:is:smp']]);
  expect(page.url()).not.toContain('filterProtocol');
});

// US-B23
test('with no filter in the address: on a first visit Status is Online, later the filters last used', async ({ page, browser }) => {
  await open(page, '/#/servers');
  await expectConditions(page, ['Status is Online']);
  await expect(row(page, INFORMING.host).first()).toBeVisible();
  await hides(page, catalog.down.host);
  await filterBy(page, 'And', { field: 'Host', typed: 'e2e.test' });
  await filterBy(page, 'Or', { field: 'Status', ticked: ['Offline'] });
  await shows(page, catalog.down.host);
  await open(page, '/#/servers');
  await expectConditions(page, ['Status is Online', 'Host contains e2e.test', 'Status is Offline']);
  await shows(page, catalog.down.host);
  // Another person's browser has its own.
  const other = await browser.newPage();
  await open(other, '/#/servers');
  await expectConditions(other, ['Status is Online']);
  await other.close();
});

const GROUPS = 'filter=status:is:offline;location:is:de;host:contains:.test|type:is:xftp';
const count = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^\\d+ ${name}$`) });

// US-B24
test('online in the counts asks every group for Status is Online, its other conditions kept', async ({ page }) => {
  await servers(page, GROUPS);
  await count(page, 'online').click();
  await expectConditions(page, ['Status is Online', 'Location is 🇩🇪 Germany', 'Host contains .test', 'Type is XFTP', 'Status is Online']);
  await shows(page, catalog.online.host);
  await hides(page, catalog.down.host);
});

// US-B25
test('on Tor in the counts asks every group for the servers online on Tor, its other conditions kept', async ({ page }) => {
  await servers(page, GROUPS);
  await count(page, 'on Tor').click();
  await expectConditions(page, ['Status is Online', 'Location is 🧅 Tor', 'Host contains .test', 'Type is XFTP', 'Status is Online', 'Location is 🧅 Tor']);
  await expect(found(page)).toHaveText('0 servers');
});

// US-B26
test('countries in the counts asks every group for the servers online on no network, its other conditions kept', async ({ page }) => {
  await servers(page, GROUPS);
  await count(page, 'countries').click();
  const nowhere = 'Location is not any of 🧅 Tor +2';
  await expectConditions(page, ['Status is Online', nowhere, 'Host contains .test', 'Type is XFTP', 'Status is Online', nowhere]);
  await condition(page, nowhere).first().click();
  for (const name of ['Tor', 'Yggdrasil', 'I2P']) await expect(picker(page).getByRole('checkbox', { name, exact: true })).toBeChecked();
  await expect(picker(page).getByRole('checkbox', { checked: true })).toHaveCount(3);
  await page.keyboard.press('Escape');
  await shows(page, catalog.jp.host);
  await hides(page, catalog.down.host);
});

// ---- Sorting and pages

const title = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true });
const sortBy = (page: Page, name: string) => title(page, name).getByRole('button').click();
/** What the page's address says of `name`. */
const inAddress = (page: Page, name: string) => new URLSearchParams(page.url().split('?')[1]).get(name);

// US-B27
test('a column\'s title sorts the table by it from its first page, descending, then ascending', async ({ page }) => {
  await servers(page, 'filter=none&pageSize=5');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible();
  await sortBy(page, 'Type');
  await expect(title(page, 'Type')).toHaveAttribute('aria-sort', 'descending');
  await expect(page.getByText(/^Page 1 of \d+$/)).toBeVisible();
  await expect.poll(async () => (await values(page, 'Type'))[0]).toBe('XFTP');
  await sortBy(page, 'Type');
  await expect(title(page, 'Type')).toHaveAttribute('aria-sort', 'ascending');
  await expect.poll(async () => (await values(page, 'Type'))[0]).toBe('SMP');
  expect(inAddress(page, 'sortOrder')).toBe('asc');

  await servers(page, OURS);
  for (const [name, order] of [
    ['Server', (a: string, b: string) => (a < b ? 1 : -1)],
    ['Location', null], // by the country's code, which the table does not show: US-B27 says no more of it
    ['Status', (a: string, b: string) => (a > b ? -1 : 1)],
    ['Uptime 7d', (a: string, b: string) => parseInt(b) - parseInt(a)],
    ['30d', (a: string, b: string) => parseInt(b) - parseInt(a)],
    ['90d', (a: string, b: string) => parseInt(b) - parseInt(a)],
    ['Checked', null], // `a minute ago` does not tell the times of one check apart
    ['Added', null],
  ] as const) {
    await sortBy(page, name);
    // *Checked* is what the table is sorted by before any title is clicked, but not here, after others.
    await expect(title(page, name)).toHaveAttribute('aria-sort', 'descending');
    await expect(page.getByRole('columnheader').and(page.locator('[aria-sort=ascending], [aria-sort=descending]'))).toHaveCount(1);
    const shown = async () => (name === 'Server' ? hosts(page) : (await values(page, name)).filter((v) => v !== 'N/A'));
    if (order) {
      await expect.poll(async () => { const v = await shown(); return JSON.stringify(v) === JSON.stringify([...v].sort(order as any)); }).toBe(true);
    }
    await sortBy(page, name);
    await expect(title(page, name)).toHaveAttribute('aria-sort', 'ascending');
    if (order) {
      await expect.poll(async () => { const v = await shown(); return JSON.stringify(v) === JSON.stringify([...v].sort(order as any).reverse()); }).toBe(true);
    }
  }
});

// US-B22b
test('a link with a sort in its address opens the table sorted so', async ({ page }) => {
  await servers(page, 'filter=host:contains:e2e.test&sortField=host&sortOrder=asc');
  await expect(title(page, 'Server')).toHaveAttribute('aria-sort', 'ascending');
  const listed = await hosts(page);
  expect(listed.length).toBeGreaterThan(5);
  expect(listed).toEqual([...listed].sort());
});

// US-B28
test('the page size: that many servers a page, in the address, and 50 without one', async ({ page }) => {
  await servers(page, 'filter=host:contains:.test');
  await pageSize(page).click();
  await expect(page.getByRole('option')).toHaveText(['5', '10', '20', '50', '100']);
  await page.getByRole('option', { name: '5', exact: true }).click();
  await expect(pageSize(page)).toHaveText('5 per page');
  await expect(rows(page)).toHaveCount(5);
  expect(inAddress(page, 'pageSize')).toBe('5');
  await page.reload();
  await expect(pageSize(page)).toHaveText('5 per page');
  await expect(rows(page)).toHaveCount(5);
  await servers(page, 'filter=host:contains:.test&pageSize=10');
  await expect(pageSize(page)).toHaveText('10 per page');
  await expect(rows(page)).toHaveCount(10);
  await servers(page, 'filter=host:contains:.test');
  await expect(pageSize(page)).toHaveText('50 per page');
});

// US-B29
test('Next page and Previous page show the page from its start, each disabled when there is none that way', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await servers(page, 'filter=none&pageSize=10&sortField=host&sortOrder=asc');
  const [previous, next] = [page.getByRole('button', { name: 'Previous page' }), page.getByRole('button', { name: 'Next page' })];
  const pages = parseInt((await page.getByText(/^Page 1 of \d+$/).innerText()).split(' ').pop()!, 10);
  expect(pages).toBeGreaterThan(1);
  const first = await hosts(page);
  expect(first).toHaveLength(10);
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(page.getByText(`Page 2 of ${pages}`, { exact: true })).toBeVisible();
  expect(inAddress(page, 'pageNumber')).toBe('2');
  await expect.poll(async () => (await hosts(page)).some((host) => first.includes(host))).toBe(false);
  await expect(rows(page).first()).toBeInViewport();
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect.poll(() => hosts(page)).toEqual(first);
  await servers(page, `filter=none&pageSize=10&pageNumber=${pages}`);
  await expect(page.getByText(`Page ${pages} of ${pages}`, { exact: true })).toBeVisible();
  await expect(next).toBeDisabled();
});

// US-B52. The icon turns for as long as the list loads, too short to be caught as a person sees it.
test('Refresh fetches the table again', async ({ page, browser }) => {
  const a = unknownServer('refreshed');
  await servers(page, `filter=host:contains:${a.host}`);
  await expect(found(page)).toHaveText('0 servers');
  const other = await browser.newPage();
  await servers(other);
  expect(await add(other, 'server', a.uri)).toBe(ADDED);
  await other.close();
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await shows(page, a.host);
});

const columns = async (page: Page) => {
  await page.getByRole('button', { name: 'Columns' }).click();
  return page.getByRole('menu').getByRole('menuitemcheckbox');
};

// US-B57
test('Columns lists the columns of the table but Server, each ticked when shown', async ({ page }) => {
  await servers(page, NOTHING);
  const items = await columns(page);
  await expect(items).toHaveText(['Type', 'Location', 'Status', 'Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Checked', 'Added', 'Labels']);
  for (const item of await items.all()) await expect(item).toBeChecked();
  await looks(page, 'columns', tableMasked(page), true);
});

// US-B58
test('a column unticked in Columns is not in the table, and is in its place once ticked again', async ({ page }) => {
  await servers(page, OURS);
  const items = await columns(page);
  const titles = () => page.getByRole('columnheader', { includeHidden: true }).allInnerTexts().then((all) => all.map((t) => t.trim()).filter(Boolean));
  const all = await titles();
  await items.filter({ hasText: 'Location' }).click();
  await items.filter({ hasText: 'Uptime 30d' }).click();
  await expect(items.first()).toBeVisible();
  await expect.poll(titles).toEqual(all.filter((name) => !['Location', '30d'].includes(name)));
  await items.filter({ hasText: 'Location' }).click();
  await expect.poll(titles).toEqual(all.filter((name) => name !== '30d'));
});

// US-B58
test('the columns hidden stay hidden when the person comes back, and only for them', async ({ page, browser }) => {
  await servers(page, OURS);
  await (await columns(page)).filter({ hasText: 'Location' }).click();
  await page.keyboard.press('Escape');
  await expect(title(page, 'Location')).toHaveCount(0);
  const other = await browser.newPage();
  await servers(other, OURS);
  await expect(title(other, 'Location')).toBeVisible();
  await other.close();
  await servers(page, OURS);
  await expect(title(page, 'Type')).toBeVisible();
  await expect(title(page, 'Location')).toHaveCount(0);
});

// ---- Labels

// US-B30
test('the labels of a server: set by a click, cleared by another, always shown while set, kept in my browser', async ({ page, browser }) => {
  await servers(page, OURS);
  await label(page, catalog.online, 'Mark as added');
  await labelled(page, catalog.online, 'Added');
  // Neither the pointer nor the focus is on the row any more.
  await page.getByRole('heading', { level: 1 }).click();
  const added = row(page, catalog.online.host).getByRole('button', { name: 'Added', exact: true });
  await expect(added).toHaveAttribute('title', 'Added');
  await expect.poll(() => seen(row(page, catalog.online.host).getByRole('button', { name: 'Mark as ignored' }))).toBe(false);
  expect(await seen(added)).toBe(true);
  await label(page, catalog.sibling, 'Mark as ignored');
  await expect(row(page, catalog.sibling.host).getByRole('button', { name: 'Ignored', exact: true })).toHaveAttribute('title', 'Ignored');
  // Another person's browser has its own.
  const other = await browser.newPage();
  await servers(other, OURS);
  await labelled(other, catalog.online, 'Mark as added');
  await other.close();
  await servers(page, OURS);
  await labelled(page, catalog.online, 'Added');
  await labelled(page, catalog.online, 'Mark as ignored');
  await labelled(page, catalog.sibling, 'Ignored');
  await label(page, catalog.online, 'Added');
  await labelled(page, catalog.online, 'Mark as added');
});

const menuItem = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'More actions' }).click();
  return page.getByRole('menuitem', { name });
};
/** Chooses a file for **Import labels**. */
async function importLabels(page: Page, file: string) {
  const item = await menuItem(page, 'Import labels');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), item.click()]);
  await chooser.setFiles({ name: 'labels.json', mimeType: 'application/json', buffer: Buffer.from(file) });
}
/** What **Export labels** saves: the file's name and what is in it. */
async function exportLabels(page: Page): Promise<[string, string]> {
  const item = await menuItem(page, 'Export labels');
  const [download] = await Promise.all([page.waitForEvent('download'), item.click()]);
  const file = test.info().outputPath(`labels-${Date.now()}.json`);
  await download.saveAs(file);
  return [download.suggestedFilename(), await readFile(file, 'utf8')];
}
const importDialog = (page: Page) => page.getByRole('dialog', { name: 'Import labels' });

// US-B31, US-B32, US-B60
test('labels exported from one browser and imported in another are its labels, once it has confirmed', async ({ page, browser }) => {
  await servers(page, OURS);
  for (const a of [catalog.online, catalog.xftp, catalog.jp]) await label(page, a, 'Mark as added');
  await label(page, catalog.down, 'Mark as ignored');
  const [name, file] = await exportLabels(page);
  // The website is on another host here; the browser saves the colons of the time as underscores.
  expect(name).toMatch(/^127\.0\.0\.1_labels_\d{4}-\d{2}-\d{2}T\d{2}[:_]\d{2}[:_]\d{2}\.\d{3}Z\.json$/);

  const other = await browser.newPage();
  await servers(other, `${OURS}&sortField=host&sortOrder=asc`);
  await label(other, catalog.sibling, 'Mark as added');
  await servers(other, NOTHING);
  await importLabels(other, file);
  const dialog = importDialog(other);
  await expect(dialog).toContainText('The current labels in this browser will be replaced by the import:');
  await expect(dialog.getByRole('listitem')).toHaveText(['Label "added": 3 servers', 'Label "ignored": 1 server']);
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await looks(other, 'import-labels', tableMasked(other), true);
  await dialog.getByRole('button', { name: 'Replace labels' }).click();
  await expect(dialog).toBeHidden();
  await expect(messages(other)).toHaveText('Labels replaced');
  const replaced = async () => {
    for (const a of [catalog.online, catalog.xftp, catalog.jp]) await labelled(other, a, 'Added');
    await labelled(other, catalog.down, 'Ignored');
    await labelled(other, catalog.sibling, 'Mark as added');
  };
  // The list the file was imported over is empty: the conditions are removed, and the table has the labels at once.
  await filters(other).getByRole('button', { name: 'Clear all', exact: true }).click();
  await replaced();
  await servers(other, OURS);
  await replaced();
  await other.close();
});

// US-B32b
test('a file that is not one of labels is refused, and my labels stay', async ({ page }) => {
  await servers(page, OURS);
  await label(page, catalog.online, 'Mark as added');
  for (const file of ['not JSON', '{}', '[]', '"added"', '{"other": ["a"]}']) {
    await importLabels(page, file);
    await expect(messages(page).first(), file).toHaveText('The file is not a labels file');
    await expect(importDialog(page)).toBeHidden();
    await labelled(page, catalog.online, 'Added');
    await servers(page, OURS);
  }
  await labelled(page, catalog.online, 'Added');
});

// US-B33
test('Cancel, or Escape, leaves my labels as they were', async ({ page }) => {
  await servers(page, OURS);
  await label(page, catalog.online, 'Mark as added');
  for (const leave of [() => importDialog(page).getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape')]) {
    await importLabels(page, '{"added": [], "ignored": ["a"]}');
    await expect(importDialog(page)).toBeVisible();
    await leave();
    await expect(importDialog(page)).toBeHidden();
    await labelled(page, catalog.online, 'Added');
  }
  await servers(page, OURS);
  await labelled(page, catalog.online, 'Added');
});

// ---- Bulk mode

const mode = (page: Page, n: number) => page.getByRole('button', { name: `Bulk mode (${n})`, exact: true });
const noneTicked = async (page: Page) => {
  await expect(page.getByRole('button', { name: /^Bulk mode/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Deselect' })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /^Select /, checked: true })).toHaveCount(0);
};

// US-B34, US-B61
test('ticked rows count in Bulk mode, which needs two, and Deselect unticks them', async ({ page }) => {
  await servers(page, OURS);
  await noneTicked(page);
  await tick(page, [catalog.online]);
  await expect(mode(page, 1)).toBeDisabled();
  await expect(page.getByTitle('Select 2 or more servers')).toHaveText('Bulk mode (1)');
  await expect(page.getByRole('button', { name: 'Deselect' })).toBeVisible();
  await tick(page, [catalog.sibling]);
  await expect(mode(page, 2)).toBeEnabled();
  await tick(page, [catalog.online, catalog.sibling], false);
  await noneTicked(page);
  await tick(page, [catalog.online, catalog.sibling]);
  await page.getByRole('button', { name: 'Deselect' }).click();
  await noneTicked(page);
});

// US-B34
test('another page, page size, sort or filter unticks every server', async ({ page }) => {
  for (const change of [
    () => page.getByRole('button', { name: 'Next page' }).click(),
    async () => { await pageSize(page).click(); await page.getByRole('option', { name: '10', exact: true }).click(); },
    () => sortBy(page, 'Type'),
    () => filterBy(page, 'And', { field: 'Status', ticked: ['Online'] }),
  ]) {
    await servers(page, `${OURS}&pageSize=5`);
    await rows(page).first().getByRole('checkbox').check();
    await expect(mode(page, 1)).toBeVisible();
    await change();
    await noneTicked(page);
  }
});

// US-B53
test('the box in the head ticks every server on the page, and unticks them', async ({ page }) => {
  await servers(page, `${OURS}&pageSize=5`);
  const head = page.getByRole('checkbox', { name: 'Select every server on the page' });
  await head.check();
  await expect(mode(page, 5)).toBeEnabled();
  for (const r of await rows(page).all()) await expect(r.getByRole('checkbox')).toBeChecked();
  await head.uncheck();
  await noneTicked(page);
});

/** Ticks the servers and opens bulk mode. The table is sorted by host, so the dialog goes through them in the same order every run. */
async function bulk(page: Page, picks: Address[]) {
  await screenshotted(page);
  await tick(page, picks);
  await mode(page, picks.length).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const order = [...picks].sort((a, b) => (a.host < b.host ? -1 : 1));
  return { dialog, order };
}
/** Fails unless the dialog is at `place`, `1 of 3`, with the server `a`. */
async function at(dialog: Locator, place: string, a: Address) {
  await expect(dialog.getByText(place, { exact: true })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: shown(a.host) })).toBeVisible();
}
const click = (dialog: Locator, name: string) => dialog.getByText(name, { exact: true }).click();

/**
 * The dialog as its screenshot takes it, as the window shows it (the dialog and its backdrop are as tall as the
 * window), over the top of the page. What a run makes anew is masked: the QR code, checked to be that of `a`, the
 * mark, and what is so in the table beneath.
 */
async function looksBulk(page: Page, name: string, a: Address) {
  const dialog = page.getByRole('dialog');
  expect(await qrText(dialog.getByRole('img', { name: 'QR code of the address' }))).toBe(a.uri);
  await looks(page, name, [
    ...tableMasked(page),
    [dialog.getByRole('img', { name: 'QR code of the address' }), '0'],
    [dialog.getByRole('heading').locator('svg'), '0'],
  ], true);
}

// US-B35
test('Bulk mode shows the first server ticked, as the table lists them, in a dialog', async ({ page, context }) => {
  await allowClipboard(context);
  const { dialog, order } = await bulk(page, [catalog.xftp, catalog.online, catalog.sibling]);
  await at(dialog, '1 of 3', order[0]);
  for (const text of ['Online', order[0].uri.startsWith('xftp') ? 'XFTP' : 'SMP', '🇩🇪 Germany']) await expect(dialog.getByText(text, { exact: true })).toBeVisible();
  await expect(dialog.getByRole('term')).toHaveText(['7 days', '30 days', '90 days']);
  await expect(dialog.getByRole('definition')).toHaveText(['100%', '100%', '100%']);
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Mark as added' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Back' })).toHaveCount(0);
  await looksBulk(page, 'bulk-first', order[0]);
  await dialog.getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(order[0].uri);
});

// US-B36, US-B37
test('Next shows the next server, Back the one before; on the last one Next reads Close and closes the dialog', async ({ page }) => {
  const { dialog, order } = await bulk(page, [catalog.online, catalog.sibling, catalog.xftp]);
  await click(dialog, 'Next');
  await at(dialog, '2 of 3', order[1]);
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Mark as added' })).toBeVisible();
  await click(dialog, 'Back');
  await at(dialog, '1 of 3', order[0]);
  await click(dialog, 'Next');
  await click(dialog, 'Next');
  await at(dialog, '3 of 3', order[2]);
  await expect(dialog.getByRole('button', { name: 'Next', exact: true })).toHaveCount(0);
  await looksBulk(page, 'bulk-last', order[2]);
  // The dialog's ✕ is named Close too: the button is the first of the two.
  await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
  await expect(dialog).toBeHidden();
});

// US-B38
test('Mark as added sets the label Added, goes on as Next does, and is kept in my browser', async ({ page }) => {
  const { dialog, order } = await bulk(page, [catalog.online, catalog.sibling]);
  await dialog.getByRole('button', { name: 'Mark as added' }).click();
  await at(dialog, '2 of 2', order[1]);
  await dialog.getByRole('button', { name: 'Mark as added' }).click();
  await expect(dialog).toBeHidden();
  for (const a of order) await labelled(page, a, 'Added');
  await servers(page, OURS);
  for (const a of order) await labelled(page, a, 'Added');
  await labelled(page, catalog.xftp, 'Mark as added');
});

// US-B39
test('the dialog\'s ✕ and Escape close it', async ({ page }) => {
  const { dialog } = await bulk(page, [catalog.online, catalog.sibling]);
  // On the first of two servers there is no other Close.
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await mode(page, 2).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

// ---- A server's page

const uptimes = (page: Page) => Promise.all(['7 days', '30 days', '90 days'].map(async (period) => (await fact(page, period)).innerText()));

// US-B40
test('a server\'s page: its host, its status, its facts, the QR code and its history', async ({ page, context }) => {
  await allowClipboard(context);
  await openServerPage(page, catalog.online);
  await expect(page).toHaveTitle(`${catalog.online.host} · SimpleX Catalog`); // US-A18
  await expect(main(page).getByRole('link', { name: 'Servers', exact: true })).toBeVisible();
  await expect(main(page).getByText('Online', { exact: true }).first()).toBeVisible();
  await expect(main(page).getByText('SMP', { exact: true })).toBeVisible();
  expect(await uptimes(page)).toEqual(['100%', '100%', '100%']);
  await expect(await fact(page, 'Location')).toHaveText('🇩🇪 Germany');
  await expect(await fact(page, 'Info page')).toHaveText('None');
  await expect(await fact(page, 'Identity')).toContainText(catalog.online.identity);
  // Every SMP server of the stack has the identity of the stack's SMP server: the others are many.
  await expect((await fact(page, 'Identity')).getByRole('link')).toHaveText(/^There are \d+ more servers with this identity$/);
  await expect(await fact(page, 'Checked')).toHaveText(AGO);
  await expect(await fact(page, 'Added')).toHaveText(AGO);
  // The stack's SMP server gives no address for complaints.
  await expect(await fact(page, 'Complaints address')).toHaveText('Not specified');
  await expect(page.getByText('Scan it in SimpleX', { exact: true })).toBeVisible();
  expect(await qrText(qr(page))).toBe(catalog.online.uri);
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'The last 90 days, none of them with an offline check' })).toBeVisible();
  await expect(bars(page)).toHaveCount(90);
  await expect(bars(page).last()).toHaveAttribute('title', /^[A-Z][a-z]{2} \d{1,2}, \d{4}: online$/);
  await expect(bars(page).first()).toHaveAttribute('title', /: no check$/);
  await expect(changes(page)).toHaveCount(1);
  await expect(changes(page).getByRole('cell')).toHaveText([DATE_TIME, 'Online']);
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
  await looks(page, 'server', serverMasked(page));
  await main(page).getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(catalog.online.uri);
});

/** A server's identity on its page, and the link to those that share it. */
const identityOf = (page: Page) => main(page).getByRole('definition').filter({ hasText: /^[\w-]{43}/ });

/** What a run makes anew on a server's page, which a screenshot masks: its mark, its identity and the QR code of an address with it, how many servers share it so far, and the times. */
const serverMasked = (page: Page): Masked[] => [
  [main(page).locator('svg:left-of(h1)').first(), '0'],
  [identityOf(page), '0'],
  [qr(page), '0'],
  [main(page).getByText(/ ago$/).and(page.getByRole('time')), '10em'],
  [changes(page).getByText(DATE_TIME), '14em'],
];

// US-B40, US-B30
test('the labels of a server on its page', async ({ page }) => {
  await openServerPage(page, catalog.online);
  await main(page).getByRole('button', { name: 'Mark as added' }).click();
  await main(page).getByRole('button', { name: 'Mark as ignored' }).click();
  await expect(main(page).getByRole('button', { name: 'Added', exact: true })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Ignored', exact: true })).toBeVisible();
  await main(page).getByRole('button', { name: 'Ignored', exact: true }).click();
  await expect(main(page).getByRole('button', { name: 'Mark as ignored' })).toBeVisible();
  await servers(page, OURS);
  await labelled(page, catalog.online, 'Added');
  await labelled(page, catalog.online, 'Mark as ignored');
});

// US-B40
test('the page of a server not checked yet', async ({ page }) => {
  await openServerPage(page, catalog.long);
  await expect(main(page).getByText('Unknown', { exact: true })).toBeVisible();
  expect(await uptimes(page)).toEqual(['N/A', 'N/A', 'N/A']);
  await expect(await fact(page, 'Location')).toHaveText('Not known yet');
  await expect(await fact(page, 'Info page')).toHaveText('None');
  await expect(await fact(page, 'Checked')).toHaveText('Not checked yet');
  await expect(await fact(page, 'Complaints address')).toHaveText('Not specified');
  await expect(page.getByText('No availability data yet.', { exact: true })).toBeVisible();
  // Its host is made anew too.
  await looks(page, 'server-unchecked', [...serverMasked(page), [page.getByRole('heading', { level: 1 }), '20em']]);
});

// US-B40
test('the page of a server offline', async ({ page }) => {
  await openServerPage(page, catalog.down);
  await expect(main(page).getByText('Offline', { exact: true }).first()).toBeVisible();
  expect(await uptimes(page)).toEqual(['0%', '0%', '0%']);
  await expect(page.getByRole('img', { name: 'The last 90 days, 1 of them with an offline check' })).toBeVisible();
  await expect(bars(page).last()).toHaveAttribute('title', /: offline$/);
  await expect(changes(page).getByRole('cell')).toHaveText([DATE_TIME, 'Offline']);
  await looks(page, 'server-offline', serverMasked(page));
});

// US-B65: a server whose status changed more than 6 times is in the catalog as large as production alone: volume.spec.ts.

// US-B40
test('the history of a server that was online and then offline: each change, the latest first, and its days', async ({ page }) => {
  await openServerPage(page, { host: LAPSED });
  await expect(changes(page)).toHaveCount(2);
  await expect(changes(page).nth(0)).toContainText('Offline');
  await expect(changes(page).nth(1)).toContainText('Online');
  const days = await Promise.all((await bars(page).all()).map(async (bar) => (await bar.getAttribute('title'))!.split(': ')[1]));
  expect(days).toHaveLength(90);
  expect(new Set(days)).toEqual(new Set(['no check', 'online', 'offline', ...(days.includes('offline for a part of the day') ? ['offline for a part of the day'] : [])]));
  expect(days.lastIndexOf('online')).toBeLessThan(days.indexOf('offline'));
});

// US-B40, US-B7
test('the info page of a server is a link on its page', async ({ page }) => {
  await servers(page, INFORMING_ONE);
  await row(page, INFORMING.host).getByRole('link', { name: INFORMING.host }).click();
  const link = main(page).getByRole('link', { name: `https://${INFORMING.host}`, exact: true });
  await expect(await fact(page, 'Info page')).toHaveText(`https://${INFORMING.host}`);
  expect(await opensTab(page, link)).toBe(`https://${INFORMING.host}/`);
});

test.describe('a server\'s page on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-B40
  test('the history has a bar for each of the last 45 days', async ({ page }) => {
    await servers(page, OURS);
    await card(page, catalog.online.host).getByRole('link', { name: catalog.online.host }).tap();
    await expect(page.getByRole('img', { name: 'The last 45 days, none of them with an offline check' })).toBeVisible();
    await expect(bars(page)).toHaveCount(45);
    await heldTo(identityOf(page), 4);
    await looks(page, 'server-phone', serverMasked(page));
  });
});

// US-B64
test('← Servers leads back to the list as I left it, at the place I left it at', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await servers(page, 'filter=none&sortField=host&sortOrder=asc&pageSize=10');
  const first = await hosts(page);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText(/^Page 2 of \d+$/)).toBeVisible();
  await expect.poll(() => hosts(page)).not.toEqual(first);
  const listed = await hosts(page);
  const last = rows(page).last();
  await last.scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport();
  const url = page.url();
  await last.getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await main(page).getByRole('link', { name: 'Servers', exact: true }).click();
  await expect(page).toHaveURL(url);
  await expect.poll(() => hosts(page)).toEqual(listed);
  await expect(title(page, 'Server')).toHaveAttribute('aria-sort', 'ascending');
  await expect(last).toBeInViewport();
});

// US-B41
test('the link to the servers of the same identity opens the table with them', async ({ page }) => {
  // The XFTP server is added twice, under two names: one more server of its identity.
  await openServerPage(page, catalog.xftp);
  await page.getByRole('link', { name: 'There is 1 more server with this identity', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/servers\\?`));
  await expectConditions(page, [`Identity contains ${catalog.xftp.identity}`]);
  await expect(found(page)).toHaveText('2 servers');
  await shows(page, catalog.xftp.host);
  await shows(page, catalog.xftpJp.host);
});

// US-B42
test('a page of a server the catalog does not have says so, and leads to all of them', async ({ page }) => {
  await open(page, '/#/servers/00000000-0000-0000-0000-000000000000');
  await expect(main(page).getByText('Server not found', { exact: true })).toBeVisible();
  await looks(page, 'server-not-found');
  await main(page).getByRole('link', { name: 'All servers' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Servers' })).toBeVisible();
});

// ---- Adding a server

// US-B43
test('Add server asks for the server\'s address', async ({ page }) => {
  await servers(page, NOTHING);
  await page.getByRole('button', { name: 'Add server', exact: true }).click();
  const dialog = addDialog(page, 'server');
  await expect(dialog).toContainText('Paste its SMP or XFTP address.');
  const field = dialog.getByRole('textbox', { name: 'Address of the server' });
  await expect(field).toHaveAttribute('placeholder', 'smp://identity@smp.example.com');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  const send = dialog.getByRole('button', { name: 'Add server', exact: true });
  await expect(send).toBeDisabled();
  await looks(page, 'add-server', tableMasked(page), true);
  await field.fill('smp');
  await expect(send).toBeEnabled();
  await field.fill('');
  await expect(send).toBeDisabled();
});

// US-B44
test('a server entered is added, and is in the table at once, Unknown until its first check', async ({ page }) => {
  const a = unknownServer('entered');
  await servers(page, `filter=host:contains:${a.host}`);
  await expect(found(page)).toHaveText('0 servers');
  expect(await add(page, 'server', a.uri)).toBe(ADDED);
  await expectRow(page, a.host, { Status: 'Unknown', Type: 'SMP' });
  // Not with the condition of a first visit: it is not online yet.
  await servers(page, 'filter=status:is:online');
  await hides(page, a.host);
});

// US-B44
test('a SMP or XFTP address is added in every form: with a port, a password, several hosts, an IP address, a padded fingerprint', async ({ page }) => {
  const name = () => `form-${token()}.nowhere.test`;
  const [a, b, c, d, e] = [name(), name(), name(), name(), name()];
  // [the address, the hosts it names as the table shows them]
  const forms: [string, string[]][] = [
    [`xftp://${fingerprint()}@${a}:443`, [a]],
    [`smp://${fingerprint()}:pa55w0rd!@${b}`, [b]],
    [`smp://${fingerprint()}@${c},${d}:5224`, [c, d]],
    [`smp://${fingerprint()}@203.0.113.7`, ['203.0.113.7']],
    [`smp://${fingerprint()}@[2001:db8::1]:5223`, ['2001:db8::1']],
    // public addresses next to the private ranges, on both sides
    ...['11.0.0.1', '172.15.255.255', '172.32.0.1', '169.253.255.255', '192.167.255.255', '192.169.0.1'].map(
      (host): [string, string[]] => [`smp://${fingerprint()}@${host}`, [host]],
    ),
    // the fingerprint as a server prints it, with its padding
    [`smp://${fingerprint()}=@${e}`, [e]],
  ];
  await servers(page);
  for (const [address, named] of forms) {
    expect(await add(page, 'server', address), address).toBe(ADDED);
    for (const host of named) await shows(page, host);
  }
});

// US-B45
test('an address with several hosts adds a server for each, with the same identity', async ({ page }) => {
  const identity = fingerprint();
  const [first, second] = [`several-${token()}.nowhere.test`, `several-${token()}.nowhere.test`];
  await servers(page, `filter=identity:contains:${identity}`);
  await expect(found(page)).toHaveText('0 servers');
  expect(await add(page, 'server', `smp://${identity}@${first},${second}`)).toBe(ADDED);
  await expect(found(page)).toHaveText('2 servers');
  await shows(page, first);
  await shows(page, second);
});

// US-B46
test('an address the catalog has already is accepted the same way, and changes nothing', async ({ page }) => {
  await servers(page, `filter=host:contains:${catalog.online.host}`);
  await expect(found(page)).toHaveText('1 server');
  expect(await add(page, 'server', catalog.online.uri)).toBe(ADDED);
  await servers(page, `filter=host:contains:${catalog.online.host}`);
  await expect(found(page)).toHaveText('1 server');
  await expectRow(page, catalog.online.host, { Status: 'Online' });
});

// US-B47
test('an address that is not a SMP or XFTP server\'s address is refused with the reason, and nothing is added', async ({ page }) => {
  const id = fingerprint();
  const host = `refused-${token()}.nowhere.test`;
  const refused: [string, string][] = [
    // not of the form: not an address, no identity, an identity that is not 32 bytes, a port above 65535, a host that cannot be
    // read, a path, a query, a fragment
    ['https://smp.example.com', 'Invalid URI format'],
    ['smp://smp.example.com', 'Invalid URI format'],
    ['not an address', 'Invalid URI format'],
    ['1001', 'Invalid URI format'],
    [`ftp://${id}@${host}`, 'Invalid URI format'],
    [`smp://${randomBytes(20).toString('base64url')}@${host}`, 'Invalid URI format'],
    [`smp://${id}@${host}:99999`, 'Invalid URI format'],
    [`smp://${id}@a;b`, 'Invalid URI format'],
    [`smp://${id}@${host}/path`, 'Invalid URI format'],
    [`smp://${id}@${host}?x=1`, 'Invalid URI format'],
    [`smp://${id}@${host}#x`, 'Invalid URI format'],
    // the forbidden hosts: localhost, loopback, private and link-local addresses, alone, with a port, and among others
    ...['localhost', 'LOCALHOST', 'localhost:5223', '127.0.0.1', '127.255.255.254', '10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.0.5', '169.254.1.1', '[::1]', '[fc00::1]', '[fe80::1]:5223'].map(
      (forbidden): [string, string] => [`smp://${id}@${forbidden}`, 'Hostname is not allowed'],
    ),
    [`xftp://${id}@${host},10.0.0.1`, 'Hostname is not allowed'],
    // one port for all the hosts, at the end
    [`smp://${id}@${host}:5224,other.${host}`, 'Invalid URI format'],
  ];
  await servers(page, NOTHING);
  for (const [address, reason] of refused) {
    expect(await add(page, 'server', address), address).toBe(reason);
    // The dialog stays open, with what was entered.
    await expect(addDialog(page, 'server').getByRole('textbox')).toHaveValue(address);
  }
  await add(page, 'server', 'https://smp.example.com');
  await looks(page, 'add-server-refused', tableMasked(page), true);
  // Nothing is added: not the public host of an address that names a forbidden one too.
  await servers(page, `filter=host:contains:${host}`);
  await expect(found(page)).toHaveText('0 servers');
  expect(await serverAdded(host)).toBe(false);
});

// US-B47b
test('an address added while the catalog cannot be reached is not, and the dialog says so', async ({ page, context }) => {
  const a = unknownServer('unreached');
  await servers(page);
  await context.setOffline(true);
  expect(await add(page, 'server', a.uri)).toBe('The server could not be added. Check your connection and try again.');
  await expect(addDialog(page, 'server').getByRole('textbox')).toHaveValue(a.uri);
  // Once it can be reached, the same is added from there.
  await context.setOffline(false);
  await addDialog(page, 'server').getByRole('button', { name: 'Add server', exact: true }).click();
  await expect(messages(page)).toHaveText(ADDED);
  await shows(page, a.host);
});

// US-B54
test('Cancel, or Escape, closes the dialog, and nothing is added', async ({ page }) => {
  const a = unknownServer('cancelled');
  await servers(page);
  for (const leave of [() => addDialog(page, 'server').getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape')]) {
    await page.getByRole('button', { name: 'Add server', exact: true }).click();
    await addDialog(page, 'server').getByRole('textbox').fill(a.uri);
    await leave();
    await expect(addDialog(page, 'server')).toBeHidden();
  }
  await expect(messages(page)).toHaveCount(0);
  expect(await serverAdded(a.host)).toBe(false);
});

// ---- What the checks show

// US-B48
test('after a check a server answering shows Online, one that does not Offline, and the check is in its history', async ({ page }) => {
  await servers(page, OURS);
  await expectRow(page, catalog.online.host, { Status: 'Online', Checked: AGO });
  await expectRow(page, catalog.xftp.host, { Status: 'Online', Checked: AGO });
  await expectRow(page, catalog.down.host, { Status: 'Offline', Checked: AGO });
  await expectRow(page, catalog.stranger.host, { Status: 'Offline', Checked: AGO });
  await openServerPage(page, catalog.stranger);
  // No other server has its identity: its page says nothing of others.
  await expect(await fact(page, 'Identity')).toHaveText(catalog.stranger.identity);
  await expect(changes(page).getByRole('cell')).toHaveText([DATE_TIME, 'Offline']);
});

// US-B49
test('after a check the location of a server is the country of its host, or the network it is on', async ({ page }) => {
  await servers(page);
  for (const [{ host }, Location] of [
    [catalog.online, '🇩🇪 Germany'], [catalog.jp, '🇯🇵 Japan'], [catalog.br, '🇧🇷 Brazil'], [catalog.tor, '🧅 Tor'], [catalog.i2p, '🧄 I2P'], [catalog.ygg, '🌿 Yggdrasil'], [catalog.unchecked, ''],
  ] as const) await expectRow(page, host, { Location });
});

// US-B50: a server's info page is found by asking its host over HTTPS for a page that mentions SimpleX, through the
// stack's gateway; the stack has no HTTPS server whose certificate the validator trusts, so a check that finds one is
// not caused from outside: left to the unit tests, the port it asks at with it.

// US-B51
test('after a check a server\'s uptime is the share of the hours it was Online', async ({ page }) => {
  await servers(page, 'filter=host:contains:.test');
  await expectRow(page, catalog.online.host, { 'Uptime 7d': '100%', '30d': '100%', '90d': '100%' });
  await expectRow(page, catalog.down.host, { 'Uptime 7d': '0%', '30d': '0%', '90d': '0%' });
  await expectRow(page, catalog.unchecked.host, { 'Uptime 7d': 'N/A', '30d': 'N/A', '90d': 'N/A' });
  // First checked 30 days ago, online until four days ago: 3 days of 7, 26 of 30, and the hours before its first check do not count.
  await servers(page, `filter=host:contains:${LAPSED}`);
  await expectRow(page, LAPSED, { 'Uptime 7d': /^4[0-9]%$/, '30d': /^8[5-9]%$/, '90d': /^8[5-9]%$/ });
});

// ---- A server's address for complaints, and a server that stops answering and answers again
//
// Its servers are added and checked after every other test of the file has run, so the screens those compare
// (the map, the tables) are those of the catalog above. A server takes only a SimpleX contact link as its address
// for complaints and does not start with anything else (harness/stack.ts), so a server that answers with one that is
// not a SimpleX address, which US-B40 and US-B56b also cover, is not caused from outside: left to the unit tests.

interface Complaining {
  https: Address; // answers, in Germany, and gives COMPLAINTS.https for complaints
  simplex: Address; // answers, in Germany, and gives COMPLAINTS.simplex for complaints
  none: Address; // answers, in Germany, and sends its information with no address for complaints
  leaving: Address; // as `https`, on a server of its own, which the last tests stop
}

test.describe('a server\'s address for complaints', () => {
  let complaining: Complaining;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(900_000);
    complaining = await once<Complaining, Complaining>(
      'servers-complaints',
      async () => {
        const page = await browser.newPage();
        const c: Complaining = {
          https: informingServer('smp-complaints'),
          simplex: informingServer('smp-complaints-simplex'),
          none: informingServer('smp-no-complaints'),
          leaving: informingServer('smp-complaints-leaving'),
        };
        await open(page, '/#/servers?filter=none');
        for (const a of [c.https, c.simplex, c.none, c.leaving]) expect(await add(page, 'server', a.uri)).toBe(ADDED);
        await validate('servers');
        await page.close();
        return { value: c, save: c };
      },
      (saved) => saved,
    );
  });

  const complaints = (page: Page) => fact(page, 'Complaints address');
  const addressLink = async (page: Page, address: string) => (await complaints(page)).getByRole('link', { name: address, exact: true });
  const status = (page: Page, text: 'Online' | 'Offline') => expect(main(page).getByText(text, { exact: true }).first()).toBeVisible();

  // US-B40
  test('a server\'s page shows the address it gives for complaints, as a link reading it, whole on hover', async ({ page }) => {
    await openServerPage(page, complaining.https);
    const link = await addressLink(page, COMPLAINTS.https);
    await expect(link).toBeVisible();
    await expect(link).toHaveAccessibleDescription(COMPLAINTS.https);
    await expect(await complaints(page)).toHaveText(COMPLAINTS.https);
    await expect(page.getByText(/more servers? with this identity/)).toHaveCount(0);
    await looks(page, 'server-complaints-address', serverMasked(page));
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    // US-B40
    test('an address for complaints wider than its place is cut with …, and the link still reads it whole', async ({ page }) => {
      await servers(page, `filter=host:contains:${complaining.https.host}`);
      await card(page, complaining.https.host).getByRole('link', { name: complaining.https.host }).tap();
      const link = await addressLink(page, COMPLAINTS.https);
      await expect(link).toHaveAccessibleDescription(COMPLAINTS.https);
      const cut = await link.evaluate((element) => ({
        wider: element.scrollWidth > element.clientWidth, inSight: element.getBoundingClientRect().right <= innerWidth, ends: getComputedStyle(element).textOverflow,
      }));
      expect(cut).toEqual({ wider: true, inSight: true, ends: 'ellipsis' });
      await heldTo(identityOf(page), 4);
      await looks(page, 'server-complaints-address-phone', serverMasked(page));
    });
  });

  // US-B55
  test('the address given for complaints opens in a new tab', async ({ page }) => {
    await openServerPage(page, complaining.https);
    const before = page.url();
    expect(await opensTab(page, await addressLink(page, COMPLAINTS.https))).toBe(COMPLAINTS.https);
    expect(page.url()).toBe(before);
    // Following a `simplex:` link hands it to SimpleX, which the browser of the tests has not: where it leads is checked, not followed.
    await openServerPage(page, complaining.simplex);
    const link = await addressLink(page, COMPLAINTS.simplex);
    await expect(link).toHaveAttribute('href', COMPLAINTS.simplex);
    await expect(link).toHaveAttribute('target', '_blank');
  });

  // US-B56
  test('after a check a server shows the SimpleX address it answered with for complaints', async ({ page }) => {
    await openServerPage(page, complaining.https);
    await expect(await addressLink(page, COMPLAINTS.https)).toBeVisible();
    await openServerPage(page, complaining.simplex);
    await expect(await addressLink(page, COMPLAINTS.simplex)).toBeVisible();
  });

  // US-B56b
  test('after a check a server that answered with no address for complaints shows Not specified', async ({ page }) => {
    // One that sends its information without it, and the stack's SMP server, which sends none.
    for (const a of [complaining.none, catalog.online]) {
      await openServerPage(page, a);
      await status(page, 'Online');
      await expect(await complaints(page)).toHaveText('Not specified');
      await expect((await complaints(page)).getByRole('link')).toHaveCount(0);
    }
  });

  // US-B66
  test('Complaints address is finds the servers whose page gives one, or those whose page reads Not specified', async ({ page }) => {
    const [giving, silent] = [[complaining.https, complaining.simplex], [complaining.none, catalog.online, catalog.xftp, catalog.down, catalog.unchecked]];
    await finds(page, { field: 'Complaints address', chosen: 'Yes' }, 'Complaints address is Yes', giving, silent);
    await finds(page, { field: 'Complaints address', chosen: 'No' }, 'Complaints address is No', silent, giving);
    // One before its first check reads so too.
    await openServerPage(page, catalog.unchecked);
    await expect(await complaints(page)).toHaveText('Not specified');
  });

  // The last two take a server down and check again, which every server's last check shows.

  // US-B56c, US-B48, US-B66
  test('after a check that finds a server not answering its page shows the address the check before read', async ({ page }) => {
    test.setTimeout(900_000);
    await openServerPage(page, complaining.leaving);
    await expect(await addressLink(page, COMPLAINTS.https)).toBeVisible();
    serverGoesOffline('smp-complaints-leaving');
    await validate('servers');
    await openServerPage(page, complaining.leaving);
    await status(page, 'Offline');
    await expect(await addressLink(page, COMPLAINTS.https)).toBeVisible();
    await expect(changes(page)).toHaveCount(2);
    await expect(changes(page).first()).toContainText('Offline');
    // Its page gives an address, so it is found as one that does.
    await finds(page, { field: 'Complaints address', chosen: 'Yes' }, 'Complaints address is Yes', [complaining.leaving], [complaining.none]);
    await finds(page, { field: 'Complaints address', chosen: 'No' }, 'Complaints address is No', [complaining.none], [complaining.leaving]);
    // The server that answers still gives it, and a check that found what the one before did is no change.
    await openServerPage(page, complaining.https);
    await status(page, 'Online');
    await expect(await addressLink(page, COMPLAINTS.https)).toBeVisible();
    await expect(changes(page)).toHaveCount(1);
  });
});

// ---- A server's port
//
// Its servers are added and checked here, after the screens above are compared.

/** The row, and the link to the server's page, of the server written exactly so, its port and all. */
const writtenLink = (page: Page, written: string) => page.getByRole('row').getByRole('link', { name: written, exact: true });
const writtenRow = (page: Page, written: string) => page.getByRole('row').filter({ has: page.getByRole('link', { name: written, exact: true }) });

interface Ports {
  smp: Address; // added with SMP's default port written
  xftp: Address; // added with XFTP's default port written
  other: Address; // added on port 5224, and without a port: two servers
}

test.describe('a server\'s port', () => {
  let ports: Ports;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(900_000);
    ports = await once<Ports, Ports>(
      'server-ports',
      async () => {
        const page = await browser.newPage();
        const p: Ports = { smp: portServer(), xftp: portServer('xftp'), other: portServer() };
        await open(page, '/#/servers?filter=none');
        for (const uri of [`${p.smp.uri}:5223`, `${p.xftp.uri}:443`, `${p.other.uri}:5224`, p.other.uri]) {
          expect(await add(page, 'server', uri), uri).toBe(ADDED);
        }
        await validate('servers');
        await page.close();
        return { value: p, save: p };
      },
      (saved) => saved,
    );
  });

  // US-B5, US-B44, US-B48
  test('the table writes a server\'s port only when it is not the default, and the check asks at it', async ({ page }) => {
    const { smp, xftp, other } = ports;
    for (const written of [smp.host, xftp.host]) {
      await servers(page, `filter=host:contains:${written}`);
      await expect(found(page)).toHaveText('1 server');
      await expect(writtenLink(page, written)).toBeVisible();
      await expect(await cell(writtenRow(page, written), 'Status')).toHaveText('Online');
    }
    // The same host on another port is another server.
    await servers(page, `filter=host:contains:${other.host}`);
    await expect(found(page)).toHaveText('2 servers');
    for (const written of [other.host, `${other.host}:5224`]) {
      await expect(await cell(writtenRow(page, written), 'Status')).toHaveText('Online');
    }
  });

  // US-B6
  test('Copy address copies the port only when it is not the default', async ({ page, context }) => {
    await allowClipboard(context);
    const { smp, xftp, other } = ports;
    for (const [written, address] of [
      [smp.host, smp.uri], [xftp.host, xftp.uri], [`${other.host}:5224`, `${other.uri}:5224`],
    ]) {
      await servers(page, `filter=host:contains:${written.split(':')[0]}`);
      await writtenRow(page, written).hover();
      await writtenRow(page, written).getByRole('button', { name: 'Copy address' }).click();
      await expect(messages(page)).toHaveText('Address copied');
      await expect.poll(() => clipboard(page)).toBe(address);
    }
  });

  // US-B40, US-B6
  test('a server\'s page writes its port, and has it in its address, only when it is not the default', async ({ page, context }) => {
    await allowClipboard(context);
    const { smp, other } = ports;
    for (const [written, address] of [[smp.host, smp.uri], [`${other.host}:5224`, `${other.uri}:5224`]]) {
      await servers(page, `filter=host:contains:${written.split(':')[0]}`);
      await writtenLink(page, written).click();
      await expect(page.getByRole('heading', { level: 1, name: written, exact: true })).toBeVisible();
      await expect(page).toHaveTitle(`${written} · SimpleX Catalog`);
      expect(await qrText(qr(page))).toBe(address);
      await page.getByRole('button', { name: 'Copy address' }).click();
      await expect.poll(() => clipboard(page)).toBe(address);
    }
  });

  // US-B46, US-B44
  test('an address with the default port and one without are the same server', async ({ page }) => {
    for (const [protocol, port] of [['smp', 5223], ['xftp', 443]] as const) {
      const identity = fingerprint();
      for (const [first, second] of [['', `:${port}`], [`:${port}`, '']]) {
        const host = `same-${token()}.nowhere.test`;
        await servers(page, `filter=host:contains:${host}`);
        for (const written of [first, second]) expect(await add(page, 'server', `${protocol}://${identity}@${host}${written}`)).toBe(ADDED);
        await servers(page, `filter=host:contains:${host}`);
        await expect(found(page), `${protocol} ${first} then ${second}`).toHaveText('1 server');
        await expect(writtenLink(page, host)).toBeVisible();
      }
    }
  });

  // US-B45
  test('the port at the end of an address with several hosts is the port of each', async ({ page }) => {
    const identity = fingerprint();
    // Short enough to be written whole.
    const [first, second] = [`a${token()}.test`, `b${token()}.test`];
    await servers(page, `filter=identity:contains:${identity}`);
    expect(await add(page, 'server', `smp://${identity}@${first},${second}:5224`)).toBe(ADDED);
    await expect(found(page)).toHaveText('2 servers');
    for (const host of [first, second]) await expect(writtenLink(page, `${host}:5224`)).toBeVisible();
  });
});
