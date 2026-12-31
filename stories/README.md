# User stories

The requirements baseline for the catalog. The design, the contracts, the schema and the code of every component are derived from this file; when they disagree, fix this file first and then the code.

This is a living document: it always describes the current intended behaviour, and stories are rewritten or removed as that changes. Story ids (`US-<epic><n>`) are what the code and its tests cite, so a change here that renumbers stories updates the references there in the same commit.

## Overview
The catalog at [simplex-catalog.asriyan.me](https://simplex-catalog.asriyan.me) lists the community's [SimpleX](https://simplex.chat) **servers** (SMP and XFTP), **bots** and **chat relays**. Anyone adds one by its address, anonymously, on the website. Every 12 hours the catalog **checks** everything it lists: whether a server answers, where it is and whether it has an info page; whether a bot accepts a contact, what its profile says and what it says first; whether a relay answers, and its name and image. The website shows the result of the latest check of each, the history of its checks and its **uptime**: the share of the checks of the last 7, 30 and 90 days that found it working. A bot is listed only once the maintainer has approved it.

## Roles
- **Visitor** — anyone who opens the website. A visitor needs no account; whatever they add, they add anonymously. What a visitor sets in their browser (their saved filters, the filters they last used, the columns they hid, light or dark, their labels) stays in that browser, and goes to another one only as a file they export and import (epic F).
- **Maintainer** — the person who runs the catalog. They approve the bots visitors add, in the catalog's Supabase project, not on the website.
- **Bot's owner** — whoever runs a bot the catalog lists, and sees what the bot sees in SimpleX. The catalog is one of the bot's contacts while it checks the bot.

## Conventions
- A page is named by its address, the part after the website's own: `/#/servers`, `/#/servers/<id>`, `/#/bots`, `/#/bots/<id>`, `/#/relays`, `/#/relays/<id>`, `/#/faq`, where `<id>` is the catalog's id of what the page is about. A control is named as the page labels it (**Add server**, the **Status** filter), and one that is an icon alone by its name, in italics, which it reads on hover (*Copy address*); a link is written as a Markdown link, its text and where it leads (`[Official guide: SMP](https://simplex.chat/docs/server.html)`). A link to another website opens in a new tab.
- What the website asks is in a dialog over the page, named by its title; what it tells of something just done is a message at the bottom of the page, which goes by itself after a few seconds. What either says is written as a quote. Times are shown relative to now ("2 hours ago"), with the exact date and time on hover.
- A screen is a *computer* when it is at least 1200 px wide, a *wide computer* from 1600 px, and a *phone* below 1200 px. Below 768 px, a table is a list of cards; from 768 to 1200 px, it leaves out the columns that have no room: *Uptime 7d*, *90d* and *Added*, and below 1024 px also *Type*, *Address* and *Checked*.
- The examples use the SMP server `smp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@smp.example.com` in Germany, the XFTP server `xftp://xyz1_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@xftp.example.com`, the bot **Echo Bot** at `https://smp.example.com/a#lW0aZ7sMhEoQXxqk2ZRVrbq2yCwYrJkqM1gYbJcJbG0`, and the relay **Relay One** at `https://smp.example.com/r#nH3m0Y3f3kz2lQ9w5o6mE0b7cU1xR4tS8vJ2aK6dLfQ`.

## A. Getting around
How a visitor gets from page to page: the website's root, the header and its menu, the footer of every page, and the FAQ.

### The header and the menu
- **US-A1.** As a visitor, when I open the website at its root, `/` or `/#/`, I am taken to `/#/servers`.
- **US-A2.** As a visitor, when I open any page on a computer, its header, which stays in sight as the page scrolls, shows the logo **SimpleX Catalog** and the menu **Servers**, **Bots**, **Relays**, **Groups**, **Channels**, **Themes**, **FAQ**, each with its icon, the item of the page I am on marked; on its right, on a wide computer, the sponsor buttons of US-A13, and on every computer the link **Join the chat** (hover: *Join the group chat @ SimpleX!*) and the icons *View source on GitHub* and *Switch theme*.
- **US-A3.** As a visitor, when I open any page on a phone, its header, which stays in sight as the page scrolls, shows a button, *Open menu*, the logo **SimpleX Catalog**, and the icons *View source on GitHub* and *Switch theme*.
- **US-A4.** As a visitor, when I tap *Open menu* on a phone, the menu slides in at the side: **Servers**, **Bots**, **Relays**, **Groups**, **Channels**, **Themes**, **FAQ**, each with its icon, then **Join the chat**, then the sponsor buttons of US-A13, and its ✕, *Close menu*.
- **US-A15.** As a visitor, when I tap the menu's ✕ (*Close menu*) on a phone, or tap beside the menu, it closes.
- **US-A5.** As a visitor, when I click **Servers** in the menu, I am on `/#/servers` (US-B1), the item marked.
- **US-A6.** As a visitor, when I click **Bots** in the menu, I am on `/#/bots` (US-C1), the item marked.
- **US-A7.** As a visitor, when I click **Relays** in the menu, I am on `/#/relays` (US-D1), the item marked.
- **US-A8.** As a visitor, when I click **FAQ** in the menu, I am on `/#/faq` (US-A14), the item marked.
- **US-A9.** As a visitor, when I click **Groups** or **Channels** in the menu, the SimpleX directory, [simplex.chat/directory](https://simplex.chat/directory/), opens in a new tab.
- **US-A10.** As a visitor, when I click **Themes** in the menu, the SimpleX themes, [slcw.github.io/SimpleX-Themes](https://slcw.github.io/SimpleX-Themes/), open in a new tab.
- **US-A11.** As a visitor, when I click **Join the chat**, the catalog's group link opens in a new tab, for SimpleX to join the catalog's group.
- **US-A12.** As a visitor, when I click the logo **SimpleX Catalog** (*Back to Home*), I am on `/#/`, and so on `/#/servers` (US-A1); when I click *View source on GitHub*, [the catalog's code](https://github.com/ed-asriyan/simplex-catalog-frontend) opens in a new tab.
- **US-A16.** As a visitor, when I open the website for the first time in this browser, it is light or dark as my device is set, and turns with it.
- **US-A17.** As a visitor, when I click *Switch theme*, the website turns from light to dark, or from dark to light.

  What I chose is saved in my browser, for me only, and is there when I come back.
- **US-A18.** As a visitor, when I open a page, its title in the browser is what it is about and the catalog's name: `Servers · SimpleX Catalog`, `smp.example.com · SimpleX Catalog`, `Echo Bot · SimpleX Catalog`, `FAQ · SimpleX Catalog`, `Server not found · SimpleX Catalog`.
### The footer
- **US-A13.** As a visitor, when I open any page, at its bottom I read:

  > The website is not affiliated with the SimpleX team. Content is contributed by anonymous users.
  > Servers, bots and relays that have been inactive for 90 days or more may be removed from the directory.
  >
  > **Import and export**
  >
  > Powered by · [SimpleX](https://simplex.chat) · [Svelte](https://svelte.dev) · [Supabase](https://supabase.com) · [shadcn-svelte](https://shadcn-svelte.com) · [Lucide](https://lucide.dev)
  >
  > [Ed Asriyan](https://asriyan.me)

  **Import and export** is a button (US-F1).

  On a computer that is not a wide one, the sponsor buttons are between **Import and export** and *Powered by*: the GitHub Sponsors button, *Sponsor ed-asriyan* (a frame showing https://github.com/sponsors/ed-asriyan/button), and the link [Donate using Liberapay](https://liberapay.com/ed-asriyan/donate). On a wide computer they are in the header (US-A2), on a phone in the menu (US-A4).
### The FAQ
- **US-A14.** As a visitor, when I open `/#/faq`, I read the heading **FAQ** and the questions, each with its answer open:
  - **How to deploy your own server?**

    > There are several guides to deploy your own SMP and XFTP server:
    > - [Official guide: SMP](https://simplex.chat/docs/server.html)
    > - [Official guide: XFTP](https://simplex.chat/docs/xftp-server.html)
    > - [Unofficial guide: SMP & XFTP - one command with docker compose](https://github.com/ed-asriyan/simplex-servers-docker)
  - **How to deploy your own relay?**

    > [Official guide: Relay](https://simplex.chat/docs/chat-relay.html)
  - **How to create your own bot?**

    > [Official guide: Bot](https://github.com/simplex-chat/simplex-chat/tree/stable/bots#readme)
  - **I submitted a bot but it didn't appear**

    > 1. All bots go through manual moderation. Wait up to 3 days for the bot to appear in the catalog.
    > 2. If the bot hasn't appeared after 3 days, check that the bot is online, the submitted contact link is active, and it does not contain NSFW or other unacceptable content. If everything looks good, please submit [a bug report](https://github.com/ed-asriyan/simplex-catalog/issues/new).

## B. Servers
The SMP and XFTP servers the catalog lists: their list and how to narrow, sort and label it, acting on several at once, a server's own page, adding a server, and what the catalog's checks find.

A server is its type, its identity, its host and its port. The host is a host name or an IP address, without the port. The port, when an address gives none, is the default of the server's type, 5223 for SMP and 443 for XFTP: a SMP server's address with `:5223` and the same address without a port are one server. The website writes the port, after the host, only when it is not the default: `smp.example.com:5224`, but `smp.example.com`.

### The page
- **US-B1.** As a visitor, when I open `/#/servers`, I read:

  > # Servers
  > Community-run [SMP](https://simplex.chat/docs/server.html#overview) and [XFTP](https://simplex.chat/docs/xftp-server.html#overview) servers. Anyone can add one anonymously, and each is checked every 12 hours.
  >
  > 12 online · 3 on Tor · 5 countries

  then **Add server**, the link [How to deploy your own server?](/#/faq), and the world map (US-B2). Below are the quick filters (US-E14, US-E23) and the filters (US-B10); `37 servers`, the number they find, with *Refresh* (US-B52) and **Columns** (US-B57); the table of the servers (US-B5), sorted by *Checked*, the latest first; and under it **50 per page** (US-B28) and the pages (US-B29).

  The counts are computed from the servers found online at their latest check:
  - **online** — the total number of servers online at their latest check;
  - **on Tor** — the number of servers online at their latest check that are reached over Tor;
  - **countries** — the number of distinct countries that have at least one server online at its latest check, excluding *Tor*, *Yggdrasil* and *I2P*.
- **US-B2.** As a visitor, when I open `/#/servers`, the world map beside its text has each country with servers found online at their latest check coloured, the more of them the darker; countries with none are left blank.
- **US-B3.** As a visitor, when I hover a coloured country on the servers' map, I see its flag and name and `8 servers`, the number of its servers found online.
- **US-B4.** As a visitor, when I click a coloured country on the servers' map, the table shows the servers online in that country: every group of conditions has `Status is Online` and `Location is 🇩🇪 Germany`, in place of those it had on status and location; its other conditions stay.
- **US-B5.** As a visitor, when I open `/#/servers`, the table of the servers has the columns *Server*, *Type*, *Location*, *Status*, *Uptime 7d*, *30d*, *90d*, *Checked*, *Added* and *Labels*, and a server's row shows:
  - *Server*: its mark, a small round picture made from its identity, the same for the servers of one identity, or in its place a check box (US-B34); its host, `smp.example.com`, its last 30 characters after `…` when longer; the icon *Open info page* when it has an info page; and *Copy address*;
  - *Type*: `SMP` or `XFTP`;
  - *Location*: the flag and the country, `🇩🇪 Germany`, or `🧅 Tor`, `🌿 Yggdrasil` or `🧄 I2P` for a server reached over one of them; nothing before its first check;
  - *Status*: *Online* with a green dot, *Offline* in red or, before its first check, *Unknown* in grey;
  - *Uptime 7d*, *30d* and *90d*: its uptime over each, `100%`, `97%`, `85%`, grey when 100%, red when below 90%, `N/A` when it has no check in the last 90 days (US-B51);
  - *Checked* and *Added*: when it was last checked (nothing before its first check) and when it was added, `2 hours ago`;
  - *Labels*: its labels, *Added* and *Ignored* (US-B30).

  *Copy address* and the check box show on the row the pointer or the keyboard's focus is on, and always on a touch screen; once a server is ticked, every row shows its check box. The table's head, with a check box of its own (US-B53), stays in sight as the rows scroll.
- **US-B6.** As a visitor, when I click *Copy address* beside a server's host, the server's whole address, `smp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@smp.example.com`, is copied, and I am told "Address copied".
- **US-B7.** As a visitor, when I click *Open info page* in a server's row, its info page opens in a new tab: `https://smp.example.com`, or `http://` for a server reached over Tor, I2P or Yggdrasil.

  The info page is at the server's port, written after the host only when it is not the default: that of a server on port 5224 is `https://smp.example.com:5224`.
- **US-B8.** As a visitor, when I click a server's row anywhere but its check box, its labels and its icons, I am on the server's page, `/#/servers/<id>` (US-B40).
- **US-B59.** As a visitor on a screen narrower than 768 px, when I open `/#/servers`, each server is a card: its check box, its mark and its host, *Added* and *Ignored* (US-B30), its status, type and location, `30d 97%`, its uptime over the last 30 days, and `checked 2 hours ago`.
- **US-B9.** As a visitor, when I click [How to deploy your own server?](/#/faq) on `/#/servers`, I am on `/#/faq` (US-A14).

### Filters
- **US-B10.** As a visitor, when I open `/#/servers`, above the table are its filters (epic E), and a condition can be on:
  - *Status*: *Online*, *Offline*, *Unknown*; *Type*: *SMP*, *XFTP*; *Location*: the locations of the catalog's servers, `🧅 Tor`, `🌿 Yggdrasil` and `🧄 I2P` first, then the countries by name; *Info page*: *Yes*, *No*;
  - *Complaints address*: *Yes*, *No*;
  - *Host* and *Identity*, texts;
  - *Label*: *Added*, *Ignored*, *None*;
  - *Uptime 7d*, *Uptime 30d* and *Uptime 90d*, percents; *Last check* and *Added*, times.
- **US-B11.** As a visitor, when I apply the condition `Host contains example`, the table shows the servers whose host contains it, in any case.
- **US-B12.** As a visitor, when I apply the condition `Identity contains 64jc`, the table shows the servers whose identity contains it, in any case.
- **US-B13.** As a visitor, when I apply the condition `Type is SMP`, the table shows the servers of that type.
- **US-B14.** As a visitor, when I apply the condition `Status is Offline`, the table shows the servers offline at their latest check.
- **US-B14b.** As a visitor, when I apply the condition `Status is Unknown`, the table shows the servers no check has reached yet.
- **US-B15.** As a visitor, when I apply the condition `Info page is Yes`, the table shows the servers with an info page; with `Info page is No`, those without one.
- **US-B66.** As a visitor, when I apply the condition `Complaints address is Yes`, the table shows the servers whose page gives a *Complaints address* (US-B40); with `Complaints address is No`, those whose page reads "Not specified", the servers before their first check among them.
- **US-B16.** As a visitor, when I choose *Location* in the list of fields, I see the locations of the catalog's servers, each to tick, with a search over them, *Search…*.
- **US-B17.** As a visitor, when I apply the condition `Location is not 🇩🇪 Germany`, the table shows the servers that are not in Germany.
- **US-B18.** As a visitor, when I apply the condition `Location is any of 🇩🇪 Germany, 🇫🇷 France`, the table shows the servers in either.
- **US-B20.** As a visitor, when I apply the condition `Label is Added`, the table shows the servers I labelled *Added*; with `Label is None`, those I did not label.
- **US-B21.** As a visitor, when I apply the condition `Uptime 7d at least 90%`, the table shows the servers whose uptime over the last 7 days is at least 90%; the same for 30 and 90 days.
- **US-B22.** As a visitor, when I open a link to `/#/servers` with filters in its address, as the page wrote them (`/#/servers?filter=type:is:smp;status:is:online`), I see the table with those filters set.
- **US-B22b.** As a visitor, when I open a link to `/#/servers` with a sort in its address, as the page wrote it (`/#/servers?sortField=host&sortOrder=asc`), I see the table sorted so, the title *Server* marked with an arrow up.
- **US-B22c.** As a visitor, when I open a link to `/#/servers` with filters in the form `/#/servers?filterProtocol=smp&filterStatus=true&filterCountriesList=DE&filterCountriesInclusive=true`, I see the table with the conditions they say, `Type is SMP`, `Status is Online` and `Location is 🇩🇪 Germany`, and the address becomes that of US-B22.
- **US-B23.** As a visitor, when I open `/#/servers` with no `filter` in its address, the filters are those I used last in this browser; on my first visit, `Status is Online` alone.
- **US-B24.** As a visitor, when I click **online** in the counts, every group of conditions has `Status is Online` in place of those it had on status; its other conditions stay.
- **US-B25.** As a visitor, when I click **on Tor** in the counts, every group of conditions has `Status is Online` and `Location is 🧅 Tor` in place of those it had on status and location; its other conditions stay.
- **US-B26.** As a visitor, when I click **countries** in the counts, every group of conditions has `Status is Online` and `Location is not any of 🧅 Tor, 🌿 Yggdrasil, 🧄 I2P` in place of those it had on status and location; its other conditions stay.

### Sorting and pages
- **US-B27.** As a visitor, when I click a column's title in the servers' table — *Server*, *Type*, *Location*, *Status*, *Uptime 7d*, *30d*, *90d*, *Checked* or *Added* — the table is sorted by it, descending, from its first page, the title marked with an arrow down; when I click it again, ascending, an arrow up.

  The sort goes into the page's address (US-B22b).
- **US-B28.** As a visitor, when I choose 5, 10, 20, 50 or 100 in **50 per page**, the table shows that many servers a page, and the size goes into the page's address (`pageSize=20`).

  Reloading the page, or opening its link, gives that size, 50 without one.
- **US-B29.** As a visitor, when I click *Next page* or *Previous page* under the table, the table shows that page, from its start, and the page goes into the address.

  Beside them I read `Page 1 of 3`; each is disabled when there is no page that way.
- **US-B52.** As a visitor, when I click *Refresh* on `/#/servers`, the table is fetched again with what the latest checks found, its icon turning while it loads.
- **US-B57.** As a visitor, when I click **Columns** above the servers' table, it opens the list of the columns, *Type*, *Location*, *Status*, *Uptime 7d*, *Uptime 30d*, *Uptime 90d*, *Checked*, *Added* and *Labels*, each ticked when the table shows it.

  *Server* is not in it: the table always shows it. Where the table is a list of cards, there is no **Columns**.
- **US-B58.** As a visitor, when I untick a column in **Columns**, the servers' table no longer shows it, and the list stays open; when I tick it, the table shows it again, in its place.

  The columns I hid are saved in my browser, for me only, and stay hidden when I come back.

### Labels
- **US-B30.** As a visitor, when I click *Mark as added* or *Mark as ignored* among a server's *Labels*, the label is set, its hover *Added* or *Ignored*; when I click it again, it is cleared.

  A label that is set always shows; one that is not shows on the row the pointer or the keyboard's focus is on, and always on a touch screen. My labels are saved in my browser, for me only, and are there when I come back.

### Bulk mode
- **US-B34.** As a visitor, when I tick a server's check box, **Bulk mode (1)** and **Deselect** are above the table.

  With one server ticked, **Bulk mode (1)** is disabled (hover: *Select 2 or more servers*); with none, neither is there. Another page, page size, sort or filter unticks them all.
- **US-B53.** As a visitor, when I tick the box in the head of the servers' table, every server on the page is ticked and counts in **Bulk mode**; when I untick it, they are all unticked.
- **US-B61.** As a visitor, when I click **Deselect**, every server is unticked.
- **US-B35.** As a visitor, when I click **Bulk mode (3)**, a dialog shows the first of the servers ticked, in the order of the table: its mark and its host, `1 of 3`, the QR code of its address, its status, type and location, its uptime over 7, 30 and 90 days, **Copy address** (US-B6), **Next** and **Mark as added**.
- **US-B36.** As a visitor, when I click **Next** in the dialog, it shows the next server, with **Back** from the second on; on the last one the button reads **Close**, and clicking it closes the dialog.
- **US-B37.** As a visitor, when I click **Back** in the dialog, it shows the server before.
- **US-B38.** As a visitor, when I click **Mark as added** in the dialog, the server's label *Added* is set in the table and the dialog goes on as **Next** does.

  The label is saved in my browser, for me only, and is there when I come back.
- **US-B39.** As a visitor, when I click the dialog's ✕ or press Escape, it closes.

### A server's page
- **US-B40.** As a visitor, when I open a server's page, `/#/servers/<id>`, I see:
  - **← Servers**; its mark and its host, `smp.example.com`; its status and its type, `SMP`;
  - **Copy address** (US-B6), and its labels, **Mark as added** and **Mark as ignored**, **Added** and **Ignored** once set (US-B30);
  - *Uptime*: its uptime over *7 days*, *30 days* and *90 days*, `100%`, `97%`, `85%`, red when below 90%, `N/A` when it has no check in the last 90 days (US-B51);
  - *Location*: `🇩🇪 Germany`, as its latest check found it, "Not known yet" before its first check;
  - *Info page*: the link to it, `https://smp.example.com` (US-B7), or "None";
  - *Identity*: `64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E`, and, when other servers in the catalog have the same, `There is 1 more server with this identity`, or `There are 2 more servers with this identity`;
  - *Checked*, `2 hours ago`, or "Not checked yet"; *Added*, `3 days ago`;
  - *Complaints address*: the SimpleX address the server gives for complaints (US-B56), as a link reading it, `https://smp.example.com/a#7Fq2pXk9LmNbVcXz1QwErTyUiOpAsDfGhJkLzXcVbNm`, cut with `…` where it is wider than the page has room for, whole on hover; when it gives none or gives anything but a SimpleX address, or before its first check, "Not specified";
  - the QR code of its address, "Scan it in SimpleX";
  - **Availability history**: a bar for each of the last 90 days, the last 45 below 768 px, green when every check of the day found it online, red when none did, half red when some did not, grey with no check, its day on hover; under it, each change of its status, the latest first, with its date and time, `Nov 25, 2026 10:00 AM`, and *Online* or *Offline*, the latest 6 of them and **Show all 7** when there are more; before its first check, "No availability data yet."
- **US-B64.** As a visitor, when I click **← Servers** on a server's page, I am on `/#/servers`, its filters, its sort and its page as I left them, at the place in the list I left it at.
- **US-B65.** As a visitor, when I click **Show all 7** in the **Availability history** of a server, I see every change of its status in the last 90 days.
- **US-B41.** As a visitor, when I click `There is 1 more server with this identity` on a server's page, I am on `/#/servers`, its only condition `Identity contains <its identity>`, the table showing the servers with that identity.
- **US-B55.** As a visitor, when I click a server's *Complaints address*, `https://smp.example.com/a#7Fq2pXk9LmNbVcXz1QwErTyUiOpAsDfGhJkLzXcVbNm`, on its page, the address opens in a new tab, for SimpleX to connect to it.
- **US-B42.** As a visitor, when I open `/#/servers/<id>` with an id the catalog does not have, I read "Server not found", with **All servers**, which leads to `/#/servers`.

### Adding a server
- **US-B43.** As a visitor, when I click **Add server**, a dialog opens, **Add a server**: "Paste its SMP or XFTP address.", a field (*smp://identity@smp.example.com*), **Cancel**, and **Add server**, disabled while the field is empty.
- **US-B44.** As a visitor, when I add a SMP or XFTP server's address there, in the form below, the dialog closes and I am told:

  > The server is added to the database. If the server is available, it will soon appear in the table for everyone.

  and the server is in the table at once, *Unknown* until its first check (US-B48); it shows with no condition on its status, not with the `Status is Online` of a first visit.

  An address is a URL with:

  - **Scheme:** `smp` for a SMP server, `xftp` for a XFTP server, in lower case.
  - **Username:** the server certificate's fingerprint, 32 bytes in base64url, which is the server's identity, and, optionally, after a `:`, the server's password, printable ASCII without whitespace, `@`, `:` or `/`.
  - **Host:** one or more hosts, separated by `,`, each a host name, an IPv4 address, or an IPv6 address in brackets, other than a forbidden host.
  - **Port:** optional, one for all the hosts, after the last of them and a `:`, digits only, at most 65535; without it, the default port.
  - **Forbidden hosts:** `localhost`, and the loopback, private and link-local addresses: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` and `fe80::/10`. None of the hosts may be one (US-B47).
  - **Path, query and fragment:** none.

  For example `smp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@smp.example.com`, or `xftp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@xftp.example.com:443`.
- **US-B45.** As a visitor, when I add an address with several hosts, `smp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@smp.example.com,abcdefghijklmnop.onion`, I am told the same, and the catalog has a server for each host, with the same identity and the same port.

  With `:5224` at its end, `…@smp.example.com,abcdefghijklmnop.onion:5224`, they are `smp.example.com:5224` and `abcdefghijklmnop.onion:5224`.
- **US-B46.** As a visitor, when I add an address the catalog has already, I am told the same, and nothing changes.
- **US-B47.** As a visitor, when I add an address that is not a SMP or XFTP server's address, I am told why, under the field, and nothing is added; the dialog stays open, with what I entered:
  - not of the form of US-B44: `https://smp.example.com`, one without its identity, `smp://smp.example.com`, or one with an identity that is not 32 bytes in base64url, a port above 65535, a port after a host that is not the last, `…@smp.example.com:5224,abcdefghijklmnop.onion`, a host that cannot be read, or a path, query or fragment: "Invalid URI format";
  - on a forbidden host, `smp://64jc_Sfg93KT6jSkJV7slVswcWNyNpz5uQ_gQlwQp5E@localhost` or `…@192.168.0.5`, or naming one among its hosts, `…@smp.example.com,10.0.0.1`: "Hostname is not allowed".
- **US-B47b.** As a visitor, when I add an address and the catalog cannot be reached, I am told "The server could not be added. Check your connection and try again." under the field, and the dialog stays open, with what I entered.
- **US-B54.** As a visitor, when I click **Cancel** in the dialog, or press Escape, it closes, and nothing is added.

### Checks
- **US-B48.** As a visitor, when the catalog's check, which runs every 12 hours, finds a server answering as a SMP or XFTP server at its address, the server shows *Online*, and when it finds it not answering, even after a few tries, *Offline*; its *Checked* is the check's time, and the check is a change in its **Availability history** (US-B40) when it found another status than the one before.
- **US-B49.** As a visitor, when the catalog's check finds where a server's host is, the server's *Location* is the country of its host's address, or *Tor*, *Yggdrasil* or *I2P* for a host on one of them.
- **US-B50.** As a visitor, when the catalog's check finds a server's host answering over HTTPS (HTTP for a host on Tor, I2P or Yggdrasil) within 5 seconds with a page that mentions SimpleX, the server has an info page.

  The check asks at the server's port, `https://smp.example.com:5224`, and, when it is the default, with no port in the address, `https://smp.example.com`.
- **US-B51.** As a visitor, when the catalog's check of a server is over, the server's uptime over 7, 30 and 90 days is the share of the hours of those last days it was *Online*.

  What a check found holds from its hour until the hour of the next check, the latest check's until now, and the hours before its first check do not count; a server with no check in the last 90 days has `N/A` for each of the three.
- **US-B56.** As a visitor, when the catalog's check finds a server answering with a SimpleX address for complaints, the server's *Complaints address* on its page (US-B40) is that address.
- **US-B56b.** As a visitor, when the catalog's check finds a server answering with no address for complaints, or with one that is not a SimpleX address, the server's *Complaints address* on its page (US-B40) is "Not specified".
- **US-B56c.** As a visitor, when the catalog's check finds a server not answering, the server's *Complaints address* on its page (US-B40) is the one the latest check that found it answering read.

## C. Bots
The bots the catalog lists: their list and its search, a bot's own page, adding a bot, the maintainer's approval, and what the catalog's checks find.

### The page
- **US-C1.** As a visitor, when I open `/#/bots`, I read:

  > # Bots
  > Community-run SimpleX bots. Anyone can add one anonymously, and each is checked every 12 hours.
  >
  > 14 online · 16 in all

  the bots listed that were online at their latest check, and all of them; then **Add bot** and the link [How to create your own bot?](/#/faq). Below are the search field *Search*, the quick filters (US-E14) and the filters (US-C7); `14 bots`, the number they find, with *Refresh*; the bots as cards, 12 a page, the most recently checked first, bots checked at the same time by their names, `A` to `Z`; and under them the pages (US-C11). A bot's card shows its image, or the icon of a bot without one; its name; *Offline* in red when it was offline at its latest check; `Checked 2 hours ago`; its description, or "No description"; and **Visit**. With no bot to show, I read `0 bots`.
- **US-C2.** As a visitor, when I click **Visit** on a bot's card, the bot's address opens in a new tab, for SimpleX to connect to it.
- **US-C3.** As a visitor, when I click a bot's card anywhere but **Visit**, I am on the bot's page, `/#/bots/<id>` (US-C12).
- **US-C4.** As a visitor, when I click [How to create your own bot?](/#/faq) on `/#/bots`, I am on `/#/faq` (US-A14).
- **US-C5.** As a visitor, when I click *Refresh*, the cards are fetched again with what the latest checks found, its icon turning while they load.

### Search, filter and pages
- **US-C6.** As a visitor, when I type `echo` in *Search*, a moment after I stop typing the cards are the bots whose name or description contains it, in any case, from the first page.
- **US-C7.** As a visitor, when I open `/#/bots`, under *Search* are its filters (epic E), and a condition can be on *Status*, *Online*, *Offline* or *Unknown*; on *Uptime 7d*, *Uptime 30d* and *Uptime 90d*, percents; and on *Last check* and *Added*, times.
- **US-C7b.** As a visitor, when I apply the condition `Status is Offline`, the cards are the bots offline at their latest check, from the first page.
- **US-C7c.** As a visitor, when I apply the condition `Uptime 30d at least 90%`, the cards are the bots whose uptime over the last 30 days is at least 90%, from the first page; the same for 7 and 90 days.
- **US-C8.** As a visitor, when my search and filters find no bot, I read `0 bots` and "No bots match", with **Clear search and filters**, and there are neither cards nor pages.
- **US-C30.** As a visitor, when I click **Clear search and filters**, the search is empty, there is no condition, and the cards are all the bots.
- **US-C31.** As a visitor, when I click **online** in the bots' counts, the only condition is `Status is Online`.
- **US-C31b.** As a visitor, when I click **in all** in the bots' counts, there is no condition, and the list shows them all.
- **US-C9.** As a visitor, when I open a link to `/#/bots` with a search and filters in its address, as the page wrote them (`/#/bots?filter=status:is:offline&q=echo`), I see the cards they find; the form `/#/bots?filterStatus=false&q=echo` is read too, and the address becomes that one.
- **US-C10.** As a visitor, when I open `/#/bots` with neither in its address, the search and the filters are those I used last in this browser; on my first visit, no search and `Status is Online`.

  The cards, `10 bots` and the pages are those of that condition alone, the same on every visit.
- **US-C11.** As a visitor, when I click *Next page* or *Previous page* under the cards, the cards are that page's, from its start, and the page goes into the address.

  Beside them I read `Page 1 of 3`; each is disabled when there is no page that way.
- **US-C11b.** As a visitor, when I open a link to `/#/bots` whose page number is past the last page of the bots it finds, I see the last page: its cards, its number under them, `Page 1 of 1`, and in the address.

  For example, when 10 bots are online and a page holds 12, `/#/bots?filter=status:is:online&pageNumber=2` shows the only page there is, and the address becomes `/#/bots?filter=status:is:online&pageNumber=1`.

### A bot's page
- **US-C12.** As a visitor, when I open a bot's page, `/#/bots/<id>`, I see:
  - **← Bots**; its image, or the icon of a bot; its name, with *Online*, *Offline* or, before its first check, *Unknown*, and `Checked 2 hours ago`;
  - **Open the bot** and **Copy address**;
  - *Uptime*: its uptime over *7 days*, *30 days* and *90 days*, `100%`, `97%`, `85%`, red when below 90%;
  - *Description*: its description, or "Empty. Read the first message to understand how the bot works."; *Added*, `3 days ago`;
  - the QR code of its address, "Scan it in SimpleX";
  - **First message**, when the catalog's checks found one: the welcome message its address gives or, without one, what it wrote first to whoever connected to it, formatted as in SimpleX (bold, italic, strikethrough, code, headings, lists, quotes, links), line breaks kept;
  - **Commands**, when it offers any: a table of each command's keyword, `/help`, and its label, `Show help`;
  - **Availability history**: a bar for each of the last 90 days, the last 45 below 768 px, green when every check of the day found it online, red when none did, half red when some did not, grey with no check, its day on hover; under it, each change of its status, the latest first, with its date and time, `Nov 25, 2026 10:00 AM`, and *Online* or *Offline*, the latest 6 of them and **Show all 7** when there are more; before its first check, "No availability data yet."
- **US-C34.** As a visitor, when I click a link in a bot's **First message**, `[text](https://example.com)` or a bare address, the browser asks me:

  > Open https://example.com?

  It opens no other way.
- **US-C35.** As a visitor, when I click **OK** there, the address opens in a new tab.
- **US-C36.** As a visitor, when I click **Cancel** there, nothing opens.
- **US-C32.** As a visitor, when I click **← Bots** on a bot's page, I am on `/#/bots`, its search and filters, its sort and its page as I left them, at the place in the list I left it at.
- **US-C33.** As a visitor, when I click **Show all 7** in the **Availability history** of a bot, I see every change of its status in the last 90 days.
- **US-C13.** As a visitor, when I click **Open the bot**, the bot's address opens in a new tab, for SimpleX to connect to it.
- **US-C14.** As a visitor, when I click **Copy address** on a bot's page, the bot's address is copied, and I am told "Address copied".
- **US-C15.** As a visitor, when I open `/#/bots/<id>` with an id nobody has added, I read "Bot not found", with **All bots**, which leads to `/#/bots`.

### Adding a bot
- **US-C16.** As a visitor, when I click **Add bot**, a dialog opens, **Add a bot**: "Paste its invite link.", a field (*https://smp.example.com/a#…*), **Cancel**, and **Add bot**, disabled while the field is empty.
- **US-C17.** As a visitor, when I add a bot's address there, a short link or a full address in one of the forms below, the dialog closes and I am told:

  > The bot was submitted and will appear after it has been moderated and approved.

  It is not listed until the maintainer approves it (US-C22).

  A short link is a URL with:

  - **Scheme:** `https`.
  - **Host:** the public host name or IP address of the bot's SMP server, other than a forbidden host.
  - **Forbidden hosts:** `localhost`, and the loopback, private and link-local addresses: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` and `fe80::/10`. Neither the host nor any host of `h` may be one (US-C20).
  - **Port:** none; the server's port is the parameter `p`.
  - **Path:** `/a`, and nothing after it.
  - **Query:** none; the parameters below are in the fragment.
  - **Fragment:** the key, 32 bytes in base64url, and then, after a `?`, parameters separated by `&`, in any order, each optional, and only these are read:
    - `h`: further hosts of the same server, `,`-separated, each a host name, an IPv4 address, or an IPv6 address, in brackets or not;
    - `p`: the server's port, digits only, at most 65535; absent, the server's default port;
    - `c`: the server's certificate fingerprint, 32 bytes in base64url; absent, none is given.
  - Any other parameter is not read.

  A full address is a URL with the scheme `https`, the path `/contact`, and a fragment that is `/?` and then parameters separated by `&`, in any order: `smp`, an `smp:` address of the bot's SMP server, is required; `data`, when it is a group's, makes the link not a bot's (US-C20); the others, such as `v`, are not read. For example `https://simplex.chat/contact#/?v=2-7&smp=smp%3A%2F%2F…`.
- **US-C18.** As a visitor, when I add a bot's address with a part that cannot be read, I am told "URL has invalid format. Invalid contact data.", under the field, and nothing is added; the dialog stays open, with what I entered, the parts refused being:
  - in a short link, a port in the host, `https://smp.example.com:5223/a#…`, or a query before the `#`, `https://smp.example.com/a?p=5223#…`;
  - in a short link, a key or a `c` that is not 32 bytes in base64url, a `p` that is not a number up to 65535, or an `h` with a host that cannot be read;
  - in a full address, no `smp` parameter, or an `smp` that is not an `smp:` address.
- **US-C19.** As a visitor, when I add an address the catalog has already, I am told:

  > The bot was submitted and will appear after it has been moderated and approved.

  and nothing changes.
- **US-C20.** As a visitor, when I add an address that is not a bot's, I am told why, under the field, and nothing is added; the dialog stays open, with what I entered:
  - not a link at all: "Invalid URL format";
  - not HTTPS, `http://smp.example.com/a#…`: "URL has invalid format. Schema must be HTTPS";
  - a group's link, or a link to anything but a contact, `https://smp.example.com/g#…`: "URL is not a bot address";
  - on a forbidden host, `https://localhost/a#…` or `https://192.168.0.5/a#…`: "Hostname is not allowed".
- **US-C20b.** As a visitor, when I add an address and the catalog cannot be reached, I am told "The bot could not be added. Check your connection and try again." under the field, and the dialog stays open, with what I entered.
- **US-C21.** As a visitor, when I click **Cancel** in the dialog, or press Escape, it closes, and nothing is added.

### Approval and checks
- **US-C22.** As the maintainer, when I approve a bot a visitor added, in the catalog's Supabase project, the catalog checks it from its next check on, and the website lists it once a check has read its profile.

  Whether to approve it is mine to decide: the catalog lists an approved bot whatever its profile says it is, a bot, a person, or nothing.
- **US-C23.** As a visitor, when I open the page of a bot the maintainer has not approved, `/#/bots/<id>`, I read "Bot not found", with **All bots**, which leads to `/#/bots`.

  The catalog never checks or lists a bot the maintainer has not approved.
- **US-C24.** As a visitor, when the catalog's check, which runs every 12 hours, reads the profile at an approved bot's address, the bot shows the name, description, image and commands the profile gives.
- **US-C24b.** As a visitor, when the catalog's check reads the profile at an approved bot's address and the profile no longer lists a command an earlier check found, the bot's page, `/#/bots/<id>`, no longer shows that command among its **Commands**, and shows the commands the profile lists now, a new one among them; when the profile lists none, the page has no **Commands** heading.
- **US-C25.** As a visitor, when the catalog's check finds that a bot accepted the catalog as a contact within the time limit, the bot shows *Online*, and when it finds it did not, even after a few tries, *Offline*; its *Checked* is the check's time.

  The catalog connects incognito.
- **US-C26.** As a visitor, when the catalog's check finds that a bot's address does not exist, the bot shows what the check before it found, its status, name, description and first message, and its *Checked* is that check's time: nothing new is recorded for it.
- **US-C27.** As a visitor, when the catalog's check finds no welcome message at a bot's address, and finds what the bot wrote first after accepting the contact, within the time limit, **First message** is that message; when the bot wrote nothing, it is the message an earlier check found, or none.
- **US-C27b.** As a visitor, when the catalog's check finds a welcome message at a bot's address, **First message** is that message, whatever the bot writes after accepting the contact.

  The welcome message is the one SimpleX shows before connecting. The check takes it whether or not the bot accepts the contact, which alone decides *Online* or *Offline* (US-C25).
- **US-C28.** As a visitor, when the catalog's check of a bot is over, the bot's uptime over 7, 30 and 90 days is the share of the checks of those last days that found it *Online*, and the check is a change in its **Availability history** when it found another status than the one before.
- **US-C34.** As a bot's owner, when the catalog's check of my bot is over and my bot had accepted it as a contact, my bot is told that the contact was deleted, so it holds no connection, and no queues, for the check.

  The catalog deletes the contact on its side too, with the messages of the chat. It does so for every contact a check made: that of each try, and of a try whose first message could not be read.

## D. Relays
The chat relays the catalog lists: their list, a relay's own page, adding a relay, and what the catalog's checks find.

### The page
- **US-D1.** As a visitor, when I open `/#/relays`, I read:

  > # Relays
  > Community-run SimpleX relays. Anyone can add one anonymously, and each is checked every 12 hours.
  >
  > 9 online · 11 in all

  the relays listed that were online at their latest check, and all of them; then **Add relay** and the link [How to deploy your own relay?](/#/faq). Below are its quick filters (US-E14) and its filters (US-D6); `4 relays`, the number they find, with *Refresh* (US-D5) and **Columns** (US-D25); the table of the relays, sorted by *Checked*, the latest first; and under it **50 per page** (US-D12) and the pages (US-D13). The table has the columns *Name*, *Address*, *Status*, *Uptime 7d*, *30d*, *90d*, *Checked* and *Added*; a relay's row shows its image, or the icon of a relay without one, and its name, or `—`; its address, its first 40 characters then `…` when longer, and *Copy address*; *Online* with a green dot or *Offline* in red at its latest check; its uptime over each period, `100%`, `97%`, `85%`, grey when 100%, red when below 90%; when it was last checked and when it was added, `2 hours ago`. *Copy address* shows on the row the pointer or the keyboard's focus is on, and always on a touch screen; the table's head stays in sight as the rows scroll. With no relay to show, I read `0 relays` and "No relays match these filters", with **Clear all filters** (US-E11).
- **US-D2.** As a visitor, when I click *Copy address* beside a relay's address in the table, the address is copied, and I am told "Address copied".
- **US-D3.** As a visitor, when I click a relay's row anywhere but *Copy address*, I am on the relay's page, `/#/relays/<id>` (US-D14).
- **US-D4.** As a visitor, when I click [How to deploy your own relay?](/#/faq) on `/#/relays`, I am on `/#/faq` (US-A14).
- **US-D27.** As a visitor on a screen narrower than 768 px, when I open `/#/relays`, each relay is a card: its image, or the icon of a relay, and its name, *Copy address*, its status, `30d 97%`, its uptime over the last 30 days, and `checked 2 hours ago`.
- **US-D5.** As a visitor, when I click *Refresh*, the table is fetched again with what the latest checks found, its icon turning while it loads.

### Filters, sorting and pages
- **US-D6.** As a visitor, when I open `/#/relays`, above the table are its filters (epic E), and a condition can be on *Status*, *Online* or *Offline*; on *Name* and *Address*, texts; on *Uptime 7d*, *Uptime 30d* and *Uptime 90d*, percents; and on *Last check* and *Added*, times.
- **US-D7.** As a visitor, when I apply the condition `Name contains relay`, the table shows the relays whose name contains it, in any case; with `Address contains example`, those whose address does.
- **US-D8.** As a visitor, when I apply the condition `Status is Offline`, the table shows the relays offline at their latest check.
- **US-D9.** As a visitor, when I apply the condition `Uptime 7d at least 90%`, the table shows the relays whose uptime over the last 7 days is at least 90%; the same for 30 and 90 days.
- **US-D10.** As a visitor, when I open a link to `/#/relays` with filters in its address, as the page wrote them (`/#/relays?filter=name:contains:relay`), I see the table with those filters set.

  The form `/#/relays?filterStatus=any&filterName=relay` is read too, and the address becomes that one.
- **US-D10b.** As a visitor, when I open `/#/relays` with no `filter` in its address, the filters are those I used last in this browser; on my first visit, `Status is Online` alone.
- **US-D28.** As a visitor, when I click **online** in the relays' counts, the only condition is `Status is Online`.
- **US-D28b.** As a visitor, when I click **in all** in the relays' counts, there is no condition, and the list shows them all.
- **US-D11.** As a visitor, when I click a column's title in the relays' table — *Name*, *Address*, *Status*, *Uptime 7d*, *30d*, *90d*, *Checked* or *Added* — the table is sorted by it, descending, from its first page, the title marked with an arrow down; when I click it again, ascending, an arrow up.

  The sort goes into the page's address.
- **US-D12.** As a visitor, when I choose 10, 20, 50 or 100 in **50 per page**, the table shows that many relays a page, from the first page, and the size goes into the page's address.
- **US-D13.** As a visitor, when I click *Next page* or *Previous page* under the table, the table shows that page, from its start, and the page goes into the address.

  Beside them I read `Page 1 of 3`; each is disabled when there is no page that way.
- **US-D25.** As a visitor, when I click **Columns** above the relays' table, it opens the list of the columns, *Address*, *Status*, *Uptime 7d*, *Uptime 30d*, *Uptime 90d*, *Checked* and *Added*, each ticked when the table shows it.

  *Name* is not in it: the table always shows it. Where the table is a list of cards, there is no **Columns**.
- **US-D26.** As a visitor, when I untick a column in **Columns**, the relays' table no longer shows it, and the list stays open; when I tick it, the table shows it again, in its place.

  The columns I hid are saved in my browser, for me only, and stay hidden when I come back.

### A relay's page
- **US-D14.** As a visitor, when I open a relay's page, `/#/relays/<id>`, I see:
  - **← Relays**; its image, or the icon of a relay without one; its name, or `—`, with *Online* or *Offline*, and `Checked 2 hours ago`;
  - **Copy address**;
  - *Uptime*: its uptime over *7 days*, *30 days* and *90 days*, `100%`, `97%`, `85%`, red when below 90%;
  - *Address*: its address, whole; *Added*, `3 days ago`;
  - the QR code of its address, "Scan it in SimpleX";
  - **Availability history**: a bar for each of the last 90 days, the last 45 below 768 px, green when every check of the day found it online, red when none did, half red when some did not, grey with no check, its day on hover; under it, each change of its status, the latest first, with its date and time, `Nov 25, 2026 10:00 AM`, and *Online* or *Offline*, the latest 6 of them and **Show all 7** when there are more; before its first check, "No availability data yet."
- **US-D29.** As a visitor, when I click **← Relays** on a relay's page, I am on `/#/relays`, its filters, its sort and its page as I left them, at the place in the list I left it at.
- **US-D30.** As a visitor, when I click **Show all 7** in the **Availability history** of a relay, I see every change of its status in the last 90 days.
- **US-D15.** As a visitor, when I click **Copy address** on a relay's page, the address is copied, and I am told "Address copied".
- **US-D16.** As a visitor, when I open `/#/relays/<id>` with an id of no relay the catalog lists, I read "Relay not found", with **All relays**, which leads to `/#/relays`.

### Adding a relay
- **US-D17.** As a visitor, when I click **Add relay**, a dialog opens, **Add a relay**: "Paste its address.", a field (*https://smp.example.com/r#…*), **Cancel**, and **Add relay**, disabled while the field is empty.
- **US-D18.** As a visitor, when I add a relay's short link there, in the form below, the dialog closes and I am told:

  > The relay is added to the database. If the relay is available, it will soon appear in the table for everyone.

  It is listed once a check has reached it (US-D22).

  A short link is a URL with:

  - **Scheme:** `https`.
  - **Host:** the public host name or IP address of the relay's SMP server, other than a forbidden host.
  - **Forbidden hosts:** `localhost`, and the loopback, private and link-local addresses: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`, `::1`, `fc00::/7` and `fe80::/10`. Neither the host nor any host of `h` may be one (US-D20).
  - **Port:** none; the server's port is the parameter `p`.
  - **Path:** `/r`, or `/r/`, and nothing after it.
  - **Query:** none; the parameters below are in the fragment.
  - **Fragment:** the key, 32 bytes in base64url, and then, after a `?`, parameters separated by `&`, in any order, each optional, and only these are read:
    - `h`: further hosts of the same server, `,`-separated, each a host name, an IPv4 address, or an IPv6 address, in brackets or not;
    - `p`: the server's port, digits only, at most 65535; absent, the server's default port;
    - `c`: the server's certificate fingerprint, 32 bytes in base64url; absent, none is given.
  - Any other parameter is not read.
- **US-D19.** As a visitor, when I add an address the catalog has already, I am told:

  > The relay is added to the database. If the relay is available, it will soon appear in the table for everyone.

  and nothing changes.
- **US-D20.** As a visitor, when I add an address that is not a relay's short link, I am told why, under the field, and nothing is added; the dialog stays open, with what I entered:
  - not a link at all: "Invalid URL format";
  - not HTTPS: "URL has invalid format. Schema must be HTTPS";
  - a path other than `/r` or `/r/`, `https://smp.example.com/a#…`: "URL is not a relay address";
  - on a forbidden host, `https://localhost/r#…` or `https://192.168.0.5/r#…`, or naming one among its hosts, `…#<key>?h=10.0.0.1`: "Hostname is not allowed";
  - a part that cannot be read: "URL has invalid format. Invalid contact data.", the parts refused being:
    - a port in the host, `https://smp.example.com:5223/r#…`, or a query before the `#`, `https://smp.example.com/r?p=5223#…`;
    - a key or a `c` that is not 32 bytes in base64url, a `p` that is not a number up to 65535, or an `h` with a host that cannot be read.
- **US-D20b.** As a visitor, when I add an address and the catalog cannot be reached, I am told "The relay could not be added. Check your connection and try again." under the field, and the dialog stays open, with what I entered.
- **US-D21.** As a visitor, when I click **Cancel** in the dialog, or press Escape, it closes, and nothing is added.

### Checks
- **US-D22.** As a visitor, when the catalog's check, which runs every 12 hours, finds a relay answering as a chat relay at its address, the relay shows *Online*, with the name and image it answered with.

  A relay no check has reached yet is not listed.
- **US-D23.** As a visitor, when the catalog's check finds a relay not answering, the relay shows *Offline*, with the name and image an earlier check found.
- **US-D24.** As a visitor, when the catalog's check of a relay is over, the relay's *Checked* is the check's time, its uptime over 7, 30 and 90 days is the share of the checks of those last days that found it *Online*, and the check is a change in its **Availability history** when it found another status than the one before.

## E. Filters
How a visitor narrows the list of servers (`/#/servers`), of bots (`/#/bots`) or of relays (`/#/relays`): the three work the same, each on its own fields (US-B10, US-C7, US-D6).

A **condition** reads as a sentence: a field, what is asked of it, and a value, `Uptime 30d at least 90%`. Conditions stand in **groups**: a server is found when it meets every condition of at least one group, and with no condition, everything is found. What can be asked depends on the field:

| Field | Asked | Value |
|---|---|---|
| one of several (*Status*, *Location*) | *is*, *is not* | one or more of them; `is any of` and `is not any of` with more than one |
| a yes or no (*Info page*, *Complaints address*) | *is* | *Yes* or *No* |
| a text (*Host*, *Name*) | *contains*, *doesn't contain* | a text, in any case |
| a percent (*Uptime 7d*) | *at least*, *below*, *has no data* | 0 to 100; none for *has no data* |
| a time (*Last check*, *Added*) | *in the last*, *more than* | a whole number of days, from 1: `Added in the last 7 days`, `Last check more than 2 days ago` |

What has no value in a field, the uptime of a server with no check in the last 90 days, meets of its conditions only *is not*, *doesn't contain* and *has no data*. A change of the conditions applies at once, from the first page of the list, goes into the page's address and is what the browser remembers. In the address, `filter` holds the groups parted by `|`, the conditions of a group by `;`, and a condition's field, question and values by `:` and `,`, `filter=status:is:online;location:not:tor,i2p|label:is:added`; `filter=none` is no condition.

A **quick filter** is a name and conditions, in their groups, that one click puts on the list: the servers' list has two of the website's own, and a visitor saves their own on each of the three lists. A quick filter **matches** the list when its conditions are the list's, in whatever order the groups, their conditions and their values are. A saved filter holds the conditions alone, not the sort, the page or the bots' search; each list has its own, saved in my browser, for me only, and there when I come back.

### Adding conditions
- **US-E1.** As a visitor, when I open a list with no condition, I see **Add filter**; with some, I see each as `Status is Online` with ✕, *and* between those of a group, *or* between groups, **And** at the end of each group, and **Or** and **Clear all** at the end of the last.

  A condition with more than two values names the first and counts the rest: `Location is not any of 🧅 Tor +2`.
- **US-E2.** As a visitor, when I click **Add filter**, **And** or **Or**, a list of the fields opens, in groups, *About*, *Mine*, *Availability* and *Dates*, with a search, *Filter by…*, ready to type in.
- **US-E3.** As a visitor, when I type `up` in *Filter by…*, the list holds the fields whose name has it, *Uptime 7d*, *Uptime 30d* and *Uptime 90d*; with none, "No such field."
- **US-E4.** As a visitor, when I choose a field, I see its name; what can be asked of it, the first chosen, unless that is *is* alone; its values to tick, *Yes* and *No* to choose one of, or a field to type one in; and **Apply**, disabled until there is a value; and *Back to fields*, which returns to the list.
- **US-E5.** As a visitor, when I click **Apply**, or press Enter where I type the value, the condition joins the group whose **And** I clicked, and the list shows what it finds.
- **US-E5b.** As a visitor, when I click **Apply** after **Or**, the condition is a new group, after an *or*, and the list shows also what it finds.
- **US-E6.** As a visitor, when I press Escape, or click beside it, before **Apply**, it closes, and the conditions stay as they were.

### Changing and removing them
- **US-E7.** As a visitor, when I click a condition, `Status is Online`, it opens with its question and its values chosen, and **Apply** puts what I chose in its place.
- **US-E8.** As a visitor, when I click a condition's ✕ (*Remove Status filter*), it is removed, with its group when it was the last in it.
- **US-E9.** As a visitor, when I click **Clear all**, there is no condition, and the list shows everything.

  What I left is remembered: when I open the list again, there is still no condition.
- **US-E10.** As a visitor, when the conditions of the servers' or the relays' list find nothing, I read `0 servers` and "No servers match these filters", with **Clear all filters**.
- **US-E11.** As a visitor, when I click **Clear all filters**, there is no condition, and the list shows everything.

### Quick filters
- **US-E14.** As a visitor, when I open a list, I see above its conditions its quick filters, in one row that wraps: the website's own (US-E23), then those I saved, in the order I put them in:

  - a saved filter is its name, cut with `…` when it does not fit (whole on hover), and *Actions for Reliable in Germany*;
  - the quick filter that matches the list is marked as chosen;
  - when the list has conditions and no quick filter matches them, each saved filter also has *Save current filters to Reliable in Germany*, and at the end of the row is **Save as new filter**.

  A list with no quick filter and nothing to save has no such row.
- **US-E15.** As a visitor, when I click the saved filter `Reliable in Germany` in that row, its conditions are the list's, in place of those it had.

  They apply from the first page, go into the page's address and are remembered. On `/#/bots`, the search stays.
- **US-E12.** As a visitor, when I click **Save as new filter**, a dialog opens, **Save filter**, with a field, **Name**, **Cancel**, and **Save filter**, disabled while the name is empty.
- **US-E13.** As a visitor, when I click **Save filter** with `Reliable in Germany` in **Name**, the dialog closes, I am told "Filter saved", and the filter is the last in the row.

  A name is kept without the spaces around it. Pressing Enter in **Name** does the same.
- **US-E13b.** As a visitor, when I click **Save filter** on `/#/servers` with `reliable tor` in **Name**, the name of another quick filter of the list in another case, I am told "A filter with this name already exists" under the field, the dialog stays open, and nothing is saved.
- **US-E18.** As a visitor, when I click *Save current filters to Reliable in Germany*, a dialog, **Replace filter**, asks me, with **Cancel** and **Replace filter**:

  > The conditions saved as "Reliable in Germany" will be replaced by those of the list.
- **US-E19.** As a visitor, when I click **Replace filter** in that dialog, the saved filter has the list's conditions, and I am told "Filter replaced".
- **US-E25.** As a visitor, when I click *Actions for Reliable in Germany*, it opens **Move left**, **Move right**, **Rename** and **Delete**.

  **Move left** is disabled for the first of my saved filters, **Move right** for the last.
- **US-E26.** As a visitor, when I click **Move left** in *Actions for Reliable in Germany*, the filter changes places with the saved filter before it.
- **US-E27.** As a visitor, when I click **Move right** in *Actions for Reliable in Germany*, the filter changes places with the saved filter after it.
- **US-E16.** As a visitor, when I click **Rename** there, a dialog opens, **Rename filter**, with **Name** holding its name, **Cancel**, and **Rename**, disabled while the name is empty.
- **US-E17.** As a visitor, when I click **Rename** in **Rename filter** with `Germany` in **Name**, the dialog closes, I am told "Filter renamed", and the filter is in its place under that name.

  A name is kept without the spaces around it. Pressing Enter in **Name** does the same.
- **US-E17b.** As a visitor, when I click **Rename** in **Rename filter** on `/#/servers` with `reliable tor` in **Name**, the name of another quick filter of the list in another case, I am told "A filter with this name already exists" under the field, and the dialog stays open.
- **US-E20.** As a visitor, when I click **Delete** there, a dialog, **Delete filter**, asks me, with **Cancel** and **Delete filter**:

  > "Reliable in Germany" will be deleted.
- **US-E21.** As a visitor, when I click **Delete filter** in that dialog, the filter is no longer in the row, and I am told "Filter deleted"; the list's conditions stay.
- **US-E22.** As a visitor, when I click **Cancel** in **Save filter**, **Rename filter**, **Replace filter** or **Delete filter**, or its ✕ (*Close*), or press Escape, it closes, and my saved filters stay as they were.

### The website's own quick filters
- **US-E23.** As a visitor, when I open `/#/servers`, the row of quick filters begins with **Reliable clearnet** and **Reliable Tor**.

  They have no actions: they are only to click, and cannot be changed, moved or deleted. The bots' and the relays' lists have none.
- **US-E24.** As a visitor, when I click **Reliable clearnet**, the list's conditions are these, in place of those it had: `Status is Online`, `Uptime 90d at least 90%`, `Added more than 90 days ago` and `Location is not any of 🧅 Tor +2`.

  With `🧅 Tor`, it leaves out `🌿 Yggdrasil` and `🧄 I2P`. The address has `filter=status:is:online;uptime90:min:90;added:older:90;location:not:tor,yggdrasil,i2p`.
- **US-E24b.** As a visitor, when I click **Reliable Tor**, the list's conditions are these, in place of those it had: `Status is Online`, `Uptime 90d at least 90%`, `Added more than 90 days ago` and `Location is 🧅 Tor`.

  The address has `filter=status:is:online;uptime90:min:90;added:older:90;location:is:tor`.

## F. Moving to another device
How a visitor takes everything this browser keeps for them to another one, as a file: their saved filters, in their order, and the filters they last used of each list, with the bots' search, their labels, the columns they hid of the servers' and the relays' tables, and light or dark.

### Export
- **US-F1.** As a visitor, when I click **Import and export** at the bottom of any page, it opens **Export** and **Import**.
- **US-F2.** As a visitor, when I click **Export** there, my browser saves everything it keeps for me as `simplex-catalog.asriyan.me_2026-11-25T10:00:00.000Z.json`.

### Import
- **US-F3.** As a visitor, when I click **Import** there and choose `simplex-catalog.asriyan.me_2026-11-25T10:00:00.000Z.json`, a dialog, **Import**, asks me, with **Cancel** and **Replace**:

  > Everything saved in this browser will be replaced by the file's:
  >
  > Saved filters: 3
  > Label "added": 3 servers
  > Label "ignored": 1 server

  **Saved filters** counts those of the three lists together.
- **US-F3b.** As a visitor, when I click **Import** there and choose a file that is not an export of the catalog, I am told "The file is not an export of SimpleX Catalog", and what my browser keeps stays as it was.
- **US-F3c.** As a visitor, when I click **Import** there and choose a file of labels alone, `simplex-catalog.asriyan.me_labels_2026-11-25T10:00:00.000Z.json`, a dialog, **Import**, asks me, with **Cancel** and **Replace**:

  > The labels in this browser will be replaced by the file's:
  >
  > Label "added": 3 servers
  > Label "ignored": 1 server

  A file of labels alone is a JSON object with a list of servers under `added`, `ignored` or both; a label it does not have is cleared.
- **US-F4.** As a visitor, when I click **Replace** in that dialog, what the file holds is what my browser keeps, the page I am on shows it, and I am told "Imported".

  A list whose address has `filter` keeps those conditions; the file's last used filters are those of a list opened without it. With a file of labels alone, only my labels change. A file with no light or dark chosen leaves mine as it is.
- **US-F5.** As a visitor, when I click **Cancel** in that dialog, or its ✕ (*Close*), or press Escape, what my browser keeps stays as it was.
