# AGENTS.md — Tabletop P2P Hub Engineering & Visual QA Guide

## Architecture Overview
- **Deployment Target**: Static GitHub Pages (`github.io`) with zero build step and zero runtime npm dependencies.
- **Loading Strategy**: Single-page Hash Router (`#/`, `#/game/<id>`) in the root directory with native ES Module dynamic `import()` lazy-loading per game module (`src/games/<id>/index.js`).
- **Strict MVC Layering**:
  - **Model (`*Model.js`)**: Pure, deterministic ES modules with **zero DOM dependencies**. Owns state, rules validation, win/draw detection, serialization, and fog-of-war state projection (`getPublicStateFor(side)`).
  - **View (`*View.js`)**: Pure DOM/SVG rendering and user input delegation. Never mutates rules or state directly; emits intent objects to Controllers.
  - **Controller (`*Controller.js`)**: Mediates Model, View, UserProfile, Theme, and P2P Network Transports. Enforces turn ownership in multiplayer rooms and synchronizes actions/state.
- **Shared Identity & Theme**:
  - `UserProfileModel` persists guest identity (`id`, `nickname`, `avatar`) in `localStorage` across the portal and all games (no registration required).
  - `ThemeModel` persists `colorMode` (`auto` | `light` | `dark`) and `styleTheme` (`tactile` | `minimal`) across all views via `data-color-mode` and `data-style-theme` on `<html>`.

## Directory Structure
- `index.html`: App shell entry point.
- `assets/styles/`: `tokens.css` (theme variables), `main.css` (portal & room chrome), `boards.css` (unified tabletop board & piece styles for both Minimalist and Tactile themes).
- `src/core/`: `EventBus.js`, `UserProfileModel.js`, `ThemeModel.js`, `Router.js`, `BaseGameModel.js`, `GameSessionController.js`, `DisplayMode.js`, `prng.js`.
- `src/core/network/`: `Protocol.js`, `Transport.js`, `LocalTransport.js`, `BroadcastTransport.js`, `WebRTCManualTransport.js`, `PeerRoomTransport.js`.
- `src/portal/`: `PortalModel.js`, `PortalView.js`, `PortalController.js`.
- `src/ui/`: `RoomView.js`, `Toast.js`.
- `src/games/`: `registry.js` + isolated game folders (`xiangqi/`, `banqi/`, `junqi/`, `chess/`, `go/`).
- `tests/`: Native Node.js TDD test suite (`npm test` -> `node --test`).

## Software Engineering & TDD Rules
1. **TDD First**: Write unit tests in `tests/` before implementing or modifying any Model, Protocol, or Controller behavior. Run `npm test` and confirm 100% pass before finishing.
2. **Extensibility Contract**: Adding a new game requires ONLY:
   - Creating `src/games/<id>/<Name>Model.js` (extending `BaseGameModel`), `<Name>View.js`, and `index.js`.
   - Adding unit tests in `tests/games/<id>.test.js`.
   - Registering 1 metadata entry with `load: () => import('./<id>/index.js')` in `src/games/registry.js`.
3. **Deterministic Multiplayer**: Any randomness (shuffling, random formation) MUST use `createPRNG(seed)` from `src/core/prng.js` and include `seed` in serialized/reset payloads.
4. **Minimalism**: Keep dependencies at zero. Prefer native Web APIs (`RTCPeerConnection`, `BroadcastChannel`, `localStorage`, native ESM, CSS custom properties).

## Fullscreen Responsive Layout Rules
`RoomView` sets `body.is-game-fullscreen`, `data-fs-game`, `data-fs-orient` (`portrait` | `landscape`), `data-fs-tier` (`large` | `medium` | `compact` via `resolveFullscreenTier()` in `src/core/DisplayMode.js`), and CSS custom properties `--fs-stage-w` / `--fs-stage-h`. Every built-in or newly added game MUST follow these fullscreen rules in `assets/styles/boards.css`:
1. **Tiered Scaling (Never Shrink Desktop/Tablet to Phone Size)**: Scope compact mobile overrides (tiny cards/dice/wheel, negative-margin card overlap, hiding secondary trays) strictly to `[data-fs-tier="compact"]`. Never apply mobile-shrunk sizes or `display: none` unconditionally under `body.is-game-fullscreen`.
2. **Fullscreen Must Maximize Play Area (>= Normal Mode)**: Always override base table `max-width` caps (`max-width: none; width: min(1560px, 100%)`) in fullscreen, and scale boards, cards, dice, wheels, and piece typography proportionally with `--fs-stage-w` / `--fs-stage-h` (`min()` / `clamp()`) so desktop and tablet fullscreen are visibly larger than normal mode.
3. **Keep Key Game Info Visible on Spacious Screens**: On `large` and `medium` tiers, keep capture zones (e.g., `.hf-captures-grid`, `.jhd-captures-grid`), odds/bet baskets (`.rl-bet-odds`, `.rl-bet-basket`), and scorecard descriptions visible (e.g., docked in a side rail in landscape). Only hide/collapse them on `[data-fs-tier="compact"]` when viewport height is constrained.
4. **Match Board Aspect Ratio to Control Placement**: Square/tall boards (Chess, Go, Gomoku, Reversi, Chinese Checkers, rotated Banqi/Junqi) use a right control rail in landscape to maximize height; wide rectangular boards (natural Banqi 8×4, horizontal Junqi 12×5) stack compact top/bottom controls on desktop/tablet landscape so width isn't robbed.
5. **Scope Shared HUD Rules Carefully**: Never apply vertical-rail card rules (`width: 100%; flex: 0 0 auto`) to generic `.player-hud-strip .player-hud-card` selectors — scope them strictly to games with vertical HUD rails so horizontal HUD strips (e.g., Roulette, Liar's Dice) never overflow.
6. **Target Native 1:1 Crisp Fit (`fitScale` Unset)**: Size fullscreen layouts to fit naturally inside `--fs-stage-w` × `--fs-stage-h` without triggering `RoomView`'s `computeFitScale` fallback (`dataset.fitScale`). Keeping `transform` unset preserves crisp rendering and avoids trapping `position: fixed` modals/overlays inside a transformed containing block.

## Visual QA Checklist
Before releasing any UI or game board change, verify in a live browser (`npm run dev`):
- [ ] **Theme Matrix**: Check `light` + `dark` modes across both `minimal` (簡潔風) and `tactile` (擬物風) themes; verify WCAG AA text/piece contrast.
- [ ] **Consistent Visual Language**: Portal header, theme switcher, profile badge, game cards, room toolbar, and board frames share unified spacing, radii, and typography.
- [ ] **Portal Navigation**: Search input filters Chinese/English titles & tags in real time; category pills update counts and empty states gracefully.
- [ ] **Board Ergonomics**: Every clickable tile/piece shows clear hover/selected/legal-move indicators; last move is highlighted; no board overflow on desktop (`1280px`) or mobile (`390px`).
- [ ] **Fullscreen Matrix**: Verify fullscreen at desktop (`1280×800`, `data-fs-tier="large"`), mobile portrait (`390×844`, `compact`), and mobile landscape (`844×390`, `compact`); confirm desktop fullscreen visuals are strictly larger than normal mode, `dataset.fitScale` is unset, and no HUD/captures/overlays clip or overlap.
- [ ] **Shared Session & P2P UX**: Editing nickname updates the header and room player card immediately; Local, BroadcastChannel, WebRTC Manual Offer/Answer, and Quick Room UI states are clear with zero console errors.
