# 實測紀錄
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
