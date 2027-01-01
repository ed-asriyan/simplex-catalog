// Epic F: taking everything a browser keeps for a visitor to another one, as a file.
//
// The file is only used as a visitor uses it: what an export holds is what an import of it brings to another browser.
// The tests use what the database starts with.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { expectConditions, filterBy, filters, found, lightness, looks, messages, open, rows } from '../harness/site';

const [DEAD, LAPSED] = ['dead.server.xyz', 'xftp.example.com'];
const SEEDED = 'filter=host:contains:.xyz|host:contains:example';
const NOT_EXPORT = 'The file is not an export of SimpleX Catalog';
const LABELS_NAME = 'simplex-catalog.asriyan.me_labels_2026-11-25T10:00:00.000Z.json';

const transfer = (page: Page) => page.getByRole('button', { name: 'Import and export', exact: true });
const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Import', exact: true });
const told = (page: Page, text: string) => expect(messages(page).filter({ hasText: text }).first()).toHaveText(text);

async function exported(page: Page): Promise<[string, string]> {
  await transfer(page).click();
  const [download] = await Promise.all([page.waitForEvent('download'), item(page, 'Export').click()]);
  const file = test.info().outputPath(`export-${Date.now()}.json`);
  await download.saveAs(file);
  return [download.suggestedFilename(), await readFile(file, 'utf8')];
}

async function chose(page: Page, content: string, name = 'export.json') {
  await transfer(page).click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), item(page, 'Import').click()]);
  await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(content) });
}

/** Imports the file and confirms. */
async function imported(page: Page, content: string, name?: string) {
  await chose(page, content, name);
  await dialog(page).getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(dialog(page)).toBeHidden();
  await told(page, 'Imported');
}

async function servers(page: Page, query = SEEDED) {
  await open(page, `/#/servers?${query}`);
  await expect(found(page)).toBeVisible();
  await expect(rows(page).first()).toBeVisible();
}

const quick = (page: Page) => page.getByRole('group', { name: 'Quick filters', exact: true });
/** The names of the saved filters of the list, in their order. */
const saved = (page: Page, names: string[]) => expect.poll(async () => (await quick(page).count())
  ? quick(page).getByRole('button', { name: /^Actions for / }).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')!.replace('Actions for ', '')))
  : []).toEqual(names);

async function save(page: Page, name: string) {
  await quick(page).getByRole('button', { name: 'Save as new filter', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Name', exact: true }).press('Enter');
  await expect(quick(page).getByRole('button', { name, exact: true })).toBeVisible();
}

const rowOf = (page: Page, host: string) => rows(page).filter({ has: page.getByRole('link', { name: new RegExp(`^${host.replaceAll('.', '\\.')}`) }) }).first();
async function label(page: Page, host: string, name: 'Mark as added' | 'Mark as ignored') {
  await rowOf(page, host).hover();
  await rowOf(page, host).getByRole('button', { name, exact: true }).click();
}
const labelled = (page: Page, host: string, name: string) => expect(rowOf(page, host).getByRole('button', { name, exact: true })).toHaveCount(1);

const column = (page: Page, name: string) => page.getByRole('columnheader', { name, exact: true });
async function hide(page: Page, name: string) {
  await page.getByRole('button', { name: 'Columns' }).click();
  await page.getByRole('menuitemcheckbox', { name, exact: true }).click();
  await page.keyboard.press('Escape');
}

/** A browser with a saved filter of the servers and two of the relays, labels, a hidden column of each table, a theme, last used filters and a search of the bots; what it exports. */
async function kept(page: Page): Promise<string> {
  await page.emulateMedia({ colorScheme: 'light' });
  await servers(page);
  await label(page, DEAD, 'Mark as added');
  await label(page, LAPSED, 'Mark as ignored');
  await hide(page, 'Type');
  await save(page, 'Seeded');
  await open(page, '/#/relays?filter=status:is:offline');
  await save(page, 'Gone');
  await filters(page).getByRole('button', { name: 'Clear all', exact: true }).click();
  await filterBy(page, 'Add filter', { field: 'Name', typed: 'Main' });
  await save(page, 'Main');
  await hide(page, 'Added');
  await open(page, '/#/bots?filter=status:is:offline&q=echo');
  await expect(found(page)).toBeVisible();
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(() => lightness(page)).toBeLessThan(90);
  const [, file] = await exported(page);
  return file;
}

// US-F1, US-A13
test('Import and export, at the bottom of every page, opens Export and Import', async ({ page }) => {
  for (const address of ['servers', 'bots', 'relays']) {
    await open(page, `/#/${address}`);
    await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Import and export' })).toBeVisible();
  }
  await open(page, '/#/faq');
  await transfer(page).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Export', 'Import']);
  await transfer(page).scrollIntoViewIfNeeded();
  await looks(page, 'transfer-menu', [], true);
});

// US-F2
test('Export saves a file named by the website and the time', async ({ page }) => {
  await open(page, '/#/faq');
  const [name] = await exported(page);
  // The website is on another host here; the browser saves the colons of the time as underscores.
  expect(name).toMatch(/^127\.0\.0\.1_\d{4}-\d{2}-\d{2}T\d{2}[:_]\d{2}[:_]\d{2}\.\d{3}Z\.json$/);
});

// US-F2, US-F3, US-F4
test('what one browser exports, another imports, once it has confirmed: all it keeps, in place of its own', async ({ page, browser }) => {
  const file = await kept(page);
  const other = await browser.newPage();
  await other.emulateMedia({ colorScheme: 'light' });
  await servers(other);
  await label(other, 'smp2.example.com', 'Mark as added');
  await save(other, 'Mine');
  await open(other, '/#/faq');
  await chose(other, file);
  const asked = dialog(other);
  await expect(asked).toContainText('Everything saved in this browser will be replaced by the file\'s:');
  await expect(asked.getByRole('listitem')).toHaveText(['Saved filters: 3', 'Label "added": 1 server', 'Label "ignored": 1 server']);
  await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await looks(other, 'import', [], true);
  await asked.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(asked).toBeHidden();
  await told(other, 'Imported');
  // The page shows it at once.
  await expect.poll(() => lightness(other)).toBeLessThan(90);
  await open(other, '/#/bots');
  await expectConditions(other, ['Status is Offline']);
  await expect(other.getByRole('searchbox', { name: 'Search' })).toHaveValue('echo');
  await open(other, '/#/relays');
  await expectConditions(other, ['Name contains Main']);
  await saved(other, ['Gone', 'Main']);
  await expect(column(other, 'Added')).toHaveCount(0);
  await servers(other);
  await saved(other, ['Seeded']);
  await expect(column(other, 'Type')).toHaveCount(0);
  await labelled(other, DEAD, 'Added');
  await labelled(other, LAPSED, 'Ignored');
  await labelled(other, 'smp2.example.com', 'Mark as added');
  await other.close();
});

// US-F4
test('an import leaves the conditions a list has in its address, shows the rest at once, and leaves the theme when the file has none', async ({ page, browser }) => {
  await servers(page);
  await label(page, DEAD, 'Mark as added');
  await save(page, 'Seeded');
  const [, file] = await exported(page);
  const other = await browser.newPage();
  await other.emulateMedia({ colorScheme: 'light' });
  await servers(other, `filter=host:contains:${DEAD}`);
  await other.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(() => lightness(other)).toBeLessThan(90);
  await imported(other, file);
  await expectConditions(other, [`Host contains ${DEAD}`]);
  await labelled(other, DEAD, 'Added');
  await saved(other, ['Seeded']);
  await expect.poll(() => lightness(other)).toBeLessThan(90);
  await other.close();
});

// US-F3b
test('a file that is not an export is refused, and what the browser keeps stays', async ({ page }) => {
  await servers(page);
  await label(page, DEAD, 'Mark as added');
  await save(page, 'Seeded');
  for (const file of ['not JSON', '{}', '[]', '"added"', '{"other": ["a"]}']) {
    await chose(page, file);
    await told(page, NOT_EXPORT);
    await expect(dialog(page)).toBeHidden();
    await labelled(page, DEAD, 'Added');
    await saved(page, ['Seeded']);
    await page.reload();
    await expect(rows(page).first()).toBeVisible();
  }
  await labelled(page, DEAD, 'Added');
});

// US-F3c, US-F4
test('a file of labels alone replaces the labels only', async ({ page }) => {
  await servers(page);
  await label(page, DEAD, 'Mark as added');
  await label(page, LAPSED, 'Mark as added');
  await save(page, 'Seeded');
  await hide(page, 'Type');
  // The ids of servers the catalog has not: none of the rows is labelled by it.
  await chose(page, JSON.stringify({ ignored: ['00000000-0000-0000-0000-000000000001'] }), LABELS_NAME);
  const asked = dialog(page);
  await expect(asked).toContainText('The labels in this browser will be replaced by the file\'s:');
  await expect(asked.getByRole('listitem')).toHaveText(['Label "added": 0 servers', 'Label "ignored": 1 server']);
  await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await asked.getByRole('button', { name: 'Replace', exact: true }).click();
  await told(page, 'Imported');
  await labelled(page, DEAD, 'Mark as added');
  await labelled(page, LAPSED, 'Mark as added');
  await saved(page, ['Seeded']);
  await expect(column(page, 'Type')).toHaveCount(0);
});

// US-F3c
test('the dialog of a file of labels alone', async ({ page }) => {
  await open(page, '/#/faq');
  await chose(page, JSON.stringify({ added: ['a', 'b', 'c'], ignored: ['d'] }), LABELS_NAME);
  await expect(dialog(page).getByRole('listitem')).toHaveText(['Label "added": 3 servers', 'Label "ignored": 1 server']);
  await looks(page, 'import-labels-only', [], true);
});

// US-F5
test('Cancel, ✕ or Escape leave what the browser keeps as it was', async ({ page }) => {
  await servers(page);
  await label(page, DEAD, 'Mark as added');
  for (const leave of ['Cancel', 'Close', 'Escape']) {
    await chose(page, '{"added": [], "ignored": []}', LABELS_NAME);
    await expect(dialog(page)).toBeVisible();
    if (leave === 'Escape') await page.keyboard.press('Escape');
    else await dialog(page).getByRole('button', { name: leave, exact: true }).click();
    await expect(dialog(page)).toBeHidden();
    await labelled(page, DEAD, 'Added');
  }
  await page.reload();
  await expect(rows(page).first()).toBeVisible();
  await labelled(page, DEAD, 'Added');
});
