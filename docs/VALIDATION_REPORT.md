# 霧港驗證紀錄

## 第二輪實拍與回歸 · 2026-12-23

**可操作版本的工程驗證通過，視覺仍有未過項目。** 本次以 Git `27f80ac` 版本為起點，與第一輪基準分開。詳見[第二輪圖庫](PASS2.html)、[美術審查](ASSET_QUALITY_REPORT.md)、[效能結果](PERFORMANCE_REPORT.md)、[驗收矩陣](ACCEPTANCE.md)及[剩餘工作](BLOCKERS.md)。

### 重建與操作

|本輪執行|結果|
|---|---|
|`pnpm assets:build`|來源校驗、產生、轉檔、最佳化與驗證通過。再建置後 catalog.json 逐位元組相同，包含 37 個模型的 SHA-256。原始來源使用已驗證快取|
|`pnpm lint`、`pnpm typecheck`|通過|
|`pnpm test`|9 檔 24 項通過，涵蓋固定長度、近遠網格、六個人物來源與配件、種子配置、出入口、家庭和感染、故事與重開|
|`TEST_CHROME=1 pnpm test:e2e`|17 項通過，含住戶外觀、按鍵和觸控通關、實際交易及餵食、延遲 LOD 切換、變形、死亡與重新建立場景。新增 77 及 934 雙種子公園貼圖回歸|
|`pnpm build`、`pnpm test:production`|正式包建置耗時 22.71 秒。預覽版購物、操作、重開及偵錯入口隔離通過。Vite 提示主引擎模組約 3,075 kB、部分相依套件指示或註解被略過|
|`node tools/debug/gallery.mjs`|實際開啟 file URL，逐張解碼 400 張 960 × 600 圖片，檢查逐格與播放、380 px 窄螢幕橫向溢位|
|`node tools/debug/grounding.mjs` 及 `--live`|雙 LOD 烘焙與執行期足部、網格測試通過，取樣範圍見下表|

另存遊戲操作畫面，包括[主選單](pass2/gameplay/menu.jpg)、[街道](pass2/gameplay/street.jpg)、[對話](pass2/gameplay/neighbor.jpg)、[背包](pass2/gameplay/bag.jpg)、[餵食](pass2/gameplay/eat.jpg)、[異常](pass2/gameplay/morph.jpg)、[追擊](pass2/gameplay/hunt.jpg)、[據點](pass2/gameplay/home.jpg)、[死亡](pass2/gameplay/death.jpg)、[結局](pass2/gameplay/ending.jpg)、[橫向觸控](pass2/gameplay/landscape.jpg)與[觸控通關](pass2/gameplay/mobile-ending.jpg)。觸控為瀏覽器模擬。

建置時另有原始機車與書架的選用 glTF 擴充警告。來源 2205 的清漆、透光與清漆法線 UV 轉換、8df6a 的清漆沒有保留，仍使用基本表面材質。已比對所有處理後的檔案和 dist 中同名檔的 SHA-256，並逐件核對 GLB 清單、來源署名與隨包授權文字。

### 實際操作至結局

使用 `GAME_URL=http://127.0.0.1:5185 TEST_CHROME=1 node tools/debug/walk.mjs`，種子 77。測試讀取地圖和個體位置來安排鍵盤與選單輸入，沒有改動座標、物品、時間或故事旗標。第 3 秒進超市，完成餵食及夥伴操作後於第 21 秒抵達住宅。第 34 秒回住所建立據點，第 51 秒到五金行，第 68 秒回住所製作工具。第 76、95、105 秒依序到公園、廢屋和工廠。第 125 秒回住宅反擊，第 140 秒到倉庫，取得[天亮以前](pass2/gameplay/walk.jpg)。結局記錄探索四里、安置一隻、擊退一隻及三份回音。已知路線的短測無法推估首次遊玩時數。[正式包實拍](pass2/gameplay/production.jpg)另以 Vite 預覽版啟動。

### 足部、混合與穿插檢查

- [烘焙檢查](grounding.json)讀取九種 × 兩級 × 13 動作 × 33 幀，共 7,722 筆。在還原量化權重後逐頂點蒙皮，最低點最深 −0.4 mm，排除奔跑騰空後最大間隙 0.6 mm。最低頂點不一定是腳掌。
- [執行期記錄](pass2/contacts.json)在 Babylon 載入實際 GLB 與動作播放器。九種各跑正常及完全異變兩組，按每秒 60 幀各取 354 幀，共 6,372 幀。平路加速至 1.15 m/s，換跑 3.5 m/s，再減速、轉向與原地轉身，坐下、睡眠、站起、0.76 m/s 跟隨再停止。第 40 及 92 幀對調近遠模型。
- 每隻腳在姿態混合完成且已鎖定期間記錄世界座標及相鄰取樣累計路程。步行、奔跑、跟隨有 164、126、168 個片段，含短至一幀的片段。各腳均有連續取樣。此處追蹤關節樞紐，不足以證明所有腳趾和足底都無滑動。xyz 以公尺存至小數第四位，累計距離使用捨入前數值。
- 每三幀重算含異變的軀幹網格，共 2,124 次。表中負值為穿地。旋轉值是上、下肢局部四元數相對單位旋轉的最大角度，非生物學屈伸角度。切換幀距離包含移動及擺腿，不是純粹的 LOD 瞬移量。

|品種|最低 mm 正常 / 異變|混合最低 mm|鎖定單段最大路程 mm|上 / 下肢最大角度 °|換級單幀最大位移 mm|
|---|---:|---:|---:|---:|---:|
|黃金獵犬|0.358 / 0.359|0.358|0.0093|83.8 / 80.7|56.6|
|柴犬|-1.155 / -1.128|-0.711|0.0074|88.2 / 82.3|58.5|
|台灣米克斯|-1.779 / -0.579|-1.779|0.0090|89.9 / 86.4|57.7|
|柯基|-1.446 / -1.948|-1.450|0.0053|84.1 / 90.8|44.6|
|貴賓犬|-0.524 / -0.533|-0.533|0.0074|82.1 / 90.0|61.7|
|邊境牧羊犬|-1.167 / -1.173|-1.173|0.0099|79.2 / 87.3|59.7|
|哈士奇|-1.382 / -1.377|-1.382|0.0096|88.4 / 87.0|53.5|
|拉布拉多|-0.808 / -0.828|-0.828|0.0109|85.5 / 89.1|59.9|
|虎斑貓|-0.259 / -0.262|-0.262|0.0056|82.6 / 84.3|63.9|

同一試跑的下肢長度最大比值為 1.000，已鎖定的樞紐與錨點最大距離約 0.001 mm。逐腳選擇單一權重至少 0.8 的足部頂點，在蒙皮空間比較六對包圍盒，已採樣幀均無相交。另記錄部分三角形邊長，異變最長約 424 mm。沒有執行所有三角形的精確自相交檢查，未覆蓋所有體型、地面、所有速度或每個異常線索。這些結果無法核可近拍自然度。

### 實拍口徑與自我審查

1. 原版從開工 commit 獨立啟動，用同一份拍攝工具取樣。各版含種子 77 的 120 張、934 的 5 張城市畫面，以及 [60 張連續基準](screens/pass2-before/sequence/frames.json)和[對應的連續更新畫面](screens/pass2-after/sequence/frames.json)。再加本輪十八組外觀、六張交談、六張背面步行，共 400 張。兩版的行進路徑以模擬時間每 4 幀拍攝一張，不重建角色。連拍只涵蓋柴犬。主要圖庫為 WebGPU，各版另含九張 WebGL 對照。
2. 渲染拍攝以測試輸入固定世界時刻及目標、隱藏 HUD。遊戲狀態改變由另外的 Playwright 操作驗證。故事測試有定位及加速，實際步行另記。室內、戶外、雨天與返回的居民仍沿用住戶身份，線索觸發前的眼睛、骨架、表面與正常動物相同。測試監測錯誤及缺件，未略過必要案例。
3. 針對攝影機、AI 路徑、動物移動、姿態、渲染與場景回收逐層覆核。分離使用者目標速度與實際位移，保留移動中的換級時鐘。重複切換商店、住宅及街道三輪後，可見場景計數均為 296 個網格、1 套骨架、2 個變形管理器、126 個材質、75 張貼圖及 13 個動畫群組。短測未見實例累積，無法據此推斷長時 GPU 使用量。
4. 透過特寫發現眼球位置、鼻口分片、透明服裝繪製順序及安全帽遮擋。實際重拍後檢查。執行期曾測到異變拉布拉多坐下穿地約 4.0 mm，調整對應品種腰椎。五種犬跑動時同側腳掌包圍盒最大重疊約 49.9 mm，以肩髖長度和步距限制奔跑支撐比後回歸。沒有降低解析度、取消既有動作或放寬原有 2 mm 門檻。

## 前一輪紀錄

## 2026-12-23 · 視覺改造回歸

本次基準 b3449887。保留 Babylon.js、Havok、TypeScript、模擬、AI、劇情、世界布局與記憶體單局。以 SPECIFICATION §6–9、§15–19、§23、§31、§33–37、[視覺驗收表](VISUAL_OVERHAUL.md)及[驗收矩陣](ACCEPTANCE.md)逐項核對。[美術報告](ASSET_QUALITY_REPORT.md)分開列出仍未符合商業發行要求的項目。

|檢查|結果與範圍|
|---|---|
|pnpm assets:build|通過。18 份動物 GLB、4 份住戶 GLB、13 份環境 GLB、兩份清單與離線舊版測試。獨立目錄僅保留原封面，初次從網路取得來源。最後用這份獨立快取重建並執行 diff -qr，兩邊 processed 目錄逐檔相同。|
|pnpm lint、pnpm typecheck|通過，未關閉 ESLint 或 strict 檢查。|
|pnpm test|8 個檔案，20 項通過。涵蓋世界連通、交易餵食、警戒與住戶、異變與免疫、離屏傳播、夥伴、結局、地面高度及蒙皮。|
|TEST_CHROME=1 pnpm test:e2e|最新版 16 項全數通過，57.1 秒。Playwright 使用本機 Chrome，預設後端為 WebGPU，quality-switch 強制走 WebGL 2。另在較早迭代用預設 pnpm test:e2e 跑當時的 12 項，隨附 Chromium 全數通過。這兩次使用的版本和裝置路徑有別。|
|pnpm build、pnpm test:production|通過，建置 23.95 秒。正式包 62 個資產逐檔與 processed 一致，35 份 GLB 符合 catalog 的 SHA-256。正式版實走購物、確認扣款與背包、重開、空白網頁儲存及偵錯入口移除。見[正式版](screens/flow/production.jpg)。保留 Vite 第三方 use client、註解及主引擎區塊約 3,063 kB 的提示。|
|雙後端拍攝|70 組共 140 張，逐張瀏覽器 decode 並驗證尺寸，滑桿、切換和 390 px 版寬通過。[實拍對照](VISUAL_COMPARE.html)另附[逐種側面姿勢](screens/posture/)。|
|benchmark.mjs 及 --webgl|兩後端各三檔晴雨，每組 300 幀。詳見[效能報告](PERFORMANCE_REPORT.md)。|

### 跨系統檢查

- 由主選單開局，檢查地圖、暫停、背包、購物扣款和餵食反應。實際操作見[主選單](screens/flow/menu.jpg)、[背包](screens/flow/bag.jpg)、[餵食](screens/flow/eat.jpg)、[住戶](screens/flow/neighbor.jpg)和[公園](screens/flow/公園.jpg)。
- 鍵鼠與觸控路線以測試定位及步進涵蓋救助、安置、採樣、製作、反擊及正常結局。另驗離屏傳染、來源、免疫、延遲傷害、死亡及重開。見[據點](screens/flow/home.jpg)、[追擊](screens/flow/hunt.jpg)、[死亡](screens/flow/death.jpg)、[直向](screens/flow/portrait.jpg)、[橫向](screens/flow/landscape.jpg)與[觸控結局](screens/flow/mobile-ending.jpg)。
- 此外使用 GAME_URL=http://127.0.0.1:5185 TEST_CHROME=1 node tools/debug/walk.mjs，種子 77。讀取位置規劃按鍵，無改座標、庫存、故事階段或加速時間。第 3 秒抵達超市，21 秒到住宅，34 秒成立據點，76、95、106 秒分別進公園、廢屋和工廠，125 秒回到住宅，140 秒到倉庫取得[天亮以前](screens/flow/walk.jpg)。這次實走在最後的蒙皮微調前。之後再跑全套 Chrome 回歸。此路線已知目標位置，無法推論首次遊玩時長。
- 檢查玩家選取、跟隨投影和串流。故意攔住遠景下載時，原模型仍跟隨位置移動。近遠來回後保留單一動物 ID 與半程異變。變更隱藏等級時，無線索的姿勢、眼睛與變形資料相等。達線索條件後頭肢和眼部才變化，繼續核對五段異變。兩戶交錯載入，原住戶體型與服裝一致。
- 住宅八輪和商店、住宅、街道三輪回收後計數穩定。重新開始檢查舊場景銷毀、重新配置、庫存和餵食紀錄。尚未做數小時壓力測試或量測 GPU 常駐記憶體。

### 找到並修正的回歸

1. WebGPU 下不同商品批次共用 Geometry 時，矩陣緩衝長度互相覆蓋，影響寵物店畫面。改為分批擁有幾何資料，保留 UV。visual.spec.ts 核對四組包裝網格、UV、材質資源與主控台。
2. WebGL 中畫質切低畫質的首幀重現 1282。PCF 仍需要深度取樣器時移除陰影綁定，觸發 GL_INVALID_OPERATION。保留取樣器，低檔清空投影列表並停更。quality-switch.spec.ts 在六次晴雨與畫質設定中逐幀檢查 WebGL 錯誤。失敗的效能樣本已作廢。
3. LOD 下載中凍結位置、受傷碎片殘留及住戶缺接觸陰影已修正。另校正人行道、排水溝、地毯與地板表面。接地檢查從關節擴及[蒙皮頂點](grounding.json)，曾重現坐下時尾端與後軀穿地。保留原關節檢查，另以實際網格增加回歸測試。

## 改造前的驗證紀錄

環境為 macOS arm64，Node 26，pnpm 10，Playwright Chromium。

Phase 0 · 工作區、設計及安裝通過。補入素材校驗模組後 lint、typecheck、Vitest 1、build、Playwright 1 通過。下一步為引擎與資產。

Phase 1 · 引擎基線通過，18 GLB 驗證，Chromium WebGL2 實拍選單與柴犬，冷啟動逾時後重跑 2 次通過。lint、型別、單測與建置成功。建置 131 秒，需縮小 Babylon 入口。接續城市。

Phase 2 · 4 里 32 地塊，串流與地圖、時間天氣，60 種子通路、固定建物、碰撞及暫停實測。修正公園覆蓋，3 單測及 3 瀏覽器案例分批通過，建置成功。窄化匯入後發現 Vite 504，已分隔快取，併入下輪回歸。接續交易與動物。

Phase 3 · 交易、行為、餵食、筆記與住宅警戒串接。6 單測、4 瀏覽器案例、lint、型別、建置通過。冷啟動發現相依預建觸發重載，明列 Babylon 與 UI 依賴後重跑成功。主引擎包由 7897 降至 2929 kB。接續感染。

Phase 4 · 8 單測、5 E2E、建置及 lint 和型別通過。實拍變形追擊與死亡，補測 150 秒離屏傳播與免疫成功。修正追擊時錯誤餵食提示。接續生存終局。

Phase 5 · 5 種子規則整合測試走到正常結局，含倉儲與夥伴位移。Playwright 操作 UI 搭配測試定位、加速時間取得天亮以前。9 單測、6 E2E、建置和靜態檢查通過。接續效能、視覺與回歸。

## 整合驗證 · 2026-12-23

|命令|結果|
|---|---|
|pnpm install --frozen-lockfile|工作區 10 個專案可重建|
|pnpm assets:fetch、generate、convert、optimize、validate、build|分步及連續各執行一次，18 GLB 回讀通過|
|pnpm lint、pnpm typecheck|通過|
|pnpm test|6 個檔案，14 項通過|
|pnpm test:e2e|8 項通過，42.5 秒|
|pnpm build|dist 約 14 MB，建置 24.87 秒。主要 Babylon 模組大小警告保留|
|pnpm test:production|通過。正式版輸入、購物、重開、無偵錯入口和瀏覽器儲存檢查|

瀏覽器規則測試使用 Playwright Chromium，macOS arm64。另以安裝的 Chrome 測試 WebGPU 啟動並留存 [截圖](screens/chrome.jpg)。可在 [正式版街口](screens/production.jpg) 和 [美術紀錄](ASSET_QUALITY_REPORT.md) 核對遊戲畫面。效能與資源數列見 PERFORMANCE_REPORT。

## 自我審查

- 輸入與 UI 逐條追蹤到模擬。面板開啟和失焦時清除按鍵，恢復時無待補時間。物品消耗只在驗證通過後提交。地圖標示公開街道與造訪資料，筆記只在主動觀察時加入歷史。
- 交易、餵食、關係與命令都使用原個體。切換室內時只有跟隨者一同移動。實測等待、回家、保存物資與通關。病程只在接觸後累積，原生來源和後天病程可由事件回溯。
- 追擊檢查視線，命中有預備時間。離開房間會清掉待命中的攻擊。晚期街頭威脅由既有變異者離開住宅產生，沒有另造怪物。
- 鏡頭、音訊及場景隨 AbortSignal 清理，舊場景被釋放。分開執行八次串流回歸、重新整理、正式版重開與整小時固定步進。
- story 與 outbreak 的主要 E2E 使用種子、測試定位及固定步進加速。quality 從出生點按 W 行走到店內。工具 tools/debug/production.mjs 在正式包以鍵盤操作，確認開發用控制未曝光。

## 步行路線補驗

種子 77，tools/debug/walk.mjs 以一般按鍵、選單按鈕和遊戲時鐘走訪四里。程式讀取門口與動物位置規劃動線，沒有直接改寫遊戲資料。第一輪回到海棠里 6 號，兩個怪物先後接近，兩發脈衝各擊中一隻，未能擊倒。tests/story.test.ts 重現後修正射程內的原目標優先規則。

第二輪在約第 3 秒進超市，第 21 秒到住宅，第 34 秒建立據點，51 秒取得五金行物資，69 秒回家製作，77、96、107 秒分別到公園、廢屋、工廠，126 秒回現場擊倒威脅，約 142 秒到倉庫。結算取整為 141 秒，安置一隻，集齊三段回音，完成 [天亮以前](screens/walk.jpg)。沒有捕獲瀏覽器錯誤。此路線知道目標位置，只進入一間目標住宅，不能代表首次遊玩長度。

## 選敵修正後的回歸

重新執行 lint、typecheck、Vitest 6 檔 15 項，Playwright 8 項，全部通過。E2E 本輪為 52 秒。WebGL 取樣低於上一輪，獨立以 Chrome WebGPU 再測，兩套資料均保留在 PERFORMANCE_REPORT。

## 交付版

補上居民外出、天氣返家和共用關係後，最後執行 pnpm lint、pnpm typecheck、pnpm test、pnpm test:e2e、pnpm build、pnpm test:production。6 個 Vitest 檔案共 16 項通過，9 項 Playwright 通過，正式包建置 37.67 秒且通過正式版操作測試。打包器提示引擎動態模組約 2993 kB。沒有發現阻擋遊戲運行或通關的 P0 / P1。步行測試在加入戶外居民前執行，交付版再跑 UI 通關、步行購物和獨立街坊測試。

## 2026-12-23 · 街景、犬隻與觸控

重新核對規格及驗收矩陣後，執行 pnpm lint、pnpm typecheck、pnpm test、pnpm assets:build、pnpm test:e2e、pnpm build、pnpm test:production。7 個 Vitest 檔案共 17 項通過。Playwright 全套 11 項通過，耗時 3 分鐘。正式包約 16 MB，最新建置 35.87 秒，保留 Babylon 約 3002 kB 模組大小、第三方指示與註解警告。

- 用觸控指標從出生點走到超市，測試購物、雙指跑步與轉向、取消手勢、旋轉、蹲下與起身、餵食、地圖、筆記、重開。另在 812 × 375 橫向以觸控按鈕通關，沿用固定種子、定位及加速步進，未測不間斷觸控步行通關。
- 手機模擬分別使用 WebKit WebGL 和 Chrome WebGPU 檢視橫直向畫面。正式包預覽以同機區域網路網址從兩種瀏覽器載入，操作蹲下、地圖、背包及重新開始，檢查沒有 window.fog、網路錯誤或頁面錯誤。不能由此推論另一台手機與該主機的網路一定互通。
- 觀察八種狗、貓、低頭進食、偽裝變形、追逐、日夜、雨、住宅、店面、公園、據點和結算。動畫保留個體 ID 與狀態，模型替換只作用於渲染。新增材質時發現反覆切換會累積貼圖，修正後八次皆穩定在 77 張。見 PERFORMANCE_REPORT。
- 全套測試後近看發現貓尾段落分離，改用連續截面。新增尾巴三角網格連通檢查時也找出貴賓犬尾端的獨立毛球，併入同一曲面。重建後只有這兩種動物的遠近 GLB 內容改變。重跑 18 個模型驗證、lint、typecheck、17 項 Vitest、quality 與 stream 兩項 E2E、正式建置、正式包操作和雙瀏覽器區網檢查均通過。近景已複查。


### 7A · 故事與心理恐怖

lint、typecheck、28 項 Vitest、assets:validate、build（37.46s）、17 項 Chrome E2E、test:production 通過。48 種子非擊殺路線與五種子脈衝路線通過。Chrome 驗證同一視角重按不會觸發、燈光比對後可餵食，見[凝視](phase7/Aevent.jpg)、[線索](phase7/Aclue.jpg)、[變形](phase7/Areveal.jpg)。近期事件淘汰方向錯誤曾讓停電重複，修正後重跑。未核可自然時長和事件音效，夥伴返家仍為舊行為。


### 7B · 行為、感染與返家

lint、typecheck、33 項 Vitest、assets:validate、build（31.82s）、18 項 Chrome E2E、test:production 通過。原始 5 項行為案例均失敗，修正後全過。[瀏覽器返家](phase7/Breturn.jpg)驗證仍在街上的同一實體到達據點，[80 種子全門口導航](phase7/nav-all.json)無卡住。未核可非平面地勢、居民進門過場與複數夥伴擁擠動線。


### 7C · 街景、角色及聲音

lint、typecheck、33 項 Vitest、assets:validate、build（23.92s）、19 項 Chrome E2E、test:production 通過。[角色及場景](screens/phase7-after)、[接地](phase7/contacts.json)及 Chrome 音訊生命週期已檢查。測試發現尾尖穿地後修正，未調整門檻。未核可獨立犬種原模、居民髮型與年齡跨度、實體裝置聽感及不平地形。

7D 實走，無傳送與調時。Chrome seed 77 的[脈衝路線](phase7/walk-after.log)走公園、廢屋與工廠。[錄音路線](phase7/trace-after.log)走寵物店、超市與停車場，沒有擊退敵人。兩條均實際救援一隻並完成結局。試走時使用鍵盤及 UI，讀取位置做導航。該輪的 109 與 140 秒是已知答案的快速路線，不能推估初次遊玩時長。


### 7D · 引導、地圖、筆記與操作

lint、typecheck、35 項 Vitest、assets:validate、build（29.22s）、22 項 Chrome E2E、test:production 通過。先證實非法數量會扣款，再以餘額、負重和庫存的原子操作修復。[WebGPU 照片](screens/phase7-after/film.jpg)及 [WebGL 照片](screens/phase7-after/film-gl.jpg)均檢查實際像素和重開清空。觸控模擬涵蓋拖曳中轉屏、死區、拍照、地圖與重新開始。未核可實體手機、獨立新玩家和長時遊玩。

### 7E · 失敗案例與重測

- 三隻夥伴曾進門重疊並選到同一睡位。修正後以同編號餘數三隻、遠距跟隨、返回及暫停回歸。實走另發現結算文字相連，修正統計間距，統一以已抵達的存活個體計數。實走測試曾在 React 結算已釋放 Scene 後讀取 window.fog，已將名字比對改到切斷訊號前取值，再斷言結局反映該名字、擊退數、處理方式及舊介面清除。兩條鍵盤路線重新走完。
- 長幀診斷曾遇到開發伺服器新增依賴時重載，以及並行分析器帶來記憶體壓力。停止額外分析頁面，將受控比較和長測分開記錄。重跑兩條 120 秒對照及限制綁定組後的 120 秒檢查。正式包在多個工作同時進行時曾有一次超市提示逾時，保留原斷言，加上按鍵計時、失敗畫面及錯誤診斷。詳見 [數據](PERFORMANCE_REPORT.md)。


### 7E · 轉場、資源及正式包

lint、typecheck、37 項 Vitest、assets:validate、build（41.03s）、24 項 Chrome E2E、test:production 通過。M2 Pro 上 [WebGPU](phase7/soak-WebGPU.json) 及 [WebGL 2](phase7/soak-WebGL.json) 各連續控制遊戲超過 30 分鐘，帶夥伴各進入 86 次、進食兩次、另重開三次，無瀏覽器錯誤。兩條鍵盤路線已重跑，見 [效能比較與限制](PERFORMANCE_REPORT.md)。未核可冷啟動停頓、群體 P99、長期 GPU 記憶體及實體手機。


### 7F · 最終回歸與發行審查

lint、typecheck、38 項 Vitest、assets:validate、build（25.12s）、25 項 Chrome E2E、test:production 通過。[場勘](screens/phase7-after/door-field.jpg)記錄一次叫聲，實際 Web Audio 播放一次。濾除沉睡及死亡個體，換場清空。見[品質報告](PRODUCTION_POLISH_REPORT.md)及[逐項測試](phase7/validation.json)。未核可原模與動作、冷啟動及群體長幀、初玩時長及行動實機。

場勘修復前的獨立重現使用種子 77，讓海棠里 6 號的動物睡著。在門外立即按 R，筆記仍顯示「狗鈴，屋內有動靜」。先加入失敗案例，再改動模擬、筆記、導演與混音器。field 測試還覆蓋醒來、進出、死亡後持續觀察。Playwright 初次讀取片段表時缺少 JSON 匯入類型，補上 ESM 屬性後，以原生 AudioBufferSourceNode.start 的實際 offset 核對播放次數和 UI。音檔清單實有 24 段，已更正授權文件。

正式包補驗使用本機 Vite preview，另以 Chrome 的 WebGPU 與 WebGL 2 啟動。開場讀取動物 GLB，實際 W、E、E 進入青田里超市，以按鈕購買狗飼料。兩次餘額都是 408，無 HTTP 失敗、頁面錯誤或 GPU 驗證錯誤。開局沒有 window.fog，localStorage 和 sessionStorage 項目數量為零。瀏覽器報告的畫布解析度分別是 1103 × 689 和 1280 × 800。見 [WebGPU](screens/phase7-after/dist-auto.jpg) 和 [WebGL 2](screens/phase7-after/dist-webgl.jpg)。

7F 聲源修正後重跑種子 77。反擊 140 秒，錄音 108 秒，皆餵食兩次、安置奶茶、調查三組線索並完成「天亮以前」。紀錄連結更新為最後一輪。[反擊](phase7/walk-after.log) · [錄音](phase7/trace-after.log)。80 個種子的 [2,560 條門口返程](phase7/nav-final.json)再次全數抵達。兩後端各 12 組實拍無缺檔，接地重測與 7C 的 contacts.json 相同。

### 持續生存 0 · 基線

原工作區 e6ecb08 加未提交的署名修正。lint、typecheck、38 項 Vitest、25 項 Chrome E2E、build（23.39 秒）、assets:validate 和 test:production 均通過。已檢視開場街道與柴犬，正式包實走進店購買後重開。保留原有美術、實機及初玩時長限制。接續 1，先驗證遊戲狀態重建，再串接儲存、選單與錯誤恢復。

### 持續生存 1 · 本機進度

三欄預覽、輪替備份、JSON 轉移、相片共用、版本遷移、死亡檢查點、時鐘和導航重建已接入。44 項 Vitest、靜態檢查、資產、build 及正式包重載和重開通過。首次 29 項 E2E 有 27 項過，新增測試把舊庫存與固定秒數當作前提。改查種子 77 的 10 → 9 及實際潛伏轉換，重跑存檔及相簿六項全過，含雙分頁。正式包觸控模擬另測禁止儲存、配額錯誤仍可匯出。見 [欄位](expansion/slots.jpg) 及 [主選單](expansion/phone-menu.jpg)。下一項為 2 的行動資源與幀時間，實機仍待驗。

### 持續生存 2 · 行動渲染及資源

自動與低耗、遠處動畫取樣、載入排程和模板釋放、室別傳染、WebGL 重建已接入。46 項 Vitest 及 30 項 E2E 全過。統一觸控判斷後複驗 3 項 E2E、單元、靜態檢查、資產、建置與正式包均過。見 [數據](PERFORMANCE_REPORT.md)、[復原](expansion/recovered.jpg)、[直向](expansion/ios-portrait.jpg) 與 [橫向](expansion/android-landscape.jpg)。桌面長測正在獨立副本執行，仍缺實機。接續 3 的章節與多結局。

### 持續生存 3 · 輪值表與第零號錄音

長篇五章、訊息研判、營地與救援、可製作的雙段偵測器、泵房和三種結局已接入。舊檔及原版短篇保留。九種種子的章節模擬、49 項 Vitest、31 項 E2E、建置、正式包、資產及靜態檢查通過。第一次 E2E 的開場提示蓋住街坊，已取消開場占用；原版揭露測試改走短篇，另驗長篇觸控與提前揭露防護。[手記](expansion/case.jpg)。實走發現同名犬和移動個體，已將 R 鎖定 ID、加入品種及重測。走圖工具繼續核對動物視線與章節時間，初玩時長未驗。下一項為 4 夥伴行動。

### 持續生存 4 · 夥伴搜尋與警戒

新增品種工作能力、個性差異、搜尋循跡、警戒攔截、傷勢照護、親密事件、隊伍與床位、在家吃糧。測出共用庫存先餵名單前方的問題，改餵最餓者。52 項 Vitest、32 項 E2E、資產、建置、正式包、靜態檢查全過。追加背包滿與切房取消搜尋測試後四項隊伍測試、lint 及型別再過。[觸控照護](expansion/guard.jpg)。接續 5 的據點發展與危機，時長和真機仍待驗。

### 持續生存 5 · 住所與求生循環

七種設施、補給、隔離、製作與兩次危機已接入。57 項 Vitest、33 項 E2E、靜態檢查、資產、建置及正式包通過。重載畫面曾出現站牌 02 與據點三階不符，改共用等階，後續重拍、觸控重載、lint 及型別通過。見 [住所](expansion/settlement.jpg) 及 [泵房](expansion/pump.jpg)。實走回訪異變者距離 6.52 公尺，原本超出 5.6 公尺錄音有效範圍，已補提示與走近操作。接續 6 四里事件及不同住宅。
