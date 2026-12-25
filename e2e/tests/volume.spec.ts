// The servers' page on as many servers and checks as the catalog holds in production: what it asks the database for
// is answered within the 3 seconds the database gives a visitor.
import { expect, test, type Page } from '@playwright/test';
import { open, typeInto } from '../harness/site';
import { emptyVolume, fillVolume, VOLUME } from '../harness/volume';

test.beforeAll(() => fillVolume());
test.afterAll(() => emptyVolume());

/** How many servers the page says the filters let through, once it has read them. */
const total = async (page: Page) =>
  Number((await page.getByText(/^Total servers matching filters: \d+$/).innerText()).replace(/\D/g, ''));

/** The page with every SMP server, whatever its status, as all of the volume are: with no filter set it shows the online ones. */
async function allServers(page: Page) {
  await open(page, '/#/servers?filterProtocol=smp');
  await expect.poll(() => total(page)).toBeGreaterThanOrEqual(VOLUME.servers);
}

// US-B5
test('the table lists every server of a catalog as large as production', async ({ page }) => {
  await allServers(page);
  await expect(page.getByRole('button', { name: 'Details' }).first()).toBeVisible();
});

// US-B11
test('URI filters a catalog as large as production by a host most servers have', async ({ page }) => {
  await allServers(page);
  await typeInto(page.getByPlaceholder('Filter by host'), 'volume-searched');
  await expect.poll(() => total(page)).toBe(VOLUME.searched);
  await expect(page.getByText(/volume-searched-volume-\d+\.test/).first()).toBeVisible();
});

// US-B12
test('Identity filters a catalog as large as production by a part most servers have', async ({ page }) => {
  await allServers(page);
  await typeInto(page.getByPlaceholder('Filter by identity'), 'volume-searched');
  await expect.poll(() => total(page)).toBe(VOLUME.searched);
  await expect(page.getByText(/volume-searched-volume-\d+\.test/).first()).toBeVisible();
});
