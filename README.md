# Gearvale 齒輪谷

整座平面城鎮就是一條生產線。劃街道、排工坊、加高樓層，把鐵礦做成腳踏車，再讓送貨員騎上自己做的腳踏車。

- `bun install`、`bun run dev`、`bun run build`、`bun run test`
- 實際操作檢查：先 build，再 `node tools/playtest.mjs desk|touch`（從頭玩到尾）、`node tools/accept.mjs save|broken|guide|lang|feel`（修正規格書 v1.0 的驗收條件）、`node tools/merge.mjs`（建築融合、搬移、旋轉、復原）、`node tools/ferry.mjs`（派人搭纜車）、`fuse.mjs`（工坊融合）、`build-show.mjs`（施工演出）、`world.mjs`（開墾與大城市）、`zone.mjs`（分區）、`trade.mjs`（多城市與貿易）、`scenery.mjs`（水景與花草）、`hall.mjs`（鎮公所升級）、`spec.mjs a1|a2|a3|a4|a5|a6|b1`（豐富化規格 v1.0 的 Phase A 與 B-1 驗收；`DIST=資料夾` 可以改測別版的建置結果）、`cast.mjs c1|c2`（開場與角色）、`board.mjs b2|b3|fit`（支線訂單、事件、各種螢幕大小）、`marks.mjs`（地標修復與小鎮年表）
- 效能：`node tools/bench.mjs`（畫面）、`node tools/bench-map.mjs`（大地圖畫面）、`bun tools/bench-cluster.ts`（分群）、`bun tools/bench-world.ts`（大地圖規則）、`bun tools/bench-trade.ts`（六座城市）；遊戲裡按 F3 開除錯面板
- 進度看 `PROJECT_STATUS.md`，世界擴展 V2 的設計看 `docs/WORLD_V2_DESIGN.md`
- 規則 `src/sim`（純邏輯，每秒 20 步，可重現），畫面 `src/render`（PixiJS 8），介面 `src/ui`（React）
- 數值在 `src/sim/data.ts`，委託在 `src/sim/orders.ts`，地圖在 `src/sim/map.ts`（要和 `tools/art/town_ground.py` 的礦地、沃土位置一致）
- 美術：`tools/art/*.py` 用 Blender Python 模組（`uv pip install bpy==5.3.1`，Python 3.13）。`town_sprites.py all`、`people_sprites.py`（人物）、`flora_sprites.py`（花草樹木）、`town_ground.py art-raw/town/ground.png 7680 4320 9 6 --quad`，再加 `--mask` 算瀑布遮罩、`--field` 算水流資料，最後用 `tools/pack.py` 整理成 `public/a/`
- 居民需求的建築（菜園、雜貨鋪、日用品）：在 `tools/art` 跑 `home_sprites.py`（約 1 分鐘，輸出到 `art-raw/home`），再回到根目錄跑 `python3 tools/pack_home.py`。驗收：`node tools/folk.mjs`
- 自由沙盒工具列的裝飾小圖：圖集改過之後，在根目錄跑 `python3 tools/pack_decor.py`。目標、評級、成就和沙盒的驗收：`node tools/goals.mjs`
- 地標（待修與修好）：在 `tools/art` 跑 `town_ground.py ../../art-raw/marks/t.png 7680 4320 20 6 --mark=mill,0+mill,1+mill2,0+mill2,1+light,0+light,1+view,0+view,1+mine,0+mine,1` 和 `marks.py ../../art-raw/marks/rotor.png`（風車葉片），再用 `tools/pack_marks.py` 整理成 `public/a/m.webp`、`m_pic.webp` 與 `src/data/marks.json`。只算地標附近的小塊，不用重算整張地面
- 角色與開場漫畫：`cast_sprites.py face|hero|map|story`，再用 `tools/pack_cast.py` 整理成 `public/a/c_*.webp` 與 `src/data/cast.json`，和建築圖集分開
- 字型：`tools/font.py <chiron-goround-tc 的 files 資料夾>`，新增中文字後要重跑。用 `@fontsource/chiron-goround-tc` 5.x，6.0.0 的中文檔沒有英數字

## 目前範圍
有：小鎮與礦山、9 個委託、鎮公所 9 級與小鎮分段擴大、民宅與工坊融合、過橋開墾新大陸、貨運站、七種分區與地標、六座城市、河港／火車／飛機／長途貨運、以物易物、六個發展階段、世界工程、存檔（舊版存檔會自動轉換）、觸控、中英文。
沒有：電車、水管、天橋、輸送帶、貨幣、CrazyGames SDK。

- 文字：玩家看得到的字一律放 `src/i18n/zh.ts` 和 `en.ts`，用 `t('key')` 取用；`@key` 的代入值會跟著語言換。`tests/i18n.test.ts` 會擋下兩邊 key 不一致和寫死的文字
- 存檔：`src/ui/storage.ts` 先用 IndexedDB，連線斷了自動重連，還是不行就改用 localStorage；兩槽輪流寫入並讀回驗證，失敗不動上一份。格式改變時把 `sim.ts` 的 `VER` 加一，並在 `MIGRATE` 補一步，再把舊存檔放進 `tests/fixtures/`
- 連通：`Sim.issues()` 用街道圖的連通性找斷點（斜角不算），教學步驟、泡泡、發亮格子都用它
- 聲音：`src/ui/audio.ts` 用 Web Audio 即時合成，沒有外部音檔

- 屋頂染色：圖集裡 `名稱~` 是屋頂的染色層，顏色在 `house.ts` 的 `ROOFS`
- 建築融合：排列和配方在 `src/sim/merge.ts`，分群在 `cluster.ts`，拼圖在 `src/render/house.ts`，庭園和裝飾的圖由 `tools/art/merge_sprites.py all` 產生。只重做建築圖、不動底圖時用 `tools/pack.py --sprites`
- 世界：`sim/geo.ts` 地形、`sim/zone.ts` 分區、`sim/world.ts` 多城市與貿易、`sim/fuse.ts` 工坊融合，都是資料表加規則；一棟大房子的上限是 `merge.ts` 的 `MAX_LOTS`
- 鎮公所：每級的條件、材料、開放的建物、建物等級上限、土地都在 `sim/hall.ts` 的 `TIERS`；升級只加高同一種建物
- 操作：O 世界地圖、R 轉向、G 整群搬移、Z 復原、Shift+Z 或 Ctrl+Y 重做

- 建築造型：`town_sprites.py` 的 `fine()`（樓層）和 `fineroof()`（屋頂）；煙囪位置改了要同步 `scene.ts` 的 `CHIM`
- 生活細節（水花、波光、飛鳥、貓狗、樹梢）都在 `scene.ts` 的「生活細節」段，「減少動態」開啟時全部關掉

- 座標：小鎮 x 0..39，礦山 x 為負（-33..-10），新大陸 x 72 以後，陣列一律用 `idx/xOf/yOf` 轉換
- 水面在 `src/render/water.ts`，新大陸的地面（`land.ts`）共用同一段 `WATER`。底圖的水面是透明的，水畫在底圖下面；改了 `nature.py` 或 `town_ground.py` 的擺放，底圖四塊、`--mask`、`--field` 要一起重算
- 纜車規則在 `sim.ts` 的「纜車」段：`up` 是等車廂載走的貨、`inv` 是送達的貨、`want` 是對岸還缺多少
- 底圖分成 4 塊算（`town_ground.py … 7680 4320 9 6 --quad`，也可以用 `--quad=00` 一次算一塊），遊戲裡只載入畫面附近的清楚圖塊

第一個可玩版在提交 `33a5f6e`，更早的「天空方舟計畫 M0」在 `b07f6d6`。

- 民宅和工坊的圖（含轉向、融合）：`tools/art/fine_sprites.py`（民宅、共用材質）、`fine_works.py`（工坊）、`fine_merge.py`（融合）算圖到 `art-raw/fine`，`all` 後面可以接要算的圖名，`DRAFT=1` 是只算白天的草稿。算完依序跑 `tools/pack_fine.py`、`tools/pack.py --sprites`，最後用 `node tools/fine.mjs` 檢查
- 圖的載入：程式在 `src/render/fine.ts`。小圖和夜間燈光一開始就載入，三倍大的圖分組，畫面上用到才載入，45 秒沒用到或超過上限（手機 56 MB、電腦 144 MB）就放掉。加新的民宅或工坊圖時，`pack_fine.py` 的 `group()` 決定它屬於哪一組
- 示範小鎮：網址加 `?fine=demo`，擺好全部的民宅和工坊，不讀也不寫存檔
