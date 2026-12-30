# Workdesk

Local-first full-stack productivity, project management, Markdown logbook, and portfolio workspace backed by SQLite (`node:sqlite`).

## Features

- **Today Workbench**: Priority task queue, quick-add bar, Pomodoro / Stopwatch focus timer that persists sessions directly to SQLite, and real workspace activity log.
- **Projects & Kanban Board**: Create, filter, and track projects with real computed task progress, switch between Kanban Board and List views, and toggle which projects appear on your portfolio.
- **Notes & Logbook**: Split Markdown editor with live preview, project linking, tagging, pinning, and `.md` export.
- **Portfolio Studio**: Edit your profile and skills, preview featured projects, and export a standalone, self-contained `portfolio.html` ready for static hosting.
- **Backup & Restore**: Full JSON export and transactional SQLite restore.
- **Themes & Accessibility**: Light and dark themes, collapsible navigation rail, mobile drawer sheet, and full keyboard support.

## Quick Start

```powershell
npm.cmd install
npm.cmd run build
npm.cmd start
```

Open `http://127.0.0.1:4173` in your browser.

For development with live reload (API on `4173`, Vite frontend on `5173`):

```powershell
npm.cmd run dev
```

## Verification Commands

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

## Local Database

Data is stored locally at `data/workdesk.db` (ignored by Git). Use the **Backup & Data** page inside the app to download or restore a JSON snapshot.
