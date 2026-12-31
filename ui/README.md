---
version: alpha
name: SimpleX Catalog
description: How the website looks, on every page.
colors:
  light:
    primary: "#171717"
    primary-foreground: "#fafafa"
    background: "#f5f5f5"
    card: "#ffffff"
    foreground: "#0a0a0a"
    muted: "#f5f5f5"
    muted-foreground: "#6b6b6b"
    border: "#e5e5e5"
    ring: "#858585"
    destructive: "#d4000a"
    success: "#00874c"
    map: "#156cdd"
    land: "#e8e8e8"
    row-line: "#eeeeee"
    row-active: "#f7f7f7"
  dark:
    primary: "#e5e5e5"
    primary-foreground: "#171717"
    background: "#0a0a0a"
    card: "#141414"
    foreground: "#fafafa"
    muted: "#262626"
    muted-foreground: "#a1a1a1"
    border: "#2a2a2a"
    ring: "#8a8a8a"
    destructive: "#ff6467"
    success: "#3ec87d"
    map: "#4c99f8"
    land: "#262626"
    row-line: "#242424"
    row-active: "#1f1f1f"
typography:
  title:
    fontFamily: Geist
    fontSize: 36px
    fontWeight: 600
    lineHeight: 40px
    letterSpacing: -0.025em
  title-phone:
    fontFamily: Geist
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.025em
  figure:
    fontFamily: Geist
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
  body:
    fontFamily: Geist
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  control:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  data:
    fontFamily: Geist
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  small:
    fontFamily: Geist
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
  code:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  3xl: 48px
  4xl: 64px
rounded:
  control: 10px
  panel: 14px
  full: 9999px
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
components:
  button-main:
    backgroundColor: "{colors.light.primary}"
    textColor: "{colors.light.primary-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
    height: 36px
  row-active:
    backgroundColor: "{colors.light.row-active}"
    textColor: "{colors.light.muted-foreground}"
    typography: "{typography.data}"
  row-active-offline:
    backgroundColor: "{colors.light.row-active}"
    textColor: "{colors.light.destructive}"
    typography: "{typography.data}"
---

# User interface
How the website looks: the rules every page of it keeps. The values above are the whole choice: the website's theme defines each under the same name, and a page uses the names, never a colour, a size or a distance of its own. What a page says and does is the stories'; where they say how something looks, they win.

## Overview
A catalog is read by scanning: a person looks for the one server, bot or relay that suits them among many. So the data is the loudest thing on the page and everything around it is quiet: greys, one typeface, thin lines, no decoration. What is as it should be is quiet too; only what is wrong stands out.

## Colors
Greys, and three colours that each mean one thing:

- **success** — it works: the dot of *Online*.
- **destructive** — it is broken, or this deletes: *Offline*, a bad uptime, an error, a delete button.
- **map** — how many servers a country has, on the world map alone.

A fourth is not added for a new kind of data: a type, a label or a category is a word. The one thing with colours of its own is a server's mark (*Tables*), which means nothing but itself.

- `foreground` is for what a person came to read, `muted-foreground` for the rest: a column's title, a date, a hint.
- A colour is never the only sign of anything: a word or an icon says the same.
- Text has a contrast of 4.5:1 with what is under it, `muted` included; an icon that is a control, a check box's outline and the focus ring, 3:1.
- Every page is made in both themes, light and dark, with the same names.

## Typography
Geist, but for `code`, in five sizes and three weights: 400 to read, 500 for a control and what names a row, 600 for a title and a figure.

- One `title` a page; its phone size below 768px.
- `body` is for sentences, at most 65 characters a line; tables, buttons and menus are `control` and `data`; nothing is smaller than `small`.
- A field a person types in is 16px on a phone, or iOS zooms the page into it.
- Numbers in a column are aligned to the right, with figures of one width (`tabular-nums`).
- Never capitals for emphasis, never italics, never underlined but a link.
- What someone else wrote with formatting, a bot's message, keeps it: its italics, and its code in `code`. Its headings are no bigger than its text.

## Layout
- The page is at most 1280px wide, with 16px at its sides on a phone and 24px from 640px.
- Distances are the steps of `spacing`: up to 8px inside a thing, 12px to 16px between things of one group, 24px and more between groups. What belongs together is closer than what does not.
- The menu is in the header from 1200px, and behind *Open menu* below. A table is a list of cards below 768px. Nothing makes the page itself scroll sideways, from 360px.
- **A page is tiles**, rounded `card`s on the `background`, 16px apart, 8px on a phone, with 24px inside them, 16px on a phone. All of a page's content is in them, and their contents start on one line.
- **A list page has two**: the first says what the list is, its title, a sentence, the counts, the main button, and a picture beside them if there is one; the second is the list, from top to bottom the filters, how many were found with the list's actions on the right, the rows, and its pages.
- **The page of one thing** has a first tile, with the way back to its list, its name and status, its actions, its uptime, its facts and its QR code, and a tile for each other part of it, the last its availability history.
- **A history is of the status alone**, the same for a server, a bot and a relay: when it was online and when offline. Anything else a check finds, a location, an info page, a description, is a fact of the first tile, as the latest check found it.
- **The FAQ** has a tile for its title and one for each question, its answer open in it, in two columns on a computer, read down one and then the other.
- **No tile is in a tile.** What a tile holds is parted by space and thin lines. Only things that stand beside each other in columns, the bots, have each a frame, a thin line on the tile's own ground, 16px apart, 12px on a phone: space alone does not say where one ends.

## Elevation & Depth
Flat: a tile has a thin line around it and no shadow, and a thin line parts one thing from another in it. Only what lies over the page, a menu, a popover or a dialog, has a shadow.

## Shapes
`control` for a button, a field and a chip, `panel` for a card and a dialog, `full` for a badge and a dot.

## Motion & Micro-interaction
Only what a person has just touched moves, once and briefly. Nothing moves with `prefers-reduced-motion`.

## Voice & Content Strategy
- Sentence case everywhere, buttons included: *Add server*, not *Add Server*.
- A button says what it does, a verb and its object; never *OK* or *Submit*.
- An error says what failed and what to do next.
- One word for one thing on every page: *Online* and *Offline*, not *Active* and *Inactive*.
- Time is relative, `2 hours ago`, with the exact one on hover.

## Components
They are [shadcn-svelte](https://shadcn-svelte.com)'s, in its *nova* style on *neutral*, added by its CLI in `src/components/website/implementation/src/components/ui/`. What is there is never edited, so it can be replaced by a newer version: its look is the theme's, and what it lacks is a component of ours made of it. One is written from nothing only when shadcn-svelte has none.

- **Buttons.** One filled button a page, for its main action; the others are outlined, or bare in a toolbar and a row. 32px high, 36px for the main one, 28px in a row; on a phone, what is tapped has 44px to itself.
- **The pointer** is a hand over all that is pressed: a link, a button, a check box, an item of a menu, a row or a card that opens a page.
- **Icons.** [Lucide](https://lucide.dev), 16px, in the colour of the text beside them. An icon alone has an accessible name and a tooltip. No emoji, but a country's flag and the marks of Tor, I2P and Yggdrasil.
- **Status.** A dot and its word, the same on every page.
- **Tables.** Read along the row, among hundreds of them:
  - A row is 44px high and one line: what does not fit is cut with `…`, not wrapped.
  - A thin `row-line` parts the rows, with no stripes; the row under the pointer and one that is ticked have `row-active`. The head stays in sight while the rows scroll.
  - A row starts with what a person finds it again by: a server's mark, a small round picture in one soft colour, made from its identity, so servers of one identity have the same; a bot's or a relay's image. The name is beside it, in 500, and nothing else is but *Offline*.
  - A check box stands in the mark's place, on the row under the pointer or in focus, on every row once one is ticked, and always on a touch screen.
  - What is as it should be is in `muted-foreground`: *Online*, 100%, a date, a type. What differs is in `foreground`, what is broken in `destructive`. So a column of the same values recedes, and the row that is not like the others is seen.
  - Columns are as wide as what is in them, and the name takes the rest; those read together, the three uptimes, stand closer to each other than to the others.
  - No badge and no filled button in a row. The actions of a row are icons, shown on the row under the pointer or in focus, and always on a touch screen; one that is set, a label, always shows.
- **Filters.** A condition is a chip that reads as a sentence, `Location is not Tor`; pressing it edits it, its ✕ removes it. They are the same on every list. The saved filters are chips of the same shape in a row above the conditions, the one that is the list's marked; what saves one is a chip too, its outline dashed. What a person puts in an order is dragged there, by a finger after holding it, and moved by its menu too.
- **Asking.** A question opens in a dialog of the page, never the browser's, but the one before a link someone else wrote opens: it is the browser's own. What was done is said in a toast. What takes the place of something a person kept, or deletes it, is asked first, by a button that names it; one that deletes is `destructive`.

Each list and each form has all its states:

- **Loading:** what was there stays, dimmed, or grey shapes of the rows to come; nothing jumps when they arrive.
- **Empty:** that nothing was found, and the button that gets out of it, *Clear all filters*.
- **Failed:** what failed, and *Try again*; what was there before stays under it.
- **Sent:** the button says so while it waits, *Adding…*.

## Do's and Don'ts
- Do take what another page already has before making a new one.
- Do look at the page in both themes, at 390px and at 1280px, by keyboard, with one row, a hundred and none.
- Don't put a second filled button on a page.
- Don't put a tile in a tile, or a frame round a table or the filters.
- Don't colour a whole row, a background or a border to say something of its data.
- Don't make every cell equally dark: if all of a row is `foreground`, none of it is.
- Don't give a new field a column, a colour or a filter control of its own by default: it is a choice in *Columns* and in the filters.
