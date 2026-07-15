# Starter Kit Racing

JavaScript/Three.js port of [Kenney's Starter Kit Racing](https://github.com/KenneyNL/Starter-Kit-Racing).

## Quick start

```bash
npm ci
npm run dev
```

Open `http://127.0.0.1:4173` — click the canvas to unlock audio, then use arrow keys to drive.

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run build` | Production build → `dist/standalone/` |
| `npm run preview` | Serve the production build locally |
| `npm run check` | Typecheck, lint, unit tests |
| `npm run validate` | Full integration gate — one build, then `:reuse` determinism + E2E + size |

## Project layout

| Path | Contents |
|------|----------|
| `js/` | Game code (ES modules) |
| `public/` | Models, audio, sprites |
| `tests/` | Vitest unit tests and Playwright E2E |
| `docs/ARCHITECTURE.md` | Module map and build pipeline |
| `docs/TESTING.md` | Validation commands and policy |
| `AGENTS.md` | Instructions for coding agents |

## Credits

- Game assets by [Kenney](https://kenney.nl/) (CC0)
- Physics: [crashcat](https://github.com/isaac-mason/crashcat)
