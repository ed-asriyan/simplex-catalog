// Epic E, the quick filters: the row above a list's conditions, the website's own filters and those a visitor saves,
// and what can be done with them.
//
// A saved filter is its browser's, and each test has a browser of its own: it saves what it needs. The tests use what
// the database starts with, and of its servers only those with no uptime: an uptime moves with the time, and the
// screenshots show the rows.
import { expect, test, type Page } from '@playwright/test';
import { expectConditions, filterBy, filterInAddress, filters, found, looks, messages, open, rows, type Masked } from '../harness/site';

/** A server offline at its latest check, months ago, so with no uptime, and one never checked. */
const [DEAD, UNCHECKED] = ['dead.server.xyz', 'statusless.server.xyz'];
/** What both have in their hosts. */
const BOTH = 'server.xyz';
const [CLEARNET, TOR] = ['Reliable clearnet', 'Reliable Tor'];
const PRESETS = [CLEARNET, TOR];
const TAKEN = 'A filter with this name already exists';

const LISTS = ['servers', 'bots', 'relays'] as const;
type List = (typeof LISTS)[number];
const TITLES = { servers: 'Servers', bots: 'Bots', relays: 'Relays' };

/** The list with filters in its address. */
async function list(page: Page, name: List = 'servers', filter = `host:contains:${DEAD}`) {
  await open(page, `/#/${name}?filter=${filter}`);
  await expect(page.getByRole('heading', { level: 1, name: TITLES[name], exact: true })).toBeVisible();
  await expect(found(page)).toBeVisible();
}

const quick = (page: Page) => page.getByRole('group', { name: 'Quick filters', exact: true });
const button = (page: Page, name: string) => quick(page).getByRole('button', { name, exact: true });
const saveNew = (page: Page) => button(page, 'Save as new filter');
const actions = (page: Page, name: string) => button(page, `Actions for ${name}`);
const saveTo = (page: Page, name: string) => button(page, `Save current filters to ${name}`);
const dialog = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });
const field = (page: Page) => page.getByRole('textbox', { name: 'Name', exact: true });
const item = (page: Page, name: string) => page.getByRole('menuitem', { name, exact: true });
/** The message that reads `text`, among those on the page. */
const told = (page: Page, text: string) => expect(messages(page).filter({ hasText: text }).first()).toHaveText(text);
/** No message is left on the page: a screenshot has none. */
const quiet = (page: Page) => expect(messages(page)).toHaveCount(0);

/** What the row reads, from its first button to its last, each by its name; the chosen one with `*`. */
const reads = (page: Page, expected: string[]) => expect.poll(() => quick(page).getByRole('button').evaluateAll((all) => all.map(
  (e) => `${e.getAttribute('aria-label') || e.textContent!.trim()}${e.getAttribute('aria-pressed') === 'true' ? '*' : ''}`,
))).toEqual(expected);

/** Saves the list's conditions as a new filter. */
async function save(page: Page, name: string) {
  await saveNew(page).click();
  await field(page).fill(name);
  await dialog(page, 'Save filter').getByRole('button', { name: 'Save filter', exact: true }).click();
  await expect(dialog(page, 'Save filter')).toBeHidden();
  await expect(button(page, name.trim())).toBeVisible();
}

/** Puts `host contains text` alone on the list of servers, as a visitor does. */
async function host(page: Page, text: string) {
  const clear = filters(page).getByRole('button', { name: 'Clear all', exact: true });
  if (await clear.isVisible()) await clear.click();
  await filterBy(page, 'Add filter', { field: 'Host', typed: text });
}

/** Saves the filters `Dead` and `Unchecked` of the servers; the list is left with the conditions of `Unchecked`. */
async function two(page: Page) {
  await list(page);
  await save(page, 'Dead');
  await host(page, UNCHECKED);
  await save(page, 'Unchecked');
}

const masked = (page: Page): Masked[] => {
  const beneath = { includeHidden: true };
  return [
    [page.getByRole('button', { name: /^\d+ (online|on Tor|countries)$/, ...beneath }), '6em'],
    [rows(page).getByText(/ ago$/), '10em'],
  ];
};

// ---- The row

// US-E14, US-E23, US-B1
test('above the conditions of the servers: the website\'s own, and Save as new filter for conditions no quick filter has', async ({ page }) => {
  await list(page);
  await reads(page, [...PRESETS, 'Save as new filter']);
  const [row, conditions] = [(await quick(page).boundingBox())!, (await filters(page).boundingBox())!];
  expect(row.y + row.height).toBeLessThanOrEqual(conditions.y);
  await list(page, 'servers', 'none');
  await reads(page, PRESETS);
});

// US-E14, US-E23, US-C1, US-D1
test('the bots and the relays have no row until there is something to save, and none of the website\'s own', async ({ page }) => {
  for (const name of ['bots', 'relays'] as const) {
    await list(page, name, 'none');
    await expect(quick(page)).toHaveCount(0);
    await filterBy(page, 'Add filter', { field: 'Status', ticked: ['Offline'] });
    await reads(page, ['Save as new filter']);
  }
});

// US-E14
test('a saved filter is in the row with its actions, marked when its conditions are the list\'s, and offers to take the others', async ({ page }) => {
  await two(page);
  await reads(page, [...PRESETS, 'Dead', 'Actions for Dead', 'Unchecked*', 'Actions for Unchecked']);
  await host(page, BOTH);
  await reads(page, [
    ...PRESETS, 'Dead', 'Save current filters to Dead', 'Actions for Dead', 'Unchecked', 'Save current filters to Unchecked', 'Actions for Unchecked', 'Save as new filter',
  ]);
  await quiet(page);
  await looks(page, 'quick-filters', masked(page));
});

// US-E14
test('a quick filter matches the list whatever the order of the conditions, and a long name is cut, whole on hover', async ({ page }) => {
  const long = 'Servers offline at their latest check whose host has dead in it and nothing else';
  await list(page, 'servers', `status:is:offline;host:contains:${DEAD}`);
  await save(page, long);
  await filters(page).getByRole('button', { name: 'Clear all', exact: true }).click();
  await filterBy(page, 'Add filter', { field: 'Host', typed: DEAD });
  await filterBy(page, 'And', { field: 'Status', ticked: ['Offline'] });
  await expect(button(page, long)).toHaveAttribute('aria-pressed', 'true');
  await expect(saveNew(page)).toHaveCount(0);
  await expect(button(page, long)).toHaveAttribute('title', long);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => button(page, long).evaluate((e) => [e.scrollWidth > e.clientWidth, getComputedStyle(e).textOverflow])).toEqual([true, 'ellipsis']);
});

// US-E15
test('a saved filter clicked puts its conditions on the list, from the first page, in the address and remembered', async ({ page }) => {
  await list(page, 'servers', `status:is:offline;host:contains:${DEAD}`);
  await save(page, 'Dead');
  await list(page, 'servers', 'added:last:9999');
  await expect(button(page, 'Dead')).toBeVisible();
  await open(page, '/#/servers?filter=added:last:9999&pageSize=1&pageNumber=2');
  await button(page, 'Dead').click();
  await expectConditions(page, ['Status is Offline', `Host contains ${DEAD}`]);
  await expect(button(page, 'Dead')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText(/^Page 1 of /)).toBeVisible();
  await expect.poll(() => filterInAddress(page)).toEqual([[`host:contains:${DEAD}`, 'status:is:offline']]);
  await open(page, '/#/servers');
  await expectConditions(page, ['Status is Offline', `Host contains ${DEAD}`]);
});

// US-E15
test('on the bots a saved filter leaves the search as it is', async ({ page }) => {
  await list(page, 'bots', 'status:is:offline');
  await save(page, 'Gone');
  await filters(page).getByRole('button', { name: 'Clear all', exact: true }).click();
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });
  await search.fill('echo');
  await expect.poll(() => page.url()).toContain('q=echo');
  await button(page, 'Gone').click();
  await expectConditions(page, ['Status is Offline']);
  await expect(search).toHaveValue('echo');
  expect(page.url()).toContain('q=echo');
});

// US-E14 (the epic: saved in my browser, for me only, there when I come back, each list its own)
test('a saved filter is there when the visitor comes back, on its own list, and in no other browser', async ({ page, browser }) => {
  await two(page);
  await list(page, 'servers', 'none');
  await reads(page, [...PRESETS, 'Dead', 'Actions for Dead', 'Unchecked', 'Actions for Unchecked']);
  await list(page, 'relays', 'none');
  await expect(quick(page)).toHaveCount(0);
  const other = await browser.newPage();
  await list(other, 'servers', 'none');
  await reads(other, PRESETS);
  await other.close();
});

// ---- Saving

// US-E12
test('Save as new filter asks for a name', async ({ page }) => {
  await list(page);
  await saveNew(page).click();
  const asked = dialog(page, 'Save filter');
  await expect(field(page)).toHaveValue('');
  await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  const submit = asked.getByRole('button', { name: 'Save filter', exact: true });
  await expect(submit).toBeDisabled();
  await field(page).fill('   ');
  await expect(submit).toBeDisabled();
  await field(page).fill('');
  await looks(page, 'save-filter', masked(page), true);
});

// US-E13
test('a filter saved is the last in the row, its name without the spaces around it, by the button or Enter', async ({ page }) => {
  await list(page);
  await saveNew(page).click();
  await field(page).fill('  Reliable in Germany ');
  await dialog(page, 'Save filter').getByRole('button', { name: 'Save filter', exact: true }).click();
  await expect(dialog(page, 'Save filter')).toBeHidden();
  await told(page, 'Filter saved');
  await reads(page, [...PRESETS, 'Reliable in Germany*', 'Actions for Reliable in Germany']);
  await host(page, UNCHECKED);
  await saveNew(page).click();
  await field(page).fill('Alpha');
  await field(page).press('Enter');
  await reads(page, [...PRESETS, 'Reliable in Germany', 'Actions for Reliable in Germany', 'Alpha*', 'Actions for Alpha']);
});

// US-E13b
test('a name another quick filter of the list has, in any case, is refused, and nothing is saved', async ({ page }) => {
  await list(page);
  await save(page, 'Dead');
  await host(page, UNCHECKED);
  await quiet(page);
  for (const name of ['reliable tor', 'DEAD']) {
    await saveNew(page).click();
    await field(page).fill(name);
    const asked = dialog(page, 'Save filter');
    await asked.getByRole('button', { name: 'Save filter', exact: true }).click();
    await expect(asked.getByRole('alert')).toHaveText(TAKEN);
    await expect(field(page)).toHaveValue(name);
    if (name === 'reliable tor') await looks(page, 'save-filter-taken', masked(page), true);
    await asked.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(button(page, 'Actions for Dead')).toBeVisible();
    await expect(quick(page).getByRole('button', { name: /^Actions for / })).toHaveCount(1);
  }
});

// US-E18, US-E19
test('Save current filters to a saved filter asks, and Replace filter gives it the list\'s conditions', async ({ page }) => {
  await two(page);
  await host(page, BOTH);
  await quiet(page);
  await saveTo(page, 'Dead').click();
  const asked = dialog(page, 'Replace filter');
  await expect(asked).toContainText('The conditions saved as "Dead" will be replaced by those of the list.');
  await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await looks(page, 'replace-filter', masked(page), true);
  await asked.getByRole('button', { name: 'Replace filter', exact: true }).click();
  await expect(asked).toBeHidden();
  await told(page, 'Filter replaced');
  await expect(button(page, 'Dead')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Unchecked').click();
  await button(page, 'Dead').click();
  await expectConditions(page, [`Host contains ${BOTH}`]);
});

// ---- A saved filter's actions

// US-E25
test('Actions for a saved filter: Move left, Move right, Rename, Delete, the first not moving left, the last not right', async ({ page }) => {
  await two(page);
  await quiet(page);
  await actions(page, 'Dead').click();
  await expect(page.getByRole('menuitem')).toHaveText(['Move left', 'Move right', 'Rename', 'Delete']);
  await expect(item(page, 'Move left')).toBeDisabled();
  await expect(item(page, 'Move right')).toBeEnabled();
  await looks(page, 'filter-actions', masked(page), true);
  await page.keyboard.press('Escape');
  await actions(page, 'Unchecked').click();
  await expect(item(page, 'Move left')).toBeEnabled();
  await expect(item(page, 'Move right')).toBeDisabled();
});

// US-E26, US-E27
test('Move left and Move right change a saved filter\'s place with the one beside it, and it stays so', async ({ page }) => {
  await two(page);
  await host(page, BOTH);
  await save(page, 'Third');
  const order = (...names: string[]) => expect(quick(page).getByRole('button', { name: /^Actions for / })).toHaveCount(names.length).then(() => expect
    .poll(() => quick(page).getByRole('button', { name: /^Actions for / }).evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')!.replace('Actions for ', ''))))
    .toEqual(names));
  await actions(page, 'Third').click();
  await item(page, 'Move left').click();
  await order('Dead', 'Third', 'Unchecked');
  await actions(page, 'Dead').click();
  await item(page, 'Move right').click();
  await order('Third', 'Dead', 'Unchecked');
  await list(page, 'servers', 'none');
  await order('Third', 'Dead', 'Unchecked');
});

// US-E16, US-E17
test('Rename asks for the name, holding the one it has, and keeps the filter in its place', async ({ page }) => {
  await two(page);
  for (const [from, to, by] of [['Dead', 'Germany', 'button'], ['Germany', 'Gone', 'Enter']] as const) {
    await actions(page, from).click();
    await item(page, 'Rename').click();
    const asked = dialog(page, 'Rename filter');
    await expect(field(page)).toHaveValue(from);
    await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
    const submit = asked.getByRole('button', { name: 'Rename', exact: true });
    await field(page).fill('');
    await expect(submit).toBeDisabled();
    await field(page).fill(`  ${to} `);
    if (by === 'button') await submit.click();
    else await field(page).press('Enter');
    await expect(asked).toBeHidden();
    await told(page, 'Filter renamed');
    await reads(page, [...PRESETS, to, `Actions for ${to}`, 'Unchecked*', 'Actions for Unchecked']);
  }
});

// US-E16, US-E17b
test('Rename to a name another quick filter of the list has, in any case, is refused', async ({ page }) => {
  await two(page);
  await quiet(page);
  await actions(page, 'Unchecked').click();
  await item(page, 'Rename').click();
  const asked = dialog(page, 'Rename filter');
  await looks(page, 'rename-filter', masked(page), true);
  for (const name of ['reliable tor', 'DEAD']) {
    await field(page).fill(name);
    await asked.getByRole('button', { name: 'Rename', exact: true }).click();
    await expect(asked.getByRole('alert')).toHaveText(TAKEN);
    await expect(asked).toBeVisible();
  }
  await asked.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(button(page, 'Unchecked')).toBeVisible();
});

// US-E20, US-E21
test('Delete asks, and Delete filter removes the saved filter and leaves the list\'s conditions', async ({ page }) => {
  await two(page);
  await quiet(page);
  await actions(page, 'Unchecked').click();
  await item(page, 'Delete').click();
  const asked = dialog(page, 'Delete filter');
  await expect(asked).toContainText('"Unchecked" will be deleted.');
  await expect(asked.getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await looks(page, 'delete-filter', masked(page), true);
  await asked.getByRole('button', { name: 'Delete filter', exact: true }).click();
  await expect(asked).toBeHidden();
  await told(page, 'Filter deleted');
  await expect(button(page, 'Unchecked')).toHaveCount(0);
  await expectConditions(page, [`Host contains ${UNCHECKED}`]);
  await list(page, 'servers', 'none');
  await reads(page, [...PRESETS, 'Dead', 'Actions for Dead']);
});

// US-E22
test('Cancel, ✕ or Escape close a dialog of a saved filter, and the saved filters stay', async ({ page }) => {
  await two(page);
  await host(page, BOTH);
  const opened: [string, () => Promise<void>][] = [
    ['Save filter', () => saveNew(page).click()],
    ['Rename filter', async () => { await actions(page, 'Dead').click(); await item(page, 'Rename').click(); }],
    ['Replace filter', () => saveTo(page, 'Dead').click()],
    ['Delete filter', async () => { await actions(page, 'Dead').click(); await item(page, 'Delete').click(); }],
  ];
  for (const [name, start] of opened) {
    for (const leave of ['Cancel', 'Close', 'Escape']) {
      await start();
      const asked = dialog(page, name);
      await expect(asked).toBeVisible();
      if (name === 'Save filter' || name === 'Rename filter') await field(page).fill('Another');
      if (leave === 'Escape') await page.keyboard.press('Escape');
      else await asked.getByRole('button', { name: leave, exact: true }).click();
      await expect(asked).toBeHidden();
      await expect(quick(page).getByRole('button', { name: /^Actions for / })).toHaveCount(2);
      await expect(button(page, 'Dead')).toBeVisible();
    }
  }
  await button(page, 'Dead').click();
  await expectConditions(page, [`Host contains ${DEAD}`]);
});

// ---- The website's own

// US-E23
test('the website\'s own quick filters are only to click', async ({ page }) => {
  await list(page, 'servers', 'none');
  await reads(page, PRESETS);
});

const COMMON = ['Status is Online', 'Uptime 90d at least 90%', 'Added more than 90 days ago'];
for (const [name, story, location, address] of [
  [CLEARNET, 'US-E24', 'Location is not any of 🧅 Tor +2', 'location:not:tor,yggdrasil,i2p'],
  [TOR, 'US-E24b', 'Location is 🧅 Tor', 'location:is:tor'],
]) {
  // US-E24, US-E24b
  test(`${name} puts its conditions on the list in place of those it had (${story})`, async ({ page }) => {
    await list(page);
    await button(page, name).click();
    await expectConditions(page, [...COMMON, location]);
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(saveNew(page)).toHaveCount(0);
    await expect.poll(() => decodeURIComponent(page.url())).toContain(`filter=status:is:online;uptime90:min:90;added:older:90;${address}`);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-E14
  test('the quick filters wrap in the width of the screen', async ({ page }) => {
    await two(page);
    await host(page, BOTH);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await quiet(page);
    await looks(page, 'quick-filters-phone', [[page.getByRole('main').getByRole('time'), '10em'], [page.getByRole('button', { name: /^\d+ (online|on Tor|countries)$/ }), '6em']]);
  });
});
