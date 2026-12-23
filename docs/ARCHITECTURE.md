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

居民以住戶 ID 保存關係、警戒和戶內位置。戶外投影以時段、災變、天氣及住戶路線計算，最多顯示五人。engine/neighbors.ts 重用人物薄實例，街上和室內共用個體，不另建平行的對話狀態。
