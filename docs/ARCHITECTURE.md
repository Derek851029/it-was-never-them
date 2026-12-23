# 單局架構

apps/game/src/main.tsx 掛載 React。packages/ui/index.tsx 持有當局 Game 參考，初始化時動態載入引擎。Zustand 只推送 UI 更新訊號。模擬不讀 DOM，也不依賴 Babylon。改動完成後在事件邊界或約每 100 ms 更新顯示。

|模組|唯一責任|
|---|---|
|shared、content|平面座標、亂數、品種和商品|
|world|地塊、室內配置、街道空間索引、碰撞與可視範圍|
|gameplay|負重、格數、庫存及消耗|
|ai|建立動物與居民、可視線、方格通路、日常行為|
|simulation/index|單局時鐘、輸入與系統調度|
|simulation/life|感知、觀察、交易與關係|
|simulation/outbreak|暴露來源、病程、異常、追擊與攻擊|
|simulation/story|目標條件、夥伴命令、物資、據點與終局|
|engine|渲染投影、場景、音訊和輸入訂閱|
|ui|主選單、HUD、功能面板和結局|

Game 負責所有可變規則資料。建築陣列索引是門牌 ID，室外 ID 為 -1。動物 ID 對應當局陣列位置，死亡後保留事件與身份。室內外轉換只改目前房間和跟隨中的夥伴，渲染器依 ID 建立與回收模型。感染只在同一房間或共同戶外空間比對接觸。

結算時卸載 canvas，AbortController 停止輸入、時鐘、音訊和 Babylon 場景，React 用最後的資料列出統計。離開結算後釋放舊局參考。沒有持久化遊戲的 I/O。規則測試直接建立 Game，E2E 以真實瀏覽器操作同一組方法，正式版不暴露 window.fog。

居民以住戶 ID 保存關係、警戒和戶內位置。戶外投影以時段、災變、天氣及住戶路線計算，最多顯示五人。engine/neighbors.ts 以 seed 和住戶 ID 決定衣著與身材，繪製獨立骨架，街上和室內共用個體，不另建平行的對話狀態。

## 視覺資源的生命週期

- assets/processed/registry.json 依品種列出近遠模型與語意映射。catalog.json 是 35 個 GLB 的建置清單，包含來源、版本、材質圖尺寸、關節、動作、包圍盒、三角面與檔案大小。
- library.ts 以場景為快取邊界，合併同一 URL 的進行中請求。預熱初始可見主體及附近交通工具，後續連續兩幀需要才發出請求。完成下載僅留下模板。使用者已離開的房間不會被非同步回應重新建立。模板保留至換局，實例由各自投影銷毀。
- actors.ts 距離切換使用畫質門檻和 1 m 遲滯。mixer.ts 按模擬時間取樣骨架軌道、插值和混合。切換只沿用時鐘及根姿態。pet.ts 在基礎軌道上加線索或異變偏移，讀取 Game.change 和 Game.clue。模型根節點留有 animalId，供第一人稱選取。ground.ts 與街道、地毯和室內地板高度對齊。
- kit.ts 以地塊與材質為一組建立薄實例，批次各自擁有 Geometry 和矩陣緩衝，模板材質留在場景內。音效、導航、住戶關係、感染及背包仍依模擬控制。材質使用本地 HDR 和線性 ARM、Normal 通道，色彩圖用 sRGB。部分原有招牌及窗景仍為繪製的 StandardMaterial。
