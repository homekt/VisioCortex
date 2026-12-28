# 智慧財產風險登錄表

基準：VisioCortex（原 NeuroPulse）v2.2 / `b6f43c5d3c8b26c36b8ac6350ac45216aadf1246`；更新日期：2026-12-06。

> [!NOTE]
> 本表為工程初篩與治理追蹤紀錄，**不構成正式法律意見**。

| ID | 風險項目 | 證據與檔案關聯 | 優先級 | 目前狀態／結案條件 |
|---|---|---|---|---|
| **IP-01** | 專案授權選定 | [LICENSE](../LICENSE)（Apache-2.0）、[NOTICE](../NOTICE) | **P0** | **MITIGATED（已依專案負責人指示套用 Apache-2.0）** |
| **IP-02** | 同名認知訓練 App 與商標風險 | [docs/TRADEMARK_CLEARANCE.md](../docs/TRADEMARK_CLEARANCE.md) | **P0** | **MITIGATED（已更名為 VisioCortex）**：已避開 App Store 同名 App（`id6804218649`）；若未來商業發布仍建議補跑 TIPO/USPTO 官方檢索 |
| **IP-03** | RSVP / ORP 專利重疊 | [src/modules/rsvp/engine.ts](../src/modules/rsvp/engine.ts)、[View.tsx](../src/modules/rsvp/View.tsx)、[docs/PATENT_REVIEW.md](../docs/PATENT_REVIEW.md) | **P0** | **MITIGATED（已完成技術迴避設計）**：已移除 ORP 計算、固定 ORP 對齊與紅色字元標記，改採標準置中 RSVP |
| **IP-04** | Corsi 座標與 PEBL 關聯 | [src/modules/corsi/engine.ts](../src/modules/corsi/engine.ts)、[moduleGuides.ts](../src/data/moduleGuides.ts) | **P0** | **PARTIAL**：已確認現行 9 點正規化座標非複製 PEBL/Kessels 毫米座標並修正文件；歷史 clean-room 紀錄維持 `UNVERIFIED` |
| **IP-05** | SDMT / TMT 商業測驗材料與名稱 | [src/modules/sdmt/View.tsx](../src/modules/sdmt/View.tsx)、[src/modules/tmt/engine.ts](../src/modules/tmt/engine.ts) | **P1** | **PARTIAL**：已確認無商業試卷／常模（12 種基本 SVG + 動態泊松盤面），並已整合非臨床聲明 |
| **IP-06** | 音檔、圖示與設計素材來源 | [assets/ASSET_PROVENANCE.json](../assets/ASSET_PROVENANCE.json)、[scripts/generate-assets.mjs](../scripts/generate-assets.mjs) | **P0** | **MITIGATED / VERIFIED**：已移除 `.stitch/` 未驗證匯出檔，並以開源確定性腳本重新產生全部 8 個 WAV 音檔與 2 個 PNG 圖示（Apache-2.0） |
| **IP-07** | 第三方依賴授權與 SBOM 一致性 | [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md)、[sbom.cdx.json](../sbom.cdx.json)、[LegalNoticeModal.tsx](../src/ui/LegalNoticeModal.tsx) | **P0** | **VERIFIED（工程面）**：7 項 Runtime 依賴 + Workbox 皆允許商用；Dexie `NOTICE` 已納入根目錄與產品 UI；CI 自動驗證 CycloneDX 1.6 |
| **IP-08** | 科學文獻與產品過度宣稱 | [docs/SCIENTIFIC_REFERENCES.md](../docs/SCIENTIFIC_REFERENCES.md)、[docs/DISCLAIMER.md](../docs/DISCLAIMER.md) | **P0** | **VERIFIED（工程面）**：已核實 9 大模組文獻與 DOI、修正三語指南並整合三語離線免責聲明 UI |
| **IP-09** | 歷史程式與設計 Clean-room 紀錄 | [docs/CLEAN_ROOM_RECORD.md](../docs/CLEAN_ROOM_RECORD.md) | **P1** | **OPEN**：已建立未來持續治理流程；歷史開發紀錄誠實維持 `UNVERIFIED` |
| **IP-10** | MOT / Dual N-Back 等其他專利 | [docs/PATENT_REVIEW.md](../docs/PATENT_REVIEW.md) | **P1** | **OPEN**：已識別 `US20070218440A1`（Posit Science MOT）線索；若未來商業化須委由專利律師進行正式 FTO 檢索 |
