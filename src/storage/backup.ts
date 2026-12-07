/**
 * 程式名稱：backup.ts
 * 生成日期：2026-12-05
 * 生成時間：15:44
 * 程式用途：提供冪等 JSON 備份匯出與原子交易還原、結構驗證以及 UTF-8 CSV 報表匯出
 */

import type {
  BackupPayload,
  InputDevice,
  ModuleId,
  QualityFlags,
  SessionInputProfile,
  SessionRecord,
  SettingRecord,
  TrialRecord,
} from '../core/types';
import { CognitiveTrainerDB, db } from './db';

const VALID_MODULE_IDS = new Set<ModuleId>([
  'schulte',
  'mot',
  'tmt',
  'corsi',
  'rsvp',
  'dual-n-back',
  'stroop',
  'flanker',
  'sdmt',
  'change-detection',
  'go-no-go',
  'task-switch',
]);

const VALID_INPUT_DEVICES = new Set<InputDevice>(['keyboard', 'touch', 'mouse']);
const VALID_INPUT_PROFILES = new Set<SessionInputProfile>(['keyboard', 'touch', 'mouse', 'mixed']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertFiniteNumber(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid number for ${label}`);
  }
  return value;
}

function assertString(value: unknown, label: string): string {
  if (typeof value !== 'string') {
    throw new Error(`Invalid string for ${label}`);
  }
  return value;
}

function assertBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') {
    throw new Error(`Invalid boolean for ${label}`);
  }
  return value;
}

function validateQualityFlags(raw: unknown, idx: number): QualityFlags {
  if (!isRecord(raw)) {
    throw new Error(`sessions[${idx}].qualityFlags must be an object`);
  }
  return {
    hadFrameDrop: assertBoolean(raw.hadFrameDrop, `sessions[${idx}].qualityFlags.hadFrameDrop`),
    hadVisibilityHidden: assertBoolean(
      raw.hadVisibilityHidden,
      `sessions[${idx}].qualityFlags.hadVisibilityHidden`,
    ),
    hadAudioFallback: assertBoolean(
      raw.hadAudioFallback,
      `sessions[${idx}].qualityFlags.hadAudioFallback`,
    ),
  };
}

function validateTrial(raw: unknown, sIdx: number, tIdx: number): TrialRecord {
  if (!isRecord(raw)) {
    throw new Error(`sessions[${sIdx}].trials[${tIdx}] must be an object`);
  }
  const inputDevice = raw.inputDevice;
  if (inputDevice !== null && (typeof inputDevice !== 'string' || !VALID_INPUT_DEVICES.has(inputDevice as InputDevice))) {
    throw new Error(`Invalid inputDevice at sessions[${sIdx}].trials[${tIdx}]`);
  }
  const actualResponse = raw.actualResponse;
  if (actualResponse !== null && typeof actualResponse !== 'string') {
    throw new Error(`Invalid actualResponse at sessions[${sIdx}].trials[${tIdx}]`);
  }
  const reactionTimeMs = raw.reactionTimeMs;
  if (reactionTimeMs !== null && (typeof reactionTimeMs !== 'number' || !Number.isFinite(reactionTimeMs))) {
    throw new Error(`Invalid reactionTimeMs at sessions[${sIdx}].trials[${tIdx}]`);
  }

  return {
    trialIndex: assertFiniteNumber(raw.trialIndex, `sessions[${sIdx}].trials[${tIdx}].trialIndex`),
    isScored: assertBoolean(raw.isScored, `sessions[${sIdx}].trials[${tIdx}].isScored`),
    condition: assertString(raw.condition, `sessions[${sIdx}].trials[${tIdx}].condition`),
    stimulus: assertString(raw.stimulus, `sessions[${sIdx}].trials[${tIdx}].stimulus`),
    expectedResponse: assertString(
      raw.expectedResponse,
      `sessions[${sIdx}].trials[${tIdx}].expectedResponse`,
    ),
    actualResponse,
    isCorrect: assertBoolean(raw.isCorrect, `sessions[${sIdx}].trials[${tIdx}].isCorrect`),
    inputDevice: inputDevice as InputDevice | null,
    reactionTimeMs,
    timestampOffsetMs: assertFiniteNumber(
      raw.timestampOffsetMs,
      `sessions[${sIdx}].trials[${tIdx}].timestampOffsetMs`,
    ),
  };
}

function validateSession(raw: unknown, idx: number): SessionRecord {
  if (!isRecord(raw)) {
    throw new Error(`sessions[${idx}] must be an object`);
  }

  const sessionId = assertString(raw.sessionId, `sessions[${idx}].sessionId`).trim();
  if (sessionId.length === 0) {
    throw new Error(`sessions[${idx}].sessionId cannot be empty`);
  }

  const moduleId = assertString(raw.moduleId, `sessions[${idx}].moduleId`) as ModuleId;
  if (!VALID_MODULE_IDS.has(moduleId)) {
    throw new Error(`Invalid moduleId at sessions[${idx}]: ${moduleId}`);
  }

  const inputProfile = assertString(
    raw.inputProfile,
    `sessions[${idx}].inputProfile`,
  ) as SessionInputProfile;
  if (!VALID_INPUT_PROFILES.has(inputProfile)) {
    throw new Error(`Invalid inputProfile at sessions[${idx}]: ${inputProfile}`);
  }

  const accuracy = raw.accuracy;
  if (accuracy !== null && (typeof accuracy !== 'number' || !Number.isFinite(accuracy))) {
    throw new Error(`Invalid accuracy at sessions[${idx}]`);
  }

  const meanReactionTimeMs = raw.meanReactionTimeMs;
  if (
    meanReactionTimeMs !== null &&
    (typeof meanReactionTimeMs !== 'number' || !Number.isFinite(meanReactionTimeMs))
  ) {
    throw new Error(`Invalid meanReactionTimeMs at sessions[${idx}]`);
  }

  const primaryMetricValue = raw.primaryMetricValue;
  if (
    primaryMetricValue !== null &&
    (typeof primaryMetricValue !== 'number' || (!Number.isFinite(primaryMetricValue) && !Number.isNaN(primaryMetricValue)))
  ) {
    throw new Error(`Invalid primaryMetricValue at sessions[${idx}]`);
  }

  if (!isRecord(raw.metadata)) {
    throw new Error(`sessions[${idx}].metadata must be an object`);
  }
  const metadata: Record<string, number | string | boolean | null> = {};
  for (const [k, v] of Object.entries(raw.metadata)) {
    if (v !== null && typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') {
      throw new Error(`Invalid metadata value for key "${k}" at sessions[${idx}]`);
    }
    metadata[k] = v;
  }

  if (!Array.isArray(raw.trials)) {
    throw new Error(`sessions[${idx}].trials must be an array`);
  }

  return {
    sessionId,
    moduleId,
    variant: assertString(raw.variant, `sessions[${idx}].variant`),
    startedAt: assertString(raw.startedAt, `sessions[${idx}].startedAt`),
    durationMs: assertFiniteNumber(raw.durationMs, `sessions[${idx}].durationMs`),
    inputProfile,
    viewportWidth: assertFiniteNumber(raw.viewportWidth, `sessions[${idx}].viewportWidth`),
    viewportHeight: assertFiniteNumber(raw.viewportHeight, `sessions[${idx}].viewportHeight`),
    primaryMetricName: assertString(raw.primaryMetricName, `sessions[${idx}].primaryMetricName`),
    primaryMetricValue: typeof primaryMetricValue === 'number' ? primaryMetricValue : Number.NaN,
    accuracy,
    meanReactionTimeMs,
    qualityFlags: validateQualityFlags(raw.qualityFlags, idx),
    metadata,
    trials: raw.trials.map((t, tIdx) => validateTrial(t, idx, tIdx)),
  };
}

function validateSetting(raw: unknown, idx: number): SettingRecord {
  if (!isRecord(raw)) {
    throw new Error(`settings[${idx}] must be an object`);
  }
  const key = assertString(raw.key, `settings[${idx}].key`);
  const val = raw.value;
  if (val !== null && typeof val !== 'string' && typeof val !== 'number' && typeof val !== 'boolean') {
    throw new Error(`Invalid value at settings[${idx}]`);
  }
  return { key, value: val };
}

export function validateBackupPayload(data: unknown): BackupPayload {
  if (!isRecord(data)) {
    throw new Error('備份檔格式錯誤：根節點必須為 JSON 物件');
  }
  const version = assertFiniteNumber(data.version, 'version');
  if (version !== 1) {
    throw new Error(`不支援的備份版本：${version}`);
  }
  const exportedAt = assertString(data.exportedAt, 'exportedAt');
  if (!Array.isArray(data.sessions)) {
    throw new Error('備份檔格式錯誤：缺少 sessions 陣列');
  }
  if (!Array.isArray(data.settings)) {
    throw new Error('備份檔格式錯誤：缺少 settings 陣列');
  }

  return {
    version,
    exportedAt,
    sessions: data.sessions.map((s, i) => validateSession(s, i)),
    settings: data.settings.map((s, i) => validateSetting(s, i)),
  };
}

export async function exportBackupJson(database: CognitiveTrainerDB = db): Promise<string> {
  const [sessions, settings] = await Promise.all([
    database.sessions.toArray(),
    database.settings.toArray(),
  ]);

  const cleanSessions: SessionRecord[] = sessions.map(({ id: _id, ...rest }) => ({
    ...rest,
    primaryMetricValue: Number.isNaN(rest.primaryMetricValue) ? 0 : rest.primaryMetricValue,
  }));

  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    sessions: cleanSessions,
    settings,
  };
  return JSON.stringify(payload, null, 2);
}

export interface ImportBackupResult {
  importedSessions: number;
  skippedDuplicates: number;
  importedSettings: number;
}

export async function importBackupJson(
  rawJson: string,
  database: CognitiveTrainerDB = db,
): Promise<ImportBackupResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('JSON 解析失敗：檔案內容不是有效的 JSON 格式');
  }

  const payload = validateBackupPayload(parsed);

  return database.transaction('rw', database.sessions, database.settings, async () => {
    const existingIds = new Set<string>();
    const existingKeys = await database.sessions.orderBy('sessionId').keys();
    for (const k of existingKeys) {
      if (typeof k === 'string') {
        existingIds.add(k);
      }
    }

    const toInsert: SessionRecord[] = [];
    let skippedDuplicates = 0;

    for (const session of payload.sessions) {
      if (existingIds.has(session.sessionId)) {
        skippedDuplicates += 1;
        continue;
      }
      existingIds.add(session.sessionId);
      const { id: _stripId, ...clean } = session;
      toInsert.push(clean);
    }

    if (toInsert.length > 0) {
      await database.sessions.bulkAdd(toInsert);
    }

    if (payload.settings.length > 0) {
      await database.settings.bulkPut(payload.settings);
    }

    return {
      importedSessions: toInsert.length,
      skippedDuplicates,
      importedSettings: payload.settings.length,
    };
  });
}

function escapeCsvCell(value: string | number | boolean | null): string {
  if (value === null) return '';
  const text = String(value);
  if (text.includes(',') || text.includes('"') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportSessionsCsv(sessions: readonly SessionRecord[]): string {
  const headers = [
    'sessionId',
    'moduleId',
    'variant',
    'startedAt',
    'durationMs',
    'inputProfile',
    'primaryMetricName',
    'primaryMetricValue',
    'accuracy',
    'meanReactionTimeMs',
    'hadFrameDrop',
    'hadVisibilityHidden',
    'hadAudioFallback',
  ];

  const rows = sessions.map((s) =>
    [
      s.sessionId,
      s.moduleId,
      s.variant,
      s.startedAt,
      Math.round(s.durationMs),
      s.inputProfile,
      s.primaryMetricName,
      Number.isNaN(s.primaryMetricValue) ? 'NaN' : s.primaryMetricValue,
      s.accuracy,
      s.meanReactionTimeMs,
      s.qualityFlags.hadFrameDrop,
      s.qualityFlags.hadVisibilityHidden,
      s.qualityFlags.hadAudioFallback,
    ]
      .map(escapeCsvCell)
      .join(','),
  );

  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
}
