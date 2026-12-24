你現在是一位資深遊戲製作人、Game Designer、Technical Artist、
Gameplay Engineer、AI Engineer、3D Environment Artist
及 Software Architect。

請從零開始設計並實作一款具備完整遊戲循環、
可持續擴充且實際可以遊玩的 3D 第一人稱網頁遊戲。

遊戲暫定名稱：

牠不是牠
It Was Never Them

Project Slug：it-was-never-them

你必須實際建立專案、安裝依賴、取得美術資源、
自動生成及轉換模型、建立遊戲場景、實作遊戲功能、
執行測試、啟動遊戲、檢查畫面並修正問題。

不要只產出規劃文件、程式碼範例、靜態展示頁面，
或只能在空白 3D 場景移動的技術 Demo。

在沒有重大阻礙的情況下，自行做出合理的技術決策，
依照實作階段持續開發，不需要每個階段向我確認。

我是獨立開發者，希望盡可能由你完成所有工作，
包含程式、美術資源取得、建模、動畫、音效及整合。

不得要求我另外手動準備必要的美術資源。

==================================================
1. 遊戲核心概念
==================================================

遊戲背景設定於一座大型、具有現實街景與都市規劃邏輯的城市。

城市中有大量家庭飼養動物，以狗狗為主，
包含不同品種、不同體型、不同毛色及各種米克斯。

玩家是一位非常喜歡小動物的普通人。

遊戲前期的主要目標是探索城市、尋找飼養動物的家庭、
取得適當的動物食物，進入虛構住宅關卡餵食小動物，
並且避免被居民發現。

玩家不能直接知道每間住宅是否飼養動物，
必須先進行場勘、觀察及蒐集線索。

部分住宅會有動物相關吊飾或裝飾，
部分住宅則沒有任何明顯線索。

然而，城市中並非所有動物都是真正的動物。

有些是模仿正常動物外觀及行為的未知生物。

玩家必須透過動物習性、行為、聲音及超自然異常，
判斷面前的動物是否是真實動物。

當玩家餵食偽裝動物時，可能觸發變形事件。

偽裝動物會揭露怪物形態、追逐及攻擊玩家。
如果玩家無法逃離，將遭到致命攻擊並結束本局遊戲。

偽裝動物與怪物接觸其他正常動物時，
可能造成感染，使動物逐漸變異成怪物。

只有少數特殊動物具有永久免疫能力。

隨著感染擴散，城市逐漸崩壞。

玩家必須與倖存的正常動物建立信任，
帶著牠們躲避怪物、尋找安全住所、搜集食物、
生存物資及工具，建立據點並逐漸展開反擊。

最終需要揭露災變背後的原因，
消滅或阻止偽裝生物，並保護動物夥伴。

==================================================
2. 遊戲定位與核心原則
==================================================

遊戲類型：

- 3D 第一人稱
- 開放城市探索
- 潛行
- 心理恐怖
- 動物行為觀察與推理
- 動物養成及情感連結
- 生存與資源管理
- 動態感染模擬
- 程序化世界生成
- Run-based Survival Horror
- 單人遊戲

平台：

- Desktop Web 優先
- 鍵盤及滑鼠操作
- 繁體中文優先
- 預留英文 i18n
- 不要求安裝遊戲客戶端
- 不需要登入
- 不需要後端
- 不需要資料庫
- 不需要網路多人遊戲

遊戲核心原則：

1. 前期必須具有溫馨、安全及令人放鬆的感覺。
2. 恐怖氣氛必須循序漸進。
3. 不得過早揭露所有遊戲真相。
4. 動物必須具備足以產生情感連結的行為。
5. 玩家無法透過單一簡單規則辨識所有偽裝生物。
6. 感染及城市變化必須具有合理的因果關係。
7. 前期以探索、觀察及逃避危險為主。
8. 中後期才逐漸進入生存及反擊階段。
9. 每局遊戲應該產生不同的故事及體驗。
10. 美術品質、效能及可玩性必須取得平衡。

恐怖感主要來自：

- 不確定性
- 動物行為異常
- 熟悉的動物突然發生變化
- 城市環境逐漸崩壞
- 聲音與氣氛
- 玩家與動物之間的情感連結

不要只依賴血腥畫面及 Jump Scare。

==================================================
3. 技術選型
==================================================

使用：

- TypeScript Strict Mode
- pnpm Workspace
- Vite
- React
- Babylon.js
- Babylon.js Havok Physics
- NavMesh Navigation
- WebGPU with WebGL 2 fallback
- Zustand
- Zod
- Vitest
- Playwright
- ESLint
- Prettier

美術工具及輔助流程：

- Python
- Blender CLI
- Blender Python API
- glTF / GLB
- glTF Transform 或適合的資源處理工具
- Draco / Meshopt，視資源與相容性採用
- KTX2 壓縮貼圖，視需要採用

其他技術需要時自行評估，
不得為了技術堆疊而加入不必要的依賴。

使用 Babylon.js 管理：

- 3D Rendering
- Game Loop
- Scene Management
- Lighting
- Shadows
- Character Controller
- Animation
- Collision
- Physics
- Navigation
- Raycasting
- Particle Effects
- Spatial Audio

React 僅負責遊戲 UI：

- 主選單
- HUD
- 背包
- 商店
- 地圖
- 任務
- 動物圖鑑
- 觀察筆記
- 遊戲設定
- 據點管理

不可透過 React state 管理每一幀的遊戲世界。

遊戲核心、世界模擬及渲染必須有明確的責任分離。

使用適當的 Fixed Timestep、
Simulation Tick 及 Render Interpolation 策略。

確認所有套件版本與 API 的實際相容性，
不要使用不存在或已淘汰的方法。

==================================================
4. 專案架構
==================================================

建立獨立 pnpm Monorepo。

建議結構：

apps/
  game/

packages/
  engine/
  simulation/
  world/
  gameplay/
  ai/
  content/
  ui/
  shared/

tools/
  asset-pipeline/
  world-generation/
  debug/

assets/
  source/
  processed/
  models/
  textures/
  animations/
  audio/

docs/
  GDD.md
  TDD.md
  ARCHITECTURE.md
  GAMEPLAY_RULES.md
  ROADMAP.md
  ASSET_LICENSES.md
  ASSET_QUALITY_REPORT.md
  PERFORMANCE_REPORT.md

AGENTS.md
README.md

架構應具備：

- 明確的 Domain Boundaries
- 單向依賴
- 嚴格型別
- 資料驅動設計
- 可獨立測試的遊戲規則
- Asset Registry
- Entity ID
- Event System
- Game Session Lifecycle
- World State
- Simulation Clock
- Seeded Random Number Generator

可以採用輕量 ECS 或適合的 Entity Component 架構，
由你依照實際複雜度做出合理決策。

避免：

- 循環依賴
- 過度抽象
- 巨型單一 GameManager
- 無限制的全域狀態
- 重複的世界資料來源
- 為未來尚未確認的功能過早設計複雜架構

建立 AGENTS.md，記錄專案工程規則、
開發流程、測試要求及跨系統不變條件。

==================================================
5. 本機旅程與世界生命週期
==================================================

同一源以 localStorage 管理三個獨立欄位。Game 是唯一遊戲狀態來源。
只寫入經版本化的資料。重新整理回主選單，可選繼續、匯入、匯出、管理、復原或建立新局。
保存實體、遊戲時鐘及亂數游標、感染因果、探索、關係、物資、設定與任務。
新遊戲及重新開始只使用全新世界資料。舊存檔須確認才能覆蓋或刪除。
允許安全時手動存檔。自動存檔涵蓋里程碑、進據點、暫停、背景與定期檢查。
死亡可重回最近安全點。讀檔時重建場景，離線不計時。錯誤必須可見且保留最近有效資料。
不使用 IndexedDB、SessionStorage、資料庫、帳號、雲端同步、後端或 Cookie 進度。

每局預設使用新的 World Seed。

開發模式可以指定 Seed 以重現問題。

隨機生成：

- 城市街區
- 建築配置
- 住宅內部格局
- 家庭
- 居民
- 動物品種
- 動物外觀
- 動物個性
- 動物位置
- 偽裝動物
- 免疫動物
- 感染源
- 商店物資
- 異常事件
- 故事分支

生成必須受到合理規則約束。

不能因為隨機生成造成：

- 沒有必要商店
- 無法取得必要資源
- 無法進入重要區域
- 所有動物已經感染
- 沒有免疫動物
- 開場直接陷入無法逃離的危險
- 無法完成遊戲必要目標

同一局內必須保留完整的世界邏輯狀態。

Chunk Unload 只能卸載相應的渲染物件、
物理物件及高頻率 AI。

不得刪除已發生的遊戲事件及 Entity 狀態。

Game Session 結束時必須：

- Dispose Babylon.js Scene
- 釋放 GPU 資源
- 清除 Entity Registry
- 移除 Physics Objects
- 移除 Navigation Agents
- 移除 Event Listeners
- 停止 Simulation
- 停止 Audio
- 清除 Timers
- 清除上一局所有 Gameplay State

靜態資源可以使用 HTTP Cache、
Runtime Asset Cache 及正常的建置快取。

但不得利用快取保留上一局的遊戲資料。

主線初玩設計目標為 90 至 150 分鐘，含支線探索 3 至 5 小時，每次 10 至 30 分鐘可留下成果。需分章自然實測，
可透過設定調整時間及難度。

不得為了固定時間強制提前結束玩家的合理探索。

遊戲內可以 Pause，
離開後可在同一裝置續玩，或用 JSON 移轉。

==================================================
6. 全自動美術資源策略
==================================================

我不希望另外進行人工建模、手動下載素材、
製作貼圖、綁定骨架、製作動畫或操作 Blender GUI。

你必須負責美術資源取得與整合。

資源取得優先順序：

1. 合法且免費、可供商業使用的現有素材。
2. 具有骨架及動畫的 GLB / glTF 模型。
3. 可轉換的 FBX / Blend 模型。
4. 程序化生成的模型及材質。
5. 修改合法的基礎模型以產生不同變體。
6. 執行環境具有相關工具時，使用 AI 生成資源。

優先搜尋：

- Quaternius
- Kenney
- Poly Haven
- OpenGameArt
- Sketchfab 中授權明確的可下載素材
- 其他合法且授權明確的開放資源

不要直接取用商業遊戲的專有資源。

不得使用授權不明、來源不明或侵權素材。

未經我的同意：

- 不購買付費素材
- 不建立第三方帳號
- 不使用付費 API
- 不加入需要秘密 API Key 才能執行的必要功能

有可使用的網路及工具時，主動取得資源。

若網路、授權或工具環境限制下載，
建立具有足夠辨識度的程序化替代素材。

不可因素材取得失敗而停止整個遊戲工程。

建立 docs/ASSET_LICENSES.md，
記錄每個外部素材的：

- Asset ID
- 名稱
- 作者
- 原始來源
- 授權
- 下載日期
- 修改紀錄
- 是否需要 Attribution
- 是否允許重新散布

==================================================
7. 自動化 Asset Pipeline
==================================================

建立 tools/asset-pipeline/。

提供實際可執行的指令：

pnpm assets:fetch
pnpm assets:generate
pnpm assets:convert
pnpm assets:optimize
pnpm assets:validate
pnpm assets:build

完整流程包含：

- 資源查找及授權確認
- 下載
- 解壓縮
- 檔案格式驗證
- GLB / glTF 格式轉換
- 模型尺寸統一
- 座標方向統一
- Pivot / Origin 設定
- 材質整理
- Texture Compression
- 骨架檢查
- 動畫名稱映射
- Collision Mesh 生成
- LOD 生成
- 模型壓縮
- Asset Registry 更新
- 授權記錄
- 模型及動畫載入測試

流程必須可重複執行。

避免每次 pnpm dev 或 build 都重新下載資源。

必須驗證下載檔案的來源、類型及完整性。

不得直接執行不明來源的下載腳本或程式。

如果 Blender 已安裝，使用：

blender --background --python SCRIPT_PATH

透過 Blender Python API 實作：

- Mesh Generation
- UV Mapping
- Material Assignment
- Mesh Decimation
- Armature Binding
- Animation Retargeting
- Keyframe Animation
- Shape Keys
- GLB Export

不要求使用者手動操作 Blender GUI。

若 Blender 不可使用，
使用 JavaScript、Python 或其他適當工具替代。

建立統一 Asset Registry：

- Asset ID
- Asset Type
- Model Path
- Texture Path
- Animation Mapping
- Collider Definition
- LOD Definition
- Model Bounds
- Skeleton Definition
- License
- Fallback Asset

資源缺失不得造成遊戲無法啟動。

==================================================
8. 美術方向
==================================================

採用半寫實風格。

希望城市具有台灣及東亞都市的真實生活感。

美術要求：

- 合理的建築比例
- 自然的道路及住宅布局
- 有細節的環境物件
- 自然的室內外光影
- 可辨識的動物品種
- 可愛且具有情感表現的動物
- 真實感與瀏覽器效能的平衡
- 恐怖氣氛逐漸加深
- 避免過度卡通化
- 避免畫面永久處於極暗狀態

如果現成免費素材風格不一致，
透過材質、光影、色彩、模型處理或替代資源統一風格。

不可將最終城市製作成大量無細節方塊。

程序化幾何可以作為基礎，
但應建立建築細節、材質及環境物件。

暫用資源必須清楚標記，
不得將 Proxy Model 的存在等同於美術完成。

==================================================
9. 城市與程序化世界生成
==================================================

建立具備現實都市規劃邏輯的虛構城市。

可使用合法公開的街道布局、地理特徵及建築風格作為參考。

真正的住宅內部、住戶、寵物分布及住宅關卡全部虛構。

城市包含：

- 主要道路
- 巷弄
- 路口
- 人行道
- 住宅區
- 公寓
- 透天住宅
- 庭院
- 商業區
- 超市
- 便利商店
- 寵物店
- 五金行
- 公園
- 停車場
- 工業區
- 倉庫
- 廢棄建築
- 可建立安全據點的空間

建立 Modular Environment Kit：

- 外牆
- 內牆
- 地板
- 屋頂
- 門
- 窗戶
- 樓梯
- 陽台
- 店面
- 路燈
- 電線桿
- 招牌
- 圍牆
- 汽車
- 機車
- 植栽
- 家具
- 貨架
- 商店商品
- 寵物用品
- 動物吊飾

利用模組化物件及程序化生成規則，
組裝多樣且合理的城市街景。

實作：

- Seeded Procedural Generation
- Chunk Streaming
- Road Network
- Building Archetypes
- Interior Generation
- Interior Instancing
- Spatial Indexing
- Frustum Culling
- Level of Detail
- Thin Instances / GPU Instancing
- Object Pooling
- Asset Caching
- World State Persistence Within Current Session

相同 Seed 及相同世界設定必須重現初始城市。

不同 Seed 應產生具有合理差異的世界。

城市必要道路必須連通。

住宅內部不能只有無意義的隨機房間，
應符合合理的房間用途及動線。

第一個完整可玩版本至少包含：

- 4 個完整可探索街區
- 20 棟以上建築物
- 10 間以上可進入住宅
- 1 間超市
- 1 間寵物店
- 1 間五金行
- 1 座公園
- 1 個倉庫
- 1 個玩家初始住所

核心架構需設計成可擴充至數百個街區，
不代表第一版必須實際載入數百個街區。

依照效能及生成結果逐步擴大城市。

==================================================
10. 第一人稱角色控制
==================================================

基本操作：

- WASD：移動
- Mouse：控制視角
- Shift：奔跑
- Ctrl / C：蹲下
- Space：跳躍
- E：互動
- F：手電筒
- Tab：背包
- M：地圖
- J：觀察筆記
- 1-5：快捷道具
- Esc：暫停及解除 Pointer Lock

其他必要操作自行合理安排。

實作：

- Pointer Lock
- Character Controller
- Character Collision
- Gravity
- Movement Speed
- Stamina
- Health
- Hunger
- Noise Level
- Visibility
- Inventory
- Equipped Item
- Status Effects

玩家不得：

- 穿過牆壁
- 穿過地板
- 非預期穿過門
- 卡入常見場景幾何
- 因 UI 開啟而持續非預期移動
- 因 Pointer Lock 遺失而無法繼續操作

提供：

- Mouse Sensitivity
- FOV
- Graphics Quality
- Audio Volume
- Head Bob Toggle
- Motion Blur Toggle

首次遊戲必須提供簡單且可操作的教學。

==================================================
11. 時間與天氣
==================================================

建立完整的世界時間系統。

預設一個遊戲日約為 24 分鐘，
可透過 Game Configuration 調整。

實作：

- 清晨
- 白天
- 黃昏
- 夜晚
- 晴天
- 陰天
- 下雨
- 霧氣

時間及天氣影響：

- NPC 活動
- 商店營業狀態
- 動物行為
- 怪物活動
- 視線
- 光影
- 環境聲音
- 探索難度

場景光影應隨時間自然改變。

不要每次天氣或時間變化都重建完整場景。

使用 Simulation Clock，不直接依賴真實系統時間
決定所有遊戲邏輯。

暫停時必須正確停止需要停止的遊戲系統。

==================================================
12. 家庭及住宅
==================================================

每間住宅擁有獨立的 Household Entity。

資料包含：

- Household ID
- Building ID
- Resident IDs
- Animal IDs
- Decoration Types
- Animal Areas
- Current State
- Exploration State
- Infection State
- Observation History

部分住宅外部存在：

- 狗狗吊飾
- 貓咪吊飾
- 動物相關警示牌
- 動物裝飾

但這些線索不保證正確。

可能出現：

- 有狗吊飾但已沒有狗
- 沒有吊飾但飼養多隻動物
- 原本的動物已遭偽裝生物取代
- 飼養的動物已經感染
- 裝飾與實際動物種類不符

建立可互動的虛構住宅關卡。

包含：

- 住宅互動入口
- 室內格局
- 居民 NPC
- 遊戲化潛行區域
- 居民警戒
- 動物活動區域
- 可觀察線索
- 遊戲化探索及離開條件

玩家在虛構住宅關卡中被居民發現時，
可能產生警告、探索中止、
關係下降或其他合理的遊戲後果。

所有住宅潛行機制均為虛構遊戲規則。

==================================================
13. 場勘及觀察系統
==================================================

場勘必須是核心遊戲循環之一。

玩家不能直接知道所有住宅的資訊。

可以透過：

- 觀察動物吊飾
- 遊戲內公開可見的動物
- 動物叫聲
- 城市 NPC 對話
- 虛構關卡中的線索
- 動物行為
- 先前的觀察記錄
- 異常事件

取得不完整的資訊。

建立 Observation Journal。

每筆紀錄包含：

- 目標 ID
- 發現位置
- 發現時間
- 動物外觀
- 已觀察到的行為
- 可疑線索
- 玩家自行標記的判斷
- 歷史觀察紀錄

玩家可以將住宅或動物標記為：

- 未調查
- 需要進一步觀察
- 可能正常
- 可能異常
- 已確認危險

這些屬於玩家自己的判斷，
而非遊戲直接公佈的真實身份。

地圖及筆記不得直接洩漏隱藏狀態。

==================================================
14. 商店、物資及背包
==================================================

玩家必須先取得合適的食物，
才可以餵食各種動物。

建立：

- 超市
- 寵物店
- 便利商店
- 五金行
- 可搜集物資的遊戲場景

商店及道具包含：

- 狗飼料
- 狗罐頭
- 狗零食
- 貓飼料
- 貓罐頭
- 飲用水
- 玩家食物
- 手電筒
- 電池
- 醫療用品
- 維修工具
- 遊戲化防禦用品
- 據點建設材料

實作：

- Currency
- Item Catalog
- Inventory Slots
- Stackable Items
- Item Weight
- Shop Stock
- Pricing
- Purchase Transaction
- Shop Restocking
- Loot Tables
- Item Durability
- Item Consumption
- Equipment Slots

商品及效果必須資料驅動。

正確處理：

- 金額不足
- 食物種類不符
- 商品缺貨
- 背包已滿
- 道具損壞
- 重複購買
- 重複消耗
- 互動中斷

災變後，部分商店停止營業，
商店補貨減少，遊戲逐漸轉向生存搜集。

==================================================
15. 動物種類及個體設計
==================================================

動物以狗為主要內容。

第一版至少提供以下 8 種可辨識的狗狗外觀：

- 黃金獵犬
- 柴犬
- 台灣米克斯
- 柯基
- 貴賓犬
- 邊境牧羊犬
- 哈士奇
- 拉布拉多

另外支援貓咪。

未來可加入其他可愛小動物。

每隻動物擁有獨立的：

- ID
- Name
- Species
- Breed
- Appearance
- Personality
- Age
- Health
- Hunger
- Energy
- Fear
- Trust
- Aggression
- Curiosity
- Food Preferences
- Social Behavior
- Household ID
- Owner ID
- Infection State
- Immunity
- Current Goal
- Memory
- Player Relationship

動物具有可持續存在的身份。

在同一局遊戲中，不得因為 Chunk Unload、
場景切換或重新生成而改變動物身份。

品種只能影響行為傾向，
不能完全決定個性。

同品種動物也應具有不同的：

- 毛色
- 體型
- 個性
- 習慣
- 親人程度
- 食物偏好
- 活動頻率

優先使用合適的品種模型。

不要只依靠拉伸單一模型來假裝所有品種。

米克斯可利用相容模型及程序化變體，
生成更多不同外觀。

==================================================
16. 動物模型及動畫自動化
==================================================

優先取得已具備四足動物骨架及動畫的模型。

建立 Animal Appearance Definition：

- Breed
- Base Model
- Fur Color
- Body Scale
- Head Shape
- Ear Shape
- Tail Shape
- Leg Proportion
- Skeleton Mapping
- Animation Mapping

不同模型間的動畫必須確認骨架相容性。

必要時透過 Blender Python API 進行 Retargeting。

不要強行套用不合適的人形動畫或骨架。

至少實作：

- Idle
- Walk
- Run
- Sit
- Sleep
- Eat
- Drink
- Look Around
- Bark / Vocalize
- Fear
- Follow
- Interact
- Hurt Reaction

當現有素材缺少特定動畫時，
透過合法既有動畫、Blender 腳本或程序化動畫補足。

實作：

- Animation State Machine
- Animation Blending
- Animation Speed Matching
- Look At
- Head Movement
- 尾巴及耳朵的輔助動畫

實際驗證：

- 骨架正確
- 動畫可以播放
- 身體沒有明顯破圖
- 腳掌不會嚴重穿過地面
- 動物朝向正確
- 移動速度與動畫匹配
- 動作切換合理
- 模型大小符合場景比例

動物不能只有模型而沒有實際行為及動畫。

==================================================
17. 動物 AI
==================================================

不得依賴外部大型語言模型 API
來控制每隻動物的即時行為。

使用適合的：

- Finite State Machine
- Utility AI
- Behavior Tree
- Navigation Mesh
- Perception System
- Goal Selection
- Memory System

依照實際需求選擇組合，
不要求為了形式而同時實作所有框架。

動物可以：

- 尋找食物
- 喝水
- 睡眠
- 休息
- 漫遊
- 觀察
- 接近熟悉的人
- 遠離陌生人
- 逃離危險
- 與其他動物互動
- 對聲音做出反應
- 尋找安全區域
- 跟隨玩家
- 等待玩家
- 尋找主人
- 記住曾經發生的事件

動物行為應由多個狀態綜合影響。

不可只使用固定循環讓所有動物執行相同行為。

實作 Navigation Recovery，
處理動物無法抵達目標或卡住的情況。

採用 AI 更新頻率分級及 CPU Budget，
避免每隻動物每一幀執行完整決策。

==================================================
18. 偽裝動物
==================================================

偽裝動物為本遊戲最核心的系統。

建立四個階級：

Level 1：低階模仿者

- 模仿動物外型
- 行為錯誤較明顯
- 無法完整重現正常動物反應

Level 2：進階模仿者

- 能模仿移動與叫聲
- 能模仿部分正常習慣
- 偶爾出現超自然異常

Level 3：高階模仿者

- 可長時間維持正常外觀
- 擁有更接近正常動物的行為
- 需要多項線索才能合理判斷

Level 4：特殊個體

- 擁有獨立規則
- 可能模仿玩家曾經熟悉的動物
- 能對世界及故事事件產生特殊影響

建立 Anomaly System。

異常行為可以包含：

- 呼吸動畫缺失
- 不合理的長時間靜止
- 眼睛出現超自然異常
- 影子與本體不同步
- 叫聲與外觀不符
- 模仿人類語音
- 異常關節變形
- 不合理的瞬間移動
- 不符合物理規則的互動
- 周圍動物出現特殊恐懼反應

每隻偽裝動物擁有不同異常組合、
異常出現時機及模仿程度。

異常必須具備實際的：

- 視覺表現
- 聲音表現
- 動畫表現
- 行為表現

不能只有文字顯示異常。

普通動物的怕生、吠叫、不親人、
疲倦或拒絕食物等自然行為，
不得直接等同於偽裝動物。

玩家必須能透過觀察取得公平的判斷機會。

不允許毫無可觀察線索的任意死亡陷阱。

難度可調整異常頻率及辨識難度。

但不能讓核心推理規則失去一致性。

==================================================
19. 偽裝生物變形及怪物動畫
==================================================

偽裝生物應優先重用相容的正常動物模型。

建立能在 Runtime 改變的怪物形態。

使用：

- Morph Targets
- Shape Keys
- Skeletal Animation
- Vertex Deformation
- Material Mutation
- Procedural Animation
- Particle Effects
- Lighting Effects
- Spatial Audio

變形前後必須維持同一 Entity Identity。

不得因為從正常動物變成怪物，
造成動物資料、感染來源或事件紀錄消失。

怪物設計須具有一致的生物及恐怖風格。

不能只將正常模型放大、
改成紅色或增加數值就視為完成。

變形應具備可辨識的動畫、材質、
聲音及行為變化。

恐怖表現不必依賴大量血腥畫面。

==================================================
20. 餵食系統
==================================================

完整遊戲流程：

1. 玩家取得食物。
2. 玩家尋找動物。
3. 玩家觀察動物行為。
4. 玩家選擇合適的食物。
5. 玩家進行餵食互動。
6. 動物依照自身狀態做出反應。
7. 正確消耗物品並更新動物狀態。

正常動物：

- 可能接受或拒絕食物
- 降低飢餓值
- 提升信任
- 產生相應動畫及聲音
- 記住玩家的互動

食物不合適時：

- 拒絕
- 不同的信任反應
- 提供合理的遊戲 UI 回饋

偽裝動物：

- 可能藉餵食互動觸發身份揭露
- 變形成怪物
- 進入追逐或攻擊狀態
- 玩家需要逃離或使用已取得的遊戲道具
- 玩家遭受致命攻擊時結束本局遊戲

餵食不得透過 UI 在玩家決定前
直接揭露真實動物身份。

處理重複互動、動畫中斷、
動物離開、玩家死亡及道具消耗一致性。

==================================================
21. 感染與世界模擬
==================================================

建立獨立且資料驅動的 Infection Simulation。

感染狀態：

- Healthy
- Exposed
- Incubating
- Symptomatic
- Transformed
- Immune

區分兩種來源：

- 原生偽裝生物
- 受感染後變異的動物

偽裝生物或怪物接觸正常動物時，
依照感染規則產生 Exposure。

Exposure 不一定立即造成變形。

支援：

- Exposure Threshold
- Infection Probability
- Incubation Duration
- Symptom Progression
- Transmission Rules
- Transformation Conditions

動物進入感染潛伏期後，
可能逐漸出現行為、聲音或外觀變化。

不得所有感染一律立即完成。

部分動物具有永久免疫能力。

玩家無法直接從 UI 查看免疫屬性。

感染必須具備合理的事件因果關係。

不可以因為劇情方便，
直接將沒有合理感染來源的正常動物任意改成怪物。

實作：

- Loaded Area Simulation
- Offscreen Abstract Simulation
- Infection Event Log
- Seeded Randomness
- Simulation LOD
- Entity State Transition Validation

未載入區域使用低頻率抽象模擬，
不建立完整的 3D Entity。

當區域重新載入時，恢復正確的動物狀態。

不同模擬層級不得產生自相矛盾的感染事件。

感染擴散速度需具有合理上限、
難度設定及可玩性控制。

確保遊戲前期不會過快崩壞。

==================================================
22. 動物夥伴及情感連結
==================================================

玩家可以透過餵食、照顧及互動，
與正常動物建立關係。

關係應具有不同階段：

- 陌生
- 熟悉
- 信任
- 親密
- 夥伴

不同動物建立信任的速度及方式應不同。

部分動物達成條件後可以跟隨玩家。

夥伴能力：

- 跟隨
- 等待
- 返回據點
- 休息
- 尋找玩家
- 對異常事件產生提醒
- 對怪物做出恐懼或警戒反應
- 與其他動物互動

玩家需要照顧：

- 飢餓
- 健康
- 安全
- 情緒
- 休息

動物應保留對玩家的互動記憶。

不要把動物夥伴只設計成數值裝備。

每局至少保證存在一隻可發現、
可建立關係且具備永久免疫能力的核心動物夥伴。

每局核心動物的品種、外觀、個性及位置可不同。

不要在遊戲開始時直接告知其免疫身份。

普通夥伴仍可能受到感染風險影響，
使玩家與動物之間的關係具有遊戲意義。

==================================================
23. 居民 NPC
==================================================

建立居民 Entity。

包含：

- ID
- Household
- Personality
- Current State
- Activity
- Alert Level
- Player Relationship
- Disaster State

實作：

- NPC Navigation
- Vision
- Hearing
- Awareness
- Alert State
- Interaction
- Data-driven Dialogue
- World Event Reaction

居民應具有基本日常活動，
而不只是靜止站在固定位置。

居民會根據城市感染情況調整行為。

可出現：

- 態度改變
- 減少外出
- 商店關閉
- 住宅空置
- 居民撤離
- 城市活動下降
- 區域性事件

使用遊戲化的感知與警戒系統，
並由虛構關卡規則控制後果。

NPC 數量及 AI 更新應受到效能限制。

==================================================
24. 生存及安全據點
==================================================

中後期玩家需要尋找或建立安全據點。

據點包含：

- Safehouse
- Storage
- Rest Area
- Animal Area
- Resource Management
- Crafting
- Shelter Upgrades
- Companion Management

玩家可以：

- 儲存本局物資
- 休息
- 補充食物及飲水
- 照顧動物
- 維修道具
- 製作虛構防禦用品
- 提升據點功能
- 整理感染研究及故事資訊

據點中的物資及動物狀態
隨本欄位保存，與其他世界隔離。

生存數值應創造有趣的資源決策，
不要設計成過度頻繁的重複操作。

==================================================
25. 怪物、逃生與戰鬥
==================================================

前期玩家主要透過探索及逃生面對危險。

中後期取得資源及道具後，
逐步獲得反擊能力。

怪物擁有：

- Health
- Movement Speed
- Perception
- Detection Range
- Target Selection
- Attack Pattern
- Weakness
- Stun State
- Chase State
- Search State
- Retreat State

建立：

- 怪物感知
- 追逐
- 失去目標後的搜索
- 攻擊
- 傷害處理
- 玩家受傷
- 遊戲化防禦
- 道具效果
- 怪物死亡
- 怪物事件紀錄

玩家可以使用搜集或製作的虛構遊戲道具，
擊退、限制或消滅怪物。

戰鬥應是遊戲後期的策略選項，
不是玩家從開場就能無限制進行的主要玩法。

怪物必須具有合理的碰撞、導航、
動畫及攻擊回饋。

不得只使用無動畫的物件直接靠近玩家扣血。

==================================================
26. 故事及動態遊戲進程
==================================================

建立 Dynamic Story Director。

不要只使用寫死的動畫或時間軸。

Phase A：平靜

- 正常城市
- 城市探索
- 商店購物
- 觀察住宅
- 餵食動物
- 建立信任

Phase B：異常

- 出現不合理的動物行為
- 動物失蹤
- 街區出現奇怪事件
- 玩家蒐集第一批證據

Phase C：揭露

- 發現偽裝生物
- 怪物變形
- 首次重大危險
- 感染開始變得明顯

Phase D：崩壞

- 感染逐漸擴散
- 居民撤離
- 商店關閉
- 城市環境改變
- 資源減少

Phase E：生存

- 帶著動物夥伴躲避危險
- 建立據點
- 搜集資源
- 探索感染區域
- 研究怪物弱點

Phase F：反擊

- 取得進階工具
- 尋找感染源
- 揭露世界異常原因
- 消滅或阻止重要威脅
- 保護動物夥伴
- 完成故事目標

進程綜合判斷：

- 世界時間
- 玩家行動
- 已發現的證據
- 感染程度
- 城市狀態
- 已完成的目標

使用可配置的事件與條件。

故事不得大幅破壞已建立的世界規則。

避免：

- 開場過快進入恐怖階段
- 玩家永遠無法進入下一階段
- 隨機事件破壞必要任務
- 任務物件無法取得
- 重要區域無法進入

第一個完整版本至少需要一個可達成的
正常故事結局及 Game Over 結局。

預留多重結局架構。

==================================================
27. 遊戲循環
==================================================

遊戲前期循環：

探索城市
→ 場勘
→ 取得食物
→ 尋找動物
→ 觀察及推理
→ 餵食
→ 建立信任
→ 發現異常
→ 繼續探索

遊戲中期循環：

取得異常線索
→ 辨識偽裝生物
→ 逃離危險
→ 救助正常動物
→ 發現感染
→ 尋找安全地點

遊戲後期循環：

保護夥伴
→ 建立據點
→ 搜集物資
→ 強化生存能力
→ 探索高危險區域
→ 消滅怪物
→ 尋找感染源
→ 達成結局

整體內容必須有玩法上的中長期目標。

不能只是無限重複移動及餵食。

==================================================
28. 音效及環境氣氛
==================================================

自動取得合法音效，
或透過程序化 Audio Generation 製作必要音效。

實作 Spatial Audio。

包含：

- 不同材質地面的腳步聲
- 狗叫聲
- 貓叫聲
- 動物移動聲
- 動物餵食聲
- 城市環境音
- 交通聲
- 下雨聲
- 風聲
- 門的互動聲
- 商店環境聲
- 怪物聲音
- 異常聲音
- 追逐音效
- 安全據點環境音

玩家應能透過聲音觀察及理解環境。

音效不得只是一段不斷循環的背景音樂。

實作：

- Master Volume
- Music Volume
- Ambient Volume
- Sound Effects Volume
- Spatial Attenuation

處理瀏覽器音效播放權限及初始化。

資源載入失敗不得造成整個遊戲停止。

==================================================
29. UI / UX
==================================================

設計具備成熟 PC 生存恐怖遊戲風格的 UI。

避免傳統 SaaS Dashboard 風格。

前期 UI 可以較溫暖、自然。

後期隨故事氣氛改變，
但不能影響可讀性或正常操作。

主選單：

- 開始新遊戲
- 遊戲設定
- 操作說明

- 繼續上次遊戲
- 載入存檔及管理三個欄位

不提供：

- 雲端存檔
- 登入
- 會員系統

HUD：

- 生命值
- 體力
- 飢餓
- 遊戲時間
- 警戒或聲音回饋
- 快捷道具
- 互動提示

其他 UI：

- Inventory
- Store
- City Map
- Observation Journal
- Animal Encyclopedia
- Companion Panel
- Safehouse Management
- Quest Log
- Pause Menu
- Settings
- Loading Screen
- Game Over
- Ending Screen

UI 不得暴露：

- 隱藏的感染狀態
- 偽裝生物真實身份
- 動物免疫屬性
- 尚未取得的故事資訊
- 尚未探索的隱藏地圖資料

動物圖鑑應區分已發現及未發現資訊。

所有主要操作必須有合理回饋。

背包、商店及互動介面
必須實際連接 Gameplay State。

不得以假資料及無作用按鈕呈現已完成介面。

讀檔時還原該旅程的設定。

==================================================
30. Game Over、結局及重新開始
==================================================

玩家死亡後結束本局遊戲。

顯示本局統計：

- 生存時間
- 探索街區數量
- 探索住宅數量
- 餵食動物數量
- 建立信任的動物數量
- 救出的動物數量
- 發現的偽裝生物數量
- 消滅的怪物數量
- 完成目標
- 本局結局

提供：

- 重新開始
- 返回主選單

重新開始必須建立完整的新 Game Session，
不得保留上一局任何玩家進度、動物或世界狀態。

正常通關後也顯示相應的本局資訊。

不建立跨局升級、永久道具、
成就資料庫或永久性資源。

==================================================
31. 效能及記憶體管理
==================================================

效能目標：

- 一般桌面設備以 60 FPS 為最佳化目標
- 中階設備以穩定 30 FPS 為最低目標
- 避免大量同步資源載入
- 避免長時間阻塞主執行緒
- 避免記憶體持續累積
- 避免每一幀不必要的 Object Allocation

實作：

- Chunk Streaming
- LOD
- Frustum Culling
- GPU Instancing
- Thin Instances
- Object Pooling
- Spatial Indexing
- Asset Compression
- Texture Quality Presets
- AI Update Budget
- Simulation LOD
- Dynamic Render Resolution
- 可調整陰影品質及距離

區分：

- Rendering Frequency
- Physics Frequency
- AI Frequency
- Background World Simulation Frequency

只在必要區域建立完整的物理及導航物件。

遠離玩家的動物及 NPC
不得持續執行不必要的高頻率完整 AI。

場景切換及 Session Restart 後，
正確處理：

- Mesh
- Material
- Texture
- Physics Body
- Animation Group
- Observer
- Event Listener
- Timer
- Audio Node
- Navigation Agent

提供實際效能量測結果。

不得在沒有量測的情況下宣稱已達成 FPS 目標。

記錄測試環境、場景規模、
FPS、Frame Time 及主要資源數量。

==================================================
32. Debug 工具
==================================================

提供僅在開發模式啟用的 Debug Panel。

顯示：

- FPS
- Frame Time
- Loaded Chunks
- Active Mesh Count
- Active NPC Count
- Active Animal Count
- Active Monster Count
- Infection Statistics
- Simulation Tick
- AI Update Time
- World Seed
- Current Story Phase

開發功能：

- 指定 World Seed
- Spawn Animal
- Spawn Mimic
- Spawn NPC
- Add Item
- Change Time
- Change Weather
- Trigger Infection
- Change Story Phase
- Inspect Entity
- Teleport To Test Area
- Reset World
- Reload Assets

提供可重現的測試場景。

Debug 功能只供開發及測試使用。

Production Build 不得向正常玩家暴露
隱藏動物身份或開發控制功能。

==================================================
33. 自動化測試
==================================================

建立 Unit Test、Integration Test 及 E2E Test。

核心邏輯至少驗證：

- Seeded World Generation
- Initial World Determinism
- World Connectivity
- Required Location Generation
- Required Resource Availability
- Chunk Load / Unload
- World State Preservation Within Session
- Duplicate Entity Prevention
- Entity Identity Preservation
- Inventory Transaction
- Purchase Transaction
- Feeding Transaction
- Correct Item Consumption
- Animal Trust Changes
- Animal AI State Transitions
- Mimic Reveal
- Monster Transformation
- Infection State Transitions
- Infection Event Causality
- Immune Animal Protection
- Offscreen Infection Simulation
- Story Progression
- Player Death
- Companion State
- Safehouse Storage
- Session Reset
- Resource Cleanup

E2E 使用 Playwright。

至少驗證：

1. 開啟遊戲及主選單。
2. 建立新世界。
3. 成功初始化 Babylon.js Scene。
4. 載入城市及動物模型。
5. 玩家能進行基本操作。
6. 開啟背包及地圖。
7. 前往商店購買食物。
8. 餵食正常動物。
9. 信任值產生正確變化。
10. 觸發偽裝動物變形。
11. 驗證感染規則。
12. 驗證免疫動物不受感染。
13. 經由可重現的測試場景驗證生存玩法。
14. 完成至少一個故事結局。
15. 重新開始建立新世界。
16. 重新整理網頁可選擇原欄續玩，核對身份與病程。

測試環境可使用固定 Seed、
加速 Simulation Clock 及必要的測試場景。

不得在 Production Gameplay 中
為了測試通過而跳過正常遊戲規則。

不得所有測試都只使用 Mock。

不得透過刪除測試、降低 Assertion、
隱藏錯誤或標記跳過來規避問題。

==================================================
34. 美術及可玩性驗收
==================================================

使用環境具備的 Browser、Playwright、
Screenshot、Blender Render 或模型檢視工具，
實際檢查美術及遊戲操作。

至少檢查：

- 主選單
- 城市街景
- 住宅外觀
- 住宅內部
- 超市
- 寵物店
- 公園
- 正常動物
- 不同品種外觀
- 動物移動動畫
- 餵食動畫
- 偽裝動物異常行為
- 怪物變形
- 怪物追逐
- 白天及夜晚
- 雨天
- 生存據點
- HUD
- 背包
- Game Over
- Ending Screen

確認：

- 場景具備合理的 3D 深度及比例
- 動物動畫有實際效果
- 主要建築可辨識
- 美術風格一致
- 遊戲操作流暢
- UI 沒有明顯裁切或重疊
- 沒有重大 Console Error
- 沒有必要資源 404
- 核心互動確實改變遊戲狀態

產出 docs/ASSET_QUALITY_REPORT.md。

記錄：

- 正式美術資源
- 程序化生成資源
- 第三方資源
- 暫用資源
- 缺少的模型或動畫
- 已知美術限制

不能僅因模型可以載入，
就宣稱美術及動畫已完成。

==================================================
35. 實作階段
==================================================

依照依賴關係持續開發。

Phase 0：專案設計及基礎架構

- 檢查目前 Repository
- 閱讀適用的 AGENTS.md
- 確認工具及網路環境
- 建立 GDD
- 建立 TDD
- 建立 ARCHITECTURE
- 建立 GAMEPLAY_RULES
- 建立 ROADMAP
- 建立 AGENTS.md
- 建立 pnpm Monorepo
- 設定開發、測試及建置流程

Phase 1：引擎及美術資源管線

- Babylon.js 初始化
- Game Session Lifecycle
- 玩家控制
- 基礎渲染
- 碰撞及物理
- Asset Registry
- Asset Pipeline
- 基礎環境模型
- 動物基礎模型
- 主選單
- HUD

Phase 2：城市及世界

- Procedural Generation
- 城市街區
- 道路
- 住宅
- 住宅內部
- 商店場景
- Chunk Streaming
- World State
- 地圖
- 時間及天氣

Phase 3：前期核心玩法

- 居民 NPC
- 動物 Entity
- 動物模型及動畫
- 動物 AI
- 商店
- 背包
- 場勘
- 觀察筆記
- 餵食
- 信任
- 住宅潛行關卡

Phase 4：恐怖及感染

- 偽裝動物
- Anomaly System
- 怪物變形
- 怪物 AI
- 追逐
- 感染
- Offscreen Simulation
- 玩家死亡及 Game Over

Phase 5：生存及結局

- 動物夥伴
- 城市災變
- 生存系統
- 據點
- 物資管理
- 道具製作
- 防禦及戰鬥
- Dynamic Story Director
- 至少一個完整故事結局

Phase 6：整合及品質提升

- 完整 Session Reset
- 效能最佳化
- 資源清理
- 美術品質提升
- 音效
- UI Polish
- Unit Test
- Integration Test
- E2E Test
- Browser 驗收
- 完整遊戲循環驗收

每個 Phase 完成後：

1. 更新 ROADMAP。
2. 執行相關測試。
3. 修正已知問題。
4. 確保既有功能沒有 Regression。
5. 確保目前專案仍可正常啟動。
6. 記錄實際完成及尚未完成的內容。

不要在完成文件或 Phase 0 後停止。

不要以 TODO、空方法、假資料、
未連接的 UI 或未執行的測試冒充完成。

如果因 Session 或執行環境限制無法一次完成所有 Phase，
在 Repository 中留下清楚、可驗證的進度及下一步，
確保後續 Session 可以直接延續實作。

==================================================
36. 工程品質與驗證指令
==================================================

最終必須提供：

pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build

以及：

pnpm assets:fetch
pnpm assets:generate
pnpm assets:convert
pnpm assets:optimize
pnpm assets:validate
pnpm assets:build

所有指令必須對應實際功能，
不得只是永遠成功的空白 Script。

pnpm dev 應能啟動可遊玩的版本。

Production Build 不得依賴尚未設定的外部 API Key。

若環境允許，實際使用瀏覽器開啟遊戲，
完成核心遊戲流程及視覺檢查。

區分：

- 已實作並驗證
- 已實作但尚未驗證
- 暫用美術資源
- 尚未完成
- 已知問題
- 環境限制

不得未經驗證即宣稱所有功能皆已完成。

==================================================
37. Definition of Done
==================================================

最終交付的第一個完整版本，
必須讓玩家可以：

1. 開啟主選單並開始新遊戲。
2. 進入一座具有真實街景邏輯的 3D 城市。
3. 自由移動、互動、探索及查看地圖。
4. 前往超市或寵物店購買動物食物。
5. 透過吊飾、叫聲及觀察尋找動物。
6. 探索虛構住宅關卡並避開居民警戒。
7. 觀察不同品種及不同個性的動物。
8. 餵食正常動物並建立信任。
9. 根據動物異常行為進行推理。
10. 遭遇偽裝動物並觸發變形事件。
11. 面對怪物追逐及致命危險。
12. 看見感染在城市中蔓延。
13. 發現具有永久免疫能力的動物。
14. 與可愛動物建立夥伴關係。
15. 建立並使用安全據點。
16. 搜集物資及遊戲化防禦道具。
17. 保護動物夥伴並反擊怪物。
18. 尋找感染源及完成故事目標。
19. 達成至少一個正常結局。
20. 在玩家死亡時進入 Game Over。
21. 重新開始生成不同的世界。
22. 重新整理後可載入原局，新局不繼承物資。

美術及遊戲資源必須能夠實際載入。

核心遊戲功能必須相互連接。

不需要我額外手動建模、
手動整合動畫或提供必要資源才能遊玩。

整個遊戲可以在禁止儲存下遊玩，不依賴
資料庫、登入或付費服務。

==================================================
38. 最終交付
==================================================

提供：

- 完整遊戲程式碼
- 可正常啟動的開發版本
- Production Build
- 自動化 Asset Pipeline
- 已整合的美術資源
- 已整合的動物及怪物動畫
- 遊戲設計文件
- 技術設計文件
- 架構文件
- 遊戲規則文件
- 操作說明
- 自動化測試
- 測試結果
- 效能量測報告
- 美術品質報告
- 美術資源授權文件
- 已知問題
- 後續開發建議

README 必須讓另一位工程師能夠獨立理解、
啟動、測試及繼續開發整個專案。

==================================================
39. 開始執行
==================================================

現在開始檢查目前的 Repository、工具及執行環境。

先建立設計文件與可實作的技術架構，
接著依照各 Phase 的順序持續實作。

遇到一般技術問題時，
主動進行分析、實驗、修正及驗證。

遇到美術資源不足時，
應優先取得合法資源或自動產生暫用方案。

不要只提供建議。
不要只回答計畫。
不要在完成 GDD 後停止。
不要將後續必要工作全部交回給我。

請實際開始開發這款遊戲。
## 40. 持續生存擴充版（優先於首版階段表）

依 [ROADMAP](ROADMAP.md) 和 [驗收矩陣](ACCEPTANCE.md) 的擴充版範圍交付。
四里與舊調查路線保留。長篇依序為平靜的日常、異常的徵兆、感染擴散、霧港的真相及最後的選擇。由互動、推理、救援、研究和去留決策推進。結算反映同伴與居民命運。禁止限速、強制等待及以重複收集填時數。
夥伴受品種、性格、偏好、關係、疲累、傷勢與照護影響，能搜尋、示警及返家。隊伍與床位有限。據點含倉儲、製作、照護、休息、防禦、照明、通訊、偵測及危機。必要物資可再取得。
以種子、區域、前置條件與章節驅動支線、不同住宅、隱藏空間、地下設施、營地、失蹤、救援、夜間與天候事件。操作、繁中紀錄與足跡在桌機和觸控皆可用。
行動低耗及自動畫質需維持相同規則。中階 30 FPS、高階 60 FPS、30–60 分鐘記憶體和切換須分機型實測，桌面短測不能代替。工程、實機與節奏分列驗收。

### 40.1 實作與驗收界線

新局預設五章。允許從主選單選原版短篇。長篇結局以該欄位手記收錄，回到倉庫可重新選擇；所有新局重建各自的角色、設施與手記。12 條街坊委託可在符合前置條件時穿插調查，住宅用途、現場行動與證物要一致。行動版能查閱各里造訪進度、切換地圖金框、點選主線與支線，並在切回前景時確認儲存結果。初玩者時長、實機效能及桌面可通關證據分別記錄。

### 40.2 五次調查與旅程用時

每章一份需要推理或實際規劃的調查。旅程要能反覆開關、核對、提供分級提示、儲存草稿。班表、留言、巡巷、排水、燈號分別依靠交叉證詞、時序、路線、管網、明暗線索。選擇只能結算一次。先前已作出的不可逆選擇沿用原結果。記錄各章實際探索及前景查閱手記的用時。章節不設倒數或最低時數，關閉頁面、暫停和背景期間不計。

### 40.3 尋親台與離頁

建立營地並裝好雙向電台後，依本局動物及住戶建立可選的尋親啟事。門飾、觀察反應和家人記憶都是辨認依據。玩家可陪同有意願的夥伴到營地交接，須當面確認。遇到危險則可示警或回住處核對名牌。禁止用交接跳過接觸、潛伏與異變規則。角色參與旅程的紀錄、隊伍名額及結局保持一致。

短時間連續發生的暫停、隱藏及離頁事件若內容相同，保留上一份不同進度的備份。即使模擬仍然暫停，物品、旅程或設定變動仍需保存。手動存檔更新時間，跨分頁衝突也須先檢查。
