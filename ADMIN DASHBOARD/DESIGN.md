---
name: Electric Teal Premium
colors:
  surface: '#071518'
  surface-dim: '#071518'
  surface-bright: '#2d3c3e'
  surface-container-lowest: '#031013'
  surface-container-low: '#101e20'
  surface-container: '#142224'
  surface-container-high: '#1e2c2f'
  surface-container-highest: '#29373a'
  on-surface: '#d6e5e8'
  on-surface-variant: '#bacac6'
  inverse-surface: '#d6e5e8'
  inverse-on-surface: '#253335'
  outline: '#849491'
  outline-variant: '#3b4a47'
  surface-tint: '#20decc'
  primary: '#47f3e1'
  on-primary: '#003732'
  primary-container: '#00d6c5'
  on-primary-container: '#005850'
  inverse-primary: '#006a61'
  secondary: '#a6cecc'
  on-secondary: '#0d3635'
  secondary-container: '#274d4c'
  on-secondary-container: '#95bdbb'
  tertiary: '#ffd49c'
  on-tertiary: '#452b00'
  tertiary-container: '#ebb66b'
  on-tertiary-container: '#6b4601'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#52fae8'
  primary-fixed-dim: '#20decc'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#005049'
  secondary-fixed: '#c2eae8'
  secondary-fixed-dim: '#a6cecc'
  on-secondary-fixed: '#00201f'
  on-secondary-fixed-variant: '#274d4c'
  tertiary-fixed: '#ffddb3'
  tertiary-fixed-dim: '#f3bd71'
  on-tertiary-fixed: '#291800'
  on-tertiary-fixed-variant: '#624000'
  background: '#071518'
  on-background: '#d6e5e8'
  surface-variant: '#29373a'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 26px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '500'
    lineHeight: 32px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 18px
  label-lg:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-md:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-sm:
    fontFamily: JetBrains Mono
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.06em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-desktop: 1.5rem
  margin: 1rem
  margin-desktop: 2rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system establishes a high-precision, dark luxury operational interface for nation-scale EV infrastructure management. It balances the technological vigor of high-voltage electrification with the restrained prestige of enterprise asset oversight. 

The aesthetic is functional modernism infused with subtle luminescence. It leverages an obsidian-level dark canvas accented by razor-sharp conduits of electric cyan-teal and strategic metallic gold instrumentation. Visual weight communicates real-time reliability, regulatory compliance, and mission-critical telemetry without neon distraction or consumer-grade embellishments. Typography and layout emphasize maximum data throughput, high-contrast metric verification, and calm authority across long operational shifts.

## Colors
The color hierarchy is engineered to control visual attention across dense analytical surfaces:

- **Surface Base (`#080B0D`):** The primary canvas background; an uncompromising, deep neutral obsidian that eliminates backlight fatigue.
- **Surface Elevation (`#172124`):** Secondary container dark; used for analytical cards, modular panels, utility sidebars, and nested telemetry clusters.
- **Deep Accent (`#123A39`):** Deep oceanic teal; reserved for subtle structural framing, inactive state fills, selected table row headers, and recessed tracks.
- **Primary Energy (`#00D6C5`):** Electric teal; represents live electrical flow, active sessions, verified operational status, system health, and primary interactive commands.
- **Operational Auxiliary (`#D7A45B`):** Medium gold; reserved for tariff tiers, revenue indicators, priority alerts, critical kilowatt thresholds, and commercial KPI highlights.
- **Subdued & Utility Grey (`#78878A`):** Low-contrast structural strokes, inactive legends, table dividers, and subtle icon strokes.
- **Secondary Readout (`#A1AAA9`):** Medium-contrast text for secondary metadata, units of measurement (kWh, V, A), timestamps, and column labels.
- **High-Contrast Text (`#F0F3F1`):** Primary informational text, numerical metrics, and direct data values ensuring WCAG AAA legibility against dark backdrops.

Avoid multi-hue gradients, particularly pinks and purples. Gradients are strictly monochromatic or subtle transitions between Deep Teal (`#123A39`) and Secondary Dark (`#172124`) for recessed backgrounds.

## Typography
Typography reflects an architectural, technical command structure:

- **Space Grotesk** anchors primary dashboards, section titles, and macro metrics, delivering an engineered, contemporary poise.
- **Hanken Grotesk** serves as the universal administrative workhorse for interface narration, status explanations, table rows, and forms.
- **JetBrains Mono** governs tabular numbers, timestamps, station IDs, hardware addresses, power statistics (kW, kWh), financial ledger amounts (₹), and status chips to ensure character alignment and scanning speed.

All numerical tables, telemetry logs, and financial reconciliations must employ monospace figures (`font-variant-numeric: tabular-nums`) to prevent horizontal jitter during real-time data streaming.

## Layout & Spacing
The layout system enforces a structured 12-column responsive fluid grid designed for dense information displays and spatial economy:

- **Desktop (≥ 1280px):** 12-column grid with a fixed collapsible 260px administrative navigation rail, `gutter-desktop` (24px), and `margin-desktop` (32px).
- **Tablet (768px - 1279px):** 8-column layout with compact rail navigation (72px icon dock), `gutter` (16px), and `margin` (20px). Non-critical auxiliary telemetry blocks stack beneath primary controls.
- **Mobile (< 768px):** 4-column layout with a persistent top administrative header and bottom utility sheet, using `gutter` (16px) and `margin` (16px). Data tables switch to stacked card-row mode with horizontal scroll on dedicated data segments.

Vertical density is tight: analytical widgets adhere to strict 8px incremental bounding boxes. Content sections should prioritize horizontal parity, pairing metrics side-by-side with proportional analytical charts to maintain zero-scroll administrative dashboards above 900px vertical viewport heights.

## Elevation & Depth
Depth is constructed through tonal layering and low-contrast perimeter lines rather than heavy drop shadows:

- **Level 0 (Canvas):** Base background `#080B0D`.
- **Level 1 (Structural Panels):** `#172124` paired with a single-pixel border of `rgba(120, 135, 138, 0.15)`. No drop shadows; cards appear carved into the hardware chassis.
- **Level 2 (Interactive Floating Overlays & Modals):** Background `#172124` with a defined highlight border `1px solid rgba(0, 214, 197, 0.25)` and a subtle ambient shadow: `0 12px 32px -4px rgba(0, 0, 0, 0.7)`.
- **Active State Illumination:** Selected elements or charging nodes in an operational state utilize a localized ambient emission: `box-shadow: 0 0 20px -4px rgba(0, 214, 197, 0.15)`.
- **Dividers & Outlines:** Low-contrast outlines are maintained at 1px using `#123A39` or muted grey at 15% opacity (`rgba(120, 135, 138, 0.15)`), preserving clean structural boundaries without visual noise.

## Shapes
A soft geometric radius configuration (`roundedness: 1`) reflects precision industrial hardware:

- **Standard Components (Buttons, Inputs, Badges):** 0.25rem (4px) border radius.
- **Panel Containers & Tables:** 0.5rem (8px) border radius (`rounded-lg`).
- **Telemetry Modals & Prominent Drawers:** 0.75rem (12px) border radius (`rounded-xl`).

No circular pill-shaped buttons or consumer-app curvature are permitted. Every element maintains an engineered, micro-beveled silhouette that mirrors high-end diagnostic hardware.

## Components

### Buttons
- **Primary:** Solid `#00D6C5` fill with `#080B0D` bold text. On hover, subtle luminance gain (`#33DFD1`) without scale transitions.
- **Secondary/Utility:** Transparent background, 1px border of `rgba(120, 135, 138, 0.4)`, `#F0F3F1` text. On hover, background shifts to `#123A39` with border updating to `#00D6C5`.
- **Destructive/Critical:** Background `#172124`, 1px border of `#D7A45B`, text `#D7A45B`. Hover shifts to solid gold fill with `#080B0D` text.

### Data Tables
- **Header:** `#080B0D` surface, 36px height, uppercase `label-sm` font in `#A1AAA9`, bottom border 1px solid `#123A39`.
- **Rows:** Zebra striping avoided. Default row background `#172124`; alternate or interactive hover row `#123A39` at 40% opacity. Borders 1px solid `rgba(120, 135, 138, 0.1)`. Cell padding `12px 16px`.
- **Alignment:** Numerical data (kWh, Duration, Current, Revenue) strictly right-aligned in `JetBrains Mono`. Station IDs and hardware states left-aligned.

### Status Badges & Chips
- **Structure:** 4px radius, padding `2px 8px`, `label-sm` monospaced text.
- **Available / Online:** Background `rgba(0, 214, 197, 0.1)`, text `#00D6C5`, border `1px solid rgba(0, 214, 197, 0.3)`. Prefixed with a 6px solid `#00D6C5` circle indicator.
- **In-Use / Dispensing:** Background `rgba(0, 214, 197, 0.2)`, text `#F0F3F1`, border `1px solid #00D6C5`.
- **Fault / Maintenance:** Background `rgba(215, 164, 91, 0.1)`, text `#D7A45B`, border `1px solid rgba(215, 164, 91, 0.3)`.
- **Offline / Disconnected:** Background `rgba(120, 135, 138, 0.1)`, text `#A1AAA9`, border `1px solid rgba(120, 135, 138, 0.2)`.

### Form Fields & Search Inputs
- **Base:** Background `#080B0D`, border 1px solid `rgba(120, 135, 138, 0.3)`, text `#F0F3F1`, 4px radius. 
- **Focus:** Border transitions to `#00D6C5` with a subtle glow `0 0 0 1px #00D6C5`.
- **Labels:** Set in `label-md`, uppercase, colored `#A1AAA9`.

### Administrative Metric Cards
- Background `#172124`, border 1px solid `rgba(120, 135, 138, 0.15)`. 
- Metric value rendered in `headline-lg` (`Space Grotesk`) in `#F0F3F1`.
- Associated delta metrics, hardware IDs, and localized timestamps rendered in `label-sm` (`JetBrains Mono`) with contextual color highlights (`#00D6C5` for positive efficiency, `#D7A45B` for throttling alerts).