// Epic E: the filters of the lists — the conditions above the servers, the bots
// and the relays, which work the same on the three. What a condition on each
// field finds is with its list (US-B10…, US-C7…, US-D6…).
//
// The tests use what the database starts with, and servers of their own nobody
// has checked, which have no uptime, no location and no last check.
import { expect, test, type Page } from '@playwright/test';
import { unknownServer, type Address } from '../harness/hosts';
import {
  add, chooseField, condition, expectConditions, fillCondition, filterBy, filterInAddress, filters, found, looks, open, picker, rows, type Condition, type Masked,
} from '../harness/site';

/** A server offline at its latest check, months ago, in Russia, so with no uptime, and one online until 4 days ago, in Germany. */
const [DEAD, LAPSED] = ['dead.server.xyz', 'xftp.example.com'];
/** Never checked. */
let unchecked: Address;

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  await open(page, '/#/servers');
  unchecked = unknownServer('filtered');
  await add(page, 'server', unchecked.uri);
  await page.close();
});

const LISTS = ['servers', 'bots', 'relays'] as const;
type List = (typeof LISTS)[number];
const TITLES = { servers: 'Servers', bots: 'Bots', relays: 'Relays' };

/** The list with filters in its address; with no condition, everything. */
async function list(page: Page, name: List = 'servers', filter = 'none') {
  await open(page, `/#/${name}?filter=${filter}`);
  await expect(page.getByRole('heading', { level: 1, name: TITLES[name], exact: true })).toBeVisible();
  await expect(found(page)).toBeVisible();
}
const button = (page: Page, name: string) => filters(page).getByRole('button', { name, exact: true });
const apply = (page: Page) => picker(page).getByRole('button', { name: 'Apply' });
const search = (page: Page) => picker(page).getByRole('combobox', { name: 'Filter by…' });
/** All the filters read from the first to the last: the conditions, the words between them, and the buttons. */
const reads = (page: Page, text: string) => expect.poll(async () => (await filters(page).innerText()).replace(/\s+/g, ' ').trim()).toBe(text);
/** The host of each server of the table, as its row begins. */
const shows = (page: Page, host: string, times: number) => expect(rows(page).filter({ has: page.getByRole('link', { name: new RegExp(host.slice(-25).replaceAll('.', '\\.') + '$') }) })).toHaveCount(times);

/** What a run makes anew in the servers' table, which a screenshot masks. */
const masked = (page: Page): Masked[] => [[rows(page).getByText(/ ago$/), '10em']];

// ---- What the conditions say and find

// US-E1
test('with no condition a list has Add filter; with some, each with ✕, and between those of a group, or between groups', async ({ page }) => {
  await list(page, 'servers', 'none');
  await reads(page, 'Add filter');
  await list(page, 'servers', `status:is:offline;location:not:tor,yggdrasil,i2p|host:contains:${DEAD}`);
  await reads(page, `Status is Offline and Location is not any of 🧅 Tor +2 And or Host contains ${DEAD} And Or Clear all`);
  for (const field of ['Status', 'Location', 'Host']) await expect(button(page, `Remove ${field} filter`)).toBeVisible();
  // One and two values are read whole.
  await list(page, 'servers', 'type:is:smp;status:is:online,unknown');
  await reads(page, 'Type is SMP and Status is any of Online, Unknown And Or Clear all');
  await list(page, 'servers', `host:contains:${DEAD};location:not:tor,yggdrasil,i2p|host:contains:${DEAD};status:is:offline`);
  await shows(page, DEAD, 1);
  await looks(page, 'filters', masked(page));
});

// US-E1, US-E5, US-E8, US-E9
for (const name of LISTS) {
  test(`the filters of the ${name} are built, changed and cleared the same way`, async ({ page }) => {
    await list(page, name);
    await reads(page, 'Add filter');
    await filterBy(page, 'Add filter', { field: 'Status', ticked: ['Offline'] });
    await reads(page, 'Status is Offline And Or Clear all');
    await filterBy(page, 'And', { field: 'Added', typed: '7' });
    await filterBy(page, 'Or', { field: 'Uptime 30d', typed: '90' });
    await reads(page, 'Status is Offline and Added in the last 7 days And or Uptime 30d at least 90% And Or Clear all');
    await button(page, 'Remove Added filter').click();
    await reads(page, 'Status is Offline And or Uptime 30d at least 90% And Or Clear all');
    await button(page, 'Clear all').click();
    await reads(page, 'Add filter');
  });
}

// US-E1 (epic E's table: how a condition of each kind reads)
test('a condition reads as a sentence: its field, what is asked and its value', async ({ page }) => {
  for (const [filter, text] of [
    ['host:lacks:example', "Host doesn't contain example"], ['uptime30:min:90', 'Uptime 30d at least 90%'], ['uptime7:below:50', 'Uptime 7d below 50%'], ['uptime90:nodata', 'Uptime 90d has no data'],
    ['added:last:7', 'Added in the last 7 days'], ['added:last:1', 'Added in the last 1 day'], ['checked:older:2', 'Last check more than 2 days ago'],
  ]) {
    await list(page, 'servers', filter);
    await expectConditions(page, [text]);
  }
});

/** The servers asked about, `DEAD`, `LAPSED` and the one never checked, that meet `asked` too. */
async function meet(page: Page, asked: Condition, hosts: string[]) {
  await list(page, 'servers', 'host:contains:' + [DEAD, LAPSED, unchecked.host].join('|host:contains:'));
  await expect(found(page)).toHaveText('3 servers');
  // The condition goes in each of the three groups.
  for (const at of [0, 1, 2]) {
    await button(page, 'And').nth(at).click();
    await chooseField(page, asked.field);
    await fillCondition(page, asked);
    await apply(page).click();
  }
  await expect(found(page), JSON.stringify(asked)).toHaveText(hosts.length === 1 ? '1 server' : `${hosts.length} servers`);
  for (const host of [DEAD, LAPSED, unchecked.host]) await shows(page, host, hosts.includes(host) ? 1 : 0);
}

// US-E5 (epic E's table: what each question finds, and what has no value in a field)
test('each question finds what it says; what has no value meets only is not, doesn\'t contain and has no data', async ({ page }) => {
  test.setTimeout(180_000);
  const none = unchecked.host;
  await meet(page, { field: 'Location', ticked: ['Germany'] }, [LAPSED]);
  await meet(page, { field: 'Location', asked: 'is not', ticked: ['Germany'] }, [DEAD, none]);
  await meet(page, { field: 'Host', asked: "doesn't contain", typed: 'DEAD' }, [LAPSED, none]);
  // The one offline since 4 days ago was online for about 87% of the last 30 days, and 43% of the last 7.
  await meet(page, { field: 'Uptime 30d', asked: 'at least', typed: '50' }, [LAPSED]);
  await meet(page, { field: 'Uptime 30d', asked: 'below', typed: '50' }, []);
  await meet(page, { field: 'Uptime 7d', asked: 'below', typed: '50' }, [LAPSED]);
  await meet(page, { field: 'Uptime 30d', asked: 'at least', typed: '0' }, [LAPSED]);
  await meet(page, { field: 'Uptime 30d', asked: 'has no data' }, [DEAD, none]);
  await meet(page, { field: 'Last check', asked: 'in the last', typed: '30' }, [LAPSED]);
  await meet(page, { field: 'Last check', asked: 'more than', typed: '30' }, [DEAD]);
  await meet(page, { field: 'Added', asked: 'in the last', typed: '1' }, [none]);
  await meet(page, { field: 'Added', asked: 'more than', typed: '1' }, [DEAD, LAPSED]);
});

// ---- Adding conditions

// US-E2
test('Add filter, And and Or open the list of the fields, in groups, its search ready to type in', async ({ page }) => {
  for (const [name, groups] of [['servers', ['About', 'Mine', 'Availability', 'Dates']], ['bots', ['About', 'Availability', 'Dates']], ['relays', ['About', 'Availability', 'Dates']]] as const) {
    await list(page, name);
    await button(page, 'Add filter').click();
    await expect(search(page)).toBeFocused();
    await expect(search(page)).toHaveAttribute('placeholder', 'Filter by…');
    for (const group of ['About', 'Mine', 'Availability', 'Dates'] as const) {
      await expect(picker(page).getByRole('group', { name: group, exact: true }), `${name}: ${group}`).toHaveCount((groups as readonly string[]).includes(group) ? 1 : 0);
    }
  }
  await list(page, 'servers', `host:contains:${DEAD}`);
  for (const by of ['And', 'Or']) {
    await button(page, by).click();
    await expect(search(page)).toBeFocused();
    await expect(picker(page).getByRole('option')).toHaveCount(13);
    if (by === 'And') await looks(page, 'filter-fields', masked(page), true);
    await page.keyboard.press('Escape');
    await expect(picker(page)).toBeHidden();
  }
});

// US-E3
test('Filter by… leaves the fields whose name has what is typed, and says when there is none', async ({ page }) => {
  await list(page);
  await button(page, 'Add filter').click();
  await page.keyboard.type('up');
  await expect(picker(page).getByRole('option')).toHaveText(['Uptime 7d', 'Uptime 30d', 'Uptime 90d']);
  await page.keyboard.type('zz');
  await expect(picker(page).getByRole('option')).toHaveCount(0);
  await expect(picker(page).getByText('No such field.', { exact: true })).toBeVisible();
});

// US-E4
test('a field chosen shows what can be asked of it, the first chosen, and Apply once there is a value', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD}`);
  await button(page, 'And').click();
  for (const [field, asked, wrong, right] of [
    ['Status', ['is', 'is not'], [], ''],
    ['Host', ['contains', "doesn't contain"], [' '], 'example'],
    ['Uptime 7d', ['at least', 'below', 'has no data'], ['101', '-1'], '0'],
    ['Added', ['in the last', 'more than'], ['0', '1.5'], '1'],
  ] as const) {
    await chooseField(page, field);
    await expect(picker(page).getByText(field, { exact: true })).toBeVisible();
    const questions = picker(page).getByRole('radio');
    await expect(questions).toHaveText([...asked]);
    await expect(questions.first()).toBeChecked();
    await expect(apply(page)).toBeDisabled();
    if (field === 'Status') {
      const online = picker(page).getByRole('checkbox', { name: 'Online', exact: true });
      await online.click();
      await expect(apply(page)).toBeEnabled();
      await online.click();
      await expect(apply(page)).toBeDisabled();
    } else {
      for (const typed of wrong) {
        await fillCondition(page, { field, typed });
        await expect(apply(page)).toBeDisabled();
      }
      await fillCondition(page, { field, typed: right });
      await expect(apply(page)).toBeEnabled();
    }
    if (field === 'Uptime 7d') {
      await looks(page, 'filter-condition', masked(page), true);
      // It needs no value: there is no field to type one in.
      await fillCondition(page, { field, asked: 'has no data' });
      await expect(picker(page).getByRole('spinbutton')).toHaveCount(0);
      await expect(apply(page)).toBeEnabled();
    }
    await picker(page).getByRole('button', { name: 'Back to fields' }).click();
    await expect(search(page)).toBeVisible();
  }
});

// US-E4
test('a yes or no chosen asks nothing but which of the two it is, one of them, and Apply once one is', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD}`);
  await button(page, 'And').click();
  for (const field of ['Info page', 'Complaints address']) {
    await chooseField(page, field);
    await expect(picker(page).getByText(field, { exact: true })).toBeVisible();
    await expect(picker(page).getByRole('radio')).toHaveText(['Yes', 'No']);
    await expect(picker(page).getByRole('radio', { checked: true })).toHaveCount(0);
    await expect(picker(page).getByRole('checkbox')).toHaveCount(0);
    await expect(apply(page)).toBeDisabled();
    for (const chosen of ['Yes', 'No'] as const) {
      await fillCondition(page, { field, chosen });
      await expect(picker(page).getByRole('radio', { checked: true })).toHaveText([chosen]);
      await expect(apply(page)).toBeEnabled();
    }
    if (field === 'Complaints address') await looks(page, 'filter-condition-yes-no', masked(page), true);
    await picker(page).getByRole('button', { name: 'Back to fields' }).click();
    await expect(search(page)).toBeVisible();
  }
});

// US-E5
test('Apply adds the condition to the group whose And was clicked, and the list shows what it finds, from its first page', async ({ page }) => {
  await open(page, `/#/servers?filter=host:contains:${DEAD}|host:contains:${LAPSED}|added:last:9999&pageSize=1&pageNumber=2`);
  await expect(page.getByText(/^Page 2 of /)).toBeVisible();
  await button(page, 'And').nth(2).click();
  await chooseField(page, 'Status');
  await fillCondition(page, { field: 'Status', ticked: ['Unknown'] });
  await apply(page).click();
  await expect(picker(page)).toBeHidden();
  await expect.poll(() => filterInAddress(page)).toEqual([[`host:contains:${DEAD}`], [`host:contains:${LAPSED}`], ['added:last:9999', 'status:is:unknown']]);
  await expect(page.getByText(/^Page 1 of /)).toBeVisible();
});

// US-E5
test('Enter, where the value is typed, applies the condition as Apply does', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD}|host:contains:${LAPSED}`);
  await expect(found(page)).toHaveText('2 servers');
  await button(page, 'And').first().click();
  await chooseField(page, 'Uptime 30d');
  // The field is ready to type in.
  await page.keyboard.type('50');
  await page.keyboard.press('Enter');
  await expect(picker(page)).toBeHidden();
  await reads(page, `Host contains ${DEAD} and Uptime 30d at least 50% And or Host contains ${LAPSED} And Or Clear all`);
  await expect(found(page)).toHaveText('1 server');
  await shows(page, LAPSED, 1);
});

// US-E5b
test('Apply after Or makes the condition a new group, and the list shows also what it finds', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD};status:is:offline`);
  await expect(found(page)).toHaveText('1 server');
  await filterBy(page, 'Or', { field: 'Host', typed: LAPSED });
  await reads(page, `Host contains ${DEAD} and Status is Offline And or Host contains ${LAPSED} And Or Clear all`);
  await expect(found(page)).toHaveText('2 servers');
  for (const host of [DEAD, LAPSED]) await shows(page, host, 1);
});

// US-E6
test('Escape, or a click beside it, before Apply closes it, and the conditions stay', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD}`);
  const url = page.url();
  for (const leave of [() => page.keyboard.press('Escape'), () => page.mouse.click(5, 5)]) {
    for (const opens of [button(page, 'Or'), condition(page, `Host contains ${DEAD}`)]) {
      await opens.click();
      if ((await search(page).count()) > 0) await chooseField(page, 'Host');
      await fillCondition(page, { field: 'Host', typed: 'something else' });
      await leave();
      await expect(picker(page)).toBeHidden();
      await expectConditions(page, [`Host contains ${DEAD}`]);
      expect(page.url()).toBe(url);
    }
  }
});

// ---- Changing and removing them

// US-E7
test('a condition clicked opens with its question and values, and Apply puts what is chosen in its place', async ({ page }) => {
  await list(page, 'servers', `status:not:online,unknown;host:contains:${DEAD}`);
  await condition(page, 'Status is not any of Online, Unknown').click();
  await expect(picker(page).getByRole('radio', { name: 'is not', exact: true })).toBeChecked();
  for (const [name, ticked] of [['Online', true], ['Offline', false], ['Unknown', true]] as const) await expect(picker(page).getByRole('checkbox', { name })).toBeChecked({ checked: ticked });
  await fillCondition(page, { field: 'Status', asked: 'is', ticked: ['Offline'] });
  await apply(page).click();
  await reads(page, `Status is Offline and Host contains ${DEAD} And Or Clear all`);
  await expect(found(page)).toHaveText('1 server');

  await condition(page, `Host contains ${DEAD}`).click();
  await expect(picker(page).getByRole('textbox', { name: 'Host' })).toHaveValue(DEAD);
  await fillCondition(page, { field: 'Host', typed: LAPSED });
  await page.keyboard.press('Enter');
  await reads(page, `Status is Offline and Host contains ${LAPSED} And Or Clear all`);
  await shows(page, LAPSED, 1);
});

// US-E7
test('a yes or no clicked opens with the one it is, and Apply puts the one chosen in its place', async ({ page }) => {
  for (const field of ['Info page', 'Complaints address']) {
    await list(page);
    await filterBy(page, 'Add filter', { field, chosen: 'Yes' });
    await condition(page, `${field} is Yes`).click();
    await expect(picker(page).getByRole('radio', { checked: true })).toHaveText(['Yes']);
    await fillCondition(page, { field, chosen: 'No' });
    await apply(page).click();
    await reads(page, `${field} is No And Or Clear all`);
  }
});

// US-E8
test('✕ of a condition removes it, with its group when it was the last in it', async ({ page }) => {
  await list(page, 'servers', `host:contains:${DEAD};status:is:online|host:contains:${LAPSED}`);
  await expect(found(page)).toHaveText('1 server');
  await button(page, 'Remove Status filter').click();
  await reads(page, `Host contains ${DEAD} And or Host contains ${LAPSED} And Or Clear all`);
  await expect(found(page)).toHaveText('2 servers');
  await button(page, 'Remove Host filter').first().click();
  await reads(page, `Host contains ${LAPSED} And Or Clear all`);
  await expect(found(page)).toHaveText('1 server');
  await button(page, 'Remove Host filter').click();
  await reads(page, 'Add filter');
  await expect.poll(() => filterInAddress(page)).toBe('none');
});

// US-E9
test('Clear all leaves no condition and shows everything, and it stays so when the list is opened again', async ({ page }) => {
  for (const name of LISTS) {
    await list(page, name);
    const all = await found(page).innerText();
    await list(page, name, 'status:is:offline;added:last:9999|uptime7:min:100');
    await button(page, 'Clear all').click();
    await reads(page, 'Add filter');
    await expect(found(page)).toHaveText(all);
    await expect.poll(() => filterInAddress(page)).toBe('none');
    await open(page, `/#/${name}`);
    await expect(found(page)).toHaveText(all);
    await reads(page, 'Add filter');
  }
});

// US-E10, US-E11. The bots', which have a search too, say it otherwise: US-C8, US-C30.
test('conditions that find nothing say so, and Clear all filters shows everything', async ({ page }) => {
  for (const name of ['servers', 'relays'] as const) {
    await list(page, name);
    const all = await found(page).innerText();
    await filterBy(page, 'Add filter', { field: name === 'servers' ? 'Host' : 'Name', typed: 'nothing has this' });
    await expect(found(page)).toHaveText(`0 ${name}`);
    await expect(page.getByText(`No ${name} match these filters`, { exact: true })).toBeVisible();
    await looks(page, `${name}-empty`);
    await page.getByRole('button', { name: 'Clear all filters' }).click();
    await reads(page, 'Add filter');
    await expect(found(page)).toHaveText(all);
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-E1, US-E4, US-E5
  test('the conditions, and a condition added', async ({ page }) => {
    await list(page, 'servers', `host:contains:${DEAD};location:not:tor,yggdrasil,i2p|host:contains:${DEAD};status:is:offline`);
    const ago: Masked[] = [[page.getByRole('main').getByRole('time'), '10em']];
    await looks(page, 'filters-phone', ago);
    await button(page, 'And').last().tap();
    await picker(page).getByRole('option', { name: 'Uptime 30d', exact: true }).tap();
    await looks(page, 'filter-condition-phone', ago, true);
    await fillCondition(page, { field: 'Uptime 30d', asked: 'below', typed: '50' });
    await apply(page).tap();
    await expect(condition(page, 'Uptime 30d below 50%')).toBeVisible();
    await expect(found(page)).toHaveText('1 server');
  });
});
