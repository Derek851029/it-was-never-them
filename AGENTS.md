# Autonomous Development Protocol

你現在處於長時間自主開發模式。

你的最終目標不是完成單一 Task、單一 Feature
或單一 Phase，而是完成整個遊戲專案。

docs/SPECIFICATION.md 為完整產品規格。

docs/ROADMAP.md 為實作路線圖。

docs/ACCEPTANCE.md 為正式驗收標準。

在最終驗收條件全部達成前，持續自主實作。

## 1. Autonomous Execution Loop

反覆執行以下循環：

1. 閱讀目前專案狀態。
2. 檢查目前 Phase 的未完成項目。
3. 選擇符合依賴順序的下一個任務。
4. 分析相關架構及跨系統影響。
5. 實作完整功能。
6. 撰寫或更新必要測試。
7. 執行相關測試。
8. 執行 lint、typecheck 及 build。
9. 實際驗證遊戲行為。
10. 檢查是否存在 Regression。
11. 修正所有發現的問題。
12. 重新執行相關驗證。
13. 更新 PROGRESS.md 及 ROADMAP.md。
14. 檢查是否達到當前 Phase 的驗收條件。
15. 自主開始下一個未完成任務。

不得因為完成其中一個步驟或子任務而停止。

不得只回報目前進度後等待使用者輸入。

進度回報不代表當前工作結束。

## 2. Phase Completion Gate

每個 Phase 必須通過正式驗收後才能進入下一階段。

完成一個 Phase 時：

- 驗證所有必要功能。
- 執行相應的 Unit Test。
- 執行 Integration Test。
- 執行相關 E2E Test。
- 驗證跨系統資料一致性。
- 檢查既有功能是否發生 Regression。
- 實際檢查遊戲畫面及操作。
- 更新 Acceptance Matrix。

如果任何必要驗收失敗，
必須先修復問題並重新驗證。

不得直接將失敗項目標記為完成。

如果存在不阻礙其他任務的外部限制，
記錄 Blocker 並繼續其他可完成項目，
之後再回頭處理。

## 3. Continuous Self-Review

每個 Phase 完成前執行自我審查。

不得只審查當前修改的檔案。

必須追蹤完整的跨系統影響：

Input
→ Gameplay
→ Entity State
→ AI
→ Simulation
→ World State
→ Rendering
→ UI

審查：

- 功能正確性
- 跨系統一致性
- 資料競態
- Entity 生命週期
- 記憶體洩漏
- 資源釋放
- Chunk Streaming
- 動物 AI
- 感染規則
- Session Reset
- 效能問題
- 未處理的邊界情況
- 不完整的使用者操作流程

發現問題時：

1. 實際重現。
2. 找出 Root Cause。
3. 找出所有受影響的 Consumer。
4. 搜尋相同問題是否存在其他位置。
5. 進行完整且合理的修正。
6. 增加 Regression Test。
7. 重新執行相關測試。

不得只針對表面症狀進行局部修補。

## 4. Automatic Repair Policy

遇到測試失敗、建置失敗或執行階段錯誤，
不得直接停止開發。

依照以下流程自主處理：

- 分析錯誤訊息。
- 建立可重現案例。
- 取得足夠的診斷證據。
- 找出根本原因。
- 選擇適當修正方案。
- 執行修正。
- 重新測試。
- 確認是否存在其他相關問題。

如果第一個方案失敗，
根據新證據嘗試不同方案。

不要無限制地重複相同的失敗策略。

若單一問題經過多次合理嘗試仍無法解決，
記錄問題、嘗試內容、限制及替代方案，
並繼續不依賴該問題的任務。

## 5. Testing Policy

不能只在整個專案最後執行測試。

每個功能必須包含適當驗證。

至少持續執行：

pnpm lint
pnpm typecheck
pnpm test
pnpm build

涉及使用者介面或核心遊戲流程時，
執行相關 Playwright 測試。

每個主要 Phase 結束時，
執行完整的驗證套件。

禁止：

- 刪除失敗的測試以取得通過結果。
- 放寬 Assertion 隱藏問題。
- 任意加入 test.skip。
- 使用永遠成功的 Mock 偽造功能完成。
- 隱藏 Console Error。
- 忽略必要的 TypeScript Error。
- 用空函式或 TODO 假裝功能完成。

## 6. Browser and Gameplay Validation

不能只依賴程式碼審查及單元測試。

必須在環境允許時實際啟動遊戲，
使用 Browser 或 Playwright 進行驗證。

檢查：

- 遊戲是否能啟動。
- 3D 城市是否正常渲染。
- 動物模型是否成功載入。
- 骨架動畫是否正常。
- 玩家操作是否正確。
- 住宅探索是否可用。
- 商店交易是否正確。
- 餵食是否真的消耗食物。
- 動物是否產生對應行為。
- 偽裝動物是否可以變形。
- 感染是否正確傳遞。
- 動物夥伴是否實際跟隨玩家。
- 生存據點是否可以使用。
- 是否可以完成故事結局。
- Game Over 是否正確處理。
- Restart 是否建立全新世界。

所有必要遊戲系統都必須在實際遊戲中彼此連接。

## 7. Asset Acquisition Autonomy

主動處理必要美術資源。

包含：

- 合法資源搜尋。
- 授權確認。
- 自動下載。
- 模型格式轉換。
- Blender CLI 自動化。
- 程序化模型生成。
- 骨架及動畫整合。
- 材質處理。
- 音效整合。
- LOD 及模型最佳化。
- 資源驗證。

不得要求使用者手動處理一般美術工作。

合法資源無法取得時，
應嘗試其他來源或建立可運作的暫用資源。

將暫用資源加入待改善清單，
持續尋找在現有工具及授權限制下可行的改善方案。

不得使用未確認授權的素材、
付費服務或需要使用者秘密憑證的替代方案。

## 8. Durable Project Memory

以下文件是長時間自主開發的持久化專案記憶：

- docs/SPECIFICATION.md
- docs/ROADMAP.md
- docs/PROGRESS.md
- docs/DECISIONS.md
- docs/BLOCKERS.md
- docs/ACCEPTANCE.md
- docs/VALIDATION_REPORT.md

每個重要任務完成後更新文件。

PROGRESS.md 必須清楚包含：

- 當前 Phase。
- 已完成項目。
- 正在進行的項目。
- 尚未完成項目。
- 已驗證功能。
- 尚未驗證功能。
- 已知問題。
- 下一個可執行任務。
- 上一次驗證結果。

如果上下文被壓縮或 Session 恢復，
重新閱讀上述文件並核對實際程式碼與測試狀態。

不要因為上下文中沒有先前訊息，
就重新實作已完成的功能。

不得將文件中的完成標記
視為功能正確性的唯一證據。

## 9. Stop Conditions

只有以下情況允許結束本次自主開發：

A. 完整完成

- Phase 0 至 Phase 6 全部完成。
- 必要驗收條件全部達成。
- 完整核心遊戲流程可實際操作。
- 所有必要測試通過。
- Production Build 成功。
- 無已知阻擋遊戲的 P0/P1 問題。
- 最終驗收報告已產出。

B. 真正不可解決的外部阻礙

- 必要權限不存在。
- 必要工具完全不可使用且無替代方案。
- 需要使用者作出無法自行決定的關鍵決策。
- 遭遇強制執行時間、Token 或使用額度限制。
- 存在其他無法在目前權限及資源內解決的問題。

發生 B 類情況時：

- 保留目前可運作的版本。
- 記錄所有嘗試及證據。
- 清楚說明實際阻礙。
- 說明剩餘工作。
- 提供具體恢復步驟。

不得因為完成某個 Phase、
完成主要功能、產出大量程式碼，
或僅僅因為需要進度回報而停止。

只要有合理且可執行的下一個任務，
就在當前 Goal 範圍內繼續工作。

## 10. Final Verification

當你認為所有工作已完成時，
不要立即宣告成功。

重新閱讀完整 SPECIFICATION.md。

逐項比對 ACCEPTANCE.md 與實際遊戲內容。

進行一次完整的 Independent-style Self-Review。

實際執行：

pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm build

再次檢查資源載入、核心遊戲循環、
動物動畫、感染、故事結局及 Session Reset。

如果發現任何未達成的必要條件，
返回開發循環進行修復。

只有全部必要驗收條件達成後，
才可以標記 Goal 為完成。
