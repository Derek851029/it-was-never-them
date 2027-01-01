# 牠不是牠 · It Was Never Them

在霧港找一隻願意跟你回家的動物。先去青田里買飼料，留意門前的風鈴和屋裡的聲音。三個欄位各自保留不同旅程，重新整理後從主選單繼續。正式站採用 Supabase 手動雲端存檔。單機繁中網頁遊戲，支援桌面鍵鼠及手機橫直向觸控。

![青田里街道](docs/screens/phase7-after/day.jpg)

[持續生存擴充驗收與實走](docs/PERSISTENT_SURVIVAL_REPORT.md) · [原版 Phase 7 遊玩、實測與發行檢查](docs/PRODUCTION_POLISH_REPORT.md) · [第二輪 400 張實拍與動作播放](docs/PASS2.html) · [視覺改造實拍與已知限制](docs/ASSET_QUALITY_REPORT.md) · [第三方素材及署名](docs/ASSET_LICENSES.md) · [實測效能](docs/PERFORMANCE_REPORT.md)

## 啟動

以 Node 26、pnpm 10.27 驗證。在專案根目錄執行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打開終端列出的網址，通常是 http://127.0.0.1:5173/ 。需要 WebGPU 或 WebGL 2。已附處理後的資源，平時不需要重建模型。無需帳號、資料庫或金鑰。正式版用 `pnpm build` 產生 dist，再用 `pnpm exec vite preview` 本機預覽。部署時從網站根目錄提供 dist，保留 .wasm、.glb 和所有動態模組，勿直接開啟 file URL。

## 存檔與雲端同步

請用原本玩遊戲的瀏覽器連線開啟正式站。遊戲會逐欄上傳舊旅程，讀回核對主檔與備份後才移除本機副本。已同步過的存檔也會先核對。失敗時保留原檔，可到「存檔管理」點「上傳舊存檔並釋放空間」。

到安全處後點「暫停 → 手動存檔至雲端」，等到「手動存檔完成」才關閉網頁。進據點、暫停、切換分頁及離開都不會自動儲存。結局也要手動存檔。離線時可先匯出 JSON 或保持遊戲開啟，連線後再按一次存檔。

首次需要上傳時會建立匿名身分。瀏覽器保留登入資料，續玩時從雲端讀取旅程。**換裝置、結束無痕模式或清除網站資料前請先匯出 JSON**，匿名身分無法靠姓名或電子郵件找回。

在「存檔管理」選擇欄位，按「刪除」後再按「確認刪除」，會移除該欄的本機與雲端旅程及備份。離線時先刪除本機資料，連線恢復或下次開啟時重試。可按「重新讀取雲端」重試。如有版本衝突，先匯出要保留的本機旅程，再選擇採用哪一版。雲端完成前請保留網站資料。

### 開發與部署

未配置 Supabase 的開發版仍使用本機自動存檔。測試 Supabase 時需有 Docker 和 Supabase CLI，在本專案執行以下命令。測試及本機專用啟動指令會固定使用本機 API 的 56421 埠。

```sh
supabase start
supabase migration up --local
pnpm test:supabase
pnpm dev:supabase
```

一般 `pnpm dev` 可用 `.env.development.local` 設定 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_PUBLISHABLE_KEY`，範本見 [.env.example](.env.example)。正式建置從 GitHub `production` 環境取同名變數。資料庫需先套用 [game_saves 遷移](supabase/migrations/20261231000100_game_saves.sql)，在 Supabase Auth 啟用匿名登入。資料庫密碼與管理金鑰不得寫入 Vite 變數。部署由 `main` 的 [GitHub Actions](.github/workflows/deploy.yml) 執行。

## 選擇旅程

「開始新遊戲」會展開五章長篇。進入超市後按 B 調查，手機可點情境按鈕。V 或點目標列能重讀手記。K 或暫停頁的「夥伴」可以請牠搜尋現場、沿路警戒或回住所。行動裝置預設自動畫質，設定裡能切換低耗。舊版路線仍在「原版短篇」。[完整規則含劇情提示](docs/GAMEPLAY_RULES.md)。

左上角會顯示任務名稱和做法。完成一般任務獲得 20 元，解開章節調查、完成街坊委託、尋親結案和收錄結局各得 40 元。按 V 或點任務列，在「旅程紀錄」看地點、獎金及舊進度補發金額。載入舊存檔時會自動補發可確認的已完成任務，每個存檔各自計算。

手記裡的「街坊委託」會隨探索開放。每章有一份調查，線索齊了就從目標列或 V 打開。可先看鉛筆痕，再請手記提示一處。關掉手記會保留草稿，世界在查閱時暫停。各章的探索及查閱時間可在「旅程用時」查閱。達成長篇結局後可繼續遊戲，在發射機前重新選擇。早期決定和擊退紀錄仍然有效。

記住阿禾留在項圈上的敲門暗號。到寄養戶按 B 調查，建立營地後再回住所聽門外的回應。按 E 或點「管理」，決定要多敲一下，還是屏住呼吸。按 V 可重讀每章的留言和你的選擇。

建立營地、在住所安裝雙向電台後，從旅程打開「營地尋親台」。比對家人留言、門上的吊飾和動物反應。可以發出警告，也可以帶著夥伴走到海棠里停車場交接。確認讓牠留下後，會釋出隊伍名額，不能再邀請牠。

## 手機遊玩

![橫向觸控介面](docs/expansion/android-light.jpg)

手機與電腦在同一個可信任的區域網路時，可以在電腦執行 `pnpm build`，再用 `pnpm exec vite preview --host 0.0.0.0`。手機瀏覽器開啟終端顯示的 **Network** 網址，測完按 Ctrl+C 關閉預覽。若使用已部署的版本，直接開啟遊戲網址即可。需要 WebGL 2 或 WebGPU。

- 左下搖桿輕推慢走，推到底奔跑。拖曳空白處看向街道或動物，移動時也能轉向。點一下「蹲下」會保持低姿態，再點「站起」恢復。
- 點搖桿上方的手電筒開關燈，移動或轉向時也能用另一指操作。圖示下方顯示剩餘電量。沒電時，在背包使用電池，再點手電筒開燈。電池可在超市或五金行購買，居民撤離後到五金行搜集。
- 朝超市走，右下角點「進門」和「購物」。買好飼料後點 × 關閉，再點「離開」。點右下背包可選食物，靠近狗後點「觀察」和「餵食」。同時有多隻動物時可點「切換」。
- 看到「口渴」時，打開背包選「飲用水」，關閉後對已觀察的動物點「給水」。選取本身不扣水。要讓玩家喝水，點同一列的「自己喝」。
- 交談後可在「暫停 → 觀察筆記 → 交談」或「旅程 → 交談紀錄」重讀對話。地圖直接顯示里名和門牌或店名，金框標出調查地點。
- 點上方目標列看旅程，右上角開啟地圖或暫停。觀察筆記、夥伴命令及設定都在暫停選單內。從開局就能進住宅點「搜集」找物資。劇情進展後會出現採樣和脈衝等按鈕。較小的螢幕建議橫拿。
- 正式站切到背景會暫停。設定上方有「返回主選單」和「回到暫停」。有未存進度時，離開前可取消、直接離開或在安全時存到雲端再離開。遭襲身亡時會看見怪物撲上來。死亡後選「回到安全檢查點」會恢復 100 點生命，三明治代表的飢餓值歸零。一般續玩保留原數值。
- 新遊戲與重新開始優先用空欄。存檔管理可指定新旅程、復原備份、刪除或匯入匯出 JSON。繼續遊戲開啟最近的有效欄位。網址的協定、主機或連接埠不同時請用 JSON 搬移。無痕模式或清除網站資料可能移除進度。儲存失敗或分頁衝突時先從暫停頁匯出旅程。

## 遇到怪物

- 逃跑時按住 Shift 移動，手機把左搖桿推到底。站立且有體力時，速度由每秒 3.6 公尺提升到 6 公尺。
- 變形中先拉開距離。等牠完全變形，面向 6 公尺內、視線無阻的怪物，看到「脈衝擊暈」再按 X 或點「脈衝」。命中會消耗一發共振彈，藍色波紋閃過時怪物會暈眩 2.4 秒。趁機逃走，或等 0.55 秒再命中一次擊退牠。共振彈可在工廠搜集或在據點製作。

## 第一趟出門（鍵鼠）

1. 開始後按住 W 朝超市走。點畫面鎖定滑鼠，或用方向鍵看向店門。靠近後按 E 進門，再按 E 購物。建議先買四份狗飼料。
2. Esc 關閉商店，按 Q 離開。回到街上找狗，按 R 觀察、1 選狗飼料、G 餵食。等牠吃完再互動，H 可以撫摸。信任達 55 時按 T 邀請。沒有錢時可到公園領取飼料。
3. M 看各里位置，靠近住宅按 R 記錄門飾。進門按 L 搜集物資，每戶每局有 60% 機率找到一件。按住 C 慢走，Z 切換附近目標。先看牠在安靜時的反應，再試試改變光線、姿勢或腳步。用 P 拍照，J 整理線索。相片隨欄位一同儲存。V 可回顧旅程，設定可調低提示。

|操作|按鍵|
|---|---|
|移動、看向、跑步|WASD、滑鼠或方向鍵、Shift|
|蹲下、跳躍、照明|Ctrl 或 C、空白、F|
|進入、交談、管理、離開室內|E、Q|
|觀察、調查或錄音、切換目標、拍照|R、Z 或對準動物點擊、P|
|選擇狗糧、狗罐頭、零食、貓糧、貓罐頭|1 至 5|
|選擇飲用水|6|
|餵食或給水、撫摸、邀請、夥伴|G、H、T、K|
|背包、地圖、筆記與圖鑑、旅程|Tab、M、J、V|
|主線調查、街坊委託|B、N|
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
pnpm assets:validate
```

E2E 佔用 5191，正式版測試用 5199。截圖在 test-results，重跑會清理此目錄。開發版可在網址追加 `?seed=77` 重現世界。F3 顯示實體、AI 時間、場景與測試控制。使用固定種子時重開仍會重新建立相同配置。移除參數即可恢復隨機。正式版移除偵錯入口。

## 資源與開發

`pnpm assets:build` 依序執行下表。重建會讀取 assets/source 的原始 GLB 快取，缺檔時從鎖定網址下載。封面是獨立的既有插畫，保留 assets/processed/title.jpg。一般啟動、測試和正式建置直接使用已處理的檔案，不連線第三方服務。

|命令|用途|
|---|---|
|pnpm assets:fetch|核對來源、授權聲明與 SHA-256，產生 credits.txt|
|pnpm assets:generate|讀取四足網格，製作九種外觀、權重、關節、動作和局部形變|
|pnpm assets:convert|簡化遠景，轉換人物動作、家具與街道物件，標準化尺寸與貼圖|
|pnpm assets:optimize|去重與清除未用項目，輸出動物 registry.json 及所有 GLB 的 catalog.json|
|pnpm assets:validate|重讀模型與清單，比對骨架、動作、權重、索引、變形、貼圖和尺寸。舊模型僅在 assets/source/legacy 內做回歸|

修改品種時檢查 packages/content/breeds.json、packages/content/radii.json、tools/asset-pipeline/anatomy.mjs 的來源、地標與步距、animals.mjs 的蒙皮、groom.mjs 的毛形、motion.mjs 的姿態、sources.json 的鎖定版本及署名。新增物件時以 packages/world 的碰撞資料為準，在 props.mjs 與 engine/city.ts 對齊尺寸上限與地面，並重建 packages/content/dimensions.json。修改遊戲數值時先跑規則測試，再做瀏覽器回歸。

參閱[架構](docs/ARCHITECTURE.md)、[遊戲規則](docs/GAMEPLAY_RULES.md)、[測試紀錄](docs/VALIDATION_REPORT.md)、[原始規格](docs/SPECIFICATION.md)、[視覺計畫](docs/VISUAL_OVERHAUL.md)及[驗收矩陣](docs/ACCEPTANCE.md)。

### 不使用定位的整局測試

在 5173 埠運行 pnpm dev，另開終端於專案根目錄執行 `node tools/debug/walk.mjs`。這個額外測試用種子 77，讀取地圖安排路徑，透過 WASD、互動鍵和介面按鈕遊玩。沒有改寫世界座標、物品、階段或時間。需要數分鐘，期間不要重啟伺服器或修改遊戲原始碼。遇到障礙時會在 test-results/stuck.jpg 留下現場，並輸出玩家位置、旅程目標及操作提示。

### 資源與效能測量

在另一個終端執行 `pnpm dev --port 5185 --strictPort`。下列工具需要已安裝 Chrome。若使用其他連接埠，設定 GAME_URL 為開發伺服器網址。拍攝時保留原始基線資料夾。畫質可在設定切換低、中、高。

```sh
node tools/debug/visual.mjs review-local
node tools/debug/visual.mjs review-local WebGL 'day|night|rain|住宅|超市|寵物店|pet1-body|resident-front|change100'
node tools/debug/visual.mjs posture-local WebGPU '^pet[0-8](Sit|Sleep|Eat)$' --postures
node tools/debug/grounding.mjs
node tools/debug/benchmark.mjs
node tools/debug/benchmark.mjs --webgl
RUN=local-route node tools/debug/benchmark.mjs --route
RUN=local-route node tools/debug/benchmark.mjs --route --webgl
RUN=local-soak node tools/debug/benchmark.mjs --soak --companion
TEST_CHROME=1 pnpm test:e2e
GAME_URL=http://127.0.0.1:5185 TEST_CHROME=1 node tools/debug/walk.mjs
```

追蹤非擊殺路線時請在 walk.mjs 後加 `--trace`。WebGPU 的 `--route --shaders` 另記每段單幀新增效果的峰值及呼叫 createEffect 的耗時。動態量測 `--route` 包含移動、室內外、夜雨和感染追逐。長測 `--soak` 需 30 分鐘以上，`--companion` 包含邀請與跨門跟隨。結果在 docs/phase7，使用不同 RUN 名稱以免覆蓋。

第一、二個命令在 docs/screens/review-local 以固定鏡位拍攝。效能工具依序取樣三種畫質、晴雨各 300 幀，WebGL 命令只在該分頁隱藏 WebGPU。預設 pnpm test:e2e 仍使用 Playwright 附帶的 Chromium。


### 擴充版驗收

獨立啟動 `pnpm dev --port 5185`，從另一個終端執行。walk 的主線測試會從新遊戲開始，第四章儲存後重載。測試使用已知解法，用時不可直接當成初玩目標。原版短篇沿用不加 `--campaign` 的命令。

```sh
export GAME_URL=http://127.0.0.1:5185 TEST_CHROME=1
node tools/debug/walk.mjs --campaign --trace --replay
node tools/debug/walk.mjs --campaign --seed-42 --trace
node tools/debug/walk.mjs --campaign --seed-42 --replay
node tools/debug/walk.mjs --campaign --fieldwork
node tools/debug/walk.mjs --campaign --all-cases --reunion
RUN=stress node tools/debug/benchmark.mjs --route --shaders
RUN=stress node tools/debug/benchmark.mjs --route --webgl
node tools/debug/phones.mjs
RUN=field node tools/debug/benchmark.mjs --adaptive
RUN=field node tools/debug/benchmark.mjs --adaptive --webgl
```

`--all-cases` 只使用種子 77，結局前另做十二條委託及據點建設。加上 `--reunion` 會從海棠里 7 號護送琥珀回營地。遇到追擊導致動物受傷或發生接觸時，這條路線也可能失敗。進入第五章後，測試版瀏覽器可把原始欄位保存在 test-results。中斷時保留同一埠和測試目錄，加上 `--resume-cases` 可繼續該次探索。這時輸出另計續走秒數。不要把 test-results 的瀏覽器資料提交到版本庫。

`phones.mjs` 需要安裝 Playwright WebKit 及 Chrome。它在桌面模擬手機尺寸。真機可在可信任的開發網路用 `pnpm dev --host 0.0.0.0 --port 5185`，在裝置瀏覽器開啟該開發網址並附上 `?seed=77&measure=1`，遊玩後在暫停頁點「匯出效能取樣」。此功能只在開發版啟用。WebGPU 需安全來源。取樣方式、裝置條件及已知限制見[效能報告](docs/PERFORMANCE_REPORT.md)。

### 第二輪覆核

直接用瀏覽器開啟 `docs/PASS2.html`。保留相鄰的 `screens` 目錄，可選品種、鏡位、步態和種子。下列命令使用專案根目錄及上述 5185 埠。第一個命令可獨立離線執行，驗證圖庫的解碼、逐格播放與窄螢幕版面。其餘命令使用開發中的 Babylon 場景。

```sh
node tools/debug/gallery.mjs
node tools/debug/grounding.mjs --live
node tools/debug/visual.mjs review-local WebGPU . --postures --wardrobe
SEED=934 node tools/debug/visual.mjs review-local-934 WebGPU '^(day|park|住宅|超市|寵物店)$'
node tools/debug/sequence.mjs review
RUN=review node tools/debug/benchmark.mjs
RUN=review node tools/debug/benchmark.mjs --webgl
```

動作會寫入 `docs/screens/pass2-review/sequence`，效能數據寫入 `docs/pass2/review-*.json`。本輪基準為 `27f80ac`。重拍時在另一個工作目錄啟動該版本，使用目前的工具、不同的輸出名稱及 GAME_URL 指向該埠，省略僅適用新外觀的 `--wardrobe`。
