# FRONTEND_DOCTRINE.md

Status: active (updated 2026-12-06). Governing engineering and visual doctrine for `frontend/` in Bug Hunt CTF (Fall Back). Supersedes the retired obsidian/bone/volt token values in `docs/FRONTEND_DESIGN_DIRECTION.md` while preserving the core "Case File" structural discipline.

## 1. Visual Concept: Five-theme Case File

Fall Back remains a methodical technical investigation presented as a precise case file. The selected theme changes the colour atmosphere, while the visual grammar remains consistent across public, participant, reviewer and administrator surfaces.

The structural language remains:
- Ruled 1px dividers and clear surface boundaries.
- Exhibit numbers, evidence labels and compact status stamps.
- Tabular monospace for time, scores and technical receipts.
- Editorial display headings and restrained, readable body typography.
- Sharp corners capped at 3px.
- Generous spacing and clear separation between unrelated tasks.

Depth comes from background and surface steps plus borders. Do not add drop shadows, glow effects, frosted glass or gradient washes. No theme may introduce purple or violet hues.

The theme selector is one shared button that advances through this fixed sequence: Dark → Light → Dark Pink → Sunrise → Classic Dark → Dark. The initial preference is Dark Pink to preserve the current default for existing users. The preference is stored per browser origin and is applied by both independent SPA entries.

## 2. Authoritative Design Tokens and Theme Palettes

All colour values are defined in `frontend/src/styles/tokens.css`. Components must use semantic custom properties rather than hardcoded theme-specific values. The token names are the stable contract; changing the selected theme only changes the values behind them.

| Role | Semantic tokens |
| --- | --- |
| Canvas and surfaces | `--ink`, `--panel`, `--panel-2` |
| Text | `--paper`, `--muted`, `--placeholder` |
| Borders and focus | `--line`, `--line-strong`, `--signal`, `--signal-dim` |
| Actions | `--pink-deep`, `--pink-deep-hover`, `--button-primary-text` |
| Selection and soft emphasis | `--signal-soft`, `--signal-soft-strong` |
| Semantic states | `--ok`, `--warn`, `--danger`, `--info` |
| Overlays | `--overlay`, `--overlay-heavy` |
| Landing illustration | `--flag-shadow`, `--flag-cloth`, `--flag-highlight`, `--flag-weave-primary`, `--flag-weave-secondary`, `--flag-weave-detail`, `--flag-emblem` |

### Theme anchors

| Theme | Canvas | Main surface | Primary text | Secondary text | Accent |
| --- | --- | --- | --- | --- | --- |
| Dark | `#0C1115` | `#141C22` | `#EAF0F3` | `#A9BAC4` | `#8CCFE0` |
| Light | `#F5F9FA` | `#FFFFFF` | `#172A32` | `#405760` | `#236D80` |
| Dark Pink | `#151015` | `#21171D` | `#F8EDF2` | `#C3AAB6` | `#E978A0` |
| Sunrise | `#FFF7F2` | `#FFFDFC` | `#4F252A` | `#624247` | `#E06464` |
| Classic Dark | `#101713` | `#19231D` | `#EDF4EE` | `#B0C2B4` | `#A9D6B7` |

Sunrise retains the supplied five colour anchors: deep wine `#4F252A`, coral `#E06464`, warm orange `#F1745E`, warm cream `#EDD0AC` and soft blush `#FBC3B9`. Coral is used for decorative emphasis; the deeper `--signal` value is used for small text and focus states.

Light and Sunrise deliberately use darker secondary text (`#405760` and `#624247`) so secondary information remains readable on their light surfaces. These values still need to be checked against each actual component surface, not only the page canvas.

The `--purple` and `--purple-deep` names remain temporary compatibility aliases for existing consumers. Their values resolve to each theme's neutral information colour. No theme uses purple or violet.

All five palettes must be verified numerically against WCAG 2.2 AA text and non-text contrast requirements. Never use colour alone to communicate status. Every status keeps its textual label or an equivalent accessible name.

## 3. Typography & Copy Discipline

- **Display headings**: `Fraunces` (self-hosted `@fontsource/fraunces`), weights 400, 600, 700.
- **UI & body copy**: `Archivo` (self-hosted `@fontsource/archivo`), weights 400, 500, 600.
- **Code, telemetry, receipts, and chips**: `IBM Plex Mono` (self-hosted `@fontsource/ibm-plex-mono`), weights 400, 500, 600. Always apply `font-variant-numeric: tabular-nums` on timers, scores, and metric tables.
- **Banned typography**: Do not introduce `Inter`, `Geist`, `Space Grotesk`, or `Roboto`. Do not use em dashes (`U+2014`) in any UI copy or documentation.
- **Safe rendering**: Never render participant-supplied or challenge-supplied strings via `dangerouslySetInnerHTML`. Use plain text nodes or `PlainMarkdown`.

## 4. Flag Monument & Physics Motion Architecture

The landing hero flag (`FlagIllustration` in `frontend/src/pages/Landing.tsx`) is an interactive vector engineering standard rather than a static or keyframed clip-art graphic:

- **Cloth Physics Solver**: A `19 x 7` Verlet particle grid (`133` nodes) with horizontal, vertical, diagonal shear, and skip-one bending constraints solved over `7` relaxation iterations per `requestAnimationFrame` tick. Column `0` stays pinned along the hoist spine (`x = 110`).
- **Aerodynamic Forces**: Combines steady horizontal wind tension, subtle downward fabric weight, three non-harmonic traveling wave terms propagating from hoist (`u = 0`) to swallowtail tips (`u = 1`), and periodic gust envelopes. Pointer position does not influence the cloth.
- **Zero React Re-Renders**: All frame updates mutate SVG DOM `ref` attributes directly (`clothRef`, `clipClothRef`, `weaveRef`, `topTrimRef`, `bottomTrimRef`, `foldGroupRef`, `emblemRef`) without triggering React state reconciliation.
- **3D Fold Shading & Coupled Emblem**: Vertical surface-slope bands clipped to the live swallowtail boundary render theme-aware fold tones and accent crests via the `--flag-*` tokens. The center `</>` targeting shield translates, rotates, and horizontally foreshortens directly from the live mid-cloth nodes.
- **Reduced Motion Compliance**: Under `prefers-reduced-motion: reduce`, the solver runs `65` warm-up steps offline to settle into a realistic draped pose once and skips scheduling `requestAnimationFrame`.
- **Bidirectional Scroll Fade**: Public-route sections across Landing, Event Details, Rules, Privacy, Terms, and the site footer smoothly fade and settle in when scrolling into view from the bottom (`--scroll-vis`, `--scroll-shift`, `--scroll-scale`) and fade cleanly out when scrolling out toward the sticky top header (`useScrollReveal` in `frontend/src/lib/useScrollReveal.ts` mounted via `PublicLayout`), with `:focus-within` and `prefers-reduced-motion` overrides ensuring full accessibility.
- **Brand Continuity**: `FlagIcon` (`frontend/src/ui/icons.tsx`) and `frontend/public/favicon.svg` share the notched swallowtail silhouette, faceted diamond finial, mast base, and pinkish-black / violet / gold palette.

## 5. Forbidden Patterns (Anti-Slop Guardrails)

- No purple or violet hues, purple-gradient cards, radial background orbs, blurred neon shadows, drop shadows, or glossy pill capsules.
- No fake status tickers (`"LATENCY: 12ms"`), hallucinated score gauges, or decorative pulsing green dots on static labels.
- No third-party icon libraries (Lucide, FontAwesome, Heroicons) or emoji in UI chrome. Extend `frontend/src/ui/icons.tsx` using clean `24x24` `1.5px` square-cap stroke SVG primitives.
- No symmetrical three-card SaaS feature triads or cards nested inside bordered cards.
- No client-side secrets, ground-truth manifests (`organizer/`), or client-authoritative timers or scores.

## 6. Architecture & Backend Separation

- `frontend/` is a standalone React 19 + Vite 8 + TypeScript SPA using `@tanstack/react-query` and `react-router-dom`.
- In this runtime, `server.ts` and `server/*.ts` host the Express API (`/v1/*`, `/health`, `/readyz`), workspace WebSocket notifier (`/v1/workspaces/:id/notify`), and Vite middleware on port `3000`.
- Frontend code communicates strictly through `/v1/*` HTTP/WebSocket contracts (`frontend/src/lib/api.ts`, `frontend/src/lib/workspace-api.ts`) and never touches backend persistence, scoring logic, or restricted organizer files.

## 7. Verification Gates

Before shipping any frontend change, all three workspace checks must pass with zero errors:

1. `npm run build --workspace=frontend` (`tsc -b && vite build`)
2. `npm run lint --workspace=frontend` (`oxlint`)
3. `npm test --workspace=frontend` (`node --test`)
