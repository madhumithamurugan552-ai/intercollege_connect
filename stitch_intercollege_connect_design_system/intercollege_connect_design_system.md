---
name: "InterCollege Connect - Design System"
description: "A futuristic dark-mode glassmorphic EdTech SaaS design system built around deep navy canvases, electric blue-to-cyan gradients, and crisp Lucide iconography."
---

## Overview

InterCollege Connect is an international, next-generation EdTech SaaS platform built to connect university students, campuses, and career placement opportunities. The interface feels like a high-craft global software product: professional, clean, and student-friendly.

The visual language blends **Minimalist White Surfaces** with **Warm Peach-Pink Accents**. Crisp white canvases host clean bordered cards with generous whitespace, subtle peach-pink icon containers, and high-contrast charcoal typography.

## Colors

The palette anchors on a pure white canvas (`#FFFFFF`) paired with a minimal peach-pink accent (`#A84240` for accessible primary CTAs and text links, `#FFE8E5` for soft icon tints) and deep charcoal ink (`#1B1B20`) for effortless readability.

- **White Canvas & Warm Surface:** Pure white (`#FFFFFF`) background with ultra-light warm peach-tinted containers (`#FFF5F4`) for subtle icon badges.
- **Minimal Peach-Pink Accent:** Muted rose-peach (`#A84240`) used sparingly for primary pill buttons, key headline emphasis, and interactive borders.
- **Ink & Neutral Borders:** Deep charcoal primary text (`#1B1B20`), slate secondary copy (`#5F5E64`), and crisp neutral borders (`#E4E1E8`).

```yaml
colors:
  background-abyss: "#FFFFFF"
  background-horizon: "#FFF9F8"
  electric-blue: "#A84240"
  on-electric-blue: "#FFFFFF"
  cyber-cyan: "#C87C79"
  on-cyber-cyan: "#390A0B"
  neon-purple: "#8D4C49"
  on-neon-purple: "#FFFFFF"
  primary: "#A84240"
  on-primary: "#FFFFFF"
  secondary: "#AA6461"
  on-secondary: "#070707"
  tertiary: "#785654"
  on-tertiary: "#FFFFFF"
  surface: "#FFFFFF"
  on-surface: "#1B1B20"
  surface-container: "#FFF5F4"
  on-surface-variant: "#5F5E64"
  outline: "#E4E1E8"
  outline-variant: "#F0ECEB"
  success: "#16A34A"
  on-success: "#272727"
  warning: "#D97706"
  on-warning: "#2A2A2A"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

A modern geometric-meets-humanist pairing keeps large headings authoritative while ensuring dense academic, placement, and profile metadata remains effortless to scan. **Plus Jakarta Sans** drives display and headline levels with tight tracking and bold weights. **Instrument Sans** handles body copy, navigation, and form controls, while **Spline Sans Mono** formats metrics, cohort codes, and timestamps.

Icons: Lucide

```yaml
typography:
  display-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 48px
    fontWeight: 700
    lineHeight: 56px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  headline-lg-mobile:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  title-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Desktop web layouts use a **12-column responsive grid** centered within a `1280px` max-width container with generous `24px` gutters and `32px` page margins. A consistent sticky top navbar (`72px` height) anchors every view with the InterCollege Connect logo, primary links (`Home`, `Explore`, `Placements`, `Upload`, `Profile`), a search icon trigger, and the student profile avatar.

Spacing follows an **8px base unit** (with a `4px` half-step for tight icon-to-label gaps). On tablet (`<1024px`) the grid collapses to 8 columns, and on mobile (`<640px`) to 4 columns with `16px` gutters and a compact navigation drawer.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
```

## Elevation & Depth

Depth is achieved through **translucent glassmorphism and luminous edge highlights** rather than heavy drop shadows:

- **Background Atmosphere:** Full-bleed `#0A0E1A` to `#0B1230` gradient layered with subtle low-opacity ambient glow blobs (Electric Blue and Neon Purple) and a faint geometric particle-network pattern (`opacity: 0.08–0.12`).
- **Glassmorphic Cards:** Translucent dark fill (`rgba(23, 27, 40, 0.65)`), `16px` backdrop blur, and a `1px` thin gradient border (`linear-gradient(135deg, rgba(34,211,238,0.28), rgba(124,58,237,0.16))`).
- **Hover Glow:** Interactive cards and primary pill buttons emit a soft blue ambient glow on hover (`0 0 28px rgba(30, 107, 255, 0.25)`) and brighten their border contrast.

## Shapes

Cards, modals, and glass containers use **16px (`rounded-lg`)** corners to feel modern and approachable. Primary and secondary action buttons use **full pill (`rounded-full`)** geometry to contrast cleanly against structured rectangular cards, while badges and input fields use **12px (`rounded-md`)** or **pill** radii.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp, responsive, and restrained—never distracting from study or placement workflows. Hover glows and button gradient shifts settle in `150ms` using an ease-out curve, while modals and glass drawers enter with a smooth `250ms` deceleration. All animations respect `prefers-reduced-motion` and animate only `transform`, `opacity`, and `box-shadow`.

```yaml
motion:
  hover-glow:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 250ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Professional, energetic, and student-friendly—clear and encouraging without slang or overly rigid corporate jargon.
- **Capitalisation:** Sentence case for headings, labels, and body copy; Title Case for top-level navigation items (`Home`, `Explore`, `Placements`, `Upload`, `Profile`).
- **Button and action labels:** Concise verb-first phrases naming the outcome (e.g., `"Explore Placements"`, `"Upload Project"`, `"Connect Campus"`).
- **Empty & error states:** Always pair an empty or error message with a constructive next step and a clear primary action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
