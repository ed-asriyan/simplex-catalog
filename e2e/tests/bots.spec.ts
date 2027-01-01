// Epic C: the bots — their page and cards, search and filter, a bot's page,
// adding a bot, the maintainer's approval, and what the checks show.
//
// The tests share one catalog set up once (beforeAll): bots of the stack's
// bots CLI, added on the website, approved as the maintainer does, and checked
// by the bots validator twice, the second time with one of them gone. The test
// of the maintainer's approval comes last, as it adds a bot and checks again.
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { Bot, type SavedBot } from '../harness/bots';
import { once } from '../harness/fixture';
import { addedBot, approveBot } from '../harness/maintainer';
import {
  add, addDialog, allowClipboard, bars, changes, chooseField, clipboard, DATE_TIME, expectConditions, fact, filterBy, filters, found, looks, messages, open, opensTab, picker, qrText,
  typeInto, WEBSITE, type Masked,
} from '../harness/site';
import { validate } from '../harness/validators';

const SUBMITTED = 'The bot was submitted and will appear after it has been moderated and approved.';

// A 1×1 picture, for a bot with an image.
const IMAGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const GREETING = 'Hi! I am Echo Bot.\nSend /help for the commands.';

let echo: Bot; // online in both checks, with all a bot can have
let flaky: Bot; // online in the first check, does not accept the second time
let quiet: Bot; // accepts the contact and writes nothing
let plain: Bot; // no description, no commands
let ghost: Bot; // checked once, then its address is deleted
let pending: Bot; // added, not approved
let fillers: Bot[]; // to fill the pages

/** A made-up address of a bot: a short link whose key is 32 bytes. */
const shortLink = () => `https://smp.e2e.test/a#${randomBytes(32).toString('base64url')}`;

/** A certificate fingerprint: 32 bytes in base64url. */
const fingerprint = () => randomBytes(32).toString('base64url');

interface Catalog {
  echo: Bot;
  flaky: Bot;
  quiet: Bot;
  plain: Bot;
  ghost: Bot;
  pending: Bot;
  fillers: Bot[];
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(1_500_000);
  const made = await once<Catalog, Record<keyof Catalog, unknown>>(
    'bots',
    async () => {
      const profile = (name: string, extra = {}) => ({ name, description: `${name.split(' ')[0]} description.`, greeting: `Hello from ${name}`, ...extra });
      const c: Catalog = {
        echo: await Bot.create({
          name: 'Echo Bot {}', description: 'Echoes what you write.', image: IMAGE, greeting: GREETING,
          commands: [{ keyword: 'help', label: 'Show help' }, { keyword: 'echo', label: 'Echo the text back' }],
        }),
        flaky: await Bot.create(profile('Flaky Bot {}', { description: 'Sometimes there.', greeting: 'I am here, sometimes.' })),
        quiet: await Bot.create({ name: 'Quiet Bot {}', description: 'Says nothing at first.' }),
        plain: await Bot.create({ name: 'Plain Bot {}', greeting: 'Plain hello.' }),
        ghost: await Bot.create(profile('Ghost Bot {}', { description: 'Gone without a word.', greeting: 'Boo.' })),
        pending: await Bot.create(profile('Pending Bot {}')),
        fillers: [],
      };
      for (let i = 1; i <= 9; i++) c.fillers.push(await Bot.create(profile(`Filler Bot ${String(i).padStart(2, '0')} {}`)));
      const others = [c.flaky, c.quiet, c.plain, c.ghost, ...c.fillers];
      // The stack's bots are on a server of their own, which their short links name (`?h=…&p=…&c=…`): the website takes them (US-C17).
      const page = await browser.newPage();
      await open(page, '/#/bots');
      for (const b of [c.echo, ...others, c.pending]) expect(await add(page, 'bot', b.address)).toBe(SUBMITTED);
      await page.close();
      for (const b of [c.echo, ...others]) await approveBot(b.address);
      await validate('bots');
      await c.flaky.goOffline();
      await c.ghost.deleteAddress();
      await validate('bots');
      return { value: c, save: JSON.parse(JSON.stringify(c)) };
    },
    async (saved: any) => ({
      echo: await Bot.revive(saved.echo), flaky: await Bot.revive(saved.flaky), quiet: await Bot.revive(saved.quiet),
      plain: await Bot.revive(saved.plain), ghost: await Bot.revive(saved.ghost), pending: await Bot.revive(saved.pending),
      fillers: await Promise.all(saved.fillers.map((f: SavedBot) => Bot.revive(f))),
    }),
  );
  ({ echo, flaky, quiet, plain, ghost, pending, fillers } = made);
});

// ---- helpers

/** The bots page with filters and a search in its address; with neither, all the bots. */
async function bots(page: Page, query = 'filter=none') {
  await open(page, `/#/bots?${query}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Bots', exact: true })).toBeVisible();
  await expect(found(page)).toBeVisible();
}

/** What of a bot's name is one word, to search for it by. */
const key = (bot: Bot) => bot.name.split(' ').pop()!;

const main = (page: Page) => page.getByRole('main');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search', exact: true });
const cards = (page: Page) => main(page).getByRole('listitem');
const card = (page: Page, bot: Bot) => cards(page).filter({ has: page.getByRole('link', { name: bot.name, exact: true }) });
const count = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^\\d+ ${name}$`) });
const total = (page: Page, n: number) => expect(found(page)).toHaveText(n === 1 ? '1 bot' : `${n} bots`);
/** What the page's address says of `name`. */
const inAddress = (page: Page, name: string) => new URLSearchParams(page.url().split('?')[1]).get(name);

const AGO = '(a few seconds|a minute|\\d+ minutes?|an hour|\\d+ hours?) ago';
/** What a run makes anew on the cards, which a screenshot masks: the time of the check. */
const cardsMasked = (page: Page): Masked[] => [[cards(page).getByText(/^Checked .* ago$/), '16em']];

async function openBotPage(page: Page, bot: Bot) {
  await bots(page, `filter=none&q=${key(bot)}`);
  await card(page, bot).getByRole('link', { name: bot.name, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/bots/[0-9a-f-]{36}$`));
  await expect(page.getByRole('heading', { level: 1, name: bot.name, exact: true })).toBeVisible();
}
/** The status a bot's page shows beside its name. */
const status = (page: Page, text: 'Online' | 'Offline') => expect(main(page).getByText(text, { exact: true }).first()).toBeVisible();
const uptimes = (page: Page) => Promise.all(['7 days', '30 days', '90 days'].map(async (period) => (await fact(page, period)).innerText()));
const commands = (page: Page) => page.getByRole('table', { name: 'Commands' }).getByRole('row');
/** What the bot wrote first, as its page shows it, line breaks kept. */
const firstMessage = (page: Page, text: string) =>
  expect.poll(async () => (await main(page).innerText()).includes(`First message\n\n${text}\n`)).toBe(true);

// ---- The page

// US-C1
test('the bots page: the text, the counts, the search, the filters, and the cards', async ({ page }) => {
  await bots(page);
  await expect(main(page)).toContainText('Community-run SimpleX bots. Anyone can add one anonymously, and each is checked every 12 hours.');
  // 14 approved, 13 of them online at their latest check: the ghost's last check found it, and the flaky one is offline.
  await expect(count(page, 'online')).toHaveText(/^\s*13\s*online$/);
  await expect(count(page, 'in all')).toHaveText(/^\s*14\s*in all$/);
  await expect(page.getByRole('button', { name: 'Add bot', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'How to create your own bot?' })).toHaveAttribute('href', '/#/faq');
  await expect(search(page)).toHaveAttribute('placeholder', 'Search');
  await expect(filters(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).toBeVisible();
  await total(page, 14);
  await expect(cards(page)).toHaveCount(12);
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
});

// US-C1
test('a bot\'s card: its image, its name, when it was checked, its description and Visit; Offline when it is', async ({ page }) => {
  await bots(page, `filter=none&q=${key(echo)}`);
  const c = card(page, echo);
  await expect(c).toContainText('Echoes what you write.');
  await expect(c).toContainText(new RegExp(`Checked ${AGO}`));
  await expect(c.getByText('Offline', { exact: true })).toHaveCount(0);
  await expect(c.getByRole('link', { name: 'Visit' })).toBeVisible();
  // Its image, and the icon of a bot without one, have nothing to say: they are on the screenshots.
  await looks(page, 'bot-card', cardsMasked(page));
  await bots(page, `filter=none&q=${key(plain)}`);
  await expect(card(page, plain)).toContainText('No description');
  await bots(page, `filter=none&q=${key(flaky)}`);
  await expect(card(page, flaky).getByText('Offline', { exact: true })).toBeVisible();
  await expect(card(page, flaky)).toContainText('Sometimes there.');
  await looks(page, 'bot-card-offline', cardsMasked(page));
});

// US-C1
test('the bots come the most recently checked first', async ({ page }) => {
  // The ghost's address is gone from the second check on, which records nothing: its last check is the first one, older than every other bot's.
  await bots(page);
  await expect(cards(page)).toHaveCount(12);
  await expect(card(page, ghost)).toHaveCount(0);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).last()).toContainText(ghost.name);
});

// US-C1 (bots checked at the same time by their names: the checks are made one after another, never at the same time, so it cannot be caused from outside; left to the unit tests)

// US-C2
test('Visit opens the bot\'s address in a new tab and not the bot\'s page', async ({ page }) => {
  await bots(page, `filter=none&q=${key(echo)}`);
  const before = page.url();
  expect(await opensTab(page, card(page, echo).getByRole('link', { name: 'Visit' }))).toBe(echo.address);
  expect(page.url()).toBe(before);
});

// US-C3
test('a card, anywhere but Visit, opens the bot\'s page', async ({ page }) => {
  await openBotPage(page, echo);
  await bots(page, `filter=none&q=${key(echo)}`);
  await card(page, echo).getByText('Echoes what you write.').click();
  await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/bots/[0-9a-f-]{36}$`));
  await expect(page.getByRole('heading', { level: 1, name: echo.name, exact: true })).toBeVisible();
});

// US-C4
test('How to create your own bot? leads to the FAQ', async ({ page }) => {
  await bots(page);
  await page.getByRole('link', { name: 'How to create your own bot?' }).click();
  await expect(page).toHaveURL(`${WEBSITE}/#/faq`);
  await expect(page.getByRole('heading', { level: 1, name: 'FAQ' })).toBeVisible();
});

// US-C5: what Refresh brings is what a check found since: see the test of US-C22, at the end of the file. Its icon
// turns for as long as the cards load, too short to be caught as a person sees it.

// ---- Search, filter and pages

// US-C6
test('Search shows the bots whose name or description contains the text, in any case, from the first page', async ({ page }) => {
  await bots(page);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await typeInto(search(page), 'ECHO');
  await total(page, 1);
  await expect(card(page, echo)).toBeVisible();
  await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
  expect(inAddress(page, 'q')).toBe('ECHO');
  // By the description.
  await typeInto(search(page), 'sometimes');
  await expect(cards(page)).toHaveText([new RegExp(flaky.name)]);
});

// US-C7
test('what a condition on the bots can be on', async ({ page }) => {
  await bots(page);
  await filters(page).getByRole('button', { name: 'Add filter' }).click();
  await expect(picker(page).getByRole('option')).toHaveText(['Status', 'Uptime 7d', 'Uptime 30d', 'Uptime 90d', 'Last check', 'Added']);
  await chooseField(page, 'Status');
  await expect(picker(page).getByRole('group', { name: 'Status' }).getByRole('checkbox')).toHaveText(['Online', 'Offline', 'Unknown']);
});

// US-C7b
test('Status is Offline shows the bots offline at their latest check, from the first page', async ({ page }) => {
  await bots(page);
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await filterBy(page, 'Add filter', { field: 'Status', ticked: ['Offline'] });
  await expect(cards(page)).toHaveText([new RegExp(flaky.name)]);
  await total(page, 1);
  await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
});

// US-C7c
test('Uptime at least shows the bots whose uptime over the period is at least the number', async ({ page }) => {
  for (const field of ['Uptime 7d', 'Uptime 30d', 'Uptime 90d']) {
    await bots(page, 'filter=none&pageNumber=2');
    // The flaky one was online in one check of its two.
    await filterBy(page, 'Add filter', { field, typed: '90' });
    await total(page, 13);
    await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
    await bots(page);
    await filterBy(page, 'Add filter', { field, typed: '50' });
    await total(page, 14);
  }
});

// US-C8, US-C30
test('a search and filters that find no bot say so, and Clear search and filters shows all of them', async ({ page }) => {
  await bots(page, 'filter=status:is:offline');
  await expect(card(page, flaky)).toBeVisible();
  await typeInto(search(page), 'no bot has this in its name');
  await total(page, 0);
  await expect(page.getByText('No bots match', { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await expect(page.getByText(/^Page \d/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next page' })).toHaveCount(0);
  await looks(page, 'bots-empty');
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(search(page)).toHaveValue('');
  await expectConditions(page, []);
  await total(page, 14);
  await expect(cards(page)).toHaveCount(12);
});

// US-C31, US-C31b
test('online in the counts leaves Status is Online as the only condition, and in all none', async ({ page }) => {
  await bots(page, 'filter=status:is:offline|status:is:unknown');
  await count(page, 'online').click();
  await expectConditions(page, ['Status is Online']);
  await total(page, 13);
  await count(page, 'in all').click();
  await expectConditions(page, []);
  await total(page, 14);
});

// US-C9
test('a link with a search and filters opens the page with them, in the older form too', async ({ page }) => {
  for (const query of ['filter=status:is:offline&q=sometimes', 'filterStatus=false&q=sometimes']) {
    await bots(page, query);
    await expectConditions(page, ['Status is Offline']);
    await expect(search(page)).toHaveValue('sometimes');
    await expect(cards(page)).toHaveText([new RegExp(flaky.name)]);
    await expect.poll(() => [inAddress(page, 'filter'), inAddress(page, 'q'), inAddress(page, 'filterStatus')]).toEqual(['status:is:offline', 'sometimes', null]);
  }
});

// US-C10
test('with neither in the address: on a first visit no search and Status is Online, later those last used', async ({ page }) => {
  await open(page, '/#/bots');
  await expectConditions(page, ['Status is Online']);
  await expect(search(page)).toHaveValue('');
  // The cards, their number and the pages are those of the condition alone, never of all the bots.
  await total(page, 13);
  await expect(cards(page)).toHaveCount(12);
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();

  await filterBy(page, 'Or', { field: 'Status', ticked: ['Offline'] });
  await total(page, 14);
  await typeInto(search(page), 'sometimes');
  await total(page, 1);
  await open(page, '/#/bots');
  await expectConditions(page, ['Status is Online', 'Status is Offline']);
  await expect(search(page)).toHaveValue('sometimes');
  await expect(card(page, flaky)).toBeVisible();
});

// US-C11
test('Next page and Previous page show the page from its start, each disabled when there is none that way', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await bots(page);
  const [previous, next] = [page.getByRole('button', { name: 'Previous page' }), page.getByRole('button', { name: 'Next page' })];
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  expect(inAddress(page, 'pageNumber')).toBe('2');
  await expect(card(page, ghost)).toBeVisible();
  await expect(cards(page).first()).toBeInViewport();
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(page.getByText('Page 1 of 2', { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveCount(12);
  await expect(cards(page).first()).toBeInViewport();
});

// US-C11b
test('a link with a page after the last opens the last page, and puts it in the address', async ({ page }) => {
  // 13 bots online, 12 to a page: the last page is the second, with the ghost alone, the bot checked longest ago.
  await bots(page, 'filter=status:is:online&pageNumber=9');
  await expect(page.getByText('Page 2 of 2', { exact: true })).toBeVisible();
  await expect(cards(page)).toHaveText([new RegExp(ghost.name)]);
  await expect.poll(() => inAddress(page, 'pageNumber')).toBe('2');
  await looks(page, 'bots-last-page', cardsMasked(page));
  await bots(page, 'filter=status:is:offline&pageNumber=2');
  await expect(page.getByText('Page 1 of 1', { exact: true })).toBeVisible();
  await expect(card(page, flaky)).toBeVisible();
  await expect.poll(() => inAddress(page, 'pageNumber')).toBe('1');
});

// ---- A bot's page

/** What a run makes anew on a bot's page, which a screenshot masks: the times, and the QR code of its address. */
const botMasked = (page: Page): Masked[] => [
  [main(page).getByText(/^Checked .* ago$/), '16em'],
  [main(page).getByRole('definition').getByText(/ ago$/), '10em'],
  [page.getByRole('img', { name: 'QR code of the address' }), '0'],
  [changes(page).getByText(DATE_TIME), '14em'],
];

// US-C12
test('a bot\'s page: the name and status, the uptime, the description, the QR code, the first message, the commands and the history', async ({ page }) => {
  await openBotPage(page, echo);
  await expect(page).toHaveTitle(`${echo.name} · SimpleX Catalog`); // US-A18
  await expect(main(page).getByRole('link', { name: 'Bots', exact: true })).toBeVisible();
  await status(page, 'Online');
  await expect(main(page).getByText(new RegExp(`^Checked ${AGO}$`))).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Open the bot' })).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Copy address' })).toBeVisible();
  expect(await uptimes(page)).toEqual(['100%', '100%', '100%']);
  await expect(await fact(page, 'Description')).toHaveText('Echoes what you write.');
  await expect(await fact(page, 'Added')).toHaveText(new RegExp(`^${AGO}$`));
  expect(await qrText(page.getByRole('img', { name: 'QR code of the address' }))).toBe(echo.address);
  await expect(page.getByText('Scan it in SimpleX', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'First message' })).toBeVisible();
  await firstMessage(page, GREETING);
  await expect(page.getByRole('heading', { name: 'Commands' })).toBeVisible();
  await expect(commands(page)).toHaveCount(2);
  await expect(commands(page).nth(0).getByRole('cell')).toHaveText(['/help', 'Show help']);
  await expect(commands(page).nth(1).getByRole('cell')).toHaveText(['/echo', 'Echo the text back']);
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'The last 90 days, none of them with an offline check' })).toBeVisible();
  await expect(bars(page)).toHaveCount(90);
  await expect(bars(page).last()).toHaveAttribute('title', /^[A-Z][a-z]{2} \d{1,2}, \d{4}: online$/);
  await expect(bars(page).first()).toHaveAttribute('title', /: no check$/);
  await expect(changes(page)).toHaveCount(1);
  await expect(changes(page).getByRole('cell')).toHaveText([DATE_TIME, 'Online']);
  await expect(page.getByRole('button', { name: /^Show all/ })).toHaveCount(0);
  await looks(page, 'bot', botMasked(page));
});

// US-C12
test('a bot without a description, commands or first message: what its page says instead', async ({ page }) => {
  await openBotPage(page, quiet);
  await expect(await fact(page, 'Description')).toHaveText('Says nothing at first.');
  for (const name of ['Commands', 'First message']) await expect(page.getByRole('heading', { name })).toHaveCount(0);
  await openBotPage(page, plain);
  await expect(await fact(page, 'Description')).toHaveText('Empty. Read the first message to understand how the bot works.');
  await expect(page.getByRole('heading', { name: 'Commands' })).toHaveCount(0);
  await firstMessage(page, 'Plain hello.');
  // The icon of a bot without an image is on the screenshot.
  await looks(page, 'bot-plain', botMasked(page));
});

// US-C12 (Unknown, and "No availability data yet.", are of a bot approved and never checked, which has no page yet: US-C22)

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  // US-C1, US-C12
  test('the cards, and a bot\'s page, its history a bar for each of the last 45 days', async ({ page }) => {
    await bots(page, `filter=none&q=${key(echo)}`);
    await looks(page, 'bot-card-phone', cardsMasked(page));
    await card(page, echo).getByText('Echoes what you write.').tap();
    await expect(page.getByRole('img', { name: 'The last 45 days, none of them with an offline check' })).toBeVisible();
    await expect(bars(page)).toHaveCount(45);
    await looks(page, 'bot-phone', botMasked(page));
  });
});

// US-C32
test('← Bots leads back to the list as I left it, at the place I left it at', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 });
  await bots(page, 'filter=status:is:online&q=bot');
  await total(page, 13);
  const last = cards(page).last();
  const name = await last.getByRole('link').first().innerText();
  await last.scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { level: 1 })).not.toBeInViewport();
  const url = page.url();
  await last.getByRole('link').first().click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Availability history' })).toBeVisible();
  await main(page).getByRole('link', { name: 'Bots', exact: true }).click();
  await expect(page).toHaveURL(url);
  await expectConditions(page, ['Status is Online']);
  await expect(search(page)).toHaveValue('bot');
  await expect(cards(page).last()).toContainText(name);
  await expect(cards(page).last()).toBeInViewport();
});

// US-C13
test('Open the bot opens the bot\'s address in a new tab', async ({ page }) => {
  await openBotPage(page, echo);
  expect(await opensTab(page, main(page).getByRole('link', { name: 'Open the bot' }))).toBe(echo.address);
});

// US-C14
test('Copy address copies the bot\'s address, and says so', async ({ page, context }) => {
  await allowClipboard(context);
  await openBotPage(page, echo);
  await main(page).getByRole('button', { name: 'Copy address' }).click();
  await expect(messages(page)).toHaveText('Address copied');
  expect(await clipboard(page)).toBe(echo.address);
});

/** Fails unless the page says it has no such bot, and leads to all of them. */
async function expectNotFound(page: Page) {
  await expect(main(page).getByText('Bot not found', { exact: true })).toBeVisible();
  await main(page).getByRole('link', { name: 'All bots' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bots', exact: true })).toBeVisible();
}

// US-C15
test('the page of a bot nobody has added says so, and leads to all of them', async ({ page }) => {
  await open(page, '/#/bots/00000000-0000-0000-0000-000000000000');
  await expectNotFound(page);
});

// ---- Adding a bot

// US-C16
test('Add bot asks for the invite link', async ({ page }) => {
  await bots(page, 'filter=none&q=nothing-has-this');
  await page.getByRole('button', { name: 'Add bot', exact: true }).click();
  const dialog = addDialog(page, 'bot');
  await expect(dialog).toContainText('Paste its invite link.');
  const field = dialog.getByRole('textbox', { name: 'Address of the bot' });
  await expect(field).toHaveAttribute('placeholder', 'https://smp.example.com/a#…');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
  const send = dialog.getByRole('button', { name: 'Add bot', exact: true });
  await expect(send).toBeDisabled();
  await looks(page, 'add-bot', [], true);
  await field.fill('https');
  await expect(send).toBeEnabled();
});

// US-C17
test('a bot\'s short link, with the hosts, port and certificate of its server or without, or its full address, is submitted, and is not listed until approved', async ({ page }) => {
  await bots(page);
  const full = `https://simplex.chat/contact#/?v=2-7&smp=${encodeURIComponent(`smp://${fingerprint()}@smp.e2e.test`)}&e2e=${Date.now()}`;
  const addresses = [
    shortLink(),
    // all three parameters, several hosts of every kind
    `${shortLink()}?h=abcdefghijklmnop.onion,203.0.113.7,[2001:db8::1]&p=5223&c=${fingerprint()}`,
    // each alone, and in another order
    `${shortLink()}?h=smp2.e2e.test`,
    `${shortLink()}?p=5223`,
    `${shortLink()}?c=${fingerprint()}`,
    `${shortLink()}?c=${fingerprint()}&p=5223&h=smp2.e2e.test`,
    // a parameter that is not read does not matter
    `${shortLink()}?p=5223&other=1`,
    // public addresses next to the private ranges, on both sides
    ...['11.0.0.1', '172.15.255.255', '172.32.0.1', '169.253.255.255', '192.167.255.255', '192.169.0.1'].map((host) => `https://${host}/a#${fingerprint()}`),
    full,
  ];
  for (const address of addresses) {
    expect(await add(page, 'bot', address), address).toBe(SUBMITTED);
    // The maintainer sees it, not approved.
    expect(await addedBot(address), address).toMatchObject({ approved: null });
  }
});

// US-C18
test('a bot\'s address with a part that cannot be read is refused, and nothing is added', async ({ page }) => {
  await bots(page);
  const key = fingerprint();
  const refused = [
    // a port in the host, a query before the `#`
    `https://smp.e2e.test:5223/a#${key}`,
    `https://smp.e2e.test/a?p=5223#${key}`,
    // a key that is not 32 bytes, or none
    `https://smp.e2e.test/a#${randomBytes(20).toString('base64url')}`,
    'https://smp.e2e.test/a',
    // a certificate that is not 32 bytes, a port that is not a number up to 65535, a host that cannot be read
    `${shortLink()}?c=${randomBytes(10).toString('base64url')}`,
    `${shortLink()}?c=abc`,
    `${shortLink()}?p=99999`,
    `${shortLink()}?p=abc`,
    `${shortLink()}?h=a;b&c=${fingerprint()}`,
    // a full address without its `smp`, or with one that is not an `smp:` address
    `https://simplex.chat/contact#/?v=2-7&e2e=${Date.now()}`,
    `https://simplex.chat/contact#/?v=2-7&smp=${encodeURIComponent('https://smp.e2e.test')}&e2e=${Date.now()}`,
  ];
  for (const address of refused) {
    expect(await add(page, 'bot', address), address).toBe('URL has invalid format. Invalid contact data.');
    await expect(addDialog(page, 'bot').getByRole('textbox')).toHaveValue(address);
    expect(await addedBot(address), address).toBeUndefined();
  }
});

// US-C19
test('an address the catalog has already is accepted the same way, and nothing changes', async ({ page }) => {
  await bots(page);
  const link = shortLink();
  expect(await add(page, 'bot', link)).toBe(SUBMITTED);
  expect(await add(page, 'bot', link)).toBe(SUBMITTED);
  expect(await addedBot(link)).toMatchObject({ approved: null });
});

// US-C20
test('an address that is not a bot\'s is refused with the reason, and nothing is added', async ({ page }) => {
  await bots(page);
  const key = randomBytes(32).toString('base64url');
  const refused: [string, string][] = [
    ['smp.e2e.test/a', 'Invalid URL format'],
    ['1001', 'Invalid URL format'],
    ['just some words', 'Invalid URL format'],
    [`http://smp.e2e.test/a#${key}`, 'URL has invalid format. Schema must be HTTPS'],
    [`https://smp.e2e.test/g#${key}`, 'URL is not a bot address'],
    [`https://simplex.chat/contact#/?data=${encodeURIComponent(JSON.stringify({ groupLinkId: 'abc' }))}&smp=${encodeURIComponent('smp://a@b.c')}`, 'URL is not a bot address'],
    // the forbidden hosts: localhost, loopback, private and link-local addresses, as the link's host and among its `h`
    ...['localhost', 'LOCALHOST', '127.0.0.1', '127.255.255.254', '10.0.0.1', '172.16.0.1', '172.31.255.254', '192.168.0.5', '169.254.1.1', '[::1]', '[fc00::1]', '[fe80::1]'].map(
      (host): [string, string] => [`https://${host}/a#${key}`, 'Hostname is not allowed'],
    ),
    ...['localhost', '127.0.0.1', '10.0.0.1', '192.168.0.5', '[::1]'].map(
      (host): [string, string] => [`https://smp.e2e.test/a#${key}?h=${host}`, 'Hostname is not allowed'],
    ),
    [`https://smp.e2e.test/a#${key}?h=smp2.e2e.test,192.168.0.5&p=5223`, 'Hostname is not allowed'],
  ];
  for (const [address, told] of refused) {
    expect(await add(page, 'bot', address), address).toBe(told);
    // The dialog stays open, with what was entered.
    await expect(addDialog(page, 'bot').getByRole('textbox')).toHaveValue(address);
    expect(await addedBot(address), address).toBeUndefined();
  }
});

// US-C20b
test('an address added while the catalog cannot be reached is not, and the dialog says so', async ({ page, context }) => {
  const address = shortLink();
  await bots(page);
  await context.setOffline(true);
  expect(await add(page, 'bot', address)).toBe('The bot could not be added. Check your connection and try again.');
  await expect(addDialog(page, 'bot').getByRole('textbox')).toHaveValue(address);
  expect(await addedBot(address)).toBeUndefined();
});

// US-C21
test('Cancel, or Escape, closes the dialog, and nothing is added', async ({ page }) => {
  const address = shortLink();
  await bots(page);
  for (const leave of [() => addDialog(page, 'bot').getByRole('button', { name: 'Cancel' }).click(), () => page.keyboard.press('Escape')]) {
    await page.getByRole('button', { name: 'Add bot', exact: true }).click();
    await addDialog(page, 'bot').getByRole('textbox').fill(address);
    await leave();
    await expect(addDialog(page, 'bot')).toBeHidden();
  }
  await expect(messages(page)).toHaveCount(0);
  expect(await addedBot(address)).toBeUndefined();
});

// ---- Approval and checks

// US-C23
test('a bot the maintainer has not approved is not listed, and its page is not found', async ({ page }) => {
  const added = await addedBot(pending.address);
  expect(added).toMatchObject({ approved: null });
  await bots(page, 'filter=none&q=Pending');
  await total(page, 0);
  await open(page, `/#/bots/${added!.id}`);
  await expectNotFound(page);
});

// US-C24
test('after a check a bot shows the name, description, image and commands its address gives', async ({ page }) => {
  await bots(page, `filter=none&q=${key(echo)}`);
  await expect(card(page, echo)).toContainText('Echoes what you write.');
  await openBotPage(page, echo);
  // Its image is on the screenshot of its page (US-C12).
  await expect(commands(page)).toHaveText([/\/help\s*Show help/, /\/echo\s*Echo the text back/]);
});

// US-C25
test('after a check a bot that accepted the catalog shows Online, one that did not Offline, with the check\'s time', async ({ page }) => {
  for (const [bot, found] of [[echo, 'Online'], [quiet, 'Online'], [flaky, 'Offline']] as const) {
    await openBotPage(page, bot);
    await status(page, found);
    await expect(main(page).getByText(new RegExp(`^Checked ${AGO}$`))).toBeVisible();
  }
  // That the catalog connects incognito is not seen from outside.
});

// US-C26
test('after a check of a bot whose address no longer exists it shows what the check before found', async ({ page }) => {
  await openBotPage(page, ghost);
  await status(page, 'Online');
  await expect(await fact(page, 'Description')).toHaveText('Gone without a word.');
  await firstMessage(page, 'Boo.');
  // Nothing was recorded by the second check: its uptime and its history are those of one.
  expect(await uptimes(page)).toEqual(['100%', '100%', '100%']);
  await expect(changes(page)).toHaveCount(1);
});

// US-C27
test('after a check the first message is the one the bot wrote, kept when it writes nothing', async ({ page }) => {
  await openBotPage(page, flaky);
  await firstMessage(page, 'I am here, sometimes.');
  await openBotPage(page, quiet);
  await expect(page.getByRole('heading', { name: 'First message' })).toHaveCount(0);
});

// US-C28
test('after each check a bot\'s uptime is the share of the checks that found it Online, and its history shows the changes', async ({ page }) => {
  await openBotPage(page, flaky);
  expect(await uptimes(page)).toEqual(['50%', '50%', '50%']);
  await expect(changes(page)).toHaveCount(2);
  await expect(changes(page).nth(0).getByRole('cell')).toHaveText([DATE_TIME, 'Offline']);
  await expect(changes(page).nth(1).getByRole('cell')).toHaveText([DATE_TIME, 'Online']);
  await expect(page.getByRole('img', { name: 'The last 90 days, 1 of them with an offline check' })).toBeVisible();
  await expect(bars(page).last()).toHaveAttribute('title', /: offline( for a part of the day)?$/);
  await looks(page, 'bot-offline', botMasked(page));
  await openBotPage(page, echo);
  // Online in both checks: nothing different from the one before, one change.
  expect(await uptimes(page)).toEqual(['100%', '100%', '100%']);
  await expect(changes(page)).toHaveCount(1);
});

// US-C34
test('after a check a bot that accepted the catalog is told that the contact was deleted', async () => {
  // Both of the echo bot's checks connected to it, the silent bot's and the offline one's first check too: every
  // contact each of them has is one the catalog made and then deleted. The notice may still be on its way.
  for (const bot of [echo, quiet, flaky]) {
    const made = bot === flaky ? 1 : 2;
    await expect.poll(() => bot.contacts(), { message: bot.name, timeout: 60_000 }).toEqual(Array(made).fill('deleted'));
  }
});

// US-C34 (the contact of a try whose first message could not be read: the check's CLI failing while it reads cannot
// be caused from outside; left to the unit tests)

// US-C33: a bot with more than 6 changes would take as many more checks of every bot, minutes each. **Show all 7** is
// checked on a server's page (US-B65, in volume.spec.ts).

// US-C22 comes last: it adds a bot and checks again, which every other bot's history shows.

// US-C22, US-C5
test('the bot the maintainer approves is checked from the next check on, and listed once its profile is read', async ({ page }) => {
  test.setTimeout(900_000);
  await approveBot(pending.address);
  expect(await addedBot(pending.address)).toMatchObject({ approved: true });
  // Not listed before a check has read its profile.
  await bots(page, 'filter=none&q=Pending');
  await total(page, 0);
  await validate('bots');
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await total(page, 1);
  await expect(card(page, pending)).toContainText('Pending description.');
});

// US-C24b comes after US-C22 for the same reason: it adds a bot of its own and checks three more times.

// US-C24b
test('after a check a bot no longer shows a command its profile does not list, and shows the ones it lists now', async ({ page }) => {
  test.setTimeout(1_500_000);
  const help = { keyword: 'help', label: 'Show help' };
  const old = { keyword: 'legacy', label: 'The old command' };
  const fresh = { keyword: 'fresh', label: 'The new command' };
  const changing = await Bot.create({ name: 'Changing Menu {}', description: 'Changes its commands.', greeting: 'Hello from the menu.', commands: [help, old] });
  await bots(page);
  expect(await add(page, 'bot', changing.address)).toBe(SUBMITTED);
  await approveBot(changing.address);
  const shown = async () => (await commands(page).allInnerTexts()).map((text) => text.trim().split(/\s+/)[0]).sort();

  await validate('bots');
  await openBotPage(page, changing);
  await expect.poll(shown).toEqual(['/help', '/legacy']);

  // Its profile now lists a new command and not the old one.
  await changing.setCommands([help, fresh]);
  await validate('bots');
  await openBotPage(page, changing);
  await expect(page.getByRole('heading', { name: 'Commands' })).toBeVisible();
  await expect.poll(shown).toEqual(['/fresh', '/help']);

  // Its profile lists none.
  await changing.setCommands([]);
  await validate('bots');
  await openBotPage(page, changing);
  await firstMessage(page, 'Hello from the menu.');
  await expect(page.getByRole('heading', { name: 'Commands' })).toHaveCount(0);
  await expect(commands(page)).toHaveCount(0);
});

// US-C27 and US-C27b come after US-C22 for the same reason: they add bots of their own and check twice more.

// US-C27, US-C27b, US-C12
test('after a check the first message is the welcome message of the bot\'s address, and without one what the bot wrote', async ({ page }) => {
  test.setTimeout(1_500_000);
  const welcome = 'Welcome!\nRead this before you connect.';
  const written = 'Hello after connecting.';
  const talking = await Bot.create({ name: 'Welcoming Bot {}', welcome, greeting: written });
  const silent = await Bot.create({ name: 'Silent Welcome Bot {}', welcome });
  const down = await Bot.create({ name: 'Closed Welcome Bot {}', welcome });
  await down.goOffline();
  const made = [talking, silent, down];
  await bots(page);
  for (const bot of made) expect(await add(page, 'bot', bot.address)).toBe(SUBMITTED);
  for (const bot of made) await approveBot(bot.address);

  await validate('bots');
  // The welcome message, whatever the bot writes, and whether or not it accepts the catalog.
  for (const [bot, found] of [[talking, 'Online'], [silent, 'Online'], [down, 'Offline']] as const) {
    await openBotPage(page, bot);
    await status(page, found);
    await firstMessage(page, welcome);
    await expect(main(page)).not.toContainText(written);
  }

  const changed = 'A new welcome.';
  await talking.setWelcome(undefined);
  await silent.setWelcome(undefined);
  await down.setWelcome(changed);
  await validate('bots');
  // Without a welcome message: what the bot wrote, or, when it writes nothing, what an earlier check found.
  await openBotPage(page, talking);
  await firstMessage(page, written);
  await openBotPage(page, silent);
  await firstMessage(page, welcome);
  await openBotPage(page, down);
  await firstMessage(page, changed);
});

// ---- A formatted first message, and its links. Its bot is made here, and after the rest for the same reason as above.

/** A message with every formatting of SimpleX the page shows. */
const FORMATTED = [
  '*Bold* and **bolder**, _slanted_, ~struck~ and `typed`.',
  '',
  '# Heading',
  '',
  '- One',
  '- Two',
  '',
  '> Quoted',
  '',
  '```',
  '/start *now*',
  '```',
  '',
  '[Our rules](https://example.com/rules) or https://example.org/docs',
].join('\n');

/** The page of a bot whose first message is `FORMATTED`, checked once for all the tests of it. */
async function openFormattedBot(page: Page): Promise<Bot> {
  const bot = await once<Bot, SavedBot>(
    'bots-formatted',
    async () => {
      const b = await Bot.create({ name: 'Formatting Bot {}', description: 'Writes with formatting.', welcome: FORMATTED });
      await bots(page);
      expect(await add(page, 'bot', b.address)).toBe(SUBMITTED);
      await approveBot(b.address);
      await validate('bots');
      return { value: b, save: b.toJSON() };
    },
    (saved) => Bot.revive(saved),
  );
  await openBotPage(page, bot);
  await expect(page.getByRole('heading', { name: 'First message' })).toBeVisible();
  return bot;
}

/** The links of the first message, and the address each leads to. */
const LINKS = [['Our rules', 'https://example.com/rules'], ['https://example.org/docs', 'https://example.org/docs']] as const;
const link = (page: Page, name: string) => main(page).getByRole('link', { name, exact: true });

/** Answers every question the page asks from now on; returns what it asked. */
function answer(page: Page, ok: boolean): string[] {
  const asked: string[] = [];
  page.on('dialog', async (dialog) => {
    asked.push(`${dialog.type()}: ${dialog.message()}`);
    await (ok ? dialog.accept() : dialog.dismiss());
  });
  return asked;
}

/** The tabs opened from now on. */
function tabs(page: Page): Page[] {
  const opened: Page[] = [];
  page.context().on('page', (tab) => opened.push(tab));
  return opened;
}

// US-C12
test('the first message of a bot is formatted as in SimpleX', async ({ page }) => {
  test.setTimeout(1_500_000);
  await openFormattedBot(page);
  const shown = main(page);
  await expect(shown.getByRole('strong')).toHaveText(['Bold', 'bolder']);
  await expect(shown.getByRole('emphasis')).toHaveText(['slanted']);
  // What is struck through has no role of its own in every element that draws it: it is read by how it looks.
  await expect(shown.getByText('struck', { exact: true })).toHaveCSS('text-decoration-line', 'line-through');
  // A word of code, and a block of it, kept as written.
  await expect(shown.getByRole('code')).toHaveText(['typed', '/start *now*']);
  await expect(shown.getByRole('heading', { name: 'Heading', exact: true })).toBeVisible();
  await expect(shown.getByRole('listitem')).toHaveText(['One', 'Two']);
  await expect(shown.getByRole('blockquote')).toHaveText('Quoted');
  for (const [name] of LINKS) await expect(link(page, name)).toBeVisible();
  // The marks themselves are not shown.
  for (const mark of ['**', '_slanted_', '~struck~', '`', '# Heading', '- One', '> Quoted', '](']) {
    await expect(shown).not.toContainText(mark);
  }
  await looks(page, 'bot-formatted-message', botMasked(page));
});

// US-C37
test('a link of the first message asks before it opens, and opens no other way', async ({ page }) => {
  test.setTimeout(1_500_000);
  await openFormattedBot(page);
  const asked = answer(page, false);
  const opened = tabs(page);
  for (const [name, url] of LINKS) {
    await link(page, name).click();
    await expect.poll(() => asked.splice(0)).toEqual([`confirm: Open ${url}?`]);
  }
  for (const [name] of LINKS) {
    await link(page, name).click({ button: 'middle' });
    await link(page, name).click({ modifiers: ['ControlOrMeta'] });
  }
  // A tab would be there by now: nothing else tells that none is coming.
  await page.waitForTimeout(1_000);
  expect(opened).toHaveLength(0);
});

// US-C35
test('OK to the question about a link opens its address in a new tab', async ({ page }) => {
  test.setTimeout(1_500_000);
  await openFormattedBot(page);
  answer(page, true);
  for (const [name, url] of LINKS) expect(await opensTab(page, link(page, name))).toBe(url);
});

// US-C36
test('Cancel to the question about a link opens nothing', async ({ page }) => {
  test.setTimeout(1_500_000);
  const bot = await openFormattedBot(page);
  const asked = answer(page, false);
  const opened = tabs(page);
  const address = page.url();
  await link(page, 'Our rules').click();
  await expect.poll(() => asked.length).toBe(1);
  await page.waitForTimeout(1_000);
  expect(opened).toHaveLength(0);
  expect(page.url()).toBe(address);
  await expect(page.getByRole('heading', { level: 1, name: bot.name, exact: true })).toBeVisible();
});
