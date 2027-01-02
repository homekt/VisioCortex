import type { Locale } from '../../core/preferences';
import type { BlockKey, PaceMode } from './engine';

export interface W1Copy {
  readonly demoSteps: readonly {
    readonly label: string;
    readonly caption: string;
    readonly view: 'legend' | 'fix' | 'distractor' | 'grid' | 'recorded';
  }[];
  readonly insufficientCompare: string;
  readonly insufficient: string;
  readonly deltaPoints: (signed: string) => string;
  readonly warmupRetry: (total: number, present: number, absent: number) => string;
  readonly warmupAbort: string;
  readonly timeoutFeedback: (present: boolean) => string;
  readonly earlyFeedback: string;
  readonly correctFeedback: (present: boolean) => string;
  readonly wrongFeedback: (present: boolean) => string;
  readonly replacementAbort: string;
  readonly blockTitle: (block: BlockKey, pace: PaceMode) => string;
  readonly prototypeBadge: string;
  readonly standaloneTitle: string;
  readonly embeddedTitle: string;
  readonly returnDashboard: string;
  readonly returnMain: string;
  readonly themeDark: string;
  readonly themeLight: string;
  readonly fontSizeAria: string;
  readonly fontNormal: string;
  readonly fontLarge: string;
  readonly fontXLarge: string;
  readonly setupEyebrow: string;
  readonly setupHeading: string;
  readonly setupSub: string;
  readonly targetTitle: string;
  readonly targetHintPrefix: string;
  readonly absentKey: string;
  readonly presentKey: string;
  readonly targetHintSuffix: string;
  readonly flowLabel: string;
  readonly compareModeTitle: string;
  readonly compareModeDesc: string;
  readonly fullModeTitle: string;
  readonly fullModeDesc: string;
  readonly paceLabel: string;
  readonly fixedPaceTitle: string;
  readonly fixedPaceDesc: string;
  readonly pacedPaceTitle: string;
  readonly pacedPaceDesc: string;
  readonly markerToggleTitle: string;
  readonly markerToggleDesc: string;
  readonly safetyNote: string;
  readonly startBtn: string;
  readonly autoDemoBtn: string;
  readonly compareHistoryTitle: string;
  readonly tblPace: string;
  readonly tblElapsed: string;
  readonly tblAcc: string;
  readonly tblMedianRt: string;
  readonly tblAvgWait: string;
  readonly tblEarlyTimeout: string;
  readonly targetLabel: string;
  readonly neutralLabel: string;
  readonly recordedLabel: string;
  readonly btnAbsent: string;
  readonly btnPresent: string;
  readonly blockIntroDesc: (block: BlockKey, pace: PaceMode) => string;
  readonly startBlockBtn: string;
  readonly stopAndReturnBtn: string;
  readonly teachingBadge: string;
  readonly teachingHeading: string;
  readonly teachingDesc: string;
  readonly teachingTargetSample: string;
  readonly teachingConfirmBtn: string;
  readonly stopBtn: string;
  readonly countdownLabel: string;
  readonly markDistractionBtn: string;
  readonly pauseBtn: string;
  readonly ruleGuided: string;
  readonly rulePlain: string;
  readonly fixationAria: string;
  readonly pausedTitle: string;
  readonly pausedDesc: string;
  readonly resumeBtn: string;
  readonly abandonBtn: string;
  readonly abortedTitle: string;
  readonly backToSetupBtn: string;
  readonly reviewTitle: string;
  readonly effortLabel: string;
  readonly interferenceLabel: string;
  readonly viewSummaryBtn: string;
  readonly skipBtn: string;
  readonly summaryTitle: (pace: PaceMode, profile: string) => string;
  readonly summaryMeta: (seed: number) => string;
  readonly unsavedBadge: string;
  readonly layer1Title: (isCompare: boolean) => string;
  readonly accuracyLabel: string;
  readonly medianRtLabel: string;
  readonly noValidRt: string;
  readonly rtCountSuffix: (count: number) => string;
  readonly otherResponsesLabel: string;
  readonly otherResponsesText: (errors: number, early: number, timeout: number) => string;
  readonly b0BaselineNote: (correct: number, total: number, acc: string, medianRt: string) => string;
  readonly layer2Title: string;
  readonly suppressedMixed: string;
  readonly suppressedQuality: string;
  readonly suppressedInterrupted: string;
  readonly tblPosition: string;
  readonly tblGroupD: string;
  readonly tblGroupN: string;
  readonly tblDelta: string;
  readonly trialPosition: (lag: number) => string;
  readonly layer3Title: string;
  readonly markerDisabled: string;
  readonly markerZero: string;
  readonly markerSummary: (count: number, postN: number, postCorrect: number, postAcc: string) => string;
  readonly markerPaired: (pairedN: number, pairedRTN: number) => string;
  readonly markerPairedInsufficient: string;
  readonly markerPairedDelta: (accDelta: string, rtDelta: string) => string;
  readonly selfReviewLine: (effort: string, interference: string) => string;
  readonly unrated: string;
  readonly switchPaceRetry: (nextPace: PaceMode) => string;
}

const EN_COPY: W1Copy = {
  demoSteps: [
    {
      label: 'Step 1 / 5',
      caption: 'Remember the target shape: "Triangle + Hatch". The board is a fixed 2×3 grid.',
      view: 'legend',
    },
    {
      label: 'Step 2 / 5',
      caption: 'Each trial starts with a central fixation "+" (200–500 ms).',
      view: 'fix',
    },
    {
      label: 'Step 3 / 5',
      caption: 'Distractor trials (D) briefly show a gray 6-petal shape (300 ms). Do not respond to it.',
      view: 'distractor',
    },
    {
      label: 'Step 4 / 5',
      caption: 'When the grid appears, notice and allow thoughts, then return to the target: it is in the top-right, so press "→ Present".',
      view: 'grid',
    },
    {
      label: 'Step 5 / 5',
      caption: 'After responding, "Recorded" appears before the next trial. Demo complete—no scores are saved.',
      view: 'recorded',
    },
  ],
  insufficientCompare: 'Insufficient data / N/A',
  insufficient: 'Insufficient data',
  deltaPoints: (signed) => `${signed} pts`,
  warmupRetry: (total, present, absent) =>
    `Warm-up not passed (${total}/6; Present ${present}/3, Absent ${absent}/3). Please try again (Attempt 2/2).`,
  warmupAbort:
    'Warm-up did not reach 5/6 (with at least 2 per category) in two attempts. Returning to setup per §6.1 (no data saved).',
  timeoutFeedback: (present) => `Timeout (Correct answer: ${present ? 'Present' : 'Absent'})`,
  earlyFeedback: 'Too fast (< 150 ms) — marked invalid.',
  correctFeedback: (present) =>
    `Correct! ${present ? 'The grid contains "Triangle + Hatch".' : 'The grid does not contain "Triangle + Hatch".'}`,
  wrongFeedback: (present) =>
    `Incorrect. ${present ? 'There is a "Triangle + Hatch" target.' : 'No shape matches both triangle and hatch.'}`,
  replacementAbort:
    'Replacement limit reached (3 times in this block). Ending run per §6.2 without saving data.',
  blockTitle: (block, pace) => {
    switch (block) {
      case 'warmup':
        return 'Warm-up (6 trials)';
      case 'B0':
        return 'B0 Baseline (24 trials)';
      case 'B1':
        return 'B1 Guided (24 trials)';
      case 'B2':
        return 'B2 Maintain (24 trials)';
      case 'compare':
        return `Pace Comparison (12 trials · ${pace === 'fixed' ? 'fixed window' : 'paced advance'})`;
    }
  },
  prototypeBadge: 'W1 Prototype',
  standaloneTitle: 'Attention Reset (Mode B) · In-Memory Only',
  embeddedTitle: '13. Attention Reset (Mode B)',
  returnDashboard: 'Dashboard',
  returnMain: 'Main Site',
  themeDark: 'Dark',
  themeLight: 'Light',
  fontSizeAria: 'Font size',
  fontNormal: 'Normal',
  fontLarge: 'Large',
  fontXLarge: 'X-Large',
  setupEyebrow: 'VC-M13-SPEC-001 V1.1 · W1 Prototype & Pace Comparison',
  setupHeading: 'Find "Triangle + Hatch" in a 2×3 Grid',
  setupSub:
    'This prototype runs strictly in memory. It never writes to IndexedDB and does not affect the other 12 modules or history.',
  targetTitle: 'Target shape: Triangle + Hatch (L1)',
  targetHintPrefix: 'Keyboard: ',
  absentKey: '← Absent',
  presentKey: '→ Present',
  targetHintSuffix: '. On touch or mouse, tap either large button.',
  flowLabel: 'Session Flow',
  compareModeTitle: '§6.3 Quick Pace Comparison (12 trials)',
  compareModeDesc: 'Balanced 2D/2N (~40 sec) to compare fixed vs. paced timing',
  fullModeTitle: 'Full Mode B (78 trials)',
  fullModeDesc: 'Warm-up 6 → B0 24 → Strategy Brief → B1 24 → B2 24',
  paceLabel: 'Response Pace (W1 Comparison)',
  fixedPaceTitle: 'fixed window (reference baseline)',
  fixedPaceDesc: '500 + 2,500 + 300 = 3,300 ms per trial',
  pacedPaceTitle: 'paced advance (W1 prototype)',
  pacedPaceDesc: '250 ms confirmation after answer, then 300 ms ITI',
  markerToggleTitle: 'Enable optional distraction marker (off by default): ',
  markerToggleDesc:
    'Press M or "Distracted" during active trials to note when you noticed drifting. Does not pause, count visibly, or affect the main score.',
  safetyNote:
    'This practice does not require controlling or eliminating thoughts. You may stop anytime if uncomfortable. Noticing a thought is not a failure. Do not use personal distress or trauma as stimuli.',
  startBtn: 'Start W1 Prototype',
  autoDemoBtn: 'Auto Demo',
  compareHistoryTitle: 'Pace Comparison Log (This Session, In-Memory)',
  tblPace: 'Pace',
  tblElapsed: 'Elapsed',
  tblAcc: 'Accuracy',
  tblMedianRt: 'Median RT',
  tblAvgWait: 'Avg Wait',
  tblEarlyTimeout: 'Early / Timeout',
  targetLabel: 'Target: Triangle + Hatch',
  neutralLabel: 'Neutral static shape (no response needed)',
  recordedLabel: 'Recorded',
  btnAbsent: '← Absent',
  btnPresent: 'Present →',
  blockIntroDesc: (block, pace) => {
    switch (block) {
      case 'B0':
        return 'Indicate whether the target shape appears in each grid.';
      case 'B1':
        return 'Notice, allow, and return to the target. Check for "Triangle + Hatch".';
      case 'B2':
        return 'Keep the same rule: check whether "Triangle + Hatch" appears.';
      case 'warmup':
        return 'Warm-up: 6 trials (3 present, 3 absent). Pass with ≥ 5 correct and ≥ 2 per category.';
      case 'compare':
        return `W1 short pace comparison block (12 trials, ${pace} pace).`;
    }
  },
  startBlockBtn: 'Start Block',
  stopAndReturnBtn: 'Stop & Return',
  teachingBadge: 'Strategy Brief (Untimed)',
  teachingHeading: 'When you notice distraction, let the thought stay, look back at the target, and answer the current trial.',
  teachingDesc: 'There is no need to push away or fight thoughts or shapes. Continue to B1 Guided Practice (24 trials) when ready.',
  teachingTargetSample: 'Target example: Triangle + Hatch',
  teachingConfirmBtn: 'Got it, start B1',
  stopBtn: 'Stop',
  countdownLabel: 'Get Ready',
  markDistractionBtn: 'Distracted (M)',
  pauseBtn: 'Pause (Esc)',
  ruleGuided: 'Notice, allow, return: find "Triangle + Hatch"',
  rulePlain: 'Find "Triangle + Hatch"',
  fixationAria: 'Fixation cross',
  pausedTitle: 'Paused',
  pausedDesc:
    'Stimuli are hidden and timing is stopped. This group is marked interrupted and excluded from D/N comparisons. Resuming includes a 3-second countdown.',
  resumeBtn: 'Resume',
  abandonBtn: 'Abandon Run',
  abortedTitle: 'Run Aborted',
  backToSetupBtn: 'Back to Setup',
  reviewTitle: 'Optional Self-Review (You may skip)',
  effortLabel: 'Perceived Effort (0–10)',
  interferenceLabel: 'Perceived Interference (0–10)',
  viewSummaryBtn: 'View 3-Layer Summary',
  skipBtn: 'Skip',
  summaryTitle: (pace, profile) => `Attention Reset L1 · ${pace} · ${profile}`,
  summaryMeta: (seed) => `Seed: ${seed} · Not saved to database (W1 prototype)`,
  unsavedBadge: 'Unsaved (Prototype)',
  layer1Title: (isCompare) => `1. Task Performance (${isCompare ? 'Comparison 12 trials' : 'B1+B2 48 trials'})`,
  accuracyLabel: 'Accuracy',
  medianRtLabel: 'Median Correct RT',
  noValidRt: 'No valid correct RTs',
  rtCountSuffix: (count) => `(${count} trials)`,
  otherResponsesLabel: 'Other Responses',
  otherResponsesText: (errors, early, timeout) => `Errors ${errors} · Early ${early} · Timeout ${timeout}`,
  b0BaselineNote: (correct, total, acc, medianRt) =>
    `B0 Baseline (separate, excluded from main score): ${correct}/${total} (${acc}), median RT ${medianRt}`,
  layer2Title: '2. Post-Distractor Change (D minus N)',
  suppressedMixed: 'Mixed input devices detected — D/N delta hidden per §9.3.',
  suppressedQuality: 'Window hidden / quality limited — D/N delta hidden per §9.3.',
  suppressedInterrupted: 'Some trial groups were interrupted and excluded.',
  tblPosition: 'Position',
  tblGroupD: 'Distractor D',
  tblGroupN: 'Control N',
  tblDelta: 'D − N',
  trialPosition: (lag) => `Trial +${lag}`,
  layer3Title: '3. Self-Review & Optional Marker',
  markerDisabled: 'Distraction marker: not enabled for this run.',
  markerZero: 'Distraction marker: enabled, 0 presses recorded (does not mean zero distraction).',
  markerSummary: (count, postN, postCorrect, postAcc) =>
    `Marked ${count} time(s). ${postN} post-marker trial(s) observed, ${postCorrect} correct (${postAcc}).`,
  markerPaired: (pairedN, pairedRTN) => `Strict pairs: ${pairedN} (RT pairs: ${pairedRTN}).`,
  markerPairedInsufficient: ' Insufficient complete pairs to show delta.',
  markerPairedDelta: (accDelta, rtDelta) => ` Accuracy Δ ${accDelta}, RT Δ ${rtDelta}.`,
  selfReviewLine: (effort, interference) => `Effort: ${effort} · Interference: ${interference}`,
  unrated: 'Not rated',
  switchPaceRetry: (nextPace) => `Switch to ${nextPace} pace and run again`,
};

const ZH_TW_COPY: W1Copy = {
  demoSteps: [
    {
      label: '步驟 1 / 5',
      caption: '記住目標圖形：「三角形加斜紋」。盤面固定為 2×3 網格。',
      view: 'legend',
    },
    {
      label: '步驟 2 / 5',
      caption: '每題開始先注視中央「+」（200–500 ms）。',
      view: 'fix',
    },
    {
      label: '步驟 3 / 5',
      caption: '干擾題（D）在首題準備期會出現灰色 6 瓣圖形（300 ms），無需對它作答。',
      view: 'distractor',
    },
    {
      label: '步驟 4 / 5',
      caption: '盤面出現後，察覺、允許念頭留著，把注意力帶回目標：此題右上角有目標，按「→ 有目標」。',
      view: 'grid',
    },
    {
      label: '步驟 5 / 5',
      caption: '作答後顯示「已收錄」，結束後進入下一題。展示完成，不寫入任何成績紀錄。',
      view: 'recorded',
    },
  ],
  insufficientCompare: '樣本不足 / 無法比較',
  insufficient: '樣本不足',
  deltaPoints: (signed) => `${signed} 點`,
  warmupRetry: (total, present, absent) =>
    `暖身未達標（${total}/6，有目標對 ${present}/3、無目標對 ${absent}/3）。請再試一次（第 2/2 次）。`,
  warmupAbort: '暖身兩次未達 5/6 且各類至少 2 題，依 §6.1 返回準備頁（不保存任何紀錄）。',
  timeoutFeedback: (present) => `逾時（正確答案：${present ? '有目標' : '無目標'}）`,
  earlyFeedback: '過快搶答（< 150 ms），視為無效。',
  correctFeedback: (present) =>
    `正確！${present ? '盤面中有「三角形加斜紋」。' : '盤面中沒有「三角形加斜紋」。'}`,
  wrongFeedback: (present) =>
    `答錯了。${present ? '有一個「三角形加斜紋」。' : '沒有同時符合三角形與斜紋的圖形。'}`,
  replacementAbort: '同一區塊已達換題上限（3 次），依 §6.2 終止本輪且不保存紀錄。',
  blockTitle: (block, pace) => {
    switch (block) {
      case 'warmup':
        return '暖身練習（6 題）';
      case 'B0':
        return 'B0 基線（24 題）';
      case 'B1':
        return 'B1 引導（24 題）';
      case 'B2':
        return 'B2 維持（24 題）';
      case 'compare':
        return `雙節奏比較（12 題 · ${pace === 'fixed' ? 'fixed 固定窗' : 'paced 提前換題'}）`;
    }
  },
  prototypeBadge: 'W1 原型',
  standaloneTitle: '注意力回穩（模式 B）· 不寫入正式資料庫',
  embeddedTitle: '13. 注意力回穩（模式 B）',
  returnDashboard: '返回儀表板',
  returnMain: '回主站',
  themeDark: '深色',
  themeLight: '淺色',
  fontSizeAria: '字型大小',
  fontNormal: '標準字',
  fontLarge: '放大字',
  fontXLarge: '特大字',
  setupEyebrow: 'VC-M13-SPEC-001 V1.1 · W1 體驗與雙節奏比較',
  setupHeading: '在 2×3 網格找出「三角形加斜紋」',
  setupSub: '本原型僅存於記憶體，不會寫入 IndexedDB，也不影響既有 12 項模組與歷史紀錄。',
  targetTitle: '目標圖形：三角形 + 斜紋（L1）',
  targetHintPrefix: '鍵盤：',
  absentKey: '← 無目標',
  presentKey: '→ 有目標',
  targetHintSuffix: '。觸控或滑鼠直接點兩個大按鈕。',
  flowLabel: '體驗流程',
  compareModeTitle: '§6.3 雙節奏快速比較（12 題）',
  compareModeDesc: '2D/2N 平衡，約 40 秒，方便交替比較兩種節奏',
  fullModeTitle: '完整模式 B（78 題）',
  fullModeDesc: '暖身 6 → B0 24 → 策略教學 → B1 24 → B2 24',
  paceLabel: '作答節奏（W1 比較項）',
  fixedPaceTitle: 'fixed 固定窗（正式基準）',
  fixedPaceDesc: '每題 500 + 2,500 + 300 = 3,300 ms',
  pacedPaceTitle: 'paced 提前換題（W1 原型）',
  pacedPaceDesc: '作答後確認 250 ms 即間隔 300 ms',
  markerToggleTitle: '開啟選用分心標記（預設關閉）：',
  markerToggleDesc: '作答期間可按 M 鍵或「剛分心」按鈕記錄當下察覺。標記不暫停、不提示計數、不影響主分。',
  safetyNote: '這項練習不要求控制或消除思想。若感到不舒服，可以隨時停止，回到眼前環境。念頭出現並不是失敗。請勿使用個人困擾或創傷作為刺激。',
  startBtn: '開始 W1 原型',
  autoDemoBtn: '自動展示',
  compareHistoryTitle: '本工作階段雙節奏比較紀錄（僅記憶體）',
  tblPace: '節奏',
  tblElapsed: '耗時',
  tblAcc: '正確率',
  tblMedianRt: '中位 RT',
  tblAvgWait: '平均等待',
  tblEarlyTimeout: '搶答/漏答',
  targetLabel: '目標：三角形 + 斜紋',
  neutralLabel: '靜態中性圖形（不需回應）',
  recordedLabel: '已收錄',
  btnAbsent: '← 無目標',
  btnPresent: '有目標 →',
  blockIntroDesc: (block, pace) => {
    switch (block) {
      case 'B0':
        return '請依圖示判斷目標是否出現。';
      case 'B1':
        return '察覺、允許、回到目標。判斷盤面是否有「三角形加斜紋」。';
      case 'B2':
        return '維持相同的判斷規則：判斷盤面是否有「三角形加斜紋」。';
      case 'warmup':
        return '暖身 6 題（3 有、3 無），需答對 ≥ 5 題且兩類各 ≥ 2 題。';
      case 'compare':
        return `W1 節奏比較短段（12 題，${pace} 節奏）。`;
    }
  },
  startBlockBtn: '開始此區塊',
  stopAndReturnBtn: '停止並返回',
  teachingBadge: '策略教學（不限閱讀時間）',
  teachingHeading: '發現分心時，先讓念頭留著，再看目標圖，回答眼前這一題。',
  teachingDesc: '不需要驅趕或對抗出現的念頭或圖形。確認準備好後，進入 B1 引導練習（24 題）。',
  teachingTargetSample: '目標範例：三角形 + 斜紋',
  teachingConfirmBtn: '我了解了，進入 B1',
  stopBtn: '停止',
  countdownLabel: '準備開始',
  markDistractionBtn: '剛分心 (M)',
  pauseBtn: '暫停 (Esc)',
  ruleGuided: '察覺、允許、回到目標：找「三角形加斜紋」',
  rulePlain: '找「三角形加斜紋」',
  fixationAria: '注視點',
  pausedTitle: '已暫停',
  pausedDesc: '刺激已遮蔽並停止計時。本題組將標記為不連續，不納入 D/N 干擾比較。恢復後將倒數 3 秒。',
  resumeBtn: '繼續練習',
  abandonBtn: '放棄本輪',
  abortedTitle: '本輪已中止',
  backToSetupBtn: '返回準備頁',
  reviewTitle: '選填自我回顧（可直接略過）',
  effortLabel: '主觀費力度（0–10）',
  interferenceLabel: '受干擾程度（0–10）',
  viewSummaryBtn: '查看三層結果',
  skipBtn: '略過',
  summaryTitle: (pace, profile) => `注意力回穩 L1 · ${pace} · ${profile}`,
  summaryMeta: (seed) => `種子碼：${seed} · 未寫入資料庫（W1 原型）`,
  unsavedBadge: '未儲存（原型）',
  layer1Title: (isCompare) => `1. 任務表現（${isCompare ? '比較短段 12 題' : 'B1+B2 共 48 題'}）`,
  accuracyLabel: '正確率',
  medianRtLabel: '正確反應中位數',
  noValidRt: '沒有可計算速度的作答',
  rtCountSuffix: (count) => `(${count} 題)`,
  otherResponsesLabel: '其他作答',
  otherResponsesText: (errors, early, timeout) => `合法答錯 ${errors} · 搶答 ${early} · 漏答 ${timeout}`,
  b0BaselineNote: (correct, total, acc, medianRt) =>
    `B0 基線（另列，不入主分）：${correct}/${total} (${acc})，中位 RT ${medianRt}`,
  layer2Title: '2. 圖形出現後的作答變化（D 減 N）',
  suppressedMixed: '混合輸入裝置（mixed），依 §9.3 隱藏 D/N 差值。',
  suppressedQuality: '偵測到視窗隱藏／品質受限，依 §9.3 隱藏 D/N 差值。',
  suppressedInterrupted: '部分題組曾中斷，已排除受影響題組。',
  tblPosition: '位置',
  tblGroupD: '圖形組 D',
  tblGroupN: '對照組 N',
  tblDelta: 'D 減 N',
  trialPosition: (lag) => `第 ${lag} 題`,
  layer3Title: '3. 自我回顧與選用標記',
  markerDisabled: '分心標記：本輪未啟用。',
  markerZero: '分心標記：已開啟，本輪未標記（0 次，非無分心）。',
  markerSummary: (count, postN, postCorrect, postAcc) =>
    `本輪標記 ${count} 次。標記後有 ${postN} 題可觀察，其中 ${postCorrect} 題答對（${postAcc}）。`,
  markerPaired: (pairedN, pairedRTN) => `嚴格配對：${pairedN} 對（速度配對 ${pairedRTN} 對）。`,
  markerPairedInsufficient: ' 完整配對不足，暫不顯示差異。',
  markerPairedDelta: (accDelta, rtDelta) => ` 正確率差 ${accDelta}，RT 差 ${rtDelta}。`,
  selfReviewLine: (effort, interference) => `主觀費力度：${effort} · 受干擾程度：${interference}`,
  unrated: '未填寫',
  switchPaceRetry: (nextPace) => `切換為 ${nextPace} 節奏再測一次`,
};

export function getW1Copy(locale: Locale): W1Copy {
  if (locale === 'zh-TW') return ZH_TW_COPY;
  return EN_COPY;
}
