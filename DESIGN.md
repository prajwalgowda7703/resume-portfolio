---
name: Prajwal Gowda portfolio
description: Five sheets of glass and one line of light. Each sheet is a project.
colors:
  paper: "oklch(97.4% 0.003 275)"
  ink: "oklch(21% 0.014 275)"
  ink-2: "oklch(42% 0.016 275)"
  line: "oklch(87% 0.008 275)"
  amber: "oklch(50% 0.11 68)"
  blue: "oklch(50% 0.16 255)"
  coral: "oklch(53% 0.17 24)"
  teal: "oklch(47% 0.09 172)"
  violet: "oklch(51% 0.18 292)"
typography:
  hero:
    fontFamily: "Wix Madefor Display, system-ui, sans-serif"
    fontSize: "7rem"
    fontWeight: 600
    lineHeight: "7rem"
    letterSpacing: "-0.045em"
  head:
    fontFamily: "Wix Madefor Display, system-ui, sans-serif"
    fontSize: "4rem"
    fontWeight: 600
    lineHeight: "4.5rem"
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Wix Madefor Display, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: "2rem"
  lead:
    fontFamily: "Wix Madefor Text, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: "2rem"
  body:
    fontFamily: "Wix Madefor Text, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  note:
    fontFamily: "Wix Madefor Text, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: "1.5rem"
rounded:
  control: "1.5rem"
  sheet: "2rem"
spacing:
  half: "0.25rem"
  s1: "0.5rem"
  s2: "1rem"
  s3: "1.5rem"
  s4: "2rem"
  s6: "3rem"
  s8: "4rem"
  s12: "6rem"
  s16: "8rem"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.control}"
    padding: "0.5rem 1.5rem"
---

# Design System: Prajwal Gowda portfolio

## Overview

**Creative North Star: "One signal, five sheets of glass"**

Prajwal's work makes unclear things readable: a blocked signal, a blurred scan, a 237-page PDF. The site shows that as light passing through glass. One line crosses the screen and passes through five sheets, one for each project, and takes on the color of each.

The page is calm so that the glass can be rich. It should feel like a product page for something precisely made.

**Key characteristics:**
- The glass is the picture. Text stays plain, large and left alone
- One main thing on each screen
- Color comes from light in the glass, and never from painted panels
- Every project shows a real example and names where it came from
- Interaction explains the project. There are no scores to beat

## Colors

Neutral ground in light and dark. Each project has one tint:

| Project | Tint |
|---|---|
| Research Paper Assistant | Amber |
| RaoDeblur | Blue |
| MedSAM study | Coral |
| mmWave estimation | Teal |
| Image captions | Violet |

A tint colors its sheet, the light in the room, its key figure and its controls. The main button is always ink. Text tints are darker in light mode and lighter in dark mode, to keep contrast above 4.5:1.

## Typography

**Wix Madefor Display** for headings and figures, **Wix Madefor Text** for reading. They are one family drawn for two sizes.

Six steps, each with a line height on the grid. The steps change at 48rem and 80rem, never in between:

| Step | Phone | Tablet | Desktop |
|---|---|---|---|
| Hero | 56/56 | 96/96 | 112/112 |
| Head | 40/48 | 56/64 | 64/72 |
| Title | 24/32 | 24/32 | 24/32 |
| Lead | 20/32 | 24/32 | 24/32 |
| Body | 16/24 | 16/24 | 16/24 |
| Note | 14/24 | 14/24 | 14/24 |

Key figures use 48/56, and 32/40 on phones, where project titles are 32/40 too.

## Layout

Everything sits on an 8-pixel grid, with 4 for the smallest gaps. The content is at most 80rem wide. Project text sits on the left and its glass on the right. On phones, the glass is above and the text below. `npm test` checks the grid and the type scale on every element.

## Elevation & Depth

Three layers: the room with its light, the sheets of glass, then the page. Interface glass is used only for things that float: navigation, controls, the case study and the menu. It has a clear body, a lit top edge, a fine rim and a soft shadow.

## Shapes

Controls are fully rounded. The case study has a 2rem radius, and canvases have 1.5rem.

## Components

- **Glass stage:** `src/stage.js`, drawn with plain WebGL and no library. The sheets size themselves to the space under the opening text.
- **Segmented control and slider:** the two controls every project uses.
- **Case study:** slides in beside its own sheet of glass. Each has an address, such as `?project=raodeblur`.
- **Example line:** under every project's introduction. It names the document, scan, link or photo, and links to it when it is public.
- **Real pictures:** each sheet carries a simple etching in the opening, and the real example once its project is in front. Pictures are in `src/examples`, cut into equal tiles:

| File | What it shows | Source |
|---|---|---|
| `papers.webp` | Pages 27, 34, 96 and the title page, with the quoted words marked | D. I. Adelani's thesis, CC BY 4.0 |
| `brain.webp` | One slice: blurred, restored, original | BrainWeb, results from `t8_updated_colab.ipynb` |
| `organs.webp` | Five spleen slices, then five hippocampus slices, with both outlines | Medical Segmentation Decathlon, CC BY-SA 4.0, results from `Copy_of_medsam.ipynb` |
| `bird.webp` | The photo the caption app described | The app's own screenshot |
- **Menu:** Ctrl K or ⌘ K. It has no animation, because people use it to move fast.

## Motion

- Scrolling moves the glass. Pulses travel along the line.
- Interface motion takes 160 to 240ms with `cubic-bezier(0.23, 1, 0.32, 1)`. The case study takes 400ms.
- Drawing stops when nothing moves, when the page covers it, and in hidden tabs.
- With reduced motion turned on, nothing moves by itself.
- Sound is off until someone turns it on in the menu.

## Do's and Don'ts

### Do:
- **Do** keep scrolling at 60 frames a second. `npm test` fails below 55.
- **Do** use real results, name their source, and say when something is simulated or a test is small.
- **Do** give a new project its own tint and its own etching on the glass.

### Don't:
- **Don't** use photos of Prajwal.
- **Don't** use a made-up drawing where a real result exists.
- **Don't** put glass on glass, or use it behind long text in the page.
- **Don't** add font sizes or spacing outside the scales.
- **Don't** add an animation library. The browser already does everything here.

## Scrolling on phones and tablets

Below 64rem, and on any upright screen, nothing is pinned. Each project is as tall as its content, at least one screen, and its sheet of glass moves exactly with its text, so every swipe moves the page. Pinning the text there made the page feel stuck. On a phone held sideways, the text scrolls beside the glass. On wide screens from 64rem up, each project rests for a fifth of a screen, about two wheel clicks or half a swipe. A full screen of rest felt stuck there too.
