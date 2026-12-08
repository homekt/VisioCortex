import { db } from '../../storage/db';
import { ALL_BUILTIN_PASSAGES, type RsvpPassage, type RsvpQuestion } from './engine';

export const PASSAGE_BANK_SETTING = 'rsvp-passage-bank';
export const PASSAGE_BANK_FILE_LIMIT = 512 * 1024;
const MAX_PASSAGES = 100;
const builtInIds = new Set(ALL_BUILTIN_PASSAGES.map((passage) => passage.id));

export class PassageBankError extends Error {
  constructor(readonly kind: 'format' | 'duplicate' | 'limit', readonly field?: string) {
    super(field ?? kind);
  }
}

function object(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new PassageBankError('format', field);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, maxLength: number, field: string): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new PassageBankError('format', field);
  }
  return value.trim();
}

function question(value: unknown, field: string): RsvpQuestion {
  const row = object(value, field);
  if (!Array.isArray(row.options) || row.options.length !== 4) {
    throw new PassageBankError('format', `${field}.options`);
  }
  const options = row.options.map((option, index) => text(option, 300, `${field}.options[${index}]`));
  if (new Set(options).size !== options.length) throw new PassageBankError('format', `${field}.options`);
  const { correctIndex } = row;
  if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    throw new PassageBankError('format', `${field}.correctIndex`);
  }
  return { prompt: text(row.prompt, 300, `${field}.prompt`), options: [options[0]!, options[1]!, options[2]!, options[3]!], correctIndex };
}

export function parsePassageBank(json: string): RsvpPassage[] {
  let value: unknown;
  try {
    value = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    throw new PassageBankError('format', 'JSON');
  }
  const bank = object(value, 'JSON');
  if (bank.version !== 1) throw new PassageBankError('format', 'version');
  if (!Array.isArray(bank.passages) || !bank.passages.length) throw new PassageBankError('format', 'passages');
  if (bank.passages.length > MAX_PASSAGES) throw new PassageBankError('limit');
  const ids = new Set<string>();
  return bank.passages.map((entry, index) => {
    const field = `passages[${index}]`;
    const row = object(entry, field);
    const id = text(row.id, 80, `${field}.id`);
    if (!/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/.test(id)) throw new PassageBankError('format', `${field}.id`);
    if (builtInIds.has(id) || ids.has(id)) throw new PassageBankError('duplicate', id);
    ids.add(id);
    const { language } = row;
    if (language !== 'zh-TW' && language !== 'en' && language !== 'ja' && language !== 'es') {
      throw new PassageBankError('format', `${field}.language`);
    }
    if (!Array.isArray(row.questions) || row.questions.length !== 3) {
      throw new PassageBankError('format', `${field}.questions`);
    }
    return {
      id, language,
      title: text(row.title, 120, `${field}.title`),
      text: text(row.text, 10_000, `${field}.text`),
      questions: [
        question(row.questions[0], `${field}.questions[0]`),
        question(row.questions[1], `${field}.questions[1]`),
        question(row.questions[2], `${field}.questions[2]`),
      ],
    };
  });
}

export function encodePassageBank(passages: readonly RsvpPassage[]): string {
  return JSON.stringify({ version: 1, passages }, null, 2);
}

export async function readPassageBank(): Promise<RsvpPassage[]> {
  const record = await db.settings.get(PASSAGE_BANK_SETTING);
  return typeof record?.value === 'string' ? parsePassageBank(record.value) : [];
}

export async function importPassageBank(json: string) {
  const incoming = parsePassageBank(json);
  return db.transaction('rw', db.settings, async () => {
    const current = await readPassageBank();
    const byId = new Map(current.map((passage) => [passage.id, passage]));
    const added: RsvpPassage[] = [];
    for (const passage of incoming) {
      const existing = byId.get(passage.id);
      if (existing) {
        if (JSON.stringify(existing) !== JSON.stringify(passage)) throw new PassageBankError('duplicate', passage.id);
      } else {
        added.push(passage);
      }
    }
    const passages = [...current, ...added];
    if (passages.length > MAX_PASSAGES) throw new PassageBankError('limit');
    if (added.length) await db.settings.put({ key: PASSAGE_BANK_SETTING, value: encodePassageBank(passages) });
    return { passages, added, firstId: incoming[0]!.id };
  });
}
