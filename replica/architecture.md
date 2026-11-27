# Architecture Blueprint — Armor Hero Remake (`d:\Gemini\game\armor-hero-remake`)

## 1. Tech Stack (Clean-Room Modern Web Game)
- **Runtime**: TypeScript 5.7 + Vite 6 + HTML5 Canvas 2D (`960×600` logical resolution, crisp DPR scaling, responsive full-viewport shell)
- **Audio**: Zero-dependency Web Audio API procedural synthesizer (`AudioEngine`)
- **Testing**: Vitest 2.1 deterministic simulation tests (no DOM required for core engine physics/combat/modes)
- **Persistence**: `localStorage` (`armor-hero-remake-save-v2`)

## 2. Module Dependency Graph
1. `src/types/game.ts` — Pure data contracts & state unions
2. `src/data/heroes.ts`, `src/data/enemies.ts`, `src/data/stages.ts` — Declarative game balance & roster/stage tables
3. `src/engine/input.ts`, `src/engine/audio.ts`, `src/engine/save.ts` — Input command buffer (1P + 2P Numpad/Compact), audio, persistence
4. `src/game/CombatSystem.ts`, `src/game/SealingSystem.ts`, `src/game/EnemyAI.ts` — Pure simulation subsystems (unit-testable)
5. `src/game/StageRenderer.ts`, `src/game/CharacterRenderer.ts` — 60FPS layered Canvas 2D rendering
6. `src/game/GameEngine.ts` — Master simulation loop & mode orchestrator (`campaign`, `coop`, `pk`)
7. `src/ui/HudOverlay.ts`, `src/ui/Screens.ts`, `src/main.ts` — ERP UI, original angled HUD, boot & event wiring

## 3. Hard Gameplay Invariants
- **Command Buffer**: 280ms sliding window per player to reliably detect `S+J` (烈焰镖 / 光盾冲击), `SD+J` / `SA+J` (风鹰轮), `W+J` (上挑浮空), and double-tap dash (`AA`/`DD`).
- **10-Segment Energy Economy**: `energy` ranges `0.0 .. 10.0` (displayed as 10 cyan parallelogram segments; starts at `5.0` matching `236.swf`).
- **Guard Bar & Knockdown Protection**: Top green bar (`0..100`) absorbs chip/block pressure; depleting triggers brief guard-break stun. Knocked-down enemies get `knockdownProtectTimer` immune to standard standing `J`, vulnerable only to `S+J` OTG sweeps or ultimates.
- **Emperor Time-Stop (`禅定印`)**: Sets `timeStopTimer` owned by caster; freezes opposing enemies & projectiles in Campaign/Co-op, and applies balanced slow/stasis (`1.8s`, 25% time scale) in PK 1v1.
