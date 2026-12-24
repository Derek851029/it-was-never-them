## 持續生存擴充版 · 2026-12-25

|階段|交付及通過條件|驗證方式|
|---|---|---|
|0 基線|核對 Game、固定步進、四里、串流、輸入和舊版規格|現有 Vitest、Playwright、建置與資產清單|
|1 存檔|三欄、備份、檢查點、手動及自動寫入、預覽、轉移、遷移與失敗保護|重載後比較 RNG、實體、感染、探索及結算，測壞檔、跨頁、配額及禁止寫入|
|2 效能|雙後端、低耗、自動調節、資源及模擬排程、背景及遺失恢復|記錄 FPS、P95、繪製、面數、載入和記憶體。實機與桌機分列|
|3 故事|五章、尋人、封鎖區、證物推理、居民和動物去留|跨章存取、多種子分支與實走。首次及完整探索另測|
|4 同伴|個性、能力、搜尋、警戒、照護與隊伍空間影響行動|真實導航、傷勢、行程和讀檔回歸|
|5 據點|建設、製作、照護、防衛、供應、研究、危機|核對消耗與效果，驗缺料補救及存取|
|6 探索|住宅、廢屋、地下、營地、動態支線、區域風險|前置、因果、重複獎勵、種子與可達性|
|7 操作|第一人稱繁中、旅程地圖、管理與觸控|橫直向、情境按鈕、多點及畫面複查|
|8 整合|新局到各結局、死亡、重開、讀檔、長測與正式版|七項命令、benchmark、walk、人工檢查與限制記錄|

依列序執行。外部驗收缺口記在 BLOCKERS，持續做可獨立驗證工作，只有取得實測證據的項目才列通過。

## 首版歷史

# 驗收矩陣
以 SPECIFICATION §35–38、AGENTS 為準。證據按階段追加，局部通過不等同全案驗收。
0 工作區、設計、安裝與自動化啟動
1 場景、物理、角色、選單與模型驗證
2 世界重現、串流、時間、室內外
3 交易、觀察、潛行、餵食與 AI
4 變形、傳播因果、死亡
5 救助、建設、反擊、通關
6 §33–34 全套測試與視覺、效能及清理複驗

Phase 0 · 工作區、設計及安裝通過。補入素材校驗模組後 lint、typecheck、Vitest 1、build、Playwright 1 通過。下一步為引擎與資產。

Phase 1 · 引擎基線通過，18 GLB 驗證，Chromium WebGL2 實拍選單與柴犬，冷啟動逾時後重跑 2 次通過。lint、型別、單測與建置成功。建置 131 秒，需縮小 Babylon 入口。接續城市。

Phase 2 · 4 里 32 地塊，串流與地圖、時間天氣，60 種子通路、固定建物、碰撞及暫停實測。修正公園覆蓋，3 單測及 3 瀏覽器案例分批通過，建置成功。窄化匯入後發現 Vite 504，已分隔快取，併入下輪回歸。接續交易與動物。

Phase 3 · 交易、行為、餵食、筆記與住宅警戒串接。6 單測、4 瀏覽器案例、lint、型別、建置通過。冷啟動發現相依預建觸發重載，明列 Babylon 與 UI 依賴後重跑成功。主引擎包由 7897 降至 2929 kB。接續感染。

Phase 4 · 8 單測、5 E2E、建置及 lint 和型別通過。實拍變形追擊與死亡，補測 150 秒離屏傳播與免疫成功。修正追擊時錯誤餵食提示。接續生存終局。

Phase 5 · 5 種子規則整合測試走到正常結局，含倉儲與夥伴位移。Playwright 操作 UI 搭配測試定位、加速時間取得天亮以前。9 單測、6 E2E、建置和靜態檢查通過。接續效能、視覺與回歸。

## §37 逐項核對

|項次|行為|實測證據|
|---|---|---|
|1–3|主選單、建立街區、移動與地圖|start、engine、quality、production。可在 WebGL 2 走到超市，另驗 WebGPU 開場。|
|4|交易|life、production。購買後扣款且庫存正確。|
|5–6|門飾、住戶、住宅|world 與 play。門牌截圖、門口觸發音源、居民視聽警戒及驅離。聲音擬真度待改善。|
|7–8|品種、個性、進食與信任|quality、life、play。九種外觀截圖與重複按鍵回歸。|
|9–11|異常、變形、追擊|outbreak。先觀察後觸發，檢查同一物件和延遲命中。|
|12–13|傳染與免疫|outbreak。離屏時間推進、分期、來源、免疫和變異者出門。UI 僅提供觀察、異常及廣播。|
|14–17|夥伴、據點、資源與反擊|story。實測跟隨位移、命令、安置、物資櫃、製作、消滅。|
|18–19|調查與通關|story。五個種子的規則整合與瀏覽器 UI 路線達成天亮以前。|
|20|死亡|outbreak。死亡後顯示迷失霧港並可重新開始。|
|21–22|重開與重新整理|start、quality、stream、production。檢查種子、舊場景、庫存、記憶體及無持久儲存。|

美術及品質限制見 ASSET_QUALITY_REPORT、PERFORMANCE_REPORT。功能驗證與美術規格分開評估。未用測試時長宣稱達到 30–60 分鐘的自然遊玩目標。

## 正常步行補驗
修正雙目標情境後，種子 77 全程以按鍵走過四里，完成交易、信任、異常、據點、三處調查、反擊及倉庫結算。見 VALIDATION_REPORT。已知位置可快速通關，正式節奏調校仍需盲測。

居民補驗涵蓋戶外對話、關係保留、雨天返家、撤離後不再外出，以及相同住戶沒有同時出現在街上與屋內。見 play.test.ts 和 neighbors.spec.ts。

Phase 6 · 首版遊戲循環已實測，16 項邏輯與 9 項瀏覽器測試及正式包測試通過。獨立檢查未涵蓋不同機型、盲測時長和逐幀動畫穿插，保留為品質追蹤項目。

## Phase 6 增補 · 街景、犬隻與觸控

|核對項目|操作與結果|
|---|---|
|1–4、7–8、21|touch.spec.ts 在 390 × 844 用觸控搖桿由出生點進超市，扣款後轉為 844 × 390。雙指同時跑步與轉向，取消後噪音回零。以測試定位靠近動物，觀察後餵食扣一份、開地圖及筆記、重開後餵食紀錄清空。|
|5–20|既有住宅、居民、動物、變形、感染與死亡測試通過。story.spec.ts 以鍵盤和觸控各執行一次交易、邀請、住宅調查、安置、升級、採樣、脈衝和結局。兩條路線都用測試定位與時間加速。|
|21–22、資源|stream、quality、start、production 重新驗證切換房間、釋放、重開及重新整理。八輪回到同一數量的材質、貼圖、骨架和變形管理器。|
|§34 美術|[街景](screens/avenue.jpg)、[近景與品種對照](ASSET_QUALITY_REPORT.md)、[橫向觸控](screens/touch-landscape.jpg)、[直向觸控](screens/touch-portrait.jpg) 實際渲染。18 份 GLB 含毛流、UV、13 關節、動畫與變形資料。|

未以手機模擬結果認證所有實機效能。低速軟體繪圖、長時間遊玩及自然探索時長仍保留在品質追蹤中。

## 2026-12-23 · 寫實化獨立驗收

已重新對照 SPECIFICATION §6–9、15–19、23、31–37 和此次改造的額外要求。以下狀態只適用於本次視覺工作。前版 Phase 0–6 的通關結果不會讓這些項目自動通過。

|階段|狀態|證據與尚缺項目|
|---|---|---|
|A 資產與基礎渲染|工程檢查通過|[授權及修改](ASSET_LICENSES.md)、[產物清單](../assets/processed/catalog.json)、兩份獨立目錄產物相同，雙後端拍攝。已取得的素材可直接用 GLB 處理。|
|B 動物與異變|部分達成|[九種正側與全身、13 個狀態及五段異變](ASSET_QUALITY_REPORT.md)。延遲 LOD、隱藏狀態一致與 7,722 個關鍵幀取樣通過。專用品種網格、毛髮、坐臥、口鼻及動作混合中足部滑動仍未驗收。|
|C 居民|部分達成|[人物](screens/after/resident-front.jpg)、[步行](screens/after/resident-walk.jpg)。兩個基礎人物、四種衣著，跨戶往返測得同 ID 外觀相同。缺人物多樣性及臉部細節。|
|D 街區與室內|部分達成|[日間](screens/after/day.jpg)、[住宅](screens/after/住宅.jpg)、[超市](screens/after/超市.jpg)、[寵物店](screens/after/寵物店.jpg)。進出與交易通過。仍有相似立面、簡化植栽、重複貨架及生活用品不足。|
|E 光照與效能|部分達成|[三檔、兩後端晴雨資料](PERFORMANCE_REPORT.md)。已處理 PCF 切換回歸及室內投影。實體中低階裝置、長時間 GPU 記憶體與散熱未驗。|
|F 回歸及覆核|自動化通過，視覺驗收保持開放|[測試與通關](VALIDATION_REPORT.md)、[對照 70 組](VISUAL_COMPARE.html)、[限制與恢復方式](BLOCKERS.md)。尚無商業發行核可。|

本輪未發現阻斷核心遊戲流程的 P0/P1。主選單、交易、餵食、異常與感染、夥伴、據點、故事結局、死亡及新局均沿用實際遊戲系統。仍須以美術與硬體缺口為後續驗收條件。

## 第二輪視覺驗收 · 27f80ac → 工作區

|項目|工程證據|視覺判定|
|---|---|---|
|1 品種 P0|[九種多角度](PASS2.html#view-1)、[同框](screens/pass2-after/lineup.jpg)、[逐隻記錄](ASSET_QUALITY_REPORT.md)|未通過。兩類共同犬臉、毛束與肌肉細節仍可見|
|2 動作 P0|[連續記錄](PASS2.html#view-2)、[逐腳座標](pass2/contacts.json)、[雙 LOD 蒙皮](grounding.json)|未通過。後腿、坐臥、進食和多地形接觸仍需檢查|
|3 居民 P1|[六來源及十八種穿搭](PASS2.html#view-5)，檢查同住戶與往返串流|數量達到，寫實度和穿搭辨識仍未過|
|4 環境 P1|[雙種子](PASS2.html#view-6)、32 種子配置及走道測試、交易與探索|部分。六種立面未等同六個建築原型|
|5 效能|[兩後端、三檔、晴雨及資源](PERFORMANCE_REPORT.md)|桌機短測，無行動實機結論|
|6 回歸|[本輪圖庫](PASS2.html)、[驗證紀錄](VALIDATION_REPORT.md)|保留未過的美術項目，整案未簽核|


### 7A · 故事與心理恐怖

48 種子非擊殺路線與五種子脈衝路線通過。Chrome 驗證同一視角重按不會觸發、燈光比對後可餵食，見[凝視](phase7/Aevent.jpg)、[線索](phase7/Aclue.jpg)、[變形](phase7/Areveal.jpg)。近期事件淘汰方向錯誤曾讓停電重複，修正後重跑。lint、typecheck、28 項 Vitest、assets:validate、build（37.46s）、17 項 Chrome E2E、test:production 通過。仍保留自然時長和事件音效，夥伴返家仍為舊行為。


### 7B · 行為、感染與返家

原始 5 項行為案例均失敗，修正後全過。[瀏覽器返家](phase7/Breturn.jpg)驗證仍在街上的同一實體到達據點，[80 種子全門口導航](phase7/nav-all.json)無卡住。lint、typecheck、33 項 Vitest、assets:validate、build（31.82s）、18 項 Chrome E2E、test:production 通過。仍保留非平面地勢、居民進門過場與複數夥伴擁擠動線。


### 7C · 街景、角色及聲音

[角色及場景](screens/phase7-after)、[接地](phase7/contacts.json)及 Chrome 音訊生命週期已檢查。測試發現尾尖穿地後修正，未調整門檻。lint、typecheck、33 項 Vitest、assets:validate、build（23.92s）、19 項 Chrome E2E、test:production 通過。仍保留獨立犬種原模、居民髮型與年齡跨度、實體裝置聽感及不平地形。


### 7D · 引導、地圖、筆記與操作

先證實非法數量會扣款，再以餘額、負重和庫存的原子操作修復。[WebGPU 照片](screens/phase7-after/film.jpg)及 [WebGL 照片](screens/phase7-after/film-gl.jpg)均檢查實際像素和重開清空。觸控模擬涵蓋拖曳中轉屏、死區、拍照、地圖與重新開始。lint、typecheck、35 項 Vitest、assets:validate、build（29.22s）、22 項 Chrome E2E、test:production 通過。仍保留實體手機、獨立新玩家和長時遊玩。


### 7E · 轉場、資源及正式包

M2 Pro 上 [WebGPU](phase7/soak-WebGPU.json) 及 [WebGL 2](phase7/soak-WebGL.json) 各連續控制遊戲超過 30 分鐘，帶夥伴各進入 86 次、進食兩次、另重開三次，無瀏覽器錯誤。兩條鍵盤路線已重跑，見 [效能比較與限制](PERFORMANCE_REPORT.md)。lint、typecheck、37 項 Vitest、assets:validate、build（41.03s）、24 項 Chrome E2E、test:production 通過。仍保留冷啟動停頓、群體 P99、長期 GPU 記憶體及實體手機。


### 7F · 最終回歸與發行審查

[場勘](screens/phase7-after/door-field.jpg)記錄一次叫聲，實際 Web Audio 播放一次。濾除沉睡及死亡個體，換場清空。見[品質報告](PRODUCTION_POLISH_REPORT.md)及[逐項測試](phase7/validation.json)。lint、typecheck、38 項 Vitest、assets:validate、build（25.12s）、25 項 Chrome E2E、test:production 通過。仍保留原模與動作、冷啟動及群體長幀、初玩時長及行動實機。

#### §37 最終功能複核 · Phase 7F

以下列出通過的功能範圍。規則測試可指定情境，瀏覽器測試含一般按鍵實走和指定位置兩種。逐項名稱與結果見[測試清單](phase7/validation.json)。操作證據與美術、體感及效能限制見[發行審查](PRODUCTION_POLISH_REPORT.md)。

|項次|實際核對|證據|
|---|---|---|
|1–3|新局、四里 32 地塊、移動、暫停、室內外和地圖縮放|start、engine、world、journal、[選單](screens/phase7-after/menu.jpg)|
|4|狗飼料成交，扣款、庫存、格數及重量同步，非法數量無副作用|field、life、正式包操作|
|5|吊飾及近期叫聲可記錄，未聞聲時不推斷戶內數量|field、survey、[門前筆記](screens/phase7-after/door-field.jpg)|
|6|進出住宅、住戶對話、天候回家、警戒及中止拜訪|play、neighbors、world|
|7–8|八犬一貓雙精度模型、偏好與記憶、實際扣糧、信任及進食鎖|behavior、fidelity、rig、play、life、[進食](screens/phase7-after/eat.jpg)|
|9–10|同刺激無法靠重複觀察解鎖，取得異常反應才可引出同一隻動物的變形|director、disguise、[變形](screens/phase7-after/morph.jpg)|
|11|視線、概略聲源、搜索、撤退、追逐及攻擊窗口|behavior、outbreak、[追逐](screens/phase7-after/hunt.jpg)|
|12–13|同處且無牆才累積接觸，離屏病程有來源和次序，免疫者保持穩定，後續病例可從遠處門口進入街道|outbreak、behavior，免疫屬性隱藏，是否由初玩者自行推斷尚待盲測|
|14–15|邀請、示警、暫停、跨門、離屏返家、預留床位、安置與據點升級|return、portal、behavior、story、[據點](screens/phase7-after/home.jpg)|
|16–17|拆料、倉儲、製作、消耗、連擊目標、帶夥伴撤離及脈衝反擊|story、director、[反擊紀錄](phase7/walk-after.log)|
|18–19|三組線索任選來源，開關可修正，兩種處理方式均顯示實際獲救夥伴|director、story、[錄音紀錄](phase7/trace-after.log)、[觸控結局](screens/phase7-after/mobile-ending.jpg)|
|20|致命傷結束本局，能重新開始|outbreak、[死亡結算](screens/phase7-after/death.jpg)|
|21–22|新種子，重開清空照片、庫存及舊場景，重新整理不繼承進度|start、quality、stream、audio、journal、正式包及兩後端長測|

§34 已檢視列出的畫面及動作，角色美術一致性、全地形足部、手機實機流暢度和首次體驗仍未核可。Phase 0–6 的功能回歸通過，保留美術及效能限制。整體公開發行驗收未通過。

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

### 持續生存 6 · 四里街坊與異象

四類住宅、暗格、營地、12 條委託、時段和天候異象、物資與接觸風險已接入。七種種子驗全部前置與領獎，60 項 Vitest、34 項 E2E、靜態檢查、資產、建置及正式包通過。補上實際居民和物資桌後，營地交談、街坊、型別及 lint 通過。[避難站](expansion/camp.jpg)。原聲路線正常操作含第四章重載共 263.546 秒，[分章紀錄](expansion/recording.log)。距首次時長目標仍有落差。下一項為 7 手記、地圖和操作。
