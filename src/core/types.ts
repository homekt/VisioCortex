/**
 * 程式名稱：types.ts
 * 生成日期：2026-12-05
 * 生成時間：15:43
 * 程式用途：定義全局認知訓練模組資料契約，支援試次級輸入裝置標記、品質異常旗標與可空指標
 */

export type ModuleId =
  | 'schulte'
  | 'mot'
  | 'tmt'
  | 'corsi'
  | 'rsvp'
  | 'dual-n-back'
  | 'stroop'
  | 'flanker'
  | 'sdmt'
  | 'change-detection'
  | 'go-no-go'
  | 'task-switch'
  | 'attention-reset';

export type InputDevice = 'keyboard' | 'touch' | 'mouse';
export type SessionInputProfile = InputDevice | 'mixed';
export type SessionPhase = 'IDLE' | 'COUNTDOWN' | 'RUNNING' | 'PAUSED' | 'SUMMARY';

export interface QualityFlags {
  hadFrameDrop: boolean;           // 刺激呈現期間單幀耗時 > 2.5 * frameDurationMs
  hadVisibilityHidden: boolean;    // 測驗進行中曾切換分頁或縮小視窗
  hadAudioFallback: boolean;       // Web Audio 異常而降級或中斷
}

export interface TrialRecord {
  trialIndex: number;
  isScored: boolean;               // 區分練習/暖身試次 (false) 與正式計分試次 (true)
  condition: string;
  stimulus: string;
  expectedResponse: string;
  actualResponse: string | null;
  isCorrect: boolean;
  inputDevice: InputDevice | null; // 僅記錄實際作答裝置（排除開始/暫停按鈕）；逾時為 null
  reactionTimeMs: number | null;   // 瀏覽器觀測之繪製排程至輸入的時間差（單位：毫秒 ms，浮點數）
  timestampOffsetMs: number;
}

export interface SessionRecord {
  id?: number;
  sessionId: string;               // crypto.randomUUID()，作為匯入冪等去重鍵 (Unique Index)
  moduleId: ModuleId;
  variant: string;
  startedAt: string;               // ISO 8601
  durationMs: number;              // 有效訓練總時間（毫秒，已扣除 PAUSED 時長）
  inputProfile: SessionInputProfile; // 由所有 isScored=true 試次聚合：全同則為該裝置，否則 'mixed'
  viewportWidth: number;
  viewportHeight: number;
  primaryMetricName: string;
  primaryMetricValue: number;
  accuracy: number | null;         // 無客觀測驗題時（如 RSVP 自由貼文）為 null，禁止存為 0
  meanReactionTimeMs: number | null;
  qualityFlags: QualityFlags;
  metadata: Record<string, number | string | boolean | null>;
  trials: TrialRecord[];
}

export interface SettingRecord {
  key: string;
  value: string | number | boolean | null;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  sessions: SessionRecord[];
  settings: SettingRecord[];
}
