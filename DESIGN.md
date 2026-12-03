---
name: YourNotes
description: A self-hosted note wall that changes its light, not its colours - warm paper by day, a lit room by night.
colors:
  canvas-day: "oklch(96% 0.015 84)"
  canvas-day-raised: "oklch(97.6% 0.011 84)"
  canvas-day-high: "oklch(99.2% 0.006 84)"
  rule-day: "oklch(87% 0.018 80)"
  ink-day: "oklch(26% 0.02 72)"
  ink-day-soft: "oklch(50% 0.02 72)"
  canvas-night: "oklch(17% 0.012 265)"
  canvas-night-recessed: "oklch(13% 0.014 265)"
  canvas-night-raised: "oklch(21% 0.012 265)"
  rule-night: "oklch(30% 0.018 265)"
  ink-night: "oklch(93% 0.006 250)"
  ink-night-soft: "oklch(68% 0.01 250)"
  amber-day: "oklch(54% 0.112 80)"
  amber-night: "oklch(80% 0.169 75)"
  ember-day: "oklch(55% 0.165 38)"
  ember-night: "oklch(76% 0.148 40)"
  iris-day: "oklch(52% 0.16 295)"
  iris-night: "oklch(78% 0.131 300)"
  lagoon-day: "oklch(51% 0.088 208)"
  lagoon-night: "oklch(80% 0.135 195)"
  signal-day: "oklch(51% 0.13 150)"
  signal-night: "oklch(80% 0.155 155)"
  swatch-base-day: "oklch(98.6% 0.009 84)"
  swatch-warm-day: "oklch(91.5% 0.0427 88)"
  swatch-hot-day: "oklch(91.5% 0.0427 32)"
  swatch-cool-day: "oklch(91.5% 0.0427 150)"
  swatch-deep-day: "oklch(91.5% 0.0427 300)"
  swatch-bright-day: "oklch(91.5% 0.0427 228)"
  swatch-base-night: "oklch(74% 0.05 250)"
  swatch-warm-night: "oklch(82% 0.16 78)"
  swatch-hot-night: "oklch(72% 0.174 20)"
  swatch-cool-night: "oklch(80% 0.16 160)"
  swatch-deep-night: "oklch(72% 0.172 300)"
  swatch-bright-night: "oklch(82% 0.14 205)"
typography:
  title:
    fontFamily: "Bricolage Grotesque Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.04rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Work Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.855rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "normal"
  label:
    fontFamily: "Work Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.1em"
rounded:
  card: "16px"
  control: "10px"
  pill: "999px"
spacing:
  gap: "0.85rem"
  gap-compact: "0.6rem"
  card-pad: "0.9rem 1rem 0.85rem"
  card-pad-compact: "0.65rem 0.75rem 0.6rem"
components:
  card:
    backgroundColor: "{colors.swatch-base-day}"
    textColor: "{colors.ink-day}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  chip-label:
    backgroundColor: "{colors.rule-day}"
    textColor: "{colors.ink-day}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  rail-item-active:
    backgroundColor: "{colors.amber-day}"
    textColor: "{colors.canvas-day-high}"
    rounded: "{rounded.control}"
    padding: "7px 10px"
  button-icon:
    textColor: "{colors.ink-day-soft}"
    rounded: "{rounded.control}"
    size: "44px"
  fab:
    backgroundColor: "{colors.amber-day}"
    textColor: "{colors.canvas-day-high}"
    rounded: "{rounded.pill}"
    size: "56px"
---

# Design System: YourNotes

## Overview

**Creative North Star: "Day desk, night shop"**

One desk, photographed twice: mid-morning with the window open, and at midnight with the lamp on.
The product does not invert into a dark theme, it changes its light.
By day the canvas is warm parchment and notes are soft tinted paper with hairline edges.
By night the canvas is a near-black room and each note's colour stops being pigment and becomes a neon edge, chip and glow around it.
What makes this one product rather than two is that the skeleton never moves: identical 16px corners, one type system, one spacing rhythm, one motion contract in both themes.
The theme toggle should read as dusk falling on a room you already know, not as a different app.

The wall is the product.
Notes are scanned, not read one at a time, so colour is an index rather than decoration - a person finds a note again by remembering it was the green one.
Density is generous by default because capture is hurried and the feed is glanceable, with a compact mode for people who want more wall at once.
The one thing that is never negotiable: neon carries identity, state, chrome and edges, and never running text.
Saturated glow behind body copy causes halation, is worst for readers with astigmatism, and fights the colour-blind commitment in PRODUCT.md.
Notes get read at length, often in bed.

Confirmed rejections: this is not Keep's corporate Material, and it is not the near-monochrome productivity-tool opposite.
It refuses both the pastel-tint-on-white card the category always ships and the neon-on-everything treatment that makes dark themes unreadable.

**Key Characteristics:**

- One skeleton, two lights - geometry, type and motion are theme-invariant
- Colour is an index, not decoration; six note identities carry across both themes
- Neon is chrome, never running text
- Warm neutrals by day (hue ~72-84), cool neutrals by night (hue ~250-265)
- Generous by default, compact by choice
- Calm motion: overdamped, no bounce, nothing that draws the eye away from text

## Colors

A warm parchment neutral by day and a cool near-black by night, with a single accent for chrome and six note identities that reinterpret themselves as pigment or as light depending on the hour.

### Primary

- **Lamplight Amber** (`{colors.amber-day}` / `{colors.amber-night}`): The default accent and the brand's one voice. Used strictly for chrome: the brand mark, the active rail item, the capture FAB, and the focus ring. The hue is held at 75-80deg across both themes so the accent changes its light with everything else rather than becoming a different colour at night. The day value is a deep gold and the night value a bright one; the day tone was resolved to `oklch(54% 0.112 80)` - see The Two-Constraint Rule below for why it cannot simply be brightened.

### Secondary

Four alternate accents, user-selectable under the customisability commitment. Each is a drop-in replacement for the accent role only; none of them ever colours a note.

- **Ember** (`{colors.ember-day}` / `{colors.ember-night}`): Warm brick to coral.
- **Iris** (`{colors.iris-day}` / `{colors.iris-night}`): Violet to lilac.
- **Lagoon** (`{colors.lagoon-day}` / `{colors.lagoon-night}`): Deep teal to cyan.
- **Signal** (`{colors.signal-day}` / `{colors.signal-night}`): Forest to mint.

### Tertiary

The six note identities. These are the per-note and per-label colours, and they are the only colours that touch a card.
By day each is a soft tint flooding the card surface with a slightly deeper edge.
Every day identity shares one lightness and one chroma - `91.5%` and `0.0427` - and differs only in hue, which is what lets them read as one paper stock in nine colours rather than nine unrelated papers.
Both numbers are the strongest the whole set can reach inside sRGB (the binding hue is blue), and `91.5%` is also the floor at which `{colors.ink-day-soft}` still clears 4.5:1 on the tint, measuring 4.60:1.
The tints therefore sit below the paper around them: at the parchment's own lightness the honest ceiling is `0.0248`, which is not a tint anyone would see.
By night the same identity survives as a single neon value that drives the card's border, chip fill, chip text and outer glow, while the card surface stays near-black (a 7% mix into the night canvas).

- **Base** (`{colors.swatch-base-day}` / `{colors.swatch-base-night}`): The uncoloured note. Neutral paper by day, a cool blue-grey edge by night.
- **Warm** (`{colors.swatch-warm-day}` / `{colors.swatch-warm-night}`): Amber.
- **Hot** (`{colors.swatch-hot-day}` / `{colors.swatch-hot-night}`): Red.
- **Cool** (`{colors.swatch-cool-day}` / `{colors.swatch-cool-night}`): Green.
- **Deep** (`{colors.swatch-deep-day}` / `{colors.swatch-deep-night}`): Violet.
- **Bright** (`{colors.swatch-bright-day}` / `{colors.swatch-bright-night}`): Blue.

### Neutral

- **Parchment** (`{colors.canvas-day}`, raised `{colors.canvas-day-raised}`, highest `{colors.canvas-day-high}`): The day canvas and its two lifted surfaces. Warm, hue 84.
- **Room** (`{colors.canvas-night}`, recessed `{colors.canvas-night-recessed}`, raised `{colors.canvas-night-raised}`): The night canvas. Cool, hue 265. Note that night recesses *darker* to sink a surface where day raises *lighter* - depth reverses with the light, geometry does not.
- **Rule** (`{colors.rule-day}` / `{colors.rule-night}`): Hairline borders and dividers.
- **Rule Control** (`oklch(62% 0.025 80)` / `oklch(52% 0.022 265)`, `--rule-control`): The border of a control whose border *is* its shape, such as a text input, a segmented track or the "no colour" swatch.
  Rule is for dividers and card edges, which never carry a shape alone, and measures only 1.32:1 against the day canvas.
  Rule Control clears WCAG 1.4.11's 3:1 non-text floor by day against both canvas (3.25:1) and raised (3.56:1).
- **Selected** (`--selected`, a 10% ink wash by day and 17% by night): the chosen one of a few, a segment or a Picker Tile.
  Stronger than the 9% / 12% hover wash, so the choice still reads at night, and neutral, so it never competes with the accent.
- **Ink** (`{colors.ink-day}` / `{colors.ink-night}`), **Ink Soft** (`{colors.ink-day-soft}` / `{colors.ink-night-soft}`): Body and secondary text. Near-neutral in both themes by design.

### Named Rules

**The Neon-Is-Chrome Rule.** Colour may touch a card's border, chip, glow and edge. It may never touch the title or body text. In the night theme card text is pinned to `{colors.ink-night}` and `{colors.ink-night-soft}` regardless of the note's identity colour. Audit test: set a card to Hot and screenshot the night theme - if any word of the note changed colour, it is wrong.

**The One Accent Rule.** Exactly one accent is live at a time and it appears only on chrome: brand mark, active rail item, FAB, focus ring. A screen showing the accent on a card, a chip, or a body link is wrong. Accent and note colour are allowed to land on the same hue (Signal next to a green note) - they are told apart by *placement*, never by hue, so never introduce a rule that depends on them differing.

**The Two-Constraint Rule.** An accent has to clear **two** independent contrast floors, and they pull in opposite directions in the day theme:

1. **4.5:1 against its own on-accent text** (WCAG 1.4.3), so the label inside a filled pill is readable.
2. **3:1 against the canvas behind it** (WCAG 1.4.11, non-text contrast), so the pill's *shape* reads as a button at all.

The original day amber `oklch(58% 0.14 68)` sat in the dead zone between them and failed the first at 4.27:1 with white text and 4.11:1 with dark text - it was too mid-toned for either.

Brightening it to a yellow-amber is the intuitive fix and it *does* solve constraint 1 spectacularly (`oklch(82% 0.16 85)` with dark text measures 10.24:1). But it fails constraint 2 at **1.58:1 against the parchment canvas** - the pill dissolves into the background and stops reading as a button. Verified on the wall: the dark label inside still looks fine, which is exactly what makes this failure easy to miss in a screenshot.

The night theme has no such tension, because a bright accent on a near-black room clears both trivially (9.99:1 against canvas, 10.16:1 on its label). **This is the measured justification for the "changes its light" thesis:** the day accent must be deep and the night accent bright, because the canvas underneath them is inverted.

Resolved day tone: **`oklch(54% 0.112 80)`** - the hue moved from 68 to 80 so it reads as gold rather than brown, while the lightness stays low enough to hold its edge. Measures 4.99:1 on its label (`oklch(99% 0.008 84)`, not pure white) and 4.57:1 against the canvas. Signal (`oklch(51% 0.13 150)`) also passes both (5.24 / 4.81) and remains available as an accent choice, but amber stays the default because it carries the lamplight metaphor.

Audit test for any new accent: measure it against **both** its on-accent text and its canvas, in **both** themes. Four numbers, all of them above their floor.

**The Constant-Lightness-Is-A-Choice-With-A-Bill Rule.** The nine note identities deliberately hold lightness almost constant - a 1% window by day (94.6-95.6%) and a flat 76% at night - so they read as one paper stock and one strip light rather than nine unrelated colours.
That cohesion is real and worth keeping, but it has a measurable cost: with lightness fixed, **hue is the only channel carrying identity**.

Measured on the shipping palette by simulating dichromacy and scoring the *closest colliding pair* in Oklab: the worst pair sits at dE **0.0022** by day and **0.0032** at night under deuteranopia - which is to say blue and purple are the same colour. In greyscale the worst pair measures **0.0016** and **0.0000**.
Nine identities cannot survive that, because dichromacy erases most of the hue axis and there is nothing else left to separate them.

So the colour-blind palette is not a re-tint of the default one. It is the same nine identities re-valued to carry identity on **lightness first and hue second**, which necessarily breaks the cohesion above. Its numbers: worst dichromatic pair dE **0.0345** by day and **0.0784** at night, greyscale **0.0110**.
The values are not hand-picked.
They come from a search that maximised the closest colliding pair under simulated deuteranopia, protanopia and tritanopia, constrained to stay inside sRGB, to hold each hue within 12 degrees of its name, and to keep chroma even enough that the nine still read as one set.

Two consequences that are binding on anyone touching this:

1. **The colour-blind palette is a modifier, not a theme.** `.cvd` composes with `light`/`dark` on `<html>`; it never replaces them. Colour vision and a preference for a dark room are independent, and a third theme would force a user to trade one for the other. It re-values exactly three primitives (`--note-tint`, `--note-edge`, `--note-neon`) and nothing else, because everything downstream already derives from them.
2. **Spreading lightness moves text backgrounds.** Widening the day tints to an 11% band drags the darkest of them under the muted-text floor: `--ink-soft` at 50% measures **3.83:1** on the new red where the default palette clears 5.2:1. The mode therefore deepens muted ink to **43%**, restoring the worst case to 5.17:1. Any future change to a tint's lightness has to re-check `--ink` *and* `--ink-soft` against it, not just `--ink`.

Audit test for any palette change: simulate deuteranopia, protanopia and tritanopia, score the minimum pairwise distance across all nine, and confirm the darkest resulting tint still clears 4.5:1 against `--ink-soft`.

**The Authored-Value-Is-The-Rendered-Value Rule.** Every colour in the system must be reachable in sRGB.

OKLCH can express colours no sRGB display can show, and CSS does not error on those - it silently gamut-maps them, pulling chroma down until the colour fits. Two consequences make this fatal to a contract written from measurement:

1. **The authored number stops being the shipped number.** `--accent-tone` was written `oklch(54% 0.15 80)` but sits 34% outside sRGB, so it rendered as roughly `oklch(54% 0.112 80)`. The Two-Constraint Rule above was resolved against a colour the stylesheet never actually produced. (Its measured ratios still hold, because they were taken in a browser and therefore on the mapped colour - but that was luck, not method.)
2. **It renders differently per display.** A P3 laptop lands closer to the authored value than an sRGB monitor does, so the same build is two different palettes depending on the hardware.

The failure is also *uneven*, which is worse than being uniformly wrong: of the nine day tints, four are inside sRGB and render at full strength while five are outside and render at roughly half their authored chroma. Yellow ends up more than twice as tinted as red from authored values that differ by 0.006. Any claim that the identities are a matched set is false on an sRGB display.

This is enforced, not remembered: `src/styles/globals.test.ts` parses every `oklch()` literal in the stylesheet and fails on any that falls outside sRGB.

## Typography

**Display Font:** Bricolage Grotesque Variable (with `ui-sans-serif, system-ui, sans-serif`)
**Body Font:** Work Sans Variable (with `ui-sans-serif, system-ui, sans-serif`)

**Character:** A tight, slightly eccentric grotesque for titles against a calm, wide-aperture workhorse for body.
Bricolage's negative tracking and heavy display weight give a note title the density of something handwritten in a hurry; Work Sans then gets out of the way so the note itself reads at length.

### Hierarchy

- **Title** (700, `1.04rem`, 1.2, `-0.015em`): Note card titles and section headings. Drops to `0.94rem` in compact density.
  Optical sizing is *not* on, and the lab's claim that it was has been corrected: the shipped Bricolage cut is the `wght`-only variable file, which carries no `opsz` axis, so `font-optical-sizing: auto` was always a no-op. The three-axis cut is 131KB for the Latin subset against 41KB, and its optical-size axis defaults to 14 against our 16.6px title - the difference is not visible and the weight is not worth it.
- **Body** (400, `0.855rem`, ~1.45): Note excerpts, checklist rows, all running text. Drops to `0.8rem` in compact density.
- **Label** (500, `0.6875rem`, `0.1em`, uppercase): Tag chips, media kind badges, relative time, section eyebrows.

### Named Rules

**The Fallback-Survives Rule.** Bricolage covers Latin including Czech, Polish, Turkish, Vietnamese and German, all of which render natively and correctly. Greek, Cyrillic, Japanese and Arabic fall back to the system face, because a webfont covering them would cost tens of megabytes and a self-hosted PWA cannot accept that. Verified on the wall: the fallback reads as *a different language*, not as broken - but the fallback faces do not carry Bricolage's tight tracking and heavy display weight, so a Greek or Cyrillic title sits visibly lower in the hierarchy than a Latin one at the same declared 700. Therefore hierarchy must never rest on the display face alone: size, weight and colour must each carry enough of the difference that a title still reads as a title in the fallback face. Audit test: render a Cyrillic title next to a Latin one and confirm the Cyrillic still reads as the most important thing on its card.

**The Label Floor Rule.** Uppercase tracked labels are set at `0.6875rem` (11px). Do not go below it. The prototype rendered metadata at 9.92px, which is too small to scan on a phone even at a measured 7.45:1 contrast.

**The RTL Title Rule.** Card titles carry `dir="auto"`, so an Arabic or Hebrew title correctly flows right-to-left inside an otherwise LTR card. The card's own footer (chip left, time right) deliberately does not flip, so the wall's controls stay where the rest of the wall put them.

## Layout

The feed has exactly **two layouts**, and the user switches between them from the topbar.

**Masonry** is the default and the identity-carrying one: a column-packed wall where each card drops into whichever column is currently shortest, in document order.
This is measured and placed in JS, not in CSS, and the reason is worth recording - CSS `columns` reads top-to-bottom per column, which puts note 2 below note 1 instead of beside it and wrecks tab order, and `grid-template-rows: masonry` is not something a self-hosted PWA can depend on across browsers.
Measuring in JS keeps DOM order equal to reading order, so cards stay ordinary focusable list items.
Columns are `minmax(13.5rem, 1fr)` (216px at the default root size), auto-filled. Gap is `{spacing.gap}`, tightening to `{spacing.gap-compact}` in compact density.

**Stack** is the alternative: every card takes the **full container width** and sits directly below the previous one, one per row.
It is the reading layout rather than the scanning layout - a longer note gets its full measure instead of being squeezed into a 216px column, and a person working down a list in order is not asked to track two columns at once.

Card content does not change between the layouts. The same anatomy, the same caps on labels and attachments, the same footer. Only the width and the placement change.

**Responsive behavior** of the shell follows one media breakpoint, **640px** (ADR 0010): below it the persistent left rail is hidden.
The feed's columns follow its own container instead, so a narrow panel gets the same columns as a narrow viewport: below a **46rem** feed (736px at the default root size) the columns drop to `minmax(10rem, 1fr)`.
From a 1920px viewport the root font steps up to 112.5%, and from 2560px to 125%, because a large screen is read from further away; everything in rem grows with it, columns included, while hairlines, corners and the 44px floor stay in px.
The rail's destinations must be reachable from a drawer at that width - the prototype simply hides them, which is a prototype gap, not a design decision. The real shell already solves this with its Sheet drawer.

Mobile is the primary device, so the scarce axis is horizontal. Any card anatomy that spends horizontal space to hold controls is spending the wrong axis.

### Named Rules

**The Reading-Order Rule.** DOM order is always reading order. Any packing algorithm that reorders the DOM to achieve a tighter wall is rejected, however good it looks.

**The 44px Touch Rule.** Every interactive control is at least 44x44px in touch mode. The prototype currently fails this everywhere except the FAB - pin is 27px, card and topbar action buttons are 30px, and checklist boxes are 15px. Padding may be invisible, but it must be there. This is the second thing to fix in the redesign.
One recorded exception, measured on 2026-09-09: the Checklist box is 16x16 (the Card rail's icon size) with a hit box of exactly its own size, on both the Card and the Editor; on the Card the item's words are the other half of the control. A 44px hit box anchored at the row's edge overlapped the first letters of the item, so a tap meant to place the caret ticked the box instead, and a 32px box read as too large beside the text. If mis-taps show up, grow the visible box; never restore an invisible halo over the text.
A second, decided on 2026-11-28: the ✕ on a label pill is a 20px disc whose hit box on a coarse pointer is 44px wide but only 24px tall, about the pill's own height.
The pills scroll on one line between the Note's text and its controls; a centred 44px halo would reach over the text above, and while the pills still wrapped it let the next row's ✕ take a tap on a visible ✕.
On a coarse pointer the pills sit 8px apart, so each ✕'s hit box ends where the next pill begins.
A third, decided the same day: the editor toolbar is a dense bar whose controls keep their drawn 32px with 2px gaps, and on a coarse pointer each hit box is 44px tall and as wide as its slot (`.touch-slot`).
A bar of 44px buttons spread wide was harder to work through; slot-wide hit boxes never overlap, so a tap on a visible control is always its own.

**The One-Density-Bundle Rule.** Compact density is one control that moves type and rhythm together, not a spacing control plus a font-size control.
Shrinking the gap while keeping 1.04rem titles gives a denser wall of cards that are each still the same size, which is not what "more wall at once" means.
One bundle also keeps the states the contrast and 44px gates were measured against at two rather than a matrix.
The touch floor is not part of it: compact asks for more information per screen, never for smaller hit boxes, so the 44px Touch Rule holds in both densities.

**The Two-Layouts Rule.** Masonry and Stack are the complete set. Do not add a third feed mode, and do not let either one grow its own card variant - a card that looks different in Stack than in Masonry means the anatomy is wrong, not that Stack needs a special case.

**The Layout-Switch Is Animated Rule.** Switching between Masonry and Stack **animates**: every card travels from its old slot to its new one rather than the wall re-rendering underneath the user. The layout toggle is direct manipulation exactly like pinning, and it is the more dramatic of the two, so it is the one that most needs continuity - a card the user was looking at must remain trackable by eye all the way to its new position.

Implementation shape: both layouts resolve to per-card `x`/`y` targets and one card width, and the switch is a change of target rather than a change of rendering strategy. Stack's targets are trivially computable (one centred column at most 704px wide, `y` accumulating), so it can go through the same placement path as Masonry instead of being a separate CSS branch. This matters for two reasons: it keeps the two modes from drifting apart, and a mode that renders through a different code path cannot animate into the one that doesn't.

Cards also change **width** in this transition, not just position, which the pin reflow never does. Width is the expensive property to animate - a naive width animation reflows text on every frame. So a card takes its new width at once, in a single reflow and pack at the start of the switch, and then only its transform travels; a resize and the sidebar's slide go through the same path. A card made wider while it still sits in its old slot can reach past the screen's edge, so `main` clips sideways at the page gutter.

## Elevation & Depth

Depth is **material, and it reverses with the light**.

By day the system is a soft-shadow one: a hairline `1px` border plus a barely-there drop shadow (`0 1px 2px oklch(40% 0.03 70 / 0.09)`) lifts a card off the parchment, deepening to `0 10px 26px .../0.16` on hover. Surfaces get *lighter* to come forward.

By night shadow stops working, because a black shadow on a near-black room is invisible. Depth is carried by **glow** instead: a card's identity colour lights it from above (`0 -4px 20px -7px` at 58% mix, with a faint `0 3px 10px -6px` at 30% below), and surfaces get *darker* to recede (the recessed night canvas is darker than the base, where the raised day canvas is lighter than the base). Hover intensifies the glow to `0 -4px 24px -8px` at 72% and `0 4px 13px -7px` at 40%.

**The Glow-Carries-Depth-Not-The-Edge Rule.** The night identity is light *around* a card, not a line drawn on it. The first production wall shipped a 52% identity border over a narrow `0 0 18px -4px` glow whose negative spread ate most of its own radius; measured on screen, the edge read as a hot ring and the glow was effectively invisible, which is the opposite of what this section describes. The resting edge sits at 34% and the glow carries the depth. Pinned is the one card allowed a full-identity edge, and that is what makes it separable now that the resting edge has stepped back.

This is the one place the two themes legitimately diverge in mechanism, and it is why the theme toggle reads as a change of light rather than a change of product.

### Shadow Vocabulary

- **Rest, day** (`0 1px 2px oklch(40% 0.03 70 / 0.09)`): Every card and raised surface at rest.
- **Hover, day** (`0 10px 26px oklch(40% 0.03 70 / 0.16)`): Card hover, FAB.
- **Rest, night** (`0 2px 6px oklch(0% 0 0 / 0.5)` + identity glow `0 -4px 20px -7px` at 58% and `0 3px 10px -6px` at 30%, border at 34% identity): Every card at rest.
- **Hover, night** (`0 14px 32px oklch(0% 0 0 / 0.6)` + identity glow `0 -4px 24px -8px` at 72% and `0 4px 13px -7px` at 40%, border at 58% identity): Card hover.
- **Pinned, night** (the resting shadows with the identity glow lit to 85% and 45%, border at full identity): Pinned state.

### Named Rules

**The Glow-Is-Night-Only Rule.** Glow never appears in the day theme; shadow never carries depth in the night theme. A card that glows on parchment looks like a bug, and a card relying on a drop shadow at midnight looks flat.

**The Glow-Stays-In-The-Gutter Rule.** The night glow is directional and bounded by the feed gutter.
A symmetric glow big enough to read at rest was, on hover, wider than the 0.85rem (13.6px) gutter, so a lit card bled over its neighbours.
Two shadows do the work instead, a stronger one lifting off the top edge and a faint one below, each with a negative spread that eats most of its blur.
A shadow's visible reach on a side is `blur / 2 + spread ± offset`: at rest the glow reaches 7px up, 3px sideways and 2px down, on hover 8px, 4px and 3.5px, plus about 3px from the surface's 1.02 hover scale.
The worst case, a hovered card below a resting one, is 8 + 3 + 2 = 13px, inside the 13.6px gutter, so these numbers are a ceiling, not a preference.
Pinned keeps the resting geometry and only lights it harder: it separates by brightness and its full-identity edge, never by reaching further into its neighbours.
Computed from the current tokens, night ink holds about 13.1:1 on every card surface, and identity text on a chip ranges from 5.77:1 to 6.54:1.

## Shapes

One corner radius across the entire system: **16px on cards and containers** (`{rounded.card}`), **10px on controls** (`{rounded.control}`), **999px on chips and the FAB** (`{rounded.pill}`).
The radius is identical in both themes and is the single strongest signal that day and night are the same skeleton.

Borders are always hairline (`1px`). By day the border is a slightly deepened version of the card's own tint; by night it is the card's identity colour at 34% mix, rising to full identity when pinned. See *The Glow-Carries-Depth-Not-The-Edge Rule* for why the night edge is deliberately quiet.
There is no second border weight and no dashed or dotted variant - a chip that needs to read as incomplete (an overflow `+N`) should differ by fill, not by border style.

Focus is a `2px` solid outline in the accent colour at `2px` offset, on every focusable element, in both themes.
A control that fills its card edge to edge (a Settings row) takes it inset, where an outside outline would be clipped.
Two surfaces show focus their own way: the Note's title and Body show the caret, and a menu row shows its highlight fill.
In forced colours (Windows High Contrast) every fill paints as the system canvas, so a state carried by a fill alone - the active rail item, a chosen segment or tile, a switch, a highlighted menu row - is repainted in the system `Highlight` (`globals.css`).

## Components

### Cards

The signature component and the whole product surface.

- **Corner Style:** 16px (`{rounded.card}`)
- **Background:** The note's identity colour - a flooding tint by day, a near-black 7% mix by night
- **Border:** 1px, identity-derived; full identity colour when pinned
- **Shadow Strategy:** See Elevation - shadow by day, glow by night
- **Internal Padding:** `{spacing.card-pad}`, tightening to `{spacing.card-pad-compact}` in compact density
- **Hover:** The surface layer scales to 1.02 and the border warms toward the accent by 12%; a lift of 0 to -5px may be applied to the whole card

**The Scale-The-Surface-Never-The-Text Rule.** A hover scale is applied to a dedicated surface layer carrying only background, border, shadow and texture. The content layer never scales. Chrome rasterises text once at its pre-transform size and then bitmap-stretches it, so scaling a layer that contains text visibly blurs the card. This is already load-bearing in the implementation and must not be undone.

### Card anatomy

Five anatomies were built and reviewed on the wall. **Foot rail (A) is the direction**: actions bottom-right revealed on hover, pin top-right, both always visible on touch, and the label row reserves space for them so nothing jumps.

On a coarse pointer the rail's controls are 36px discs inside 44px hit boxes, so each carries about 4px of invisible padding above and below.
The card therefore trims its own bottom padding there and keeps only 4px above the rail, which lands the visible gap at about 8px on both sides of the icons; the full card padding had left 18px below them, visibly bottom-heavy on a phone.
The rail row centres its items rather than bottom-aligning them: beside 44px controls, 21px label pills sat 11px below the icons' centre line wherever the two shared a line.

The other four were each tested and rejected, and the reasons are recorded so they are not re-proposed:

- **Header bar (B) - rejected.** Nothing is hover-dependent, which is genuinely attractive, but as built the pin and the action strip stack into two separate rows and cost **~66px of chrome above the content of every card**, measured. On a plain text note that is more chrome than note. Only reconsider if pin and actions share one row.
- **Side gutter (C) - rejected.** Spends horizontal space, which is the scarce axis on a phone, and puts four always-visible icons down the left of every card, making the wall visually noisy.
- **Media led (D) - rejected as built.** Best-looking with photos, but the overlaid title collides with the media kind badge and the duration badge on **every** media card (four collisions measured in one viewport). Also has no answer for text-only notes, which lose the hero and break the wall's rhythm. Would need the media badges moved to the top of the media block.
- **Footer sheet (E) - the runner-up.** Cleanest wall by a clear margin, chrome-free at rest. Its cost is that on touch the lip must be permanently open or every action costs an extra tap. Worth revisiting if the wall ever feels too busy.

**The Pin-Is-Always-In-Front Rule.** The pin is never occluded, never hover-revealed, and never dependent on what is underneath it. It sits above every other layer of the card - media, scrim, overlaid title, action strip - in both layouts and in both themes, and it is always visible at rest on touch. It therefore carries its own backing: a filled circle in the card's surface colour with the pin glyph on top, so it reads against a white photo, a black video thumbnail and a flooded colour card alike. A pin that is legible only because the attachment behind it happens to be light is not backed, it is lucky.

The same backing requirement extends to any other control that can land on an attachment, but the pin is the one that must be *unconditionally* in front, because it is the only control that also communicates state.

Measured on the current build, **7 of 11 cards place an unbacked pin over media**, which disappears against a dark video thumbnail. This applies to the chosen Foot rail anatomy too, not just the rejected ones.

### Chips

- **Style:** Pill (`{rounded.pill}`), `{typography.label}`, uppercase. By day a 48% mix of the card's edge colour; by night an 18% mix of the identity colour with the identity colour as text.
- **Overflow:** Labels cap at three, then a `+N` chip. The `+N` chip differs by fill, never by a dashed border.
- **Media badges:** Same chip form, used for attachment kind and duration.
- **Filter row:** Below `sm:` the label filter under the search box is one row that scrolls sideways and runs to the screen edge; from `sm:` up it wraps.
  An edge fades only while labels hide past it, and the first selected label is scrolled into view when the row appears, never on a later tap.
  Wrapped onto a phone, twenty labels took five rows and pushed every result below the fold.

### Buttons

- **Shape:** 10px (`{rounded.control}`) for icon buttons, pill for the FAB
- **Icon buttons:** Ink-soft at rest, full ink on hover, with a 9% ink wash behind them and a small drop shadow by day; by night the wash and glow take the identity colour on cards and the accent colour on chrome
- **Hover:** A scale of 1.02-1.06 *and* a material change, always both. The material change is what survives reduced motion, where the scale is switched off and would otherwise leave no affordance at all.
- **Focus:** 2px accent outline at 2px offset

### FAB (quick capture)

The primary capture control and the most important button on a phone.

- **Shape:** Pill, 56px minimum (currently 48px, which passes the touch floor but should be larger for the primary action)
- **Fill:** Accent, with on-accent icon

**Known defect - the FAB must be filled.** The prototype's FAB has **no background fill in either theme**: only a drop shadow by day and an amber glow by night. Its icon is perfectly legible (13.5:1 against every surface it can float over), so this is not a contrast problem - it is a *shape* problem. A shadow conveys depth but not a boundary, so the primary capture control reads as a glyph floating on the feed rather than as a button, and it gives the thumb no visible edge to aim at. It is also the only piece of chrome that does not carry the accent, in a system where carrying the accent is what marks something as chrome.

Fill it with the accent and put the on-accent colour on the glyph, exactly like the active rail item. The shadow stays, as depth on top of a shape rather than as a substitute for one.

### Picker Tiles

A Settings choice between two or three options whose difference a picture shows faster than a word: density (a few tall bars against many short ones) and the ＋ button's side (a phone outline with the ＋ in each corner).
A word-only choice stays a segmented control, as Theme does: one track in Rule Control, the chosen segment in the Selected fill with ink text and the others ink-soft, 44px tall overall.

- **Shape:** equal tiles in one row, 10px (`{rounded.control}`), each a drawn picture above its label; the picture is drawn with tokens, never an image.
  On a phone the tiles share the row; from `sm:` up each is at most 12rem and the row starts at the left, because a tile stretched across the page reads as oversized.
- **Selected:** a 2px ink edge, the hairline border turned ink plus a 1px ring, over the Selected fill, so there is no second border weight and nothing shifts.
  Never the accent: the tiles sit on a card (The One Accent Rule).
- **Touch:** every tile is far above the 44px floor; the tiles are native radios, so the arrow keys move the choice.

### Navigation (rail)

- **Style:** Vertical list of icon+label rows, 10px radius, above a labels section listing every tag with its identity-coloured dot
- **Active:** Filled with the accent, text in on-accent
- **Idle:** Ink-soft, no fill
- **Mobile:** Hidden below 640px; destinations move into a drawer

The label dots in the day theme are noticeably paler than their night counterparts and should be checked against the colour-blind commitment - a dot is the only carrier of a label's identity in the rail, so it cannot be the weakest element on the surface.

### App bar

- **One row on every phone feed:** drawer trigger, search box (with Sort and View), Settings gear, as on the Feed; nothing in it scrolls away.
- **Page legend on a phone:** Archive, Trash and a label are named in 12px medium ink text on the search box's top border, like a fieldset legend, after the drawer's icon or the label's dot; a long label name truncates.
  A title row above the search box made two pinned rows, about a fifth of a small phone; a chip or placeholder inside the box left the field too narrow to read a query.
- **Pages without a feed** (Labels, Settings) keep their title in the bar.
- **One height:** every page's bar is the same height, so moving between pages never shifts it.
  On a phone the legend's room is built in; from `sm:` up the bar's row never drops below the search pill's height (`--search-pill-height`), so only where search takes a row of its own is a feed's bar taller.

### Motion

One contract for the whole system.

- **Springs are overdamped.** The card spring (stiffness 180, damping 34, mass 0.9) has a damping ratio of ~1.34, so nothing in the system overshoots or bounces. Measured on the wall: a card reflowing travelled 84px with **0px of overshoot**. This is correct for a wall of text and should be preserved - a bouncing note wall is nauseating to read.
- **Reflow.** Pinning a card re-packs the wall and every displaced card animates to its new slot rather than jumping.
- **Reduced motion** is a hard killswitch: all animation and transition are disabled, and every hover that used scale must still change material.
  The one exception is a spinner, which keeps turning: a stopped spinner reads as a hung app.
  A fade driven by scrolling and a loading line's delay are not motion, so they stay.

**The Direct-Manipulation Rule.** Pinning is direct manipulation and must respond on the same frame. **This is a required fix, not an observation - the implementation does not ship until the first frame of movement lands within one frame (~16ms) of the click.**

Measured on the current build it does not: after the click, **the first frame does not arrive for 115ms, then a 47ms frame gap, then the card jumps 21px discontinuously** before the spring takes over and glides the remaining 63px. On screen that reads as "nothing, nothing, snap, glide".

The cause is a double measure pass in the masonry hook. Its `ResizeObserver` effect lists the `measure` callback in its dependencies, so every re-pack tears the observer down and re-observes every node, which fires a second measurement with corrected heights one frame late - and that late correction is the 21px jump. Fix by giving the observer a lifecycle independent of the `measure` identity (observe once, call the latest `measure` through a ref), so a re-pack produces exactly one placement pass.

Acceptance test for the fix: instrument the click, sample `requestAnimationFrame`, and confirm the first frame shows non-zero movement and that no single frame moves the card more than the spring's own step. Both conditions, not just the first.

**The reflow transition must actually be wired.** The transition is expressed as `{ layout: { duration, ease } }`, but the packed feed sets `layout={false}` and animates `x`/`y` directly, so that transition never applies and the wall silently falls back to Motion's default spring. It works only in the row-based feed. This means the reflow feel of the *default* layout was never actually chosen - the value in the config and the motion on screen are unrelated. Fix the wiring first, then pick the value deliberately, then re-measure. The same trap applies to the Masonry-to-Stack transition, which travels much further and will expose it more obviously.

## Do's and Don'ts

### Do:

- **Do** keep the skeleton theme-invariant: 16px corners, one type scale, one spacing rhythm, one motion contract. Only the light changes.
- **Do** let the note's identity colour drive the card's border, chip and glow, and stop there.
- **Do** hold the accent hue steady across themes and change only its lightness, so the toggle reads as dusk.
- **Do** scale a dedicated surface layer on hover and never the layer holding text.
- **Do** pair every motion affordance with a material change, so reduced motion still communicates state.
- **Do** give every control that can land on media its own backing.
- **Do** keep DOM order equal to reading order in the packed wall.
- **Do** hold metadata labels at 11px (`0.6875rem`) or larger.
- **Do** measure a new accent four ways - against its on-accent text (4.5:1) *and* against its canvas (3:1), in both themes.
- **Do** keep the pin above every other layer of the card, with its own filled backing, in both layouts and both themes.
- **Do** animate the Masonry-to-Stack switch, resolving both layouts through the same placement path so they can interpolate.
- **Do** fill the FAB with the accent; a shadow is depth, not a shape.

### Don't:

- **Don't** put neon, glow or any saturated identity colour behind or on running text. This is the system's single hardest rule.
- **Don't** let the accent appear anywhere but chrome - brand mark, active rail item, FAB, focus ring.
- **Don't** write a rule that depends on the accent and a note colour being different hues; they are told apart by placement.
- **Don't** use glow in the day theme or rely on drop shadow for depth in the night theme.
- **Don't** spend horizontal space on card chrome - it is the scarce axis on a phone.
- **Don't** introduce a second border weight or a dashed border to signal an incomplete chip; differ by fill.
- **Don't** ship a touch target under 44x44px.
- **Don't** let a hover-revealed control be the only way to reach an action, because on touch it does not exist.
- **Don't** add a webfont to cover Greek, Cyrillic, CJK or Arabic; fall back to the system face and make sure hierarchy survives without the display face.
- **Don't** let the wall overshoot or bounce when it re-packs.
- **Don't** brighten the day accent to fix its text contrast - it dissolves into the parchment canvas. Day is deep, night is bright, because the canvas is inverted.
- **Don't** add a third feed layout, or let Masonry and Stack grow separate card variants.
- **Don't** render Stack through a different code path than Masonry; a layout that renders differently cannot animate into one that doesn't.
