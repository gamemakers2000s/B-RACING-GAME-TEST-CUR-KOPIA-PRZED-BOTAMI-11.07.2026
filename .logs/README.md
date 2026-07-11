# Logs directory

Evidence, validation reports, and screenshots produced during migration plans.

## Layout

| Path | Contents |
|------|----------|
| `.logs/01-baseline-and-build.md` | Plan 01 aggregate report |
| `.logs/02-agent-contract-and-quality.md` | Plan 02 aggregate report |
| `.logs/baseline/` | Upstream http-server validation artifacts |
| `.logs/dev/` | Vite dev server validation |
| `.logs/preview/` | Vite preview validation |
| `.logs/tool-versions.txt` | Pinned dev-tool versions |
| `.logs/architecture-decisions.md` | ADR-style notes |

## Usage for agents

Read the latest plan report and relevant subdirectory before changing build or validation behaviour. Do not delete historical screenshots without a plan that explicitly allows it.

## Adding new logs

Each plan should append or create `.logs/<plan-id>.md` with command outputs, tool versions, and any temporarily relaxed rules.
