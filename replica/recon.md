# Replica Recon Map — 《铠甲勇士激斗传：炎龙登场》→ 新世代完整复刻版（含帝皇侠）

## 1. Scope & Sources
- **Target App**: 《铠甲勇士激斗传：炎龙登场》(Flash Web Game via Ruffle)
- **Target URL**: `https://rgm.games/game/236` (`236.swf`, SWF v10 AS3 Loader, native `660×460 @ 32fps`, displayed at `796×596` 4:3 viewport)
- **Clean-Room Remake Goal**: Faithful behavioral & UX remake in modern 60FPS HTML5 Canvas + TypeScript + Web Audio, preserving all 3 original modes (单人闯关 / 双人合作 / PK 1v1 对战), original ERP 6-slot character select & 10-segment cyan HUD, original Yanlong & Fengying movesets, plus deeply crafted ultimate hero **帝皇侠 (Emperor Hero)**.
- **Reference Evidence**:
  - Live browser reconnaissance of `https://rgm.games/game/236` (`replica/screens/original_stage1.png`)
  - SWF structural metadata inspection (`replica/analysis/swf_report.json`)

## 2. Screen Inventory

| ID | Screen | Route / Trigger | Purpose | Key Components | States Seen |
| :--- | :--- | :--- | :--- | :--- | :--- |
| S01 | Intro Cutscene | App boot | Space / light-shadow planet intro animation | Animated canvas backdrop, `--跳 过--` button (bottom-left) | playing, skipped |
| S02 | Title Screen | After S01 / Return from menus | Mode selection hub | `铠甲勇士 ARMORHERO 激斗传` keyart, gold menu (`- 开始游戏 -`, `- 双人模式 -`, `- P K模式 -`), controls & archive triggers | idle, hover, modal-open |
| S03 | ERP Character Select | Click mode on S02 | Pick hero(es) & stage/PK rules | Sci-fi cyan ERP frame, Yin-Yang emblem, equalizer bars, 6-slot roster (3 playable: 炎龙/风鹰/帝皇 + 3 locked: 地虎/黑犀/雪獒), live moveset card, `返回开始界面` button | 1P select, 2P P1/P2 sequential select, PK P1 vs CPU/P2 + arena select |
| S04 | Battle Stage (Campaign / 2P Co-op) | Confirm hero on S03 | 2.5D side-scrolling beat-'em-up combat | Angled silver-cyan HUD (portrait + green guard bar + yellow/orange HP bar + 10-segment cyan energy bar + awakening meter), `关卡X` badge (bottom-left), utility icons (bottom-right), `GO ➔` wave arrow, boss HP bar & Sealing QTE overlay | intro-henshin, active-wave, wave-clear, boss-warning, sealing-qte, paused, victory, game-over |
| S05 | PK 1v1 Arena | Confirm PK matchup on S03 | Best-of-3 competitive 1v1 fighting | Dual mirrored angled HUDs (1P left, 2P/CPU right), round timer, round-win pips, `ROUND X / FIGHT! / K.O.` banners | round-intro, fighting, ko-slowmo, match-victory |
| S06 | Pause / Moveset / Controls Modal | `Esc` or HUD button | Inspect active hero moveset, toggle 2P key layout, toggle audio | Moveset table, 2P Numpad vs Compact keyboard toggle, resume/restart/exit buttons | open, closed |

## 3. Core User Flows
- **F01 Single-Player Campaign**: `S01 Intro (--跳 过--)` → `S02 (- 开始游戏 -)` → `S03 Pick 炎龙/风鹰/帝皇` → `S04 Stage 1 (森林钢架铁桥) ... Stage 8 (终焉黑域祭坛)` → Boss Sealing QTE → Victory / Archive unlock.
- **F02 Local 2-Player Co-op**: `S02 (- 双人模式 -)` → `S03 P1 picks hero, P2 picks hero` → `S04 Dual-HUD co-op campaign` (independent 1P/2P movement, combo synergy, shared wave clear & partner rescue/revive).
- **F03 PK 1v1 Mode**: `S02 (- P K模式 -)` → `S03 Pick P1 hero, P2/CPU hero & arena` → `S05 Best-of-3 Arena Match` → Rematch or Character Select.

## 4. Inferred Data Model (Behavioral)
- **HeroProfile**: `id`, `name`, `element`, `tagline`, `unlocked`, `stats (hp, guard, speed, power, jump, maxJumps)`, `moves (combo[4], airAttack, dashAttack, commandSkills: S+J / SD+J / W+J, specials: U / I / O, awakening: H)`, `palette`, `portraitUrl`.
- **FighterEntity**: `x, y, z, vx, vy, vz, facing`, `hp, maxHp, displayHp`, `guard, maxGuard, guardBrokenTimer`, `energy (0..10), awakening (0..100)`, `state (idle|walk|dash|jump|attack|skill|guard|dodge|hurt|launched|knockdown|wakeup|henshin|ultimate|dead)`, `invulnTimer, hitstopTimer, knockdownProtectTimer`, `comboCount, comboTimer`, `transformed (Ultimate Emperor form)`.
- **StageConfig**: `id (1..8)`, `name`, `theme`, `width`, `zMin..zMax`, `waves[]`, `crates[]`, `bossId`, `bgmTheme`.
- **SaveState**: `highScore`, `clearedStages[]`, `sealedBosses[]`, `pkWins`, `p2KeyScheme ('numpad' | 'compact')`, `muted`.
