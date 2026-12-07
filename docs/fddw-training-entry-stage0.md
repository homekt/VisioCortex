# FDDW Stage 0 — 首頁與舒爾特方格

## 設計方向、基準及代表頁

- 切片 VC-FDDW-01。既有 UI。基準 `fe8311d7ce5505be9db255c13d421f2242791086`，入口為首頁與既有舒爾特模組。採用 [Software Factory FDDW 四步流程](https://github.com/homekt/Software-Factory/blob/c5d096e584cf516ec5a426968dbebdf1ff0f456e/docs/fddw-deterministic-ui-governance.md) 並執行該版本的 scaffold 產生 `PC-VC-FDDW-01` 及下列驗收對應。
- 首次使用者可以找到訓練、看展示或啟動練習。回訪使用者可以看到最近一筆紀錄並重新開啟模組。基準桌面實看顯示空趨勢在首屏、開始鍵不能由 Enter 啟動、返回落點為頁面根節點。
- 使用 Chromium、1440 × 900 和 390 × 844，固定空資料與合成舒爾特紀錄。以首頁 → 舒爾特訓練前畫面作前後截圖。契約為 [VisioCortex DESIGN.md](../DESIGN.md)。
- Delta Spec 涵蓋首頁入口與紀錄狀態、共用設定入口、舒爾特訓練前控制與返回。維持九個模組及既有頁面入口、盤面作答方式、計時、計分、作答輸入分類、資料格式、離線與聲明。
- 代表頁審閱及擴展由 PO 根據本切片瀏覽器證據決定。

## 驗收

| ID | Scaffold 對應 | 可觀察結果 |
| --- | --- | --- |
| UI-01 | AC-01 / REQ-VC-FDDW-01-001 | 首次使用可以從首屏進入模組。返回恢復原入口焦點和首頁篩選。已有紀錄時可重新開啟最近模組。 |
| UI-02 | AC-02 / REQ-VC-FDDW-01-002 | 進入模組後焦點進入主要區域。鍵盤可啟動及停止展示，也可開始訓練。焦點有清楚標示，主要動作可辨識。 |
| UI-03 | AC-03 / REQ-VC-FDDW-01-003 | 零紀錄、載入失敗與無符合的篩選結果可區分。失敗可重試，展示與放棄不寫入成績。 |
| UI-04 | AC-04 / REQ-VC-FDDW-01-004 | 四語、特大字級、深色與減少動態之下，窄版仍可開始訓練。現有 Playwright 離線冷啟動可完成實際訓練。 |
| UI-05 | 具名人工審閱 | PENDING，由 CT 在同一提交上操作首頁與舒爾特代表流程，記錄資訊優先序、操作順暢度與裁決。 |

驗證命令為 `npm ci`、`npm test`、`npm run build`、`npm run test:e2e -- --workers=1`。GitHub Actions 保存基準與候選的截圖和候選測試結果。獨立驗證者應核對 PR head SHA 後重跑，並記錄與 UI-05 綁定的證據。四項 Stage 4 工時與審閱量測待記錄。
