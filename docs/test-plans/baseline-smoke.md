# Baseline Smoke Test Plan (`v0.2.x+`)

**Owner**: `team_tester`  
**Suite**: `tests/e2e/smoke.spec.ts` + `tests/game.test.ts`

## Purpose

Verify baseline WebGL Citadel boot health, zero runtime JS/console errors, default Vietnamese monolingual HUD (`Thành Chính`, resource strip), and basic native `<dialog>` Settings interaction.

## Execution Commands

```bash
pnpm test
pnpm test:e2e
```

## Smoke Matrix

| ID       | Scenario                                | Expected Result                                                                                                                            |
| :------- | :-------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| `SMK-01` | Initial load at `/` (`1280×720`)        | WebGL `<canvas>` renders (`width > 300`, `height > 300`) with `0` console errors and `0` uncaught `pageerror` events.                      |
| `SMK-02` | TopResourceBar & default Vietnamese HUD | `#open-campaign-btn` and `.resource-strip` (`Thành`) are visible; default language is `vi`.                                                |
| `SMK-03` | Settings native `<dialog>` toggle       | `#open-settings-btn` opens Settings (`#settings-language-vi` and `#settings-graphics-high` pressed); `#settings-close-btn` closes cleanly. |
