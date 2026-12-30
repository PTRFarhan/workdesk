# Workdesk Design Direction

> Reading this as: Local productivity workbench and engineering portfolio studio for solo builders and engineers, in a warm editorial-workshop style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Identity & Character
- **Product**: Workdesk (local-first project, task, note, focus timer, and portfolio workspace).
- **Mood**: Tactile drafting desk, crisp editorial hierarchy, zero marketing fluff.
- **Dials**:
  - **ENERGY 2 (Balanced)**: Clear focal points and confident typographic hierarchy without loud animations or neon decoration.
  - **RHYTHM 2 (Consistent with intentional breaks)**: Structured workspace shell with distinct view compositions (focus workbench, project board, split markdown logbook, editorial portfolio).
  - **MOTION 1 (Calm)**: Subtle hover, focus, and drawer transitions only (`<= 160ms`, disabled under `prefers-reduced-motion: reduce`). No loops or pulsing dots.

## Color Palette (2 core neutrals + 1 accent, WCAG AA verified)
- **Light Mode (Default)**:
  - Canvas: `#F6F4EF` (warm paper)
  - Surface: `#FFFFFF` (elevated card/sheet)
  - Surface Muted: `#ECE8DF` (subtle recessed panels)
  - Border: `#D9D3C7`
  - Ink Primary: `#181A1C` (contrast > 15:1 on `#F6F4EF`)
  - Ink Secondary: `#52565E` (contrast > 6.5:1 on `#F6F4EF`)
  - Accent (Terracotta Copper): `#B84A24` (contrast > 4.7:1 with `#FFFFFF` text)
  - Accent Subtle: `#F7E8E1`
- **Dark Mode**:
  - Canvas: `#121416` (deep graphite)
  - Surface: `#1A1D21`
  - Surface Muted: `#22262B`
  - Border: `#31363E`
  - Ink Primary: `#F1EEE8` (contrast > 14:1 on `#121416`)
  - Ink Secondary: `#A8ADB6` (contrast > 7.5:1 on `#121416`)
  - Accent (Warm Copper): `#E0734A` (with `#121416` ink on solid accent buttons: contrast > 6.2:1)
  - Accent Subtle: `#2F201A`
- **Semantic Status Colors** (used strictly for real task/project states):
  - Success / Done: `#226D47` (light) / `#52B788` (dark)
  - Warning / Review: `#9A610C` (light) / `#E3A84F` (dark)
  - Danger / Overdue: `#B52A2A` (light) / `#E86868` (dark)

## Typography
- **UI & Headings**: `Plus Jakarta Sans`, system-ui fallback — chosen for clean geometric legibility and warm editorial character in headings without defaulting to Inter/Geist.
- **Data / Timers / Slugs**: `IBM Plex Mono`, monospace — strictly for numeric timer readouts, dates, and code snippets.

## Radii, Elevation & Borders
- **Radii**: `6px` for buttons/inputs/tags, `10px` for panels/cards, `14px` for modals/drawers. Never pill-everything.
- **Shadows**: Flat 1px borders by default; subtle shadow strictly on floating modals, drawers, and active toast notifications.
- **Icons**: Minimal custom inline SVG icons (1.5px stroke, geometric) only where they clarify navigation or actions; zero decorative emojis.

## Key Design Decisions (R-31)
- **Why warm paper + copper accent?**: Separates a daily local workbench from generic dark-purple SaaS templates and reduces eye strain during long writing/planning sessions.
- **Why collapsible sidebar + mobile sheet?**: Keeps navigation reachable across desktop and mobile without wasting horizontal space on Kanban boards or split Markdown notes.
- **Why no invented stat cards?**: Every number shown (open tasks, logged minutes, project progress) is computed live from SQLite rows; empty states explain why and offer the direct creation action.
