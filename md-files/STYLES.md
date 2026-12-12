# Oinkcast: STYLES 🐷🎨

The look and feel of Oinkcast: a clean, calm, monochrome layout where the game's own colors (answers and coins) stand out.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

**Style in one sentence:** black, white and grays with Geist fonts, thin borders, soft rounded cards and small uppercase mono labels, a pixel font for accents, and pastel colors only for game data.

**Reference look:** the fonts and the monochrome style follow [bryllim.com](https://bryllim.com). Take the feel (fonts, palette, spacing, small details), never its content or images.

---

## 1. Color Palette 🟢 V1

The interface is monochrome. Every interface color has a light and a dark value, and the page switches between them (see "Light and dark themes" below).

### Interface colors

| Name | Light | Dark | Tailwind token | Used for |
|---|---|---|---|---|
| Page | `#FFFFFF` | `#0C0C0F` | `page` | Page background, text on Ink buttons |
| Surface | `#FAFAFA` | `#18181B` | `surface` | Soft panels, hover backgrounds, table headers |
| Line | `#E9E9E9` | `#2A2A30` | `line` | Card edges and dividers (decoration only) |
| Line Strong | `#D4D4D4` | `#3A3A42` | `line-strong` | Hovered card edges, dashed "add" boxes |
| Ink | `#0A0A0A` | `#F4F4F5` | `ink` | Main text, primary buttons, focus outline |
| Ink Soft | `#525252` | `#B8B8C0` | `ink-soft` | Secondary text |
| Ink Faint | `#737373` | `#A0A0A8` | `ink-faint` | Small labels, hints, input borders |

### Data colors (12 pastels)

Pastels only appear where color carries meaning: prediction answers, coin designs, profile frames, minigame art, status messages and admin metric strips. They are the **same in both themes**.

| Name | Hex | Tailwind token |
|---|---|---|
| Grape | `#A888B5` | `grape` |
| Bubblegum | `#EFB6C8` | `bubblegum` |
| Fog | `#B3C8CF` | `fog` |
| Mint | `#D0E8C5` | `mint` |
| Peach | `#FDDBBB` | `peach` |
| Blush | `#FFE3E3` | `blush` |
| Sky | `#A2D2DF` | `sky` |
| Lavender | `#E5D9F2` | `lavender` |
| Rose | `#FFC6C6` | `rose` |
| Latte | `#F3D7CA` | `latte` |
| Seafoam | `#BED7DC` | `seafoam` |
| Lemon | `#F1EF99` | `lemon` |

| Name | Value | Tailwind token | Used for |
|---|---|---|---|
| On Pastel | `#0A0A0A` | `on-pastel` | Text on any pastel, in both themes |
| Scrim | `#0A0A0A` at 50% | `scrim` | Dimmed background behind modals |

### Light and dark themes 🟢 V1

- The theme **follows the device setting** by default. A **Theme** toggle in the footer (System, Light, Dark icons, on the copyright line) overrides it.
- The choice is saved in the browser (`localStorage`, key `oinkcast-theme`), not on the server. It's a per-device convenience.
- `frontend/public/theme-init.js` adds the `dark` class to `<html>` before the page is drawn, so dark-theme visitors never see a white flash. The CSS swaps the interface colors under `.dark`.
- Components don't pick colors per theme: they use the tokens, and the tokens change. Use the `dark:` variant only for rare exceptions.
- Check every new screen in both themes.

## 2. Color Roles 🟢 V1

Use colors by **role**, not by whatever looks nice in the moment.

| Role | Color | Example |
|---|---|---|
| Page background | Page | Whole site |
| Cards and panels | Page with a Line border, or Surface | Room cards, prediction cards |
| Soft section background | Surface | Sidebar, piggy bank area |
| Primary button | Ink background, Page text | "Pick", "Create room" |
| Secondary button | Page background, Ink Faint border, Ink text | "Invite", "Cancel" |
| Labels | Ink Faint, `mono-label` | "Members", "Locks in 5m" |
| Coins | Lemon and Peach (the default coin) | Coin icons |
| Prediction answers | Pastels, in the order below | Answer bars |
| Success | Mint, On Pastel text | "You called it!", saved messages |
| Error | Rose, On Pastel text | "Not this time", form errors |
| Warning | Peach, On Pastel text | "Picks close soon" |
| Info | Sky, On Pastel text | Tips, notices |
| Locked / disabled | Surface, Ink Faint text | Locked prediction, disabled buttons |
| Dangerous action | Rose, On Pastel text | Delete room, ban, adjust coins |

### Prediction answer colors 🟢 V1

Answers use colors in this order (max 10 answers):

1. Sky `#A2D2DF`
2. Bubblegum `#EFB6C8`
3. Mint `#D0E8C5`
4. Lemon `#F1EF99`
5. Lavender `#E5D9F2`
6. Peach `#FDDBBB`
7. Seafoam `#BED7DC`
8. Rose `#FFC6C6`
9. Latte `#F3D7CA`
10. Fog `#B3C8CF`

Yes/No predictions use **Sky** (answer 1) and **Bubblegum** (answer 2). Bars always have a Line border, and answers also show their **label and number**, so they're never told apart by color alone.

## 3. Text Contrast Rules 🟢 V1

Checked against WCAG contrast (4.5:1 for normal text, 3:1 for input borders and focus outlines):

| Text color | On | Light theme | Dark theme | Result |
|---|---|---|---|---|
| **Ink** | Page / Surface | 19.8 / 19.0 | 17.8 / 16.1 | ✅ Passes everywhere |
| **Ink Soft** | Page / Surface | 7.8 / 7.5 | 9.9 / 9.0 | ✅ Passes |
| **Ink Faint** | Page / Surface | 4.7 / 4.5 | 7.5 / 6.8 | ✅ Passes (the lightest text allowed) |
| **Page** | Ink (primary button) | 19.8 | 17.8 | ✅ Passes |
| **On Pastel** | All 12 pastels | 6.5 or higher (lowest on Grape) | same | ✅ Passes |
| **Ink** (dark theme) | Pastels | | 2.8 or lower | ❌ Don't use |

**Rules:**
- Text is Ink, Ink Soft or Ink Faint. Nothing lighter than Ink Faint (like Line or Line Strong) is ever used for text.
- Text on a pastel is always **On Pastel**, in both themes.
- Input borders use **Ink Faint** (4.7:1). Line is only 1.5:1, too faint to show where a field is.

## 4. Typography 🟢 V1

| Use | Font | Tailwind | Notes |
|---|---|---|---|
| Body text, forms, long text | **Geist** | `font-sans` (the default) | Readable, used everywhere unless said otherwise |
| Labels, small meta text, times, codes | **Geist Mono** | `font-mono`, `mono-label` | Labels are uppercase with wide letter spacing |
| Logo, headings, coin amounts, big numbers | **Geist Pixel** | `font-pixel` | The game's pixel accent |

- All three fonts are bundled from npm (`@fontsource-variable/geist`, `@fontsource-variable/geist-mono`, `@fontsource/geist-pixel`), not loaded from Google, so visitors' browsers never contact a font CDN. All three use the SIL Open Font License.
- `mono-label` is a custom utility in `index.css`: Geist Mono, `text-xs`, uppercase, `tracking-wider`. Use it for every small label.
- Geist Pixel has one weight. Never make it bold.

**Sizes** (Tailwind)
| Use | Size |
|---|---|
| Page title (`h1`) | `text-3xl`, `text-4xl` from `sm` (set for every `h1` in `index.css`) |
| Landing page coin total | `text-5xl`, `text-6xl` from `sm` |
| Section title | `text-2xl` |
| Card title | `text-xl` |
| Body | `text-base` |
| Small text | `text-sm` |
| Labels | `text-xs` (through `mono-label`) |

- Don't use the pixel font for paragraphs or for text smaller than `text-sm`.
- Coin amounts: the number in Geist Pixel next to a `CoinIcon`, e.g. `1,250`. Answer votes too: `3 votes [75%]`.

## 5. Shape Rules 🟢 V1

### Borders
- 1px solid. Cards and dividers: **Line**. Inputs and secondary buttons: **Ink Faint**.
- A clickable card's border turns **Line Strong** on hover, and the card lifts a little (section 10).

### Corners
- Cards, panels and modals: `rounded-xl`
- Buttons, button links, and bordered choices: `rounded-md` (6px).
- Segmented and theme buttons: `rounded-sm` (4px) inside a lightly rounded group.
- Status badges and dots: `rounded-full`.
- Inputs: `rounded-lg`
- Small chips and keyboard keys: `rounded-md`

### Shadows
- Soft, low shadows only: `shadow-card` for cards and `shadow-card-hover` for lifted cards.
- In the dark theme, borders do the work and shadows barely show. That's fine.

### Pixel images
- Sprites, coin designs and profile frames are drawn with crisp edges so they stay sharp.
- Scale sprites by **whole numbers only** (2x, 3x, 4x), never 1.5x.

### Pixel borders
(Not the players' own "pixel frames", which are drawings: section 8.) For things that belong to a game, like the minigames on the start form, and around the player's frame on their profile. Not for the rest of the interface, which keeps its thin borders and round corners. Both are utilities in `index.css`, drawn in 4px pixels with hard shadows, so the corners are pixel steps. Art inside them uses `PixelArt` at **4x**, so every pixel has the same size.
- `pixel-frame`: one pixel around a picture, in the text color.
- `pixel-panel`: one pixel of Page, one of Ink, then a one-pixel Line Strong shadow below. On an Ink box the Page pixels show as a second frame inside the first.

### Spacing
- Use multiples of **4px** (Tailwind's default scale: `p-1`, `p-2`, `p-4`, `p-6`, `p-8`).
- Cards: `p-4` on mobile, `p-6` on desktop.
- Generous white space between sections, like the reference look.

## 6. Tailwind Setup 🟢 V1

Tailwind v4 style (CSS theme in `frontend/src/styles/index.css`, no `tailwind.config.js`). This is the theme part of that file:

```css
@import "tailwindcss";

/* `dark:` follows the `dark` class on <html>, so the Theme toggle can override the device. */
@custom-variant dark (&:where(.dark, .dark *));

@theme {
  /* Remove Tailwind's built-in colors, so only Oinkcast colors exist */
  --color-*: initial;

  /* Interface colors, light theme (the dark theme swaps them below) */
  --color-page: #ffffff;
  --color-surface: #fafafa;
  --color-line: #e9e9e9;
  --color-line-strong: #d4d4d4;
  --color-ink: #0a0a0a;
  --color-ink-soft: #525252;
  --color-ink-faint: #737373;

  /* Data colors: answers, coins, status and metrics. The same in both themes. */
  --color-grape: #a888b5;
  --color-bubblegum: #efb6c8;
  --color-fog: #b3c8cf;
  --color-mint: #d0e8c5;
  --color-peach: #fddbbb;
  --color-blush: #ffe3e3;
  --color-sky: #a2d2df;
  --color-lavender: #e5d9f2;
  --color-rose: #ffc6c6;
  --color-latte: #f3d7ca;
  --color-seafoam: #bed7dc;
  --color-lemon: #f1ef99;
  --color-on-pastel: #0a0a0a;
  /* Coin outlines (section 9). Not the interface's Ink: coins look the same in both themes. */
  --color-coin-ink: #2e2440;
  /* The coin designer's White (section 9). Not the interface's Page, which turns dark. */
  --color-coin-white: #ffffff;
  --color-scrim: rgb(10 10 10 / 0.5);

  /* Fonts (bundled from npm and imported in main.tsx) */
  --font-sans: "Geist Variable", system-ui, sans-serif;
  --font-mono: "Geist Mono Variable", ui-monospace, monospace;
  --font-pixel: "Geist Pixel", "Geist Mono Variable", monospace;

  /* Soft shadows */
  --shadow-card: 0 8px 22px -14px rgb(10 10 10 / 0.25);
  --shadow-card-hover: 0 18px 36px -20px rgb(10 10 10 / 0.35);

  /* Coins dropping into the piggy, and the piggy bouncing as each one lands (section 10).
     The @keyframes for both sit inside @theme in index.css. */
  --animate-coin-drop: coin-drop 900ms ease-in both;
  --animate-piggy-bounce: piggy-bounce 250ms ease-out 3;
  /* The gift box wiggles in pixel-like steps while it's ready, and its lid pops up when opened. */
  --animate-gift-wiggle: gift-wiggle 1600ms steps(4) infinite;
  --animate-gift-pop: gift-pop 400ms ease-out both;
}

@layer base {
  /* Dark theme: the same interface tokens with dark values. Data colors don't change. */
  .dark {
    color-scheme: dark;
    --color-page: #0c0c0f;
    --color-surface: #18181b;
    --color-line: #2a2a30;
    --color-line-strong: #3a3a42;
    --color-ink: #f4f4f5;
    --color-ink-soft: #b8b8c0;
    --color-ink-faint: #a0a0a8;
  }
}

@utility mono-label {
  @apply font-mono text-xs tracking-wider uppercase;
}
```

The same file also sets the page background and text color, headings in Geist Pixel, the `h1` size, text selection colors and the keyboard focus outline.

> Notes:
> - `--color-*: initial;` removes Tailwind's built-in palette (`sky-500`, `rose-200`, `gray-100`...). Without it, our `sky` and `rose` would sit next to Tailwind's own scales and nothing would stop someone using them. `transparent` and `current` still work.
> - `font-sans` and `font-mono` are replaced with Geist and Geist Mono, so the page uses Geist without extra classes.

**Rule:** only use these tokens. **No random hex colors** in components.

## 7. Core Components 🟢 V1

| Component | Look |
|---|---|
| `Button` | Primary: Ink with Page text. Secondary: Page with an Ink Faint border and Ink text. Danger: Rose with On Pastel text. `rounded-md`. `ButtonLink` is the same look for a link to another page (e.g. "Log in" after verifying an email) |
| `Card` | Page background, Line border, `rounded-xl`, `shadow-card`, `p-4`/`p-6` |
| `CardPage` | A narrow page (`max-w-md`): an optional `BackLink`, a `mono-label` label, the h1, the content in a Card, and an optional line under it (e.g. "New to Oinkcast? Make an account"). Used by the login and account settings pages |
| `BackLink` | *"Back to ..."* at the top of a page, above its label (FRONTEND.md section 3): a left arrow icon and `text-sm` Ink Soft text, Ink on hover, 44px tall to tap. No underline: it stands on its own line with an arrow, not inside text |
| `TextInput` | Page background, Ink Faint border, `rounded-lg`, Ink text. An icon (envelope for email, padlock for password; left out in dense admin forms) and the label start inside the empty field like a placeholder (Ink Faint). When the field is focused (they turn Ink) or filled, they slide up together onto the top border, smaller, with a Page background that cuts the border line behind them. The typed text then uses the whole field |
| `SelectField` | The same box as `TextInput`, its label always on the top border. Our own small down arrow (`ChevronDownIcon`) on the right, because Safari would draw its own gray box over ours |
| `Checkbox` | The browser's checkbox in Ink (`accent-ink`), 20px, with its label on the right. The label is at least 44px tall to tap and can hold links (e.g. to the Terms) |
| `Modal` | A Card centered on a Scrim overlay. Tab stays inside it, Escape or a click on the Scrim closes it, and the focus goes back where it was. A long form (New prediction) stays open on a Scrim click, so nothing typed gets lost. `width="wide"` for content that needs room across (the minigame replays) |
| `Notice` | A short message inside a page (form errors, "check your inbox"): Rose for errors, Sky for info, Mint for success ("saved"), Peach for warnings, On Pastel text, `rounded-lg` |
| `TextButton` | A button that looks like a text link (underlined), for small actions inside a sentence, e.g. "Log in with another account" |
| `AnswerBar` (prediction bar) | Line-bordered Surface track, filled with the answer's pastel to the answer's share of the players who picked; above it the label and the votes ("3 votes [75%]", pixel font), below it the answer's coins (`mono-label`). The text sits above and below the track, never on the fill, so it reads well in both themes |
| `SegmentedControl` | A row of `rounded-sm` buttons inside a `rounded-lg` Line-bordered group. The chosen button uses Ink with Page text (e.g. "Active / Past" predictions) |
| `Badge` | Small `mono-label` pill: "Owner" (Ink fill, Page text), "Mod" (outline), "Locked" (outline with a lock icon) |
| `PagedList` | A list that shows one page at a time (FRONTEND.md section 3), with `Pagination` under it. While another page loads, the page showing fades to 60% and can't be clicked |
| `Pagination` | Under a list: Previous and Next arrow buttons (Secondary) and the page numbers between them, 44px each to tap. The page showing is Ink with Page text, the others Ink Soft (Surface on hover), and "..." stands for the pages left out. At most 7 places, so the buttons stay put from page to page. Where the list is narrow (under 512px: phones, the members on the side), `mono-label` *"Page 2 of 9"* takes the numbers' place. Not shown for a single page |
| `RoomCardLink` | A room in a list: a Card-like row with the room's coin on Surface, the name, `mono-label` details (private or public, members) and the role badge. Lifts on hover |
| `CoinIcon` | The room's coin design, or the default coin, as a `DesignIcon` |
| `FrameIcon` | A player's pixel frame, or the default piggy frame, as a `DesignIcon`. Next to names in the member list and the top bar (small), on the profile (large, in a `pixel-frame`) |
| `DesignIcon` | A pixel design of any size, at the biggest **whole-number scale** that fits: small (up to 24px), medium (up to 40px), large (up to 96px). So 8×8 is 24px small, 9×9 is 18px, 10×10 is 20px, 12×12 is 24px, 16×16 is 16px |
| `MinigameChoice` | A minigame to choose, drawn like a menu in an old video game: a `pixel-panel` (section 5) with the game's 24x24 thumbnail at 4x in a `pixel-frame` on the left and its name in Geist Pixel (`text-xl`) next to it. When chosen it turns Ink with Page text, so the panel shows a double frame, and a pixel arrow points at the name. The thumbnail keeps its colors in both themes |
| `PiggyBank` | Pixel piggy sprite with the balance below it |
| `GiftBox` | Pixel gift sprite with a countdown or "Ready!" |
| `Toast` | Small Card in the corner with a pastel role strip (Mint, Rose, Peach, Sky) |
| `Loader` | Sleepy piggy with two pixel "z" letters that pulse gently: *"Piggy is waking up..."* |
| `ThemeToggle` | Monitor, sun and moon icon buttons (System, Light, Dark) with `rounded-sm` corners in a `rounded-md` group, on the same line as the copyright in the footer (section 1). Each button has an `aria-label` and a `title` with its name. A pick that changes the colors plays the theme paint (section 10) |
| `PixelArt` | Draws a sprite from rows of characters, one per pixel, as an SVG with crisp edges. Each character maps to a color token (e.g. Ink or Page), and the size is a whole-number scale (section 5) |
| `QrCode` | A QR code drawn with `PixelArt`, with a 4-square quiet border. Always dark squares on a light background, in both themes (the dark theme swaps Ink and Page back), because cameras read codes best that way. Screen readers skip it, so the same information shows as text next to it |
| `PiggyFace` | The pixel piggy's face (ears, eyes, a big snout with two nostrils), 14 by 12 pixels, in the text color (`fill-current`). The eyes and snout are see-through. Moods change the eyes: happy (default), sleepy (closed, a flat line), sad (droopy) and cheering (squeezed shut with joy, "> <", reaching up into the forehead). Used next to the logo, on the pig cursor (section 8) and in the mascot moments |
| `MetricCard` | Admin number card (see section 17) |
| `DataTable` | Admin tables (see section 17) |

**Icons** are small inline SVGs drawn with `currentColor` (so they follow the theme), marked `aria-hidden`, and always next to a text label or given an `aria-label`. Never emojis.

### Button states
| State | Look |
|---|---|
| Normal | Colors as above |
| Hover | Primary: Ink at 85%. Secondary: Surface background |
| Pressed | Shrinks slightly (`scale-95`) |
| Focus (keyboard) | 2px **Ink** outline with a 2px gap. Set for everything in `index.css`, high contrast in both themes |
| Disabled | Surface background, Ink Faint text, no hover or press effect |

## 8. Mascot and Sprites 🟢 V1

- **Pixel piggy:** monochrome pixel art (SVG with crisp edges, drawn with the `PixelArt` component in color tokens like Ink and Page), so it follows the light and dark themes like the text.
- **Isometric piggy bank:** the landing page's big piggy, 67x61 pixels in Ink (outlines, eye, nostrils, coin slot), Page (lit), Line (half shade and its ground shadow) and Line Strong (shade), drawn at 4x on phones and 6x from `sm`. Made by `scripts/make_landing_piggy.py` from simple 3D shapes at the 2:1 pixel isometric angle. In the dark theme the shades turn lighter than the body, like a rim light.
- **World map pixels:** outline squares in Line Strong, solid squares in Ink, both with 1px strokes at any size (FRONTEND.md section 3, "Landing page").
- **Logo:** the piggy's face (`PiggyFace` at 2x, in Ink) sits on the left of the "Oinkcast" wordmark in the top bar.
- **Site icons:** the same face in Ink on a Page square for browser tabs (`favicon.svg`, `favicon.png`) and phone home screens (`apple-touch-icon.png`), made by `scripts/make_site_icons.py`. The same in both themes, so they show on light and dark tab bars.
- Piggy states:
  - **Idle:** the piggy bank on the player home blinks every 4 seconds while it has coins (section 10)
  - **Bounce:** when coins are collected
  - **Cheer:** when you win: the cheering face hops for joy in the win message (section 10)
  - **Sad:** when you're broke or lose
  - **Sleepy:** loading / server waking up
- **Pig cursor:** a pixel arrow pointer (Ink with a Page outline) with a small Ink badge next to it showing the piggy's face in Page, like a name tag. The badge has a Page ring, so the cursor shows over both themes. It only appears during the theme paint (section 10), where it drags a **selection box** like on a desktop or in a strategy game: a 1px border with a 10% fill, square corners. The cursor and the box move over the old colors, so they use the old theme's colors (the box is drawn with the new theme's Page, which is the old theme's Ink).
- **Gift box:** monochrome pixel sprite. Wiggles when ready.
- **Default coin:** 8×8. Lemon fill, Peach shading, Coin Ink outline. It's a coin design, so it keeps its pastels in both themes.
- **Default frame:** 8×8. A Bubblegum piggy face with a Blush snout and Coin Ink eyes and nostrils, the same in both themes. Both defaults are in `components/defaultDesigns.ts` and drawn with tokens.
- Sprites drawn on a small grid (e.g. 16×16 or 32×32) and scaled by whole numbers.
- Save as SVG with crisp edges (or PNG).

## 9. Pixel Designer Palettes 🟢 V1

Coin designs and profile frames are game data, so they keep their colors in both themes. The default palette ("Pastel") of the pixel designer:

- The **12 pastels**
- **Coin Ink** `#2E2440` (for outlines; the backend calls it "Ink")
- **White** `#FFFFFF`
- **Transparent** (eraser)

That's 15 choices. The server only accepts the colors of the player's palettes (`backend/apps/cosmetics/catalog.py`, SECURITY.md). Coin Ink is not the interface's Ink: changing the interface never changes saved designs. The backend's AI design check draws designs on Cream `#FFF9F5` and on the dark theme's Page `#0C0C0F`, and the admin dashboard draws designs to review on White and on Coin Ink: every palette color stands out on one of the two.

**Design colors are data, not style.** Palettes come from the server (and 🔵 V2 from the store), so a saved design and the designer's swatches are drawn with the `#RRGGBB` values they carry, in `DesignArt`, `PixelBoard` and `PaletteColors` only. That's the one exception to "no hex colors" (section 6), and no component writes a hex value itself: the app's own art, like the two default designs, still uses tokens.

### Extra palettes 🔵 V2
- New palettes in the store (e.g. "Sunset", "Ocean", "Candy", "Night").
- Each palette is a fixed list of named colors, added to the ones the player has. The default palette (with Coin Ink, White and Transparent) always stays.
- A name that reads well before "colors", like "Pastel" or "Neon": the designer shows "Neon colors".

## 10. Animation and Motion 🟢 V1

- Short and smooth: 150 to 300ms for buttons and cards, up to about 1s for wins.
- With a mouse, button faces and borders morph into pixelated capsules over 220ms on hover and reverse when the pointer leaves. Uneven steps trace a curve around each end. The hit area and keyboard focus outline stay in place. With reduced motion the shape changes instantly.
- Text field icons and labels slide up onto the border in 200ms when the field is focused or filled, and move instantly with reduced motion.
- Clickable cards lift a little on hover (`-translate-y-0.5` with `shadow-card-hover`).
- The landing page's coin total glides to a new number in 1.2 seconds, fast at first and slowing down. With reduced motion it jumps straight there.
- The main page background uses a faint square grid with cells close in size to the landing page world map. Monochrome clouds, pigs, coins and gifts form from the grid's own filled cells. The shapes fade in and out at different positions. With reduced motion the filled cells stay still.
- **Theme paint:** when a pick on the theme toggle changes the colors, the pig cursor (section 8) changes the page in three steps instead of all at once:
  - The header, then the main section, then the footer. For each part the cursor drags a selection box from the part's top-left corner to its bottom-right corner in 800ms, then moves to the next part in 250ms. With the fade out at the end, the whole effect takes 3 seconds.
  - The selection box stretches from the part's top-left corner to the cursor's tip. The cursor goes all the way to the corner, even past the window's edge, so the box covers the whole part.
  - The part keeps its old colors during the drag, and switches to the new ones at once when the cursor reaches the bottom-right corner. The selection box disappears at the same moment, like letting go of the mouse.
  - Only the parts on screen are changed this way. The others switch without being seen.
  - The page ignores clicks until the paint ends (a browser limit during view transitions).
  - Picks that keep the same colors (e.g. Light while System already shows light) switch without painting. With reduced motion, or in browsers without view transitions, the theme switches at once.
- Use **steps** (`steps(4)`) for sprite animations so they feel pixel-like.
- Key moments:
  - Gift wiggle when ready
  - Coins bouncing into the piggy on collect. After the welcome step, three default coins drop one after another (250ms apart, 900ms each) behind the piggy's head and fade into it, and the piggy bounces as each one lands. With reduced motion only the piggy shows, standing still
  - Prediction bars sliding smoothly as picks come in
  - **Prediction deck:** the top card follows a swipe with no delay and tilts 1 degree per 20px (up to 12). The drag sets the card's transform straight on the element, at most once a frame, and the card gets its own layer (`will-change-transform`, from its `data-motion`) only while it moves, so the prediction inside isn't drawn again on every move. Let go far enough and it swings out 60% of its width in 200ms (`ease-out`), then, now under the new top card, tucks in to the middle in 300ms (`ease-in-out`) while it shrinks to 95% (so none of its edges show around the new top card), and hides there (`data-tucking` keeps it in sight until then). Otherwise it springs back in 200ms (`ease-out`). The card a drag brings shows underneath from the first move (the deck's `data-revealing` turns it from `invisible` to `visible`, no animation), so the top card uncovers it as it moves away, and it stays there as the new top card. The page clips sideways, so a card swinging out past the screen's edge never makes the page wider. With reduced motion the buttons change the card at once
  - **Time bar:** a full-width Ink bar (`h-2`, square corners like the pixel art, Line-bordered Surface track) under "Locks in" that shrinks as the time for picks runs out. It slides linearly between the one-second ticks (`duration-1000 ease-linear`) and jumps once a second with reduced motion. It stays Ink even in the last 5 minutes: the Peach countdown already warns
  - **Still going:** an open or locked prediction's three square pixel dots (4px, Ink Faint) hop up one after another in a wave: `animate-dot-hop` (1200ms, forever) jumps each dot 2px, 4px, 2px and back in whole pixels (`step-end`), starting 150ms after the dot before it. With reduced motion they stay put and fade the same way (`animate-dot-fade`)
  - **Win:** pixel confetti and coins raining in the room's coin design, and the cheering piggy hopping in the message: `animate-piggy-cheer` (600ms, `steps(3)`, twice) jumps 6px and tilts 8 degrees left, then right
  - **Lose:** piggy sad face, gentle shake
  - **Idle blink:** the happy piggy and a closed-eyes copy on top of it take turns (`animate-piggy-eyes-open` and `animate-piggy-eyes-shut`, 4s, `step-end`, forever): eyes open, then shut for the last 160ms of each round. With reduced motion the eyes stay open
  - The win and lose moments use `animate-confetti-fall` (1100ms, `steps(12)`), `animate-coin-rain` (1000ms) and `animate-piggy-shake` (500ms, `steps(4)`, twice). Pieces are spread across the screen and start up to 450ms apart.
  - **Chosen minigame:** the arrow at its name moves one art pixel (4px) over and back every second, without sliding: `animate-pointer-nudge` (1000ms, `step-end`, forever). With reduced motion it stays put
- **Respect `prefers-reduced-motion`:** turn off confetti, shaking, bouncing and lifting, and use simple fades instead (`motion-safe:` and `motion-reduce:` in Tailwind).

## 11. Layout and Responsive Design 🟢 V1

- **Mobile first.** Many users will open Oinkcast on their phones.
- Breakpoints: Tailwind defaults (`sm`, `md`, `lg`).
- Phone:
  - Top bar: logo, piggy balance, gift box
  - Room: predictions stacked, member list in a tab or drawer
- Desktop:
  - Room page: predictions in the middle, members on the side
  - Max content width around `max-w-5xl`
- Touch targets at least **44×44px** (`min-h-11`). A small icon button (like the theme toggle, 44×32px) may look smaller, but an invisible strip above and below keeps its tap area 44px tall. A text button on its own line gets `inline-flex min-h-11 items-center` instead: a strip would cover the control next to it.
- No horizontal scrolling.

## 12. Accessibility 🟢 V1

- Follow the contrast rules in section 3, in **both themes**.
- Never show meaning by color alone. Add text or an icon ("Called it" with a check icon, "Locked" with a lock icon).
- Links inside text are underlined, not only colored.
- Visible keyboard focus on everything clickable.
- Alt text for sprites that mean something (e.g. "Gift ready").
- Pixel font only for short text.
- Reduced motion support (section 10).

## 13. Voice and Wording 🟢 V1

- Friendly, playful, short. A bit of piggy personality.
- **No emojis and no em dashes** in any text players see: the app, API messages, emails and the admin area. Use an icon when something needs a picture, and a period, comma or colon instead of a dash.
- Examples:
  - Empty room: *"No predictions yet. Ask something fun!"*
  - Broke: *"Your piggy is empty. Come back tomorrow for your gift."*
  - Room full: *"Room is full."*
  - Error: *"Oops! Piggy tripped. Try again?"*
- Say **predict, guess, coins**. Avoid **bet**, **gamble**, **wager**, **odds** and **win money** (see PROJECT-PROTECTION.md).
- Remind people that coins are free and have no real-money value (in the help page and footer).

## 14. 8-bit Sounds 🔵 V2

- Short chiptune sounds: collect, pick, lock, win, lose.
- Quiet by default, with a mute button remembered per user.
- No sounds that play on page load.

## 15. Store Look 🔵 V2

- Item cards show a preview: frame size as an empty pixel grid, palettes as swatches.
- Price shown with the default coin icon.
- Owned items get a Mint "Owned" badge with a check icon.

## 16. Paid Room Badges 🔵 V2

- Tier 1 and tier 2 rooms show a small `mono-label` badge with an icon (e.g. a star for tier 1, a crown for tier 2).
- Keep it subtle, so free rooms don't feel second-class.

## 17. Oinkcast Admin Dashboard Look 🟢 V1

- Same style, but **calmer and denser**, since it's a work tool. Works in both themes.
- Page background **Page**, panels are **Cards**, side menu **Surface**.
- An **"Admin" badge** (Ink fill, `mono-label`) at the top, so admins always know they're in the admin area.
- **Metric cards:** a Card with a big Geist Pixel number, a `mono-label` label, and a pastel strip by role:
  - Users: Sky
  - Activity (predictions, picks): Mint
  - Coins: Lemon
  - Needs attention (reports, pending coins): Peach
  - Limits (emails / 300, AI uses): Fog, turning **Rose** above 80%
- **Tables:** Geist body text (not the pixel font), Ink text, Surface header with `mono-label` column names, Line dividers, row hover in Surface.
- **Dangerous buttons** (ban, delete, adjust coins): Rose with On Pastel text, always with a confirm dialog.
- Less animation than the main site: no confetti, no bouncing piggy.

## 18. Email Templates 🟢 V1

Emails use the site's monochrome look in its **light colors only** (`color-scheme: light only`): many email apps ignore dark-mode styles or invert colors on their own. Styles must be inline, so the hex values are written out:

- Simple, light HTML that works in all email apps: table layout, inline styles, no web fonts required.
- **Fonts:** Geist if the reader has it installed, otherwise the system font (`-apple-system`, `Segoe UI`, Helvetica, Arial). Outlook is forced to Arial. Mono text (the wordmark, codes, `© Oinkcast`) uses Geist Mono, otherwise Menlo or Consolas.
- **Colors:** Surface `#FAFAFA` background, a Page `#FFFFFF` card with a 1px Line `#E9E9E9` border and 12px corners, Ink `#0A0A0A` text, Ink Soft `#525252` for small print, Ink Faint `#737373` for the footer.
- The **"Oinkcast" wordmark** as text above the card (like the site's header), not an image, so it shows even when the email app blocks images.
- One clear **Ink button** (`#0A0A0A` with white text, pill shaped), e.g. "Verify my email", "Reset password", plus the plain link below it.
- Codes (the login code) sit in a Surface box with a Line border, in large mono text.
- Short, friendly copy in Oinkcast's voice, for example:
  - Verify: *"Oink! Tap below to verify your email and start predicting."*
  - Reset: *"Forgot your password? No worries. This link works for 1 hour."*
  - Password changed: *"Your password was just changed. If this wasn't you, reset it right away."*
- Every email has a **plain-text version**.
- Footer: *"Oinkcast coins are free game points with no real-world value."* and `© Oinkcast`.
- Never use gambling words, emojis or em dashes in emails (see section 13 and PROJECT-PROTECTION.md). `backend/apps/accounts/tests.py` checks every email template for all three.

## 19. Later ⚪

- Seasonal themes (holiday piggy hats, special gift boxes).
- Shareable result images in the same style.
