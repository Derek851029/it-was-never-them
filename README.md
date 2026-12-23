# 牠不是牠 · It Was Never Them

在霧港找一隻願意跟你回家的動物。先去青田里買飼料，留意門前的風鈴和屋裡的聲音。每次出發都會重建世界，重新整理會失去這一局。單機繁中網頁遊戲，支援桌面鍵鼠及手機橫直向觸控。

![霧港主選單](docs/screens/menu.jpg)

## 啟動

以 Node 26、pnpm 10.27 驗證。在專案根目錄執行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打開終端列出的網址，通常是 http://127.0.0.1:5173/ 。需要 WebGPU 或 WebGL 2。已附處理後的資源，平時不需要重建模型。無需帳號、資料庫或金鑰。正式版用 `pnpm build` 產生 dist，再用 `pnpm exec vite preview` 本機預覽。部署時從網站根目錄提供 dist，保留 .wasm、.glb 和所有動態模組，勿直接開啟 file URL。

## 手機遊玩

![橫向觸控介面](docs/screens/touch-landscape.jpg)

手機與電腦在同一個可信任的區域網路時，可以在電腦執行 `pnpm build`，再用 `pnpm exec vite preview --host 0.0.0.0`。手機瀏覽器開啟終端顯示的 **Network** 網址，測完按 Ctrl+C 關閉預覽。若使用已部署的版本，直接開啟遊戲網址即可。需要 WebGL 2 或 WebGPU。

- 左下搖桿輕推慢走，推到底奔跑。拖曳空白處看向街道或動物，移動時也能轉向。點一下「蹲下」會保持低姿態，再點「站起」恢復。
- 朝超市走，右下角點「進門」和「購物」。買好飼料後點 × 關閉，再點「離開」。點右下背包可選食物，靠近狗後點「觀察」和「餵食」。同時有多隻動物時可點「切換」。
- 點上方目標列看旅程，右上角開啟地圖或暫停。觀察筆記、夥伴命令及設定都在暫停選單內。劇情進展後會出現搜集、採樣和脈衝等按鈕。較小的螢幕建議橫拿。
- 切到背景會暫停。遊戲沒有存檔，關閉或重新載入頁面會結束本局。

## 第一趟出門（鍵鼠）

1. 開始後按住 W 朝超市走。點畫面鎖定滑鼠，或用方向鍵看向店門。靠近後按 E 進門，再按 E 購物。建議先買四份狗飼料。
2. Esc 關閉商店，按 Q 離開。回到街上找狗，按 R 觀察、1 選狗飼料、G 餵食。等牠吃完再互動，H 可以撫摸。信任達 55 時按 T 邀請。沒有錢時可到公園領取飼料。
3. M 看各里位置，靠近住宅按 R 記錄門飾。進門後按住 C 慢走，Z 切換附近目標。用 J 記錄自己的推測。V 會隨旅程提示下一個目標。

|操作|按鍵|
|---|---|
|移動、看向、跑步|WASD、滑鼠或方向鍵、Shift|
|蹲下、跳躍、照明|Ctrl 或 C、空白、F|
|進入、交談、管理、離開室內|E、Q|
|觀察、切換目標|R、Z 或對準動物點擊|
|選擇狗糧、狗罐頭、零食、貓糧、貓罐頭|1 至 5|
|餵食、撫摸、邀請、夥伴|G、H、T、K|
|背包、地圖、筆記與圖鑑、旅程|Tab、M、J、V|
|搜尋、脈衝|L、X|
|關閉面板或暫停、解除滑鼠鎖定|Esc|

## 驗證

```sh
pnpm exec playwright install chromium
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build
pnpm test:production
```

E2E 佔用 5191，正式版測試用 5199。截圖在 test-results，重跑會清理此目錄。開發版可在網址追加 `?seed=77` 重現世界。F3 顯示實體、AI 時間、場景與測試控制。使用固定種子時重開仍會重新建立相同配置。移除參數即可恢復隨機。正式版移除偵錯入口。

## 資源與開發

`pnpm assets:build` 依序執行下表。既有圖檔會先核對 SHA-256，缺少貼圖才會下載。建模不依賴 Blender。封面是獨立的既有插畫，請保留 assets/processed/title.jpg。

|命令|用途|
|---|---|
|pnpm assets:fetch|檢查本機貼圖或從指定 Poly Haven 網址取得|
|pnpm assets:generate|在 assets/source 建立 9 種外觀的近景與遠景 glTF 和二進位資料|
|pnpm assets:convert|封裝為 GLB|
|pnpm assets:optimize|合併重複資料、移除無用節點、建立 registry.json|
|pnpm assets:validate|重讀 18 份模型並驗證骨架、動作、變形、頂點與資產清單|

從 [架構](docs/ARCHITECTURE.md)、[遊戲規則](docs/GAMEPLAY_RULES.md) 和 [測試紀錄](docs/VALIDATION_REPORT.md) 開始。完整目標在 [原始規格](docs/SPECIFICATION.md)，[驗收矩陣](docs/ACCEPTANCE.md) 列出證據與限制。修改品種時同步更新 packages/content/breeds.json、tools/asset-pipeline/model.mjs、canine.mjs 以及物種判定。修改數值時先跑規則測試，再跑瀏覽器測試。詳見 [美術](docs/ASSET_QUALITY_REPORT.md)、[授權](docs/ASSET_LICENSES.md) 和 [效能](docs/PERFORMANCE_REPORT.md)。


### 不使用定位的整局測試

在 5173 埠運行 pnpm dev，另開終端於專案根目錄執行 `node tools/debug/walk.mjs`。這個額外測試用種子 77，讀取地圖安排路徑，透過 WASD、互動鍵和介面按鈕遊玩。沒有改寫世界座標、物品、階段或時間。需要數分鐘，期間不要重啟伺服器或修改遊戲原始碼。遇到障礙時會在 test-results/stuck.jpg 留下現場，並輸出玩家位置、旅程目標及操作提示。

### 資源與效能測量

本機 Chrome 可在遊戲啟動後執行 `node tools/debug/benchmark.mjs` 與 `node tools/debug/benchmark.mjs --webgl`。兩次使用相同種子和視窗，第二個命令在測試分頁停用 WebGPU。效能數字請連同解析度和測試環境閱讀。
