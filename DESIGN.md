---
version: alpha
name: Koma
description: "Dark interface for Koma: cool ink background, panels with 4px corners, four text levels, Instrument Serif for writing with Inter for interface, and a single warm ember accent."
colors:
  background: "#101216"
  surface: "#161920"
  surface-container-low: "#1C2029"
  surface-container: "#242933"
  on-surface: "#A8B3BF"
  on-surface-strong: "#FFFFFF"
  on-surface-variant: "#D4DCE4"
  on-surface-muted: "#6B7681"
  outline: "#FFFFFF1F"
  outline-variant: "#323842"
  primary: "#FF6B35"
  on-primary: "#140B06"
  secondary: "#8B7BD8"
  success: "#4FC77E"
typography:
  headline-display:
    fontFamily: Instrument Serif
    fontSize: 104px
    fontWeight: 400
    lineHeight: 1.02
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Instrument Serif
    fontSize: 60px
    fontWeight: 400
    lineHeight: 1.04
  headline-md:
    fontFamily: Instrument Serif
    fontSize: 34px
    fontWeight: 400
    lineHeight: 1.15
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.2
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1
    letterSpacing: 0.1em
  headline-display-mobile:
    fontFamily: Instrument Serif
    fontSize: 46px
    lineHeight: 1.04
  headline-lg-mobile:
    fontFamily: Instrument Serif
    fontSize: 32px
    lineHeight: 1.08
rounded:
  panel: 4px
  sm: 4px
  md: 8px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  gutter: 12px
  md: 20px
  lg: 32px
  section: 72px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 0px 22px
    height: 44px
  button-primary-hover:
    backgroundColor: "#FF8352"
  button-secondary:
    borderColor: "{colors.outline-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 0px 22px
    height: 44px
  button-ghost:
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 8px 12px
  link:
    textColor: "{colors.on-surface-variant}"
---

# Koma Design System

## Overview

**Koma (コマ) is the word for a single panel of a comic.** That is the whole system. The
interface is built out of panels — rectangles with a hairline border and a 4px corner, laid
out in a grid with a 12px gutter, read left to right and top to bottom. A comic page is
already a layout, and Koma is the only product that gets to use it, because it is the only
one with the name.

The page is **cool ink (#101216)**, not black and not grey. Against it, **ember (#FF6B35)**
is the single warm thing on screen — a lamp in a dark room, which is what reading at night
actually looks like. Nothing else is warm. That contrast is the identity; spending ember on
a background would throw it away.

Writing is set in **Instrument Serif**, interface in **Inter**. A place for stories should
set stories in a serif.

### Where this came from

Three systems were read before this one was written, with Sitepeel's DESIGN.md generator:
[discord.com](https://discord.com/), [affinity.studio](https://www.affinity.studio/) and
[letterboxd.com](https://letterboxd.com/). None of them was copied. What they have in common
is the lesson:

- Each one's shape language comes from its own content atom — Letterboxd's near-square 3px
  corners are poster corners, Discord's 12px are chat bubbles. **Koma's 4px corners are
  panel corners.**
- Each one commits to a background that means something rather than defaulting to neutral.
- Letterboxd keeps **four** text levels and does not use white for body text, which is where
  its quiet confidence comes from. Koma copies that method, not its blues.

A generated DESIGN.md measures colour, size, radius and padding. It cannot measure
illustration, a commissioned typeface, layout invention or voice — which is where every one
of those sites actually becomes itself. The panel grid is Koma's answer to that.

## Colors

- **Ink (#101216):** Page background.
- **Ink Raised (#161920):** Panel fill, one step up from the page.
- **Slate (#1C2029) / (#242933):** Wells and nested surfaces inside a panel.
- **Fog (#A8B3BF):** Body text. **This is the default, not white.**
- **White (#FFFFFF):** Headings and emphasis only.
- **Mist (#D4DCE4):** Secondary text and interactive labels.
- **Smoke (#6B7681):** Metadata and captions. Never body text.
- **Outline (#FFFFFF1F) / (#323842):** Panel borders and dividers.
- **Ember (#FF6B35):** Primary actions and key highlights. The only warm colour.
- **Iris (#8B7BD8):** Marks a story, the way ember marks an action.
- **Green (#4FC77E):** Live and positive states.

## Typography

Fallback stacks: `Instrument Serif, Georgia, serif` and `Inter, ui-sans-serif, system-ui`.

- **headline-display:** Instrument Serif 104px (46px mobile). Page title.
- **headline-lg:** Instrument Serif 60px (32px mobile). Panel headings.
- **headline-md:** Instrument Serif 34px. Sub-headings and story titles.
- **body-lg:** Inter 18px. Lead paragraphs.
- **body-md:** Inter 15px. Body text.
- **body-sm:** Inter 13px. Secondary text.
- **label-md:** Inter 14px at 500. Buttons, navigation.
- **label-sm:** Inter 11px at 600, tracking 0.1em, uppercase. Panel numbers and eyebrows.

Instrument Serif ships at 400 only. Never ask for bold — the browser will fake it, and a
synthesised bold at 104px is visible from across the room.

## Layout — the panel grid

- A panel is a rectangle: `#161920` fill, 1px `#FFFFFF1F` border, 4px corner.
- Panels sit in a 12-column grid with a **12px gutter**, and span different widths the way
  frames on a comic page do. Never all the same size.
- Each panel carries a small number in one corner (`01`, `02`) in label-sm. It is page
  furniture and it is what makes the grid read as a page rather than a dashboard.
- Panels reveal in reading order on scroll: left to right, then down.
- **Section rhythm:** 72px between groups. Gutter 12px, never more, so panels read as one
  page and not as separate cards floating apart.

## Elevation & Depth

Flat. Depth is the border and the fill step, never a drop shadow. The one exception is the
ember glow behind a primary action, which is light rather than shadow.

## Do's and Don'ts

- Do keep the page #101216 and lift in small steps: #161920, #1C2029, #242933.
- Do use four text levels and keep body text on #A8B3BF, not white.
- Do reserve #FF6B35 for primary actions and highlights; it is the only warm colour.
- Do set every surface at 4px. A rounded panel is not a panel.
- Do keep the gutter at 12px so the grid reads as one page.
- Do number the panels.
- Don't use drop shadows.
- Don't introduce font families beyond Instrument Serif and Inter.
- Don't set Instrument Serif at any weight but 400.
- Don't use #6B7681 for body text; it is for metadata.
- Don't make transitions slower than 0.4s.

## Motion

Quick: 0.15s, 0.2s, 0.3s. Easing `cubic-bezier(0.22, 1, 0.36, 1)`.
Reveals run in reading order. The interface respects `prefers-reduced-motion`.
