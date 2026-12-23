# Issue Media References (`issue-media`)

Isolated orphan branch hosting extracted reference PNG/JPG images embedded directly in GitHub issues for **NgoaLongWeb3D** so `main` and `release-media` stay clean and issue images never hotlink external CDN endpoints.

## Layout

- `v0.5.0/layout/full-citadel-layout.png` — Canonical developed 2D Citadel layout screenshot (20 buildings)
- `v0.5.0/buildings/<slug>.png` — 20 official extracted building sprites (including snow-free `main-hall.png` and standalone `market.png`)
- `v0.5.0/background/` — 6 extracted map tiles, stitched `3141×1504` composite, and Concept B 4-sided wall visual mockup

## Source Attribution & Provenance

All extracted 2D building sprites and map tiles originate from **Ngọa Long VNG** (`https://idngoalong.zing.vn/`, VNGGames). Files on `issue-media` are mirrored strictly for 3D art reference; original 2D art remains © Ngọa Long VNG.

### Building Sprites (`v0.5.0/buildings/`)

| File | In-Game Name (`vi` / `en`) | Issue | Original Ngọa Long VNG CDN Source |
| :--- | :--- | :-: | :--- |
| `v0.5.0/buildings/main-hall.png` | `Thành Chính` / Main Keep | #56 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/fc/fc687b4d-b240-4398-ad2c-5a7d13a6c405.0b889.png` |
| `v0.5.0/buildings/armory.png` | `Cửa Hiệu` / Armory & Shop | #58 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/b8/b83ca031-8796-4210-8b25-c2ad2c44a08d.4e1d4.png` |
| `v0.5.0/buildings/tavern.png` | `Tửu Quán` / Tavern | #59 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/7c/7c1766c8-04e9-4497-a6cf-2383fc9227d6.2abe9.png` |
| `v0.5.0/buildings/market.png` | `Chợ` / Market | #60 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/5d/5daee66a-3f1e-4a0e-ab98-3e7b1b7d88c7.31f14.png` |
| `v0.5.0/buildings/strategy-hall.png` | `Phủ Sách Lược` / Strategy Hall | #61 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/fd/fd5d9a77-ee7a-4e1a-8d26-4d70abde668e.99357.png` |
| `v0.5.0/buildings/barracks.png` | `Doanh Trại` / Barracks | #62 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/f5/f50e6e73-10b5-4aaf-a7ef-3cbc983d3b9a.8af7f.png` |
| `v0.5.0/buildings/training-ground.png` | `Thao Trường` / Training Ground | #63 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/2f/2f478302-9b30-465f-83c6-f72e1ca1701f.41ba6.png` |
| `v0.5.0/buildings/finance-office.png` | `Tài Vụ` / Finance Office | #64 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/57/579778ba-9f10-48f8-a4a0-482e8165d6e7.dd991.png` |
| `v0.5.0/buildings/military-hall.png` | `Quân Sự Phủ` / Military Affairs Hall | #65 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/06/0658b20b-3757-41c6-980e-b1bc7b30fdb2.b3075.png` |
| `v0.5.0/buildings/trial-tower.png` | `Tháp Thí Luyện` / Trial Tower | #66 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/34/34a5dfc1-e314-4c25-b47a-c7927a4aa48e.8006f.png` |
| `v0.5.0/buildings/general-statue.png` | `Tướng Đài` / General's Dais | #67 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/99/9973dcea-f29b-4f8b-8b18-a73d09b52e44.e1ac9.png` |
| `v0.5.0/buildings/arena.png` | `Đấu Trường` / Arena | #68 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/16/167e63d4-9959-466e-bfdc-bf62269b1322.6e4fc.png` |
| `v0.5.0/buildings/residences.png` | `Cư Dân` / Civilian Residence | #69 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/d7/d783bdb0-05f9-4031-a6ea-f601d9549a19.68f67.png` |
| `v0.5.0/buildings/treasury.png` | `Tiền Trang` / Treasury | #70 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/2d/2d896044-0a02-4335-ac6c-86ab514c6c7f.fbb00.png` |
| `v0.5.0/buildings/workshop.png` | `Xưởng` / Artisan Workshop | #71 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/c4/c4de8855-8c75-41e6-be06-af8fd92cc8f2.f1be7.png` |
| `v0.5.0/buildings/trading-hall.png` | `Thương Xá` / Trading Hall | #72 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/15/15453284-4e7b-47e2-a40d-b68c7b3b9443.587d1.png` |
| `v0.5.0/buildings/harbor.png` | `Hải Cảng` / Maritime Harbor | #73 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/64/64bc5b1f-b08e-4c3c-8e89-eab8c36e7179.c71b3.png` |
| `v0.5.0/buildings/farmland.png` | `Ruộng` / Farmland & Watermill | #74 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/7e/7ec76aca-f1a2-48bb-b8a8-89f181d2881c.17781.png` |
| `v0.5.0/buildings/hunting-forest.png` | `Rừng Săn Bắn` / Hunting Forest | #75 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/fe/fe019979-7eb5-4b7c-8226-5c2de7844b27.f9f07.png` |
| `v0.5.0/buildings/manor.png` | `Dinh Phủ` / Scenic Manor | #76 | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/79/79191309-7d46-43f2-ba62-eb8c87443213.4e8ef.png` |

### Background Map Tiles & Composites (`v0.5.0/background/`, #57)

| File | Description | Original Ngọa Long VNG CDN Source |
| :--- | :--- | :--- |
| `v0.5.0/background/tile-01-nw-river.png` | Top-Left: NW River & Cliffs (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/a5/a5a7c0ac-7ca4-400c-9e1e-2b7b762fb636.4de0f.png` |
| `v0.5.0/background/tile-02-upper-terrace-center.png` | Top-Center: Upper Imperial Terrace & `Đỉnh Đồng` (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/05/05d79f83-a5a4-470c-bb5f-acb605bd9d58.55140.png` |
| `v0.5.0/background/tile-03-ne-cliffs-waterfalls.png` | Top-Right: NE Waterfall Cliffs & Cave (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/86/862a10c6-7903-40dd-956b-9a31a15f6016.b17f6.png` |
| `v0.5.0/background/tile-04-sw-wall-gate.png` | Bottom-Left: SW Curtain Wall & `Thành Môn` (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/fd/fd29ca0a-41da-448b-8171-f45dd9419ca1.b4ce0.png` |
| `v0.5.0/background/tile-05-ceremonial-spine-se.png` | Bottom-Center: Ceremonial Spine & SE Courtyard (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/af/af6a824d-e5a3-4e5b-9ec1-bd31b7f3af91.e78a3.png` |
| `v0.5.0/background/tile-06-se-terrace-pond.png` | Bottom-Right: SE Terrace Stair & East Rockery (`1047×752`) | `https://cdn.idngoalong.zing.vn/wlyh5/assets/resBundle/native/a8/a836d30e-5fa3-43b9-8bce-bae710c8718b.f2995.png` |
| `v0.5.0/background/citadel-background-full-3141x1504.png` | Stitched 3×2 canonical map (`3141×1504`) | Composite stitched from the 6 extracted Ngọa Long VNG CDN tiles above (`tile-01` through `tile-06`) |
| `v0.5.0/background/wall-concept-b-4sided.jpg` | Concept B freestanding 4-sided curtain wall mockup | Concept mockup derived from the 6 extracted Ngọa Long VNG CDN tiles above |

### Layout Reference (`v0.5.0/layout/`)

| File | Description | Source |
| :--- | :--- | :--- |
| `v0.5.0/layout/full-citadel-layout.png` | Canonical developed 2D Citadel layout (20 buildings, `2000×1224`) | In-game screenshot of **Ngọa Long VNG** (`https://idngoalong.zing.vn/`), © Ngọa Long VNG |
