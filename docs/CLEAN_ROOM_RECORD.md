# Clean-room 開發來源紀錄與持續治理規範

基準：NeuroPulse v2.2 / `b6f43c5d3c8b26c36b8ac6350ac45216aadf1246`；更新日期：2026-12-06。

> [!WARNING]
> **歷史實作狀態為 `UNVERIFIED`**：Git 歷史僅顯示程式碼於 `ddcd26e` 等提交進入倉庫，無法單憑 Git 紀錄證明開發過程未曾接觸第三方專有實作。**本文件嚴禁回溯補造不存在的獨立開發紀錄。**

## 一、歷史來源追溯盤點

| 模組／資產 | 程式碼／檔案位置 | 實際技術檢查結果（2026-12-06） | 狀態與待補證據 |
|---|---|---|---|
| **九大模組引擎與介面** | `src/modules/*` | 全部為 TypeScript/React 原生實作，無複製自第三方套件原始碼之標頭 | `UNVERIFIED`（缺原始需求設計書、作者接觸紀錄） |
| **Corsi Block** | `src/modules/corsi/engine.ts` | 經核對 `CORSI_BASE_COORDS` 為正規化 `[0..1]` 座標，**非**複製 PEBL `corsi.pbl` 或 Kessels (2000) 毫米座標；已修正 `README` 與指南誤植 | 座標非 PEBL 來源已確認；歷史開發紀錄仍 `UNVERIFIED` |
| **SDMT / TMT** | `src/modules/sdmt/*`, `src/modules/tmt/*` | SDMT 使用 12 種基本 SVG 幾何圖形動態雙射；TMT 使用泊松採樣與外積防交叉演算法，無商業試卷或常模資料 | 無商業試卷／常模已確認；歷史紀錄 `UNVERIFIED` |
| **Stitch 設計檔** | `.stitch/designs/*`, `.stitch/metadata.json` | 專案 ID `6217187257833189550`，雙畫面匯出於 `2026-12-05` | `UNVERIFIED`（需補充輸入提示詞、素材與服務條款權利紀錄） |
| **音檔與 PWA 圖示** | `public/audio/letters/*.wav`, `public/icons/*.png` | WAV 無 RIFF LIST/INFO 詮釋資料；PNG 無生成工具來源紀錄 | `UNVERIFIED`（建議以原創 CC0／自製資產替換） |

---

## 二、持續治理審查流程（供後續 Coding Agent 與維護者沿用）

### 1. 新增模組或演算法（Clean-Room 規則）
- 需求研究者僅提供抽象規格、數學定義、限制條件與驗收測試，寫入規格文件並記錄來源 URL 與雜湊。
- 實作者不得接觸受版權或 GPL 保護之第三方原始碼、商業測驗試卷或專有插圖。
- 任何引用第三方開源程式碼皆須依其授權辦理，**不得標示為 clean-room**。
- Clean-room 不得免除專利 FTO 審查。

### 2. 新增或更新第三方依賴
- 執行 `npm install` 後必須同步執行 `npm run sbom:generate` 更新 [sbom.cdx.json](../sbom.cdx.json)。
- 檢查新套件是否進入執行階段（`dependencies` vs `devDependencies`），核對實際 `LICENSE` 與 `NOTICE` 檔案，確認允許免費商業使用並更新 [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) 與 [LegalNoticeModal.tsx](../src/ui/LegalNoticeModal.tsx)。
- CI（`.github/workflows/ip-governance.yml`）會自動執行 `npm run governance:verify` 攔截過期的 SBOM。

### 3. 新增或替換素材（音檔、圖示、圖片、字型、題庫）
- 任何新素材必須先登記於 [assets/ASSET_PROVENANCE.json](../assets/ASSET_PROVENANCE.json)（含路徑、`sha256`、`gitBlob`、作者／工具、來源、授權與商用再散布許可）。
- 嚴禁納入無授權證明或禁止商用／再散布之素材。

### 4. 發布前智慧財產檢查清單（Pre-Release Gate）
- [ ] `npm run governance:verify` 通過（CycloneDX 1.6 Schema + `package-lock.json` 一致性 + `ASSET_PROVENANCE.json` 雜湊一致）。
- [ ] `npm test`、`npm run build` 與 `npm run test:e2e` 全部通過。
- [ ] [docs/IP_RISK_REGISTER.md](../docs/IP_RISK_REGISTER.md) 中所有 P0 風險已結案或取得專案負責人書面風險承擔核准。
- [ ] 產品內三語免責聲明與第三方授權介面可於離線狀態正常開啟。
