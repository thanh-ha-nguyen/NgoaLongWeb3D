# Baseline Smoke Test Plan (`v0.2.x+`)

**Owner**: `team_tester`  
**Suite**: `tests/e2e/smoke.spec.ts` + `tests/game.test.ts`

## Purpose

Verify baseline WebGL Citadel boot health, zero runtime JS/console errors, graphics LOD preset switching (`high` / `medium` / `low`), monolingual Vietnamese and English HUD switching, native `<dialog>` Settings interaction, and persisted `localStorage` settings across reload.

## Execution Commands

```bash
pnpm test
pnpm test:e2e
```

## Smoke Matrix

| ID       | Scenario                                                  | Expected Result                                                                                                                                                                                             |
| :------- | :-------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SMK-01` | Initial load at `/` (`1280×720`)                          | WebGL `<canvas>` renders (`width > 300`, `height > 300`) with `0` console errors and `0` uncaught `pageerror` events.                                                                                       |
| `SMK-02` | Default Vietnamese monolingual HUD & Settings boot        | `.brand-title` (`Ngọa Long 3D`), `.resource-strip` (`Thành`), and `#open-campaign-btn` (`Phó Bản`) are visible; `#settings-language-vi` & `#settings-graphics-high` pressed.                                |
| `SMK-03` | Graphics LOD preset switching (`high` → `medium` → `low`) | `#settings-graphics-medium` and `#settings-graphics-low` toggle `aria-pressed="true"` while `<canvas>` remains healthy with `0` console/page errors.                                                        |
| `SMK-04` | Monolingual English locale switching & `<dialog>` close   | `#settings-language-en` switches `.brand-title` (`Ngoa Long 3D`), `.resource-strip` (`Keep`), and `#open-campaign-btn` (`Campaign`) with no mixed Vietnamese strings; `#settings-close-btn` closes cleanly. |
| `SMK-05` | Persisted `localStorage` state across reload              | `ngoalong-web3d-settings-v1` saves `language: "en"` and `graphics: "low"`, and `page.reload()` restores English HUD and `#settings-language-en` / `#settings-graphics-low` pressed with `0` errors.         |
