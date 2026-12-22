# CLAUDE.md

Stream Deck plugin for NestrisLTM (`../nestris-ltm`): hearts per station, OBS
scene keys with player names, next round, slot reset, round mode. TypeScript, `@elgato/streamdeck` 1.x, Node 20 (the Stream
Deck software's own). User guide: README.md (German).

## Commands

```powershell
pnpm install
pnpm typecheck
pnpm test        # builds, then unit tests + the built plugin against a fake deck and a fake LTM
pnpm validate    # Elgato's manifest check
pnpm run pack    # dist/*.streamDeckPlugin
pnpm exec streamdeck link at.retroverse.nestrisltm.sdPlugin   # run from this folder
pnpm watch       # rebuild + restart in the Stream Deck software
uv run --with pillow tools/icons.py                           # redraw the icons
```

`pnpm run pack` writes `dist/*.streamDeckPlugin` (plain `pnpm pack` is pnpm's
own command and makes an npm tarball).

## Structure

- `src/ltm/`: `client.ts` (HTTP, problems as short key texts), `store.ts` (one
  poll per second for all keys), `targets.ts` (stations; round keys store `<scene>#<slot>`).
- `src/obs/`: WebSocket server built into OBS on the same PC. Port and password
  come from OBS' own settings file (`NESTRIS_OBS_WEBSOCKET_CONFIG` overrides it
  in tests). Always import `obs-websocket-js/json`: the plain import is msgpack
  in Node. Its calls never time out by themselves, hence `answered()`.
  `../obs-nestrisltm` is a separate thing and not needed here.
- `src/render/`: pure functions state -> 144 x 144 SVG. The Stream Deck draws
  with Qt SVG: plain shapes only, no `textLength`, filters or CSS.
- `src/press.ts`: short/long press, "Sicher?".
- `src/actions/deck-key.ts`: common part of all keys; `ltm-key.ts` and `obs-keys.ts`
  build on it, one small class per action.
- `test/deck.ts`: plays the Stream Deck software over its WebSocket protocol; `test/obs.ts` plays OBS.

## Conventions

- Code comments in English, everything the user sees in German.
- Commit messages never mention Claude (no Co-Authored-By trailer).
- Log level stays INFO: DEBUG/TRACE would write the API token to the log.
- The contract is `/api/control/*` in `../nestris-ltm/src/nestris_ltm/api/routes_lives.py`
  (token scope `control`). Keep `src/ltm/types.ts` in step.
- `SingletonAction` UUIDs in code and `manifest.json` must match; the version is
  in `package.json` and `manifest.json` (four parts there).
