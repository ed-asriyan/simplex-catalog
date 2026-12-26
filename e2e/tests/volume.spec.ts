// The servers' page on as many servers and checks as the catalog holds in production: what it asks the database for
// is answered within the 3 seconds the database gives a visitor. A server with months of checks is here alone too.
import { expect, test, type Page } from '@playwright/test';
import { changes, filterBy, found, open, rows } from '../harness/site';
import { emptyVolume, fillVolume, VOLUME } from '../harness/volume';

test.beforeAll(() => fillVolume());
test.afterAll(() => emptyVolume());

/** How many servers the page says it finds, once it has read them. */
const total = async (page: Page) => parseInt(await found(page).innerText(), 10);

/** The page with every server, whatever its status, as all of the volume are: on a first visit it shows the online ones. */
async function allServers(page: Page) {
  await open(page, '/#/servers?filter=none');
  await expect.poll(() => total(page)).toBeGreaterThanOrEqual(VOLUME.servers);
}

// US-B5
test('the table lists every server of a catalog as large as production', async ({ page }) => {
  await allServers(page);
  await expect(rows(page)).toHaveCount(50);
});

// US-B11
test('Host contains finds in a catalog as large as production a host most servers have', async ({ page }) => {
  await allServers(page);
  await filterBy(page, 'Add filter', { field: 'Host', typed: 'volume-searched' });
  await expect.poll(() => total(page)).toBe(VOLUME.searched);
  await expect(rows(page).first().getByRole('link')).toHaveText(/volume-searched-volume-\d+\.test$|^….*volume-\d+\.test$/);
});

// US-B12
test('Identity contains finds in a catalog as large as production a part most servers have', async ({ page }) => {
  await allServers(page);
  await filterBy(page, 'Add filter', { field: 'Identity', typed: 'volume-searched' });
  await expect.poll(() => total(page)).toBe(VOLUME.searched);
});

// US-B65, US-B40
test('Show all shows every change of a server\'s status in the last 90 days, of which its page shows the latest 6', async ({ page }) => {
  // Two of five servers of the volume are online, but for every tenth check: its status changes twice every 11 days.
  await open(page, '/#/servers?filter=host:contains:volume-1.test');
  await rows(page).first().getByRole('link').first().click();
  await expect(changes(page)).toHaveCount(6);
  const all = page.getByRole('button', { name: /^Show all \d+$/ });
  const count = parseInt((await all.innerText()).replace(/\D/g, ''), 10);
  expect(count).toBeGreaterThan(6);
  const latest = await changes(page).allInnerTexts();
  await all.click();
  await expect(changes(page)).toHaveCount(count);
  const shown = await changes(page).allInnerTexts();
  expect(shown.slice(0, 6)).toEqual(latest);
  // Each is a change: Online after Offline, and Offline after Online.
  for (const [i, change] of shown.entries()) expect(change).toMatch(i % 2 === (/Online/.test(shown[0]) ? 0 : 1) ? /Online/ : /Offline/);
});
