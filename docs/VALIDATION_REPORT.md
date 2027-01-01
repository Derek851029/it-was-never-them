# 霧港驗證紀錄

## 2026-12-30 · 出入口、遊戲時間、手機擊退與商店

### 公開站複驗

[遊戲版本 0d35aed](https://github.com/Derek851029/it-was-never-them/commit/0d35aed6fbab4cbd085a7bf94d0a2f681afaf963) 已推送至 `phase7/production-polish`。以瀏覽器上傳完整正式包，沿用本機的 UTF-8 署名檔。Cloudflare 於臺灣時間 2026-12-30 00:11:32 部署 `ab27dd43` 到[正式站](https://it-was-never-them.derekfang1029.workers.dev/)，Ready 且接收 100% 流量。

- 兩次逐檔比對均相符。第一次下載後的瀏覽器測試曾在切換初期遇到 `index-93XEOAHR.css` 與 `index-BIEL4wy_.js` 回傳 404。兩者隨後均能正常讀取。00:13:56 再次下載完 320 份檔案，含 37 份 GLB，共 73,840,026 位元組。所有檔案與正式包逐位元組一致。重新開啟的觸控 Chrome 實玩無 HTTP 錯誤、主控台錯誤或頁面例外。
- 正式站從舊版測試檔恢復[超市售罄與餘額](expansion/supply-store.jpg)，再存讀一次仍相符。用衍生測試檔跨過[便利店 06:00](expansion/supply-sunrise.jpg)和[超市 18:00](expansion/supply-refilled.jpg)兩個時刻。超市補回 5 份飼料，購買後剩 4 份。另驗[撤離後搜集再讀檔](expansion/supply-evacuated.jpg)時無交易且無法重複搜集。
- 從[門外一道異波](expansion/supply-outside.jpg)等到平穩，[出門未受攻擊](expansion/supply-door.jpg)。用 390 × 844 觸控瀏覽器連發，第二發後依序可見[後仰](expansion/supply-motion250.jpg)、[側倒](expansion/supply-motion700.jpg)、[落地](expansion/supply-motion1050.jpg)，約 1.7 秒時[已淡出](expansion/supply-motion1690.jpg)。另驗[主角死亡演出](expansion/supply-fatal.jpg)，從畫面提示到結算量到 1.39 秒，重試生命為 100。

### 本機回歸

- 最終通過 lint、型別、96 項 Vitest、60 項 Chrome Playwright、6 項 WebKit 觸控測試、18 份動物骨架驗證、正式建置及正式包操作。WebGPU 街道及雨天 P95 分別為 19.5 和 20.3 毫秒。建置仍有第三方註解與引擎分包大小警告。
- 怪物擊退與主角遇襲分別驗證。以原本的安全進度作為檢查點並載入 1 點生命的測試情境，主角受襲到結算約 1.90 秒，重試生命為 100。
- 跨門取消未完成的攻擊。用 32 個世界種子，各 30 處出入口、6 個個體，從門邊模擬離屏 11 秒。室內外各 5,760 條路徑均通過。室外最短直線距離 8.90 公尺，室內 5.22 公尺。最初以玩家的碰撞半徑檢查小型動物，發現誤報後按品種和個體尺寸逐步核對。另測存讀、手電筒、衝刺與再次正面見到主角。
- 用前一正式版本新開的遊戲買空超市 6 份狗飼料，匯出存檔後在本次正式包匯入。重存再讀仍有 348 元、6 份飼料，商品保留售罄。用這份測試檔設定不同時刻，17:55 走到 18:00 補 5 份，買 1 份剩 4 份和 336 元。便利店六項貨架清空後跨過 06:00，補到 12、14、14、12、14、13 份。撤離後搜集再重讀，仍有等待時間。
- 觸控通關曾在倉庫缺少擊退證據。獨立重跑五次未再遇到，但刻意讓另一隻動物在兩發之間靠近，兩個畫面尺寸均重現第二次點按落在「餵食」。調整按鈕順序後，812 × 375 和 390 × 844 在同一座標連按能擊退。通關測試加驗第一發剩 45 生命和 1 發彈，第二發擊退且彈藥歸零。
- 用觸控 Chrome 實玩正式包，檢查擊暈、倒地、淡出及重讀。另設門外追兵，從偵測一個門外訊號等到平穩，離開後沒有攻擊。全程未見網路、頁面或主控台錯誤。實體手機、初玩樣本和跨區長幀仍依[既有追蹤](BLOCKERS.md)處理。

## 2026-12-28 · 敲門暗號、變形與滿血重試

### 公開站最終複驗

已將 [7594ecb](https://github.com/Derek851029/it-was-never-them/commit/7594ecb5c4ec0a5d54ac051c6706505de2b26166) 推送到 `phase7/production-polish`，以 Cloudflare 控制台上傳完整 `dist`，沿用本機原有的 UTF-8 署名檔。臺灣時間 2026-12-28 23:53，[試玩站](https://it-was-never-them.derekfang1029.workers.dev/)版本 `fdde36eb` 顯示 Ready 並接收全部流量。

- 剛切換時仍收到舊首頁，七個新模組暫時回傳 404。23:53:35 再驗首頁已載入 `index-Ds1oQhrI.js`。重新從頭下載 320 個檔案，包含 37 份 GLB，共 73,834,278 位元組。這輪全部首次回應成功，逐一與本機相同。
- 公開站以全新 Chrome 工作階段進城、購物、調查[輪值表及阿禾的留言](expansion/knock-journal.jpg)、手動存檔、重讀及重開。續玩保留 428 元、一份飼料及調查紀錄，新局 420 元。
- 分別在 WebGPU 和 WebGL 2 以測試檔驗證敲門回應、[致命撲擊](expansion/online-attack.jpg)、迷失霧港、[滿血重試](expansion/online-revive.jpg)及連擊。另在 390 × 844 觸控瀏覽器檢查[保持沉默](expansion/online-quiet.jpg)、[提前按脈衝](expansion/online-forming.jpg)和[命中後剩一發](expansion/online-phone-pulse.jpg)。第二發擊退成功。直向螢幕另實測[撲擊](expansion/online-mobile-attack.jpg)和點按[回到安全檢查點](expansion/online-mobile-revive.jpg)，生命恢復為 100。最終瀏覽器測試未見主控台錯誤、頁面例外或 HTTP 錯誤。
- 修正版通過 lint、typecheck、87 項 Vitest、55 項 Chrome Playwright、4 項 WebKit、18 份骨架、build 和正式包測試。WebGPU 街道和雨天 P95 為 18.5 和 18.4 毫秒。

### 五章從新局實走

在開發版種子 77 以一般操作從超市開始，沿用 `tools/debug/walk.mjs --campaign --replay` 路線，另在住所選擇[多敲一下](expansion/campaign-knock.jpg)。解開五次調查、安置奶茶、帶回黑盒並以脈衝擊退一隻怪物。完成[渡輪](expansion/knock-ferry.jpg)，重讀後再選[留守](expansion/knock-stay.jpg)。兩個結局均承接第四下敲門聲，再次重載仍有兩筆收錄。這是已知路線的操作回歸，初玩者節奏仍待實測。

### 部署後修正脈衝提示

首次推送 [1c36b93](https://github.com/Derek851029/it-was-never-them/commit/1c36b9378fc399f39b420c81532a4142059282da)，Cloudflare 版本 `1ea3edb5`。首次開局有一個著色器模組回傳 404，重新下載為 200，320 個檔案與本機一致。獨立開局重測購物、任務、存檔及重開通過。桌面瀏覽器通過敲門、致命襲擊、重試及脈衝操作。

在 390 × 844 瀏覽器從變形中的存檔續玩，畫面過早提示可擊暈，按下後怪物未受影響。原因是觸控提示只檢查附近是否有威脅，射擊則要求目標已完成變形。修正後兩種介面和攻擊共用目標判定。補測從變形開始到擊退，在變形中按下不扣彈，提示能及時切回擊暈。修正版建置 42.80 秒，重跑相同測試檔案與正式包實測。

### 本機驗收

- 通過 `pnpm lint`、`pnpm typecheck`、`pnpm test`（25 個檔案、87 項）、`pnpm assets:validate`（18 份動物骨架）、`pnpm build`（32.72 秒）和 `pnpm test:production`。正式包實走購物、調查、存檔續玩、重開新局和開發工具隔離。建置保留 Lucide 指令、Zod 註解與引擎檔超過 500 kB 的警告。
- `TEST_CHROME=1 pnpm test:e2e` 通過 55 項，另以 Playwright WebKit 通過敲門、觸控奔跑與脈衝、變形撲擊、死亡安全點四項。首次開發期間曾因相依套件重新最佳化和測試引用錯誤中斷。統一由 Babylon 入口載入頂點工具，修正 JSON 載入及骨架父節點檢查後重跑。正式包檢視發現住所回應顯示兩次，修正後新增段落數檢查。
- 在同一路段分別操作 W、Shift + W 及 390 × 844 搖桿。23 個模擬步內位移為 1.38、2.30、2.30 公尺，換算速度為每秒 3.6、6、6 公尺。確認[觸控擊暈](expansion/phone-pulse.jpg)、無效攻擊不扣彈和連擊擊退。WebGPU 街道及雨天測試 P95 為 18.8 和 19.1 毫秒，僅作本機樣本。
- 使用真實 Web Audio 播放，檢查敲擊音檔的起點、長度、犬吠和門板角度。關閉管理後回敲兩組四拍，存讀後保留選擇。九組種子跑完五章，核對警告、鎖線、回敲、沉默和各結局限制。
- 九種動物同時變形，生成九個口部網格。移除後肩刺、口部和額外材質殘留皆為 0。見[同場實拍](expansion/mimics.jpg)。致命撲擊使用實際攻擊者，測試驗證演出期間不能跨門或暫停、世界時間停止，結束後卸載畫布並可重開。
- 用測試局建立門外和變形中的兩份存檔，透過正式版存檔管理匯入，無需開發介面。一般續玩保留生命 17、飢餓 80。實測回敲只顯示一段回應，怪物致死後先演出再進入迷失霧港，回安全點恢復生命 100 和飢餓 0。另以 WebGL 2 驗證兩發共振彈從 2 降至 0。未見主控台錯誤、網頁例外或 HTTP 錯誤。
- [既有實機與初玩驗收](BLOCKERS.md)尚未完成。本輪使用桌面瀏覽器及模擬手機視窗。

## 2026-12-27 · 任務獎金、旅程、住宅與死亡重試

### 公開版部署與實測

已將 [c376ba0](https://github.com/Derek851029/it-was-never-them/commit/c376ba0e842e230442ef4ef7f082e01c7f6d80f9) 推送到 `phase7/production-polish`，透過 Cloudflare 控制台上傳完整 `dist`。臺灣時間 2026-12-27 20:38:33，[公開版](https://it-was-never-them.derekfang1029.workers.dev/)部署 `8303ed7f`，控制台顯示 Ready，流量 100%。

- 公開站全部 320 個檔案均回傳 HTTP 200，逐位元組比對與本機相同，共 73,824,091 位元組，含 37 個 GLB。入口載入 `index-B0WfF1JU.js` 與 `index-CAwXICUV.css`。
- 在 Chrome 分別用 WebGPU 和 WebGL2 實際走進青田里超市。購買狗飼料後剩 408 元，領取輪值表後得到 20 元。旅程顯示超市名稱，存檔重讀保有 428 元及狗飼料。重新開始後新欄位為 420 元，舊欄位仍有 428 元。確認正式版沒有開發控制，未出現主控台、頁面或 HTTP 錯誤。見[任務標題及獎金](expansion/online-mission.jpg)。
- 在獨立的 Chrome 觸控模擬環境（390 × 844）匯入前一版 `94761893` 實際遊玩產生的存檔。408 元補至 428 元，再次存檔、重整與續玩後仍為 428 元。見[旅程中的補發紀錄及地點](expansion/online-backpay.jpg)。

### 本機驗證

通過 `pnpm lint`、`pnpm typecheck`、`pnpm test`（25 檔 86 項）、`TEST_CHROME=1 pnpm test:e2e`（53 項）、三項 WebKit 回歸、`pnpm assets:validate`（18 份動物骨架）、`pnpm build`（32.92 秒）及 `pnpm test:production`。Vite 保留第三方模組指令、註解及引擎包大小警告。

- 原始版本 `d02a1d9`。使用工作區既有的署名檔 UTF-8 BOM。新增 [Vitest](../tests/journey.test.ts) 和 [Playwright](../e2e/journey.spec.ts) 回歸，並加強既有存檔、委託、調查、尋親與正式包測試。
- 用舊版正式包實際走到超市，買狗飼料，按 B 領取輪值表並存檔。開啟新版正式包，從存檔管理匯入該檔。餘額由 408 變成 428，手動存檔、重整、續玩後仍為 428，背包保留一份狗飼料。旅程顯示「青田里超市」、獎金與補發各 20 元。另測花用補發款後重讀不會多領。舊檔沒有位置的事件不使用續玩位置。
- 以 28 個種子逐戶測試住宅、公寓與住所，各門牌都出現過有物資和搜空兩種結果，遊戲主亂數不變。第一次用 13.8 kg 測滿包，剛好還能放進 0.2 kg 飯糰。改以實際達到 14 kg 的背包重測，確認能隔日整理再取，已領與搜空均不重抽。
- 初次檢視 320 × 568 截圖時發現任務敘述末端被裁掉。新增文字內容與容器大小比對後重現失敗。改用依內容高度排列的狀態列，確認 [320 直向](expansion/task-320.jpg)、390 直向、568 橫向和 812 橫向文字完整，未遮住工具或生命值。另驗[桌機標題](expansion/task-desktop.jpg)與[旅程地點和獎金](expansion/task-journal.jpg)。
- 餓死和遭襲死亡均驗飢餓歸零，回安全點有原本的生命值和道具。按「繼續」載入一般存檔仍保有原飢餓值。Chrome 和 WebKit 均驗過玩家操作，觸控使用模擬裝置。未測實體行動裝置與獨立初玩者時長，見 [BLOCKERS](BLOCKERS.md)。

## 2026-12-26 · 觸控、飲用水、交談與地圖

本機工作區以 `1e391bb` 為基底。通過 `pnpm lint`、`pnpm typecheck`、`pnpm test`（24 檔 82 項）、`TEST_CHROME=1 pnpm test:e2e`（51 項，2.7 分鐘）、`pnpm assets:validate`（18 份動物骨架）、`pnpm build`（33.73 秒）及 `pnpm test:production`。正式包驗證走到超市、購物、儲存、重讀、重開及隔離開發控制。Vite 仍有第三方指令、註解與引擎分包大小警告。

### 公開版部署及實測

[Cloudflare 試玩站](https://it-was-never-them.derekfang1029.workers.dev/)於臺灣時間 2026-12-26 23:46:55 更新。遊戲程式已推送至 `phase7/production-polish` 的 `a45aec7`，正式包沿用工作區既有的署名檔 UTF-8 BOM。手動上傳已測試的 `dist`，Cloudflare 的 Production 版本 `94761893` 顯示 Ready，流量 100%。

- 從根網址和各資產路徑重新下載 320 個檔案，包含 37 個 GLB，首次請求均為 HTTP 200。共 73,816,397 位元組，逐檔比對與本機完全相符。入口為 `index-BAOmI2UV.js` 和 `index-kHc6yTHn.css`。
- Chrome 使用 WebGPU 及 WebGL 2 各實走一次購物、存檔、續玩、重開和開發工具隔離測試，確認 32 個地圖標籤均符合各自地址，沒有主控台錯誤、頁面例外或 HTTP 錯誤回應。以引擎輸出辨認後端，WebGL 2 沿用專案效能測試的方式，只在該測試頁停用 WebGPU。
- Chrome 模擬觸控，按住視角以第二指進超市，比對[進門後](expansion/online-touch-before-pan.jpg)及[同一指繼續轉向](expansion/online-touch-after-pan.jpg)。購買三瓶飲用水，離店後選水仍有三瓶，自己喝一瓶，走近街狗並觀察後[給水](expansion/online-touch-water.jpg)，餘一瓶。切到[直向地圖](expansion/online-touch-map.jpg)，手動存檔並重載後仍選中剩下的一瓶。
- 另走到南港里 3 號，與[阿良交談](expansion/online-touch-spoken.jpg)，暫停自動存檔後重載，在[觀察筆記](expansion/online-touch-notes.jpg)核對同一段話、地點與第 1 天 14:14。以上線上測試均使用獨立瀏覽器環境，未連接實體手機。

### 本機回歸

- **視角**　Chrome 的實際多點輸入在改動前重現按住畫面跨門後轉角維持 0、遺失捕捉通知後下一次拖動無效。另在泵房出口重現空白處 (744, 289) 被交給「觀察」。修正後 [touch-look](../e2e/touch-look.spec.ts) 驗證持續轉向、取消、商店開關、上下樓和鏡頭實際水平及垂直旋轉。原本的雙指搖桿、橫直切換、動物切換與完整觸控短篇亦過。
- **給水**　原版選水會把玩家飢餓值由 50 降至 36，物品少一瓶。改後從超市買 3 瓶，[選取](expansion/select-water.jpg)仍有 3 瓶，[給街狗喝](expansion/give-water.jpg)剩 2 瓶，口渴歸零，進食次數和首次餵食進度不變。玩家自用後剩 1 瓶，存檔續玩仍選中飲用水。
- **交談**　種子 4 的許店長在街上及屋內說了不同的話。[重載後的交談頁](expansion/conversations.jpg)與畫面台詞、日期、時間及地點相符。另驗證有效交談後的冷卻、營地重訪、128 則上限、舊存檔相容與重開清空。
- **地圖**　首輪發現小螢幕裁掉最外側門牌，橫向定位後箭頭在可視範圍外。改後以四種尺寸逐格比對 32 個名稱與內容邊界，另核對放大、定位和金框切換。見[直向](expansion/map-labels-390.jpg)與[橫向](expansion/map-labels-812.jpg)。WebKit 將 319.640625 像素高的交集計為 319，改用實際矩形精確比較地圖、捲動區與視窗邊界。[三項操作測試](../e2e/interaction.spec.ts)於 Chrome 和 WebKit 重新執行皆過。

特定情境透過開發模式設定位置、口渴值或章節，實際操作使用遊戲按鈕。另用桌面 WebKit 行動版面測試進出商店、面板開關與指標拖曳。未連接實體手機，保留[實機、初玩時長及美術驗收限制](BLOCKERS.md)。

## 持續生存擴充版線上試玩 · 2026-12-25

[Cloudflare Workers 正式網址](https://it-was-never-them.derekfang1029.workers.dev/)於臺灣時間 12:42:07 更新。從 `phase7/production-polish` 的 `7df3633` 加上工作區原有的署名檔 UTF-8 BOM 修正建置，手動上傳完整 `dist`。版本 `a994cd52` 顯示 Ready，分配 100% 流量。

- 以 HTTPS 下載 320 個路徑，首頁使用根網址。首次請求全數回傳 200，解壓後共 73,811,367 位元組，與本機逐檔比對內容和 SHA-256 均一致。
- `catalog.json` 的 37 個 GLB 大小及雜湊全數相符，含動物 18、居民 6、物件 13。`registry.json` 的 9 組近景及遠景模型均可取得。
- Chrome 分別使用 WebGPU、WebGL 2 啟動，實走至超市買入狗飼料，手動存檔後重載續玩，確認餘額 408、狗飼料 1 份及任務紀錄保留。重開新局餘額 420，原存檔仍在。兩次皆無主控台錯誤、頁面例外或 HTTP 錯誤回應。
- 本次驗證範圍為部署與桌面瀏覽器操作。手機實機與初玩時長限制見[整合報告](PERSISTENT_SURVIVAL_REPORT.md)。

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

### 持續生存 6 · 四里街坊與異象

四類住宅、暗格、營地、12 條委託、時段和天候異象、物資與接觸風險已接入。七種種子驗全部前置與領獎，60 項 Vitest、34 項 E2E、靜態檢查、資產、建置及正式包通過。補上實際居民和物資桌後，營地交談、街坊、型別及 lint 通過。[避難站](expansion/camp.jpg)。原聲路線正常操作含第四章重載共 263.546 秒，[分章紀錄](expansion/recording.log)。距首次時長目標仍有落差。下一項為 7 手記、地圖和操作。

### 持續生存 7 · 操作、手記與足跡

新加入[手記](expansion/cases.jpg)、[地圖金框](expansion/footprints.jpg)、存檔提示、操作說明及通關後續玩。61 項 Vitest、建置、資產、正式包及靜態檢查通過。35 項 E2E 首輪有 34 項通過，新增測試等待了畫面上不存在的「關閉」文字。改用按鈕的無障礙名稱後單項通過。桌面雙瀏覽器驗旋轉、拍照及讀檔。[渡輪路線](expansion/ferry.log) 305.729 秒，含委託、廣播及重載。接續 8 跑完整套件與長測報告。

### 持續生存 8 · 回訪章節內容

初次實走後補入五份調查、選擇、提示、草稿及分章用時。64 個種子驗證圖面，九個種子跨章讀檔，檢查調查對依戀、物資、恐懼和暴露的影響。手機尺寸實按[燈號](expansion/lantern.jpg)及重載通過。原聲路線加入全部調查並改選留守後已能重載兩筆結局。整合輪 66 項 Vitest、38 項 Playwright、靜態檢查、資產、建置及正式包通過。下一步完成全街區實走與測量，首次玩家用時及真機仍待驗。

### 持續生存 8 · 出入口回歸

全里調查遇到[出門死亡](expansion/field-death.jpg)。在同一份存檔重現目標重疊、同幀二次命中和門外漏報。修正碰撞分離、受傷期間判定、升級偵測器及手記措辭。三項回歸由失敗轉為通過，匯入當時的存檔實測[門外預警](expansion/door-scan.jpg)、[間距、死亡和安全重試](expansion/door-replay.log)。接續全套驗證及全里實走。

### 持續生存 8 · 整合與四里實走

七項命令全通過，含 70 項 Vitest 和 39 項 Playwright。加入實機匯出工具及禁止寫入、配額、三小時規則回歸。種子 77 在出入口調整前由原進度續檔，實際走完 [32 處、12 條委託、7 設施及渡輪](expansion/survey-campaign-walk.jpg)，[路線紀錄](expansion/survey.log)。手記為 12 分 28 秒，含查閱，不含死亡回溯及離線。後續補充動物尋親及再次驗收。實機效能、首次玩家節奏未驗。

### 持續生存 8 · 尋親台與護送

每戶動物依原始 ID、門飾及記憶開放尋親。5 項規則回歸及[手機版拒收、確認和重載](expansion/phone-refusal.jpg)通過。原存檔在大路兩次遭接觸而無法交接，改從後巷[送回琥珀](expansion/survey-campaign-family-camp.jpg)，再讀檔完成[渡輪及尋親結局](expansion/reunion.jpg)，手記 13 分 10 秒，含一張啟事。接續離頁備份及最後一輪整合驗證。

### 持續生存 8 · 離頁備份保護

新回歸重現同一進度在切背景及離頁時多寫四次，覆蓋原有備份。自動儲存現在核對相同步數的完整內容，保留最近不同的資料，手動更新時間，仍偵測同一步設定變動和過期分頁。15 項針對性測試、全套 76 項 Vitest 及 Playwright 的 pagehide、容量、雙分頁和禁止存取均過。接續彙整工程及未驗項目。

### 持續生存 8 · 觸控配置回歸

整合測試發現第二隻動物靠近時，觸控「觀察」會誤出門。新增 [812 橫向](expansion/two-pets-812.jpg) 和 [390 直向](expansion/two-pets-390.jpg) 座標回歸，修正前都失敗。把常用按鈕排在切換和邀請之前，兩個尺寸與鍵鼠、觸控完整短篇共四項重測通過，另核對餵食目標與變形。接著重跑全套驗證。

### 持續生存 8 · 串流及陰影

修正模型抵達時整條街改用另一組材質，以及初次降解析度反覆切換投影的問題。WebGPU 同路線單幀新增效果峰值由 [23](expansion/street-before-WebGPU.json) 降至 [13](expansion/street-after-WebGPU.json)，最大幀 399.4 → 267.7 ms。群犬最大幀仍有波動。[WebGL 2](expansion/lighting-WebGL.json) 跨里最大 127.4 ms。兩後端三次重開、追擊和接觸通過，77 項規則及四項針對性瀏覽器測試通過。接續正式包及全套回歸。

### 持續生存 8 · 開場畫面複核

從正式包[開場畫面](expansion/title-wrapped.jpg)重現主按鈕斷行，另發現調整視窗時字級和間隔過渡導致暫時溢出。調整後[桌機](expansion/title-desktop.jpg)、[直向](expansion/title-phone.jpg)和[橫向](expansion/title-wide.jpg)均可完整顯示。首次和續玩選單各測四個尺寸，另核對六個寬度下的桌機 Chrome、觸控 Chrome 及 WebKit。接續重建正式包及最後回歸。

### 持續生存 8 · 本機驗收與後續條件

目前為擴充階段 8，已完成本機整合。8dcf2c8 通過 lint、型別、77 項 Vitest、45 項 Chrome Playwright、正式建置、正式包啟動與 18 個動物骨架驗證。WebGPU 和 WebGL 2 均可購物、儲存、續玩和重開。新局實走涵蓋兩個種子、三種結局，另驗證 12 條委託、7 項設施及尋親。詳見[完整報告](PERSISTENT_SURVIVAL_REPORT.md)。尚未驗收手機實機、初玩及完整探索時長。熟路主線只需 3 分 41 秒至 5 分 8 秒，跨里仍見 267.7 ms 長幀，舊版犬種和接地品質限制也保留。下一步依[試玩紀錄](expansion/field-trial.md)收集真機冷熱機和首次玩家分章樣本，再調整卡頓及故事密度。公開發行未結案。

### 2026-12-31 · 雲端旅程與刪除

- Chromium 和 WebKit 原生確認可用時會刪除，禁止確認視窗時無聲中止。改為遊戲內確認後，Chromium、WebKit、Firefox 均通過 390 × 844 觸控刪除、取消、分頁變更及重載。首輪測試 Firefox 尚未安裝，安裝後重跑三者全過。
- 首輪 pagehide 測試因開發伺服器於修改檔案時重載而中斷，獨立重跑與完整回歸皆通過。pnpm lint、pnpm typecheck、pnpm test（27 檔 104 項）、TEST_CHROME=1 pnpm test:e2e（62 項，3.4 分）、pnpm assets:validate（18 份骨架）和 pnpm build 均成功。
- 本機 Supabase 啟用 Auth、REST、Postgres。開發設定改用遠端時，測試因本機檢查而拒絕啟動。改為從專案 CLI 取得本機 API 和 publishable key。pnpm test:supabase 兩項通過，涵蓋隔離、版本、三欄上限、主備份、匯入、復原與離線刪除後重載。
- 正式資料庫原本沒有 public 資料表。預覽只有 20261231000100_game_saves.sql，套用後本機與遠端版本一致。Auth 差異僅推送 enable_anonymous_sign_ins，確認設定已開。GitHub production 的兩項 VITE 變數已核對。
- 無雲端設定與有正式設定的產物均完成 pnpm test:production，進店、購物、任務、重讀、新局隔離及正式版偵錯隔離通過。另用 Chrome 全新工作階段連線正式 Supabase。刪去本機兩份副本後，36,080 與 35,874 字元的主檔和備份逐字還原。取消後仍可續玩，確認刪除回傳 200，重載三欄皆空。建置 JS 含公開網址和 publishable key，未包含資料庫密碼或管理金鑰。既有 Rollup 註解與大型模組警告仍在。

### 2026-12-31 · 手動雲端存檔與手機選單

- 舊版先寫本機，配額滿時可同時出現儲存失敗和雲端已同步。812 × 375 的設定返回按鈕原先在畫面下方，禁止原生確認後無法離開。新版固定設定導覽列，用遊戲內對話框處理未存進度。
- pnpm lint、pnpm typecheck、pnpm test（27 檔 111 項）、資產驗證（18 份骨架）及 62 項 Chrome E2E 通過。首次完整回歸期間修改前端導致兩個分頁回到主選單，停止修改後全套重跑 3.5 分鐘通過。另在 Chromium、Firefox 與 WebKit 驗證觸控刪除。
- 本機 Supabase 搭配 Chrome 和 WebKit 各通過 5 項整合測試，涵蓋版本及權限、匯入復原、離線刪除、裝置配額、舊檔與備份、手動儲存及重開選欄。一次 Chrome 測試程序停滯，終止該程序後完整重跑成功。兩種瀏覽器各完成 488 次控制項中心點命中檢查，涵蓋 320 × 568、568 × 320、390 × 844、844 × 390 的主選單、設定、存檔管理、操作、街坊、背包、地圖、旅程、暫停、夥伴、觀察筆記及離開確認。另在 320 × 568 觸控複測舊檔上傳重試、衝突取捨、取消覆蓋及刪除。
- 單機及配置正式 Supabase 的 Vite 建置和 pnpm test:production 均成功。確認購買、獎金、讀檔、重開後背包和任務分離及正式包偵錯隔離。產物含公開連線參數，未找到資料庫密碼和管理金鑰。既有 Rollup 註解和大型模組警告仍在。
- 正式包連線正式 Supabase，以獨立身分和上版測試旅程重現 localStorage 寫入全部拋出 QuotaExceededError。主檔 36,948 字元與備份 36,732 字元核對無誤後釋出，其他網站資料保留。重載、轉屏、設定頁捲到底部、取消離開、手動儲存、續玩、放棄、取消刪除及確認刪除後三欄皆空，沒有頁面或主控台錯誤。本輪使用桌機觸控模擬。

### 2027-01-01 · 手機手電筒

- 修正前在 Chrome 390 × 844 按住搖桿後點手電筒，第二指有按下和放開事件，沒有 click。按鈕維持關閉，場景光源強度為 0。單指有電能開，零電量時只有原本的移動提示。新增兩項 Playwright 和兩項 Vitest，均先確認失敗。
- 修正後，Chrome 直向移動中第二指開燈、橫向轉向中第二指關燈，按鈕、玩家與場景聚光燈同步。Chrome 及 WebKit 均驗證零電量提示、背包用掉一顆電池與重新開燈。Vitest 另核對熄燈當下的可見度和舊檔恢復。
- lint、typecheck、113 項 Vitest、18 份動物骨架驗證、單機及雲端正式建置通過。單機版通過 test:production。本機 Supabase 整合測試 Chrome 和 WebKit 各 5 項通過。
- 本機雲端版正式包以觸控模擬，固定視角量測超市門面區域開燈前、開燈、關燈的平均亮度。Chrome 為 102.30 → 132.23 → 102.30，WebKit 為 102.24 → 135.21 → 102.24。另在 Chrome 以 320 × 568、568 × 320、390 × 844、844 × 390 各按住視角並連續開關四次，狀態均正確。未連接實體手機。
- 完整 Chrome Playwright 回歸 64 項通過，包含觸控及鍵盤結局、變形與傳染、死亡與重試、串流資源及重載。
