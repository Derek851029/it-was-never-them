# 美術檢查 · 霧港

## 街景與犬隻更新

![沿街商店](screens/avenue.jpg)

[街口](screens/street-day.jpg) 可見燈箱、商品海報、櫥窗貨架、鋁框百葉、路樹、格柵與遠樓。天空以程序雲層生成。街窗反射為材質圖案，玻璃內的商品不會跟著庫存數量改變。遠樓是背景，部分立面重複。較慢的繪圖裝置會關閉即時投影，保留腳下與店面的柔和陰影。

[直式操作](screens/touch-portrait.jpg) · [橫式操作](screens/touch-landscape.jpg) · [蹲下看柴犬](screens/touch-dog.jpg) · [觸控管理據點](screens/mobile-home.jpg) · [觸控結局](screens/mobile-ending.jpg)

## 實際畫面

|項目|紀錄與觀察|
|---|---|
|[封面](screens/menu.jpg)、[街道](screens/street-day.jpg)|封面採用既有生成插畫。遊戲是 Babylon 即時模型，繁中招牌、斑馬線、遮雨棚、路緣與樓層可辨。|
|[住宅](screens/住宅.jpg)、[公園](screens/公園.jpg)|住宅有客廳、隔牆、床與木地板。公園有樹蔭與長椅。戶型主要以左右翻轉變化。|
|[超市](screens/超市.jpg)、[寵物店](screens/寵物店.jpg)|貨架有分區招牌與多色商品，結帳在 E 介面。商品仍是簡化罐裝與盒裝。|
|[餵食](screens/eat.jpg)、[變形](screens/morph.jpg)、[追逐](screens/hunt.jpg)|進食時低頭，變形時拉長頸部、背刺展開、材質變暗，追擊和撲擊改變姿勢。|
|[夜雨](screens/night.jpg)、[背包](screens/bag.jpg)、[住所管理](screens/home.jpg)|夜間仍可讀招牌，商品與物資按當局顯示。|
|[失敗](screens/death.jpg)、[通關](screens/ending.jpg)|結算後顯示統計、重開與主選單。|

## 模型清單

|黃金獵犬|柴犬|米克斯|
|---|---|---|
|![](screens/pet0.jpg)|![](screens/pet1.jpg)|![](screens/pet2.jpg)|
|柯基|貴賓犬|邊境牧羊犬|
|![](screens/pet3.jpg)|![](screens/pet4.jpg)|![](screens/pet5.jpg)|
|哈士奇|拉布拉多|虎斑貓|
|![](screens/pet6.jpg)|![](screens/pet7.jpg)|![](screens/pet8.jpg)|

這組由測試切換同一個體外觀，以相近距離比較。每個品種提供近遠兩版，骨架含軀幹、頭、雙耳、尾、四肢和新增的四個腕跗關節。犬隻使用截面曲線區別胸腰、吻部、腿型、耳型與尾巴，搭配分區毛色、灰階毛流及眼鼻細節。檔內有 13 組動作通道，遊戲以骨架程序控制合成姿勢。實測頭部旋轉在 80 次取樣中有 80 種數值。深色品種在逆光下五官曾難以辨識，已調整毛色與眉斑。

## 資源層級與限制

封面與三張實景材質來源見 ASSET_LICENSES。模型、街道模組、粒子和音效由本專案產生。驗收圖檔來自本機 Chromium 和 Chrome。故障備援使用簡化球體，只在 GLB 無法載入時使用，沒有計入品種數。

目前是程序化的半寫實風格。居民由臉部、頭髮、衣服、手腳與鞋子組成，每人以一組動態矩陣和顏色緩衝繪製。背景遠樓和合成叫聲仍為暫用資源。毛流來自貼圖，沒有逐根毛髮、足部 IK 或臉部表情控制。轉身或坐臥時足部仍可能有輕微滑動。未做全姿勢逐幀穿插測量。貼圖與封面精細度高於模型。改善順序為四足網格與貼地、精修居民的臉部和服裝、增加房型和店面差異、以具授權的環境錄音改善聽感。

前版另以安裝的 Chrome 啟用 WebGPU 拍攝 [青田里](screens/chrome.jpg)，以及以 WebGL 走完整局取得 [通關統計](screens/walk.jpg)。兩種後端都能渲染街道和角色。未以 WebGPU 重跑全部流程。

[居民對話](screens/neighbor.jpg) 畫面可見街坊、機車、盆景與門前貓牌。下雨時居民會回家，關係隨住戶保留。
