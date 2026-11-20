# Oinkcast: STYLES 🐷🎨

The look and feel of Oinkcast: a cute, cozy, pastel pixel world.

**Version labels**
- 🟢 **V1**: part of version 1 (first launch)
- 🔵 **V2**: part of version 2
- ⚪ **Later**: after version 2

**Style in one sentence:** soft pastel colors, chunky pixel borders, dark plum outlines, and a happy pixel piggy everywhere.

---

## 1. Color Palette 🟢 V1

### Main palette (12 pastels)

| Swatch | Name | Hex | Tailwind token |
|---|---|---|---|
| 🟣 | Grape | `#A888B5` | `grape` |
| 🩷 | Bubblegum | `#EFB6C8` | `bubblegum` |
| 🩶 | Fog | `#B3C8CF` | `fog` |
| 🟢 | Mint | `#D0E8C5` | `mint` |
| 🟠 | Peach | `#FDDBBB` | `peach` |
| 🩷 | Blush | `#FFE3E3` | `blush` |
| 🔵 | Sky | `#A2D2DF` | `sky` |
| 🟣 | Lavender | `#E5D9F2` | `lavender` |
| 🔴 | Rose | `#FFC6C6` | `rose` |
| 🟤 | Latte | `#F3D7CA` | `latte` |
| 🩵 | Seafoam | `#BED7DC` | `seafoam` |
| 🟡 | Lemon | `#F1EF99` | `lemon` |

### Support colors (added for text, outlines and backgrounds)

The pastels are all light, so Oinkcast needs a dark color for text and pixel outlines.

| Name | Hex | Tailwind token | Used for |
|---|---|---|---|
| Ink | `#2E2440` | `ink` | Main text, pixel borders, pixel shadows |
| Ink Soft | `#5B4A6E` | `ink-soft` | Secondary text (on light colors only) |
| Cream | `#FFF9F5` | `cream` | Page background |
| White | `#FFFFFF` | `white` | Cards and panels |

## 2. Color Roles 🟢 V1

Use colors by **role**, not by whatever looks nice in the moment.

| Role | Color | Example |
|---|---|---|
| Page background | Cream | Whole site |
| Cards and panels | White | Room cards, prediction cards |
| Soft section background | Lavender or Blush | Sidebar, piggy bank area |
| Primary button | Grape + Ink text | "Pick", "Create room" |
| Secondary button | Bubblegum + Ink text | "Invite", "Cancel" |
| Brand / piggy | Bubblegum, Blush | Logo, mascot, gift box ribbon |
| Coins | Lemon + Peach | Coin icons, coin amounts |
| Win / success | Mint | "You called it! 🎉", saved messages |
| Lose / error | Rose | "Not this time 🥲", form errors |
| Warning | Peach | "Picks close soon" |
| Info | Sky | Tips, notices |
| Locked / disabled | Fog | Locked prediction, disabled buttons |
| Borders and shadows | Ink | All pixel boxes and buttons |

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

Yes/No predictions use **Sky** (answer 1) and **Bubblegum** (answer 2). Bars always have an Ink border, and answers also show their **label and number**, so they're never told apart by color alone.

## 3. Text Contrast Rules 🟢 V1

Checked against WCAG contrast (4.5:1 needed for normal text):

| Text color | On these colors | Result |
|---|---|---|
| **Ink** `#2E2440` | All 12 pastels, Cream, White | ✅ Passes everywhere (lowest is 4.8:1 on Grape) |
| **Ink Soft** `#5B4A6E` | Cream, White, Blush, Mint, Peach, Lemon, Lavender, Latte, Rose, Seafoam, Sky, Bubblegum, Fog | ✅ Passes (4.6:1 or higher) |
| **Ink Soft** | Grape | ❌ Don't use |
| **White** | Any pastel | ❌ Don't use (too faint) |

**Rule:** text is always **Ink** (or Ink Soft for less important text). Never white text on pastels.

## 4. Typography 🟢 V1

| Use | Font | Notes |
|---|---|---|
| Logo, headings, buttons, numbers | **Pixelify Sans** (or Silkscreen) | Pixel look |
| Body text, forms, long text | **Nunito** (or another rounded, readable font) | Easy to read |
| Coin amounts and totals | Pixel font | e.g. `1,250 🪙`, `2.4x` |

**Sizes** (Tailwind)
| Use | Size |
|---|---|
| Page title | `text-3xl` |
| Section title | `text-2xl` |
| Card title | `text-xl` |
| Body | `text-base` |
| Small text, labels | `text-sm` |

- Don't use pixel fonts for long paragraphs or small text below `text-sm`.
- Use bold sparingly. Pixel fonts already stand out.

## 5. Pixel Style Rules 🟢 V1

### Borders
- All boxes, cards, buttons and inputs: **3px solid Ink** border.
- **No rounded corners** (`rounded-none`), or very small steps for a pixel "rounded" look.

### Pixel shadow
- Hard offset shadow, no blur: `box-shadow: 4px 4px 0 #2E2440`
- Smaller items (badges, small buttons): `2px 2px 0 #2E2440`

### Button press effect
- Hover: lift slightly (`translate(-1px, -1px)`, shadow 5px).
- Click: press down (`translate(4px, 4px)`, shadow 0). It feels like a real button.

### Pixel images
- Always use `image-rendering: pixelated` so sprites stay sharp.
- Scale sprites by **whole numbers only** (2x, 3x, 4x), never 1.5x.

### Spacing
- Use multiples of **4px** (Tailwind's default scale: `p-1`, `p-2`, `p-4`, `p-6`, `p-8`).
- Cards: `p-4` on mobile, `p-6` on desktop.

## 6. Tailwind Setup 🟢 V1

Tailwind v4 style (CSS theme in `frontend/src/styles/index.css`, no `tailwind.config.js`):

```css
@import "tailwindcss";

@theme {
  /* Remove Tailwind's built-in colors, so only Oinkcast colors exist */
  --color-*: initial;
  --color-white: #FFFFFF;

  /* Pastel palette */
  --color-grape: #A888B5;
  --color-bubblegum: #EFB6C8;
  --color-fog: #B3C8CF;
  --color-mint: #D0E8C5;
  --color-peach: #FDDBBB;
  --color-blush: #FFE3E3;
  --color-sky: #A2D2DF;
  --color-lavender: #E5D9F2;
  --color-rose: #FFC6C6;
  --color-latte: #F3D7CA;
  --color-seafoam: #BED7DC;
  --color-lemon: #F1EF99;

  /* Support colors */
  --color-ink: #2E2440;
  --color-ink-soft: #5B4A6E;
  --color-cream: #FFF9F5;

  /* Fonts */
  --font-pixel: "Pixelify Sans", monospace;
  --font-body: "Nunito", sans-serif;

  /* Pixel shadows */
  --shadow-pixel: 4px 4px 0 #2E2440;
  --shadow-pixel-sm: 2px 2px 0 #2E2440;
}
```

> Note: `--color-*: initial;` removes Tailwind's built-in palette (`sky-500`, `rose-200`, `gray-100`...). Without it, our `sky` and `rose` would sit next to Tailwind's own `sky-*` and `rose-*` scales and nothing would stop someone using them. `transparent` and `current` still work.

The body uses the readable font by default (`body { font-family: var(--font-body); }`). Pixel text uses `font-pixel`.

**Rule:** only use these tokens. **No random hex colors** in components.

## 7. Core Components 🟢 V1

| Component | Look |
|---|---|
| `PixelButton` | Grape (primary) or Bubblegum (secondary), Ink border, pixel shadow, press effect, pixel font |
| `PixelBox` / `PixelCard` | White, Ink border, pixel shadow, `p-4`/`p-6` |
| `PixelInput` | White, Ink border, Ink text, Ink focus outline |
| `PixelModal` | PixelBox centered, Ink overlay at ~40% opacity |
| `PixelBar` (prediction bar) | Ink-bordered track in Cream, filled with the answer color, shows label, %, coins, people, reward ratio |
| `PixelBadge` | Small colored label, e.g. "Mod" (Lavender), "Owner" (Lemon), "Locked 🔒" (Fog) |
| `CoinIcon` | The room's coin design, or the default coin |
| `PiggyBank` | Pixel piggy sprite with the balance below it |
| `GiftBox` | Pixel gift sprite with a countdown or "Ready!" |
| `Toast` | Small PixelBox in the corner, color by role (Mint, Rose, Peach, Sky) |
| `Loader` | Sleepy piggy: *"Piggy is waking up… 🐷💤"* |
| `MetricCard` | Admin number card (see section 17) |
| `DataTable` | Admin tables (see section 17) |

### Button states
| State | Look |
|---|---|
| Normal | Color + pixel shadow |
| Hover | Lift slightly |
| Pressed | Pushed down, no shadow |
| Focus (keyboard) | 3px **Ink** outline with a gap (`outline-offset-2`). Not Grape: it's below the 3:1 contrast needed for focus outlines on Cream (2.9:1), Blush (2.5:1) and Lavender (2.3:1) |
| Disabled | Fog, Ink Soft text, no shadow, no press effect |

## 8. Mascot and Sprites 🟢 V1

- **Pixel piggy** colors: Bubblegum body, Blush highlights, Ink outline.
- Piggy states:
  - **Idle:** gentle blink or breathing
  - **Bounce:** when coins are collected
  - **Cheer:** when you win
  - **Sad:** when you're broke or lose
  - **Sleepy:** loading / server waking up
- **Gift box:** Lavender box, Bubblegum ribbon, Ink outline. Wiggles when ready.
- **Default coin:** Lemon fill, Peach shading, Ink outline.
- Sprites drawn on a small grid (e.g. 16×16 or 32×32) and scaled by whole numbers.
- Save as PNG (or SVG with crisp edges).

## 9. Coin Designer Palette 🟢 V1

The default palette in the 6×6 coin designer:

- The **12 main pastels**
- **Ink** (for outlines)
- **White**
- **Transparent** (eraser)

That's 15 choices. The server only accepts these colors (see SECURITY.md).

### Extra palettes 🔵 V2
- New palettes in the store (e.g. "Sunset", "Ocean", "Candy", "Night").
- Each palette is a fixed list of colors, always with Ink, White and Transparent included.

## 10. Animation and Motion 🟢 V1

- Short and bouncy: 150–300ms for buttons, up to ~1s for wins.
- Use **steps** (`steps(4)`) for sprite animations so they feel pixel-like.
- Key moments:
  - Gift wiggle when ready
  - Coins bouncing into the piggy on collect
  - Prediction bars sliding smoothly as picks come in
  - **Win:** pixel confetti + coins raining in the room's coin design
  - **Lose:** piggy sad face, gentle shake
- **Respect `prefers-reduced-motion`:** turn off confetti, shaking and bouncing, and use simple fades instead.

## 11. Layout and Responsive Design 🟢 V1

- **Mobile first.** Many users will open Oinkcast on their phones.
- Breakpoints: Tailwind defaults (`sm`, `md`, `lg`).
- Phone:
  - Top bar: logo, piggy balance, gift box
  - Room: predictions stacked, member list in a tab or drawer
- Desktop:
  - Room page: predictions in the middle, members on the side
  - Max content width around `max-w-5xl`
- Touch targets at least **44×44px**.
- No horizontal scrolling.

## 12. Accessibility 🟢 V1

- Follow the contrast rules in section 3.
- Never show meaning by color alone. Add text or icons ("Called it ✓", "Locked 🔒").
- Visible keyboard focus on everything clickable.
- Alt text for sprites that mean something (e.g. "Gift ready").
- Pixel fonts only for short text.
- Reduced motion support (section 10).

## 13. Voice and Wording 🟢 V1

- Friendly, playful, short. A bit of piggy personality.
- Examples:
  - Empty room: *"No predictions yet. Ask something fun! 🐷"*
  - Broke: *"Your piggy is empty… come back tomorrow for your gift 🥲"*
  - Room full: *"Room is full 🥺"*
  - Error: *"Oops! Piggy tripped. Try again?"*
- Say **predict, guess, coins**. Avoid **bet**, **gamble**, **wager**, **odds** and **win money** (see PROJECT-PROTECTION.md).
- Remind people that coins are free and have no real-money value (in the help page and footer).

## 14. 8-bit Sounds 🔵 V2

- Short chiptune sounds: collect, pick, lock, win, lose.
- Quiet by default, with a mute button remembered per user.
- No sounds that play on page load.

## 15. Store Look 🔵 V2

- Item cards show a preview: grid size as an empty pixel grid, palettes as swatches.
- Price shown with the default coin icon.
- Owned items get a Mint "Owned ✓" badge.

## 16. Paid Room Badges 🔵 V2

- Tier 1 and tier 2 rooms show a small badge (e.g. Lemon star for tier 1, Grape crown for tier 2).
- Keep it subtle, so free rooms don't feel second-class.

## 17. Oinkcast Admin Dashboard Look 🟢 V1

- Same pixel style, but **calmer and denser**, since it's a work tool.
- Page background **Cream**, panels **White**, side menu **Lavender**.
- An **"Admin" badge** in Grape at the top, so admins always know they're in the admin area.
- **Metric cards:** PixelBox with a big pixel-font number, a small label, and a role color strip:
  - Users: Sky
  - Activity (predictions, picks): Mint
  - Coins: Lemon
  - Needs attention (reports, pending coins): Peach
  - Limits (emails / 300, AI uses): Fog, turning **Rose** above 80%
- **Tables:** readable body font (not pixel font), Ink text, light Lavender header, row hover in Blush.
- **Dangerous buttons** (ban, delete, adjust coins): Rose with Ink text, always with a confirm dialog.
- Less animation than the main site: no confetti, no bouncing piggy.

## 18. Email Templates 🟢 V1

- Simple, light HTML that works in all email apps (inline styles, no web fonts required, a fallback font like Arial).
- **Cream** background, **White** card with an **Ink** border, **Ink** text.
- Small pixel piggy logo at the top (PNG image), with alt text "Oinkcast".
- One clear **Grape button** with Ink text (e.g. "Verify my email", "Reset password"), plus the plain link below it.
- Short, friendly copy in Oinkcast's voice, for example:
  - Verify: *"Oink! Tap below to verify your email and start predicting 🐷"*
  - Reset: *"Forgot your password? No worries. This link works for 1 hour."*
  - Password changed: *"Your password was just changed. If this wasn't you, reset it right away."*
- Every email has a **plain-text version**.
- Footer: *"Oinkcast coins are free game points with no real-world value."* and `© Oinkcast`.
- Never use gambling words in emails (see PROJECT-PROTECTION.md).

## 19. Later ⚪

- **Dark mode:** a "night" theme with a deep plum background (based on Ink) and the same pastels as accents.
- Seasonal themes (holiday piggy hats, special gift boxes).
- Shareable result images in the same pixel style.
