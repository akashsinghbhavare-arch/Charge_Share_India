---
name: Electric Teal Cinematic
colors:
  surface: '#111416'
  surface-dim: '#111416'
  surface-bright: '#373a3c'
  surface-container-lowest: '#0b0f11'
  surface-container-low: '#191c1e'
  surface-container: '#1d2022'
  surface-container-high: '#272a2d'
  surface-container-highest: '#323537'
  on-surface: '#e1e2e5'
  on-surface-variant: '#bacac6'
  inverse-surface: '#e1e2e5'
  inverse-on-surface: '#2e3133'
  outline: '#849491'
  outline-variant: '#3b4a47'
  surface-tint: '#20decc'
  primary: '#47f3e1'
  on-primary: '#003732'
  primary-container: '#00d6c5'
  on-primary-container: '#005850'
  inverse-primary: '#006a61'
  secondary: '#f3bd71'
  on-secondary: '#452b00'
  secondary-container: '#694400'
  on-secondary-container: '#e7b268'
  tertiary: '#bbe3e1'
  on-tertiary: '#0d3635'
  tertiary-container: '#9fc7c5'
  on-tertiary-container: '#2e5453'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#52fae8'
  primary-fixed-dim: '#20decc'
  on-primary-fixed: '#00201d'
  on-primary-fixed-variant: '#005049'
  secondary-fixed: '#ffddb3'
  secondary-fixed-dim: '#f3bd71'
  on-secondary-fixed: '#291800'
  on-secondary-fixed-variant: '#624000'
  tertiary-fixed: '#c2eae8'
  tertiary-fixed-dim: '#a6cecc'
  on-tertiary-fixed: '#00201f'
  on-tertiary-fixed-variant: '#274d4c'
  background: '#111416'
  on-background: '#e1e2e5'
  surface-variant: '#323537'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: 0em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: 0em
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0.005em
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.04em
  label-md:
    fontFamily: Space Grotesk
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Space Grotesk
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.08em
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
  margin-tablet: 1.5rem
  margin-desktop: 2.5rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style

This design system establishes an infrastructural, high-precision, cinematic aesthetic tailored for an EV community energy marketplace bridging rural regions, towns, and metro hubs. The visual atmosphere takes direct cues from cutting-edge electric vehicle telematics, modern grid architecture, and night-time highway corridors. 

The emotional tone balances institutional reliability with high-tech optimism:
- **Atmospheric Depth:** Deep graphite and night-sky charcoal backdrops provide contrast that allows active charging statuses and energy flow metrics to emit focused visual energy.
- **Architectural Rigor:** Form follows utility. Layouts, metrics, and cards mirror automotive instrumentation—clear, structured, and legible at a glance under varied outdoor lighting conditions.
- **Dignified & Commercial:** Eliminates frivolous decorative artifacts, candy gradients, rounded novelty shapes, and emoji markers. All visual assets employ crisp vector lines, disciplined iconography, and deliberate contrast to serve cross-regional operators, residential hosts, and enterprise fleet drivers alike.

## Colors

The palette leverages an authoritative dark field pierced by an energetic luminescent teal, calibrated for actionable clarity across power networks.

### Role Allocation
- **Primary (`#00D6C5` - Electric Teal):** Reserved for live current indicators, interactive triggers, network availability statuses, fast-charge flags, and confirmation actions. Must never be diluted into pastel tints.
- **Secondary (`#D7A45B` - Medium Gold):** Applied selectively to premium tier hosts, commercial peak pricing alerts, billing reconciliations, and kilowatt-hour transaction summaries.
- **Tertiary (`#123A39` - Deep Teal):** Serves as an environmental container tint, subtle state fills, interactive hover fills, and badge foundations behind Electric Teal copy.
- **Neutral Canvas (`#080B0D`):** The primary canvas surface across mobile and desktop environments.
- **Elevated Canvas (`#172124`):** Secondary container surface for cards, map overlays, telemetry docks, and navigation panels.
- **Muted Grey (`#78878A`):** Structural borders, disabled states, grid divider lines, and unselected tab controls.
- **Secondary Text (`#A1AAA9`):** Subordinate metadata, technical specs, timestamps, and static labels.
- **Light Contrast Surface (`#F0F3F1`):** Applied exclusively for extreme daylight viewing modes, receipt printing views, or designated high-contrast operational vouchers.

Avoid gradient fills involving magentas, purples, or neon saturations outside the cyan-gold spectrum.

## Typography

The typographic architecture combines the technical precision of **Space Grotesk** for numerical output, metrics, display signage, and titles with the clean neutral legibility of **Inter** for descriptions, tabular data, and forms.

- **Metrics & Telemetry:** Output metrics (e.g., `22 kW`, `₹ 18.5/kWh`, `84%`) should always utilize Space Grotesk in medium or semibold weights with tabular figure lining enabled to prevent layout shifting during real-time data syncs.
- **Labels:** Uppercase tracking (`letterSpacing: 0.05em` to `0.08em`) is deployed for technical operational flags (e.g., `AC TYPE 2`, `OCCUPIED`, `GRID CONNECTED`).
- **Body Hierarchy:** Inter handles body text across standard screen variants, maintaining readability across differing mobile displays under direct sunlight in tier-2 and tier-3 outdoor charging stops.

## Layout & Spacing

A structured responsive grid balances data-dense dashboard panels with field-usable mobile screens.

- **Mobile Viewport (<768px):** 4-column fluid layout with `1rem` margins and `1rem` gutters. Interactive triggers prioritize thumb zones within the lower 40% of the screen.
- **Tablet Viewport (768px–1024px):** 8-column layout with `1.5rem` margins and `1rem` gutters. Map layouts split 50/50 with list indexes.
- **Desktop Viewport (>1024px):** 12-column layout capped at a maximum width of `1440px`. Features a dual-rail arrangement: fixed-width contextual station parameters on the left (4 columns) paired with deep data views or geo-spatial canvases on the right (8 columns).
- **Spatial Consistency:** Use `space-xs` and `space-sm` for internal component anatomy (e.g., icon-to-label gaps, badge padding), `space-md` for standard card interiors, and `space-lg` to `space-xl` between modular sections.

## Elevation & Depth

Depth is conveyed through layered dark architectural surfaces, disciplined low-contrast borders, and focused ambient bioluminescence, completely omitting generic drop shadows.

- **Surface Tiers:**
  - *Base Layer (`#080B0D`):* Global canvas underpinning all views.
  - *Mid Layer (`#172124`):* Default card containers, bottom sheets, navigation bars, and data blocks.
  - *Active Layer (`#123A39`):* Raised selection states, active charging slots, and hovered data rows.
- **Border Architecture:**
  - Components establish visual containment using a 1px crisp outline tinted with `#78878A` at 20% opacity (`rgba(120, 135, 138, 0.20)`).
  - Selected or operating states shift borders to Electric Teal (`#00D6C5`) at 60% to 100% opacity.
- **Cinematic Glow & Ambience:**
  - Reserved strictly for elements in dynamic operation (e.g., active energy dispatch or live charging).
  - Implemented as an ambient backlight: `0 0 24px rgba(0, 214, 197, 0.12)`, creating a controlled halo without blurring adjacent typography.

## Shapes

The design uses an intentional, structured shape profile (Soft / Level 1). Rounded corners remain tight and disciplined:
- Standard interactive elements, inputs, and chips use `0.25rem` (4px).
- Cards, panels, and modals use `0.5rem` (8px).
- Larger modal surfaces and elevated map sheets scale to a maximum of `0.75rem` (12px).

Pill buttons, capsule shapes, and exaggerated organic border radii are forbidden. Corners echo the clean, functional lines of industrial EV battery enclosures and digital dashboard monitors.

## Components

### Buttons
- **Primary:** Solid Electric Teal (`#00D6C5`) fill with Deep Charcoal (`#080B0D`) text in Space Grotesk Semibold. Rectangular format with a 4px corner radius. No pill forms.
- **Secondary:** Transparent fill with a 1px border of `#78878A` (40% opacity), transitioning to `#00D6C5` on hover. Text rendered in Secondary Text (`#A1AAA9`) or full white.
- **Destructive/Emergency Stop:** Dark base with 1px alert border and crimson technical accents; never decorative.
- **Sizing:** Touch targets are strictly maintained at a minimum height of 48px on mobile for field utility.

### Cards
- **Base Style:** Grounded on `#172124` with a 1px border of `rgba(120, 135, 138, 0.2)`. 8px corner radius.
- **Charging Station Card:** Displays connector types (e.g., CCS2, Type 2, 16A Socket), power capacity (kW) in bold Space Grotesk, distance, host community rating, and live availability badge.
- **Active State:** Highlights with a 1px border of `#00D6C5` and an internal soft linear gradient from `#123A39` (at 40%) to `#172124`.

### Chips & Badges
- **Status Indicators:** 4px radius, compact padding (4px vertical, 8px horizontal). Space Grotesk uppercase typography.
  - *Available:* `#123A39` container background with `#00D6C5` text and 1px border.
  - *Occupied/Reserved:* Deep slate background with Medium Gold (`#D7A45B`) text.
  - *Offline:* `#172124` background with `#78878A` text.
- **Filter Chips:** Rectangular, minimal 4px radius, selectable via toggle border state rather than rounded pill tags.

### Form Fields & Inputs
- **Text Inputs:** Background `#080B0D`, border 1px `#78878A` (30% opacity), corner radius 4px. Focus state shifts border to `#00D6C5` with no heavy outer glow ring.
- **Numeric & Pricing Inputs:** Set in Space Grotesk Tabular Figures with currency units (`₹`) locked as secondary prefixes.

### Selection Controls (Checkboxes & Radios)
- **Checkboxes:** 18x18px squares with 2px corner radius. Border `#78878A`. Checked state fills `#00D6C5` with `#080B0D` check icon.
- **Radio Buttons:** 18x18px circles with a centered 8px solid dot in `#00D6C5` when selected.

### Lists & Telemetry Feeds
- **Row Architecture:** Divided by 1px borders of `rgba(120, 135, 138, 0.12)`.
- **Session Rows:** Key-value pairing format displaying timestamp, energy consumed (kWh), duration (mins), and settlement total in Medium Gold (`#D7A45B`).

### Vector Iconography
- Rendered in a crisp, 1.5px stroke Lucide vector style. Icons remain strictly monochrome (Electric Teal, Secondary Text, or Medium Gold based on context) with zero multi-color or emoji glyphs.