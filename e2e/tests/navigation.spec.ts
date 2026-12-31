// Epic A: getting around — the header and its menu, light and dark, the footer, the FAQ.
// These pages hold nothing of the catalog's data; the titles of the pages that do (US-A18) are checked with them.
import { expect, test, type Page } from '@playwright/test';
import { lightness, looks, open, opensTab, WEBSITE } from '../harness/site';

const MENU = ['Servers', 'Bots', 'Relays', 'Groups', 'Channels', 'Themes', 'FAQ'];

// The stack's own group link (VITE_SIMPLEX_GROUP_LINK in e2e/docker-compose.yml).
const GROUP_LINK = 'https://smp.e2e.test/g#catalog';
const JOIN = 'Join the group chat @ SimpleX!';
const CODE = 'https://github.com/ed-asriyan/simplex-catalog-frontend';

// The servers' page puts the filters it starts with in its address (US-B23): `/#/servers?filter=status:is:online`.
const SERVERS = new RegExp(`^${WEBSITE}/#/servers(\\?.*)?$`);

const header = (page: Page) => page.getByRole('banner');
const footer = (page: Page) => page.getByRole('contentinfo');
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name, exact: true });
const item = (page: Page, name: string) => header(page).getByRole('link', { name, exact: true });

/** Fails unless `name` is the item marked as the page the person is on, and no other is. */
async function expectMarked(page: Page, name: string) {
  for (const other of MENU) {
    if (other === name) await expect(item(page, other)).toHaveAttribute('aria-current', 'page');
    else await expect(item(page, other)).not.toHaveAttribute('aria-current', /./);
  }
}

test.describe('on a computer', () => {
  test.skip(({ isMobile }) => isMobile, 'a story of a computer');

  // US-A1
  test('the root of the website leads to the servers', async ({ page }) => {
    for (const root of ['/', '/#/']) {
      await open(page, root);
      await expect(page).toHaveURL(SERVERS);
      await expect(heading(page, 'Servers')).toBeVisible();
    }
  });

  // US-A2
  test('the header of a computer: the logo, the menu, the chat link, the code and the theme', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(item(page, 'SimpleX Catalog')).toBeVisible();
    for (const name of MENU) await expect(item(page, name)).toBeVisible();
    await expectMarked(page, 'FAQ');
    await expect(item(page, 'Join the chat')).toBeVisible();
    await expect(item(page, 'Join the chat')).toHaveAccessibleDescription(JOIN);
    await expect(header(page).getByRole('link', { name: 'View source on GitHub' })).toBeVisible();
    await expect(header(page).getByRole('button', { name: 'Switch theme' })).toBeVisible();
    await expect(header(page).getByRole('button', { name: 'Open menu' })).toBeHidden();
    await expect(header(page).getByTitle('Sponsor ed-asriyan')).toBeHidden();
  });

  // US-A2
  test('the header of a computer stays in sight as the page scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await open(page, '/#/faq');
    await footer(page).getByRole('link', { name: 'Ed Asriyan' }).scrollIntoViewIfNeeded();
    await expect(heading(page, 'FAQ')).not.toBeInViewport();
    await expect(item(page, 'SimpleX Catalog')).toBeInViewport();
  });

  test.describe('on a wide computer', () => {
    test.use({ viewport: { width: 1600, height: 900 } });

    // US-A2, US-A13
    test('the header of a wide computer has the sponsor buttons, and the footer has not', async ({ page }) => {
      await open(page, '/#/faq');
      await expect(header(page).getByTitle('Sponsor ed-asriyan')).toBeVisible();
      await expect(header(page).getByRole('link', { name: 'Donate using Liberapay' })).toBeVisible();
      await expect(item(page, 'Join the chat')).toBeVisible();
      await expect(footer(page).getByTitle('Sponsor ed-asriyan')).toBeHidden();
      await expect(footer(page).getByRole('link', { name: 'Donate using Liberapay' })).toBeHidden();
      await looks(page, 'header-wide-computer');
    });
  });

  // US-A5, US-A6, US-A7, US-A8
  for (const [name, address, from] of [['Servers', 'servers', 'faq'], ['Bots', 'bots', 'faq'], ['Relays', 'relays', 'faq'], ['FAQ', 'faq', 'servers']]) {
    test(`${name} in the menu opens /#/${address}, the item marked`, async ({ page }) => {
      await open(page, `/#/${from}`);
      await item(page, name).click();
      await expect(page).toHaveURL(new RegExp(`^${WEBSITE}/#/${address}(\\?.*)?$`));
      await expect(heading(page, name)).toBeVisible();
      await expectMarked(page, name);
    });
  }

  // US-A9, US-A10
  for (const [name, address] of [
    ['Groups', 'https://simplex.chat/directory/'], ['Channels', 'https://simplex.chat/directory/'], ['Themes', 'https://slcw.github.io/SimpleX-Themes/'],
  ]) {
    test(`${name} in the menu opens ${address} in a new tab`, async ({ page }) => {
      await open(page, '/#/faq');
      expect(await opensTab(page, item(page, name))).toBe(address);
      await expect(page).toHaveURL(`${WEBSITE}/#/faq`);
    });
  }

  // US-A11
  test('Join the chat opens the catalog\'s group link in a new tab', async ({ page }) => {
    await open(page, '/#/faq');
    expect(await opensTab(page, item(page, 'Join the chat'))).toBe(GROUP_LINK);
  });

  // US-A12
  test('the logo leads home, and View source on GitHub opens the code in a new tab', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(item(page, 'SimpleX Catalog')).toHaveAccessibleDescription('Back to Home');
    await item(page, 'SimpleX Catalog').click();
    await expect(page).toHaveURL(SERVERS);
    expect(await opensTab(page, header(page).getByRole('link', { name: 'View source on GitHub' }))).toBe(CODE);
  });

  // US-A13
  test('the footer: the notices, the sponsor buttons, the credits', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(footer(page)).toContainText('The website is not affiliated with the SimpleX team. Content is contributed by anonymous users.');
    await expect(footer(page)).toContainText('Servers, bots and relays that have been inactive for 90 days or more may be removed from the directory.');
    await expect(footer(page)).toContainText('Powered by · SimpleX · Svelte · Supabase · shadcn-svelte · Lucide');
    for (const [name, href] of [
      ['SimpleX', 'https://simplex.chat'],
      ['Svelte', 'https://svelte.dev'],
      ['Supabase', 'https://supabase.com'],
      ['shadcn-svelte', 'https://shadcn-svelte.com'],
      ['Lucide', 'https://lucide.dev'],
      ['Ed Asriyan', 'https://asriyan.me'],
      // On a computer that is not a wide one the sponsor buttons are in the footer.
      ['Donate using Liberapay', 'https://liberapay.com/ed-asriyan/donate'],
    ]) {
      const link = footer(page).getByRole('link', { name, exact: true });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
    }
    await expect(footer(page).getByTitle('Sponsor ed-asriyan')).toBeVisible();
    await expect(footer(page).getByTitle('Sponsor ed-asriyan')).toHaveAttribute('src', 'https://github.com/sponsors/ed-asriyan/button');
    // Below the notices, above the sponsor buttons.
    const transfer = footer(page).getByRole('button', { name: 'Import and export', exact: true });
    const top = async (target: ReturnType<Page['locator']>) => (await target.boundingBox())!.y;
    expect(await top(transfer)).toBeGreaterThan(await top(footer(page).getByText('The website is not affiliated')));
    expect(await top(transfer)).toBeLessThan(await top(footer(page).getByTitle('Sponsor ed-asriyan')));
  });
});

test.describe('on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'a story of a phone');

  const menu = (page: Page) => page.getByRole('dialog', { name: 'SimpleX Catalog' });
  const openMenu = (page: Page) => page.getByRole('button', { name: 'Open menu' }).tap();

  // US-A3
  test('the header of a phone: the menu button, the logo, the code and the theme, in sight as the page scrolls', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(header(page).getByRole('button', { name: 'Open menu' })).toBeVisible();
    await expect(item(page, 'SimpleX Catalog')).toBeVisible();
    await expect(header(page).getByRole('link', { name: 'View source on GitHub' })).toHaveAttribute('href', CODE);
    await expect(header(page).getByRole('button', { name: 'Switch theme' })).toBeVisible();
    for (const name of [...MENU, 'Join the chat']) await expect(item(page, name)).toBeHidden();
    await footer(page).getByRole('link', { name: 'Ed Asriyan' }).scrollIntoViewIfNeeded();
    await expect(heading(page, 'FAQ')).not.toBeInViewport();
    await expect(header(page).getByRole('button', { name: 'Open menu' })).toBeInViewport();
  });

  // US-A4
  test('Open menu slides the menu in: its items, the chat link, the sponsor buttons and Close menu', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(menu(page)).toBeHidden();
    await openMenu(page);
    await expect(menu(page).getByRole('link')).toHaveCount(MENU.length + 2);
    // In the order of the story, the join link and the sponsor buttons after the items.
    for (const [i, name] of [...MENU, 'Join the chat', 'Donate using Liberapay'].entries()) {
      await expect(menu(page).getByRole('link').nth(i)).toHaveAccessibleName(name);
      await expect(menu(page).getByRole('link').nth(i)).toBeVisible();
    }
    await expect(menu(page).getByRole('link', { name: 'FAQ' })).toHaveAttribute('aria-current', 'page');
    await expect(menu(page).getByTitle('Sponsor ed-asriyan')).toBeVisible();
    await expect(menu(page).getByRole('button', { name: 'Close menu' })).toBeVisible();
    // The menu is a layer over the page as tall as the window: it is taken as the window shows it.
    await looks(page, 'menu-phone', [], true);
  });

  // US-A15
  test('Close menu, or a tap beside the menu, closes it', async ({ page }) => {
    await open(page, '/#/faq');
    await openMenu(page);
    await menu(page).getByRole('button', { name: 'Close menu' }).tap();
    await expect(menu(page)).toBeHidden();
    await openMenu(page);
    await expect(menu(page)).toBeVisible();
    await page.touchscreen.tap(380, 600);
    await expect(menu(page)).toBeHidden();
  });

  // US-A5 as a phone does it: through the menu
  test('an item of the opened menu leads to its page, and the menu closes', async ({ page }) => {
    await open(page, '/#/faq');
    await openMenu(page);
    await menu(page).getByRole('link', { name: 'Servers' }).tap();
    await expect(page).toHaveURL(SERVERS);
    await expect(menu(page)).toBeHidden();
    await expect(heading(page, 'Servers')).toBeVisible();
  });

  // US-A13
  test('on a phone the footer has no sponsor buttons', async ({ page }) => {
    await open(page, '/#/faq');
    await expect(footer(page)).toContainText('The website is not affiliated with the SimpleX team.');
    await expect(footer(page).getByTitle('Sponsor ed-asriyan')).toBeHidden();
    await expect(footer(page).getByRole('link', { name: 'Donate using Liberapay' })).toBeHidden();
    await expect(footer(page).getByRole('button', { name: 'Import and export', exact: true })).toBeVisible();
  });
});

// ---- Light and dark

const DARK = 90;
const LIGHT = 200;

// US-A16
test('on the first visit the website is light or dark as the device is set, and turns with it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, '/#/faq');
  await expect.poll(() => lightness(page)).toBeLessThan(DARK);
  await looks(page, 'faq-dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => lightness(page)).toBeGreaterThan(LIGHT);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => lightness(page)).toBeLessThan(DARK);
});

// US-A17
test('Switch theme turns the website from light to dark, and back', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, '/#/faq');
  await expect.poll(() => lightness(page)).toBeGreaterThan(LIGHT);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(() => lightness(page)).toBeLessThan(DARK);
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(() => lightness(page)).toBeGreaterThan(LIGHT);
});

// US-A17
test('the theme chosen is there when the person comes back, and only for them', async ({ page, browser }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, '/#/faq');
  await page.getByRole('button', { name: 'Switch theme' }).click();
  await expect.poll(() => lightness(page)).toBeLessThan(DARK);
  await open(page, '/#/faq');
  await expect(heading(page, 'FAQ')).toBeVisible();
  await expect.poll(() => lightness(page)).toBeLessThan(DARK);
  const other = await browser.newPage({ colorScheme: 'light' });
  await open(other, '/#/faq');
  await expect.poll(() => lightness(other)).toBeGreaterThan(LIGHT);
  await other.close();
});

// ---- Titles

// US-A18
test('the title of a page is what it is about and the catalog\'s name', async ({ page }) => {
  for (const [address, title] of [
    ['servers', 'Servers'], ['bots', 'Bots'], ['relays', 'Relays'], ['faq', 'FAQ'],
    ['servers/00000000-0000-0000-0000-000000000000', 'Server not found'],
    ['bots/00000000-0000-0000-0000-000000000000', 'Bot not found'],
    ['relays/00000000-0000-0000-0000-000000000000', 'Relay not found'],
  ]) {
    await open(page, `/#/${address}`);
    await expect(page).toHaveTitle(`${title} · SimpleX Catalog`);
  }
});

// ---- The FAQ

// US-A14
test('the FAQ: the questions, with their answers open', async ({ page }) => {
  await open(page, '/#/faq');
  await expect(heading(page, 'FAQ')).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
    'How to deploy your own server?',
    'How to deploy your own relay?',
    'How to create your own bot?',
    "I submitted a bot but it didn't appear",
  ]);

  const main = page.getByRole('main');
  await expect(main.getByText('There are several guides to deploy your own SMP and XFTP server:')).toBeVisible();
  for (const [name, href] of [
    ['Official guide: SMP', 'https://simplex.chat/docs/server.html'],
    ['Official guide: XFTP', 'https://simplex.chat/docs/xftp-server.html'],
    ['Unofficial guide: SMP & XFTP - one command with docker compose', 'https://github.com/ed-asriyan/simplex-servers-docker'],
    ['Official guide: Relay', 'https://simplex.chat/docs/chat-relay.html'],
    ['Official guide: Bot', 'https://github.com/simplex-chat/simplex-chat/tree/stable/bots#readme'],
    ['a bug report', 'https://github.com/ed-asriyan/simplex-catalog/issues/new'],
  ]) {
    const link = main.getByRole('link', { name, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', href);
    await expect(link).toHaveAttribute('target', '_blank');
  }
  for (const step of [
    'All bots go through manual moderation. Wait up to 3 days for the bot to appear in the catalog.',
    "If the bot hasn't appeared after 3 days, check that the bot is online, the submitted contact link is active, and it does not contain NSFW or other unacceptable content. If everything looks good, please submit a bug report.",
  ]) await expect(main.getByRole('listitem').filter({ hasText: step })).toBeVisible();
  await looks(page, 'faq');
});
