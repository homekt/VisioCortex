/**
 * 程式名稱：engine.ts
 * 生成日期：2026-12-05
 * 生成時間：15:56
 * 程式用途：實作 RSVP 速讀標準置中切分、標點延時倍數、內建多語測驗題庫與可空正確率邏輯
 */

import { EXTRA_PASSAGES } from './extraPassages';

export interface RsvpToken {
  text: string;
  durationMultiplier: number;
}

export interface RsvpQuestion {
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface RsvpPassage {
  id: string;
  title: string;
  language: 'zh-TW' | 'en' | 'ja' | 'es';
  text: string;
  questions: [RsvpQuestion, RsvpQuestion, RsvpQuestion];
}

export const BUILTIN_PASSAGES: readonly RsvpPassage[] = [
  {
    id: 'zh-attention',
    title: '注意力與工作記憶的日常鍛鍊',
    language: 'zh-TW',
    text: '人類的大腦每天處理龐大資訊，然而工作記憶容量卻相當有限。透過結構化的視覺搜尋與抑制控制練習，我們能訓練前額葉過濾無關干擾，並在長時間閱讀時保持穩定的專注節奏。',
    questions: [
      {
        prompt: '文中指出人類哪一項認知資源容量相當有限？',
        options: ['長期運動記憶', '工作記憶容量', '聽覺反射速度', '睡眠恢復週期'],
        correctIndex: 1,
      },
      {
        prompt: '視覺搜尋與抑制控制練習主要協助哪個腦區過濾干擾？',
        options: ['小腦', '前額葉', '腦幹', '杏仁核'],
        correctIndex: 1,
      },
      {
        prompt: '這些練習對長時間閱讀有何幫助？',
        options: ['加快眨眼頻率', '增加字體大小', '保持穩定的專注節奏', '完全取代睡眠'],
        correctIndex: 2,
      },
    ],
  },
  {
    id: 'zh-rsvp-orp',
    title: '固定焦點與快速序列閱讀',
    language: 'zh-TW',
    text: '傳統閱讀需要眼球不斷進行掃視與回視，消耗額外時間。快速序列視覺呈現將詞彙逐一置中鎖定在螢幕中央，減少眼球水平移動成本，並於標點符號處自動延長停頓時間，協助讀者維持穩定的閱讀節奏。',
    questions: [
      {
        prompt: '傳統閱讀消耗額外時間的主要眼球動作為何？',
        options: ['掃視與回視', '閉眼休息', '瞳孔放大', '雙眼斜視'],
        correctIndex: 0,
      },
      {
        prompt: '快速序列視覺呈現於標點符號處會如何處理時間？',
        options: ['完全跳過', '自動縮短一半', '自動延長停頓時間', '隨機暫停十秒'],
        correctIndex: 2,
      },
      {
        prompt: '鎖定詞彙於中央的主要效益為何？',
        options: ['減少眼球水平移動成本', '增加印刷頁數', '省略標點符號', '改變文章原意'],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 'zh-offline-pwa',
    title: '離線優先設計與資料主權',
    language: 'zh-TW',
    text: '現代認知評估工具越來越重視隱私與穩定性。離線優先的漸進式網頁應用將所有紀錄保存於本機資料庫，不依賴遠端伺服器，即使在沒有網路的環境也能精準計時並完整保存訓練歷程。',
    questions: [
      {
        prompt: '離線優先架構將訓練紀錄保存在何處？',
        options: ['公開雲端空間', '本機資料庫', '電子郵件草稿', '第三方廣告商'],
        correctIndex: 1,
      },
      {
        prompt: '零後端設計帶來什麼主要優點？',
        options: ['必須購買專屬硬體', '不依賴遠端伺服器即可運作', '每次啟動都要重新下載', '無法匯出紀錄'],
        correctIndex: 1,
      },
      {
        prompt: '在沒有網路的環境下，該工具仍能達成什麼目標？',
        options: ['自動發布社群貼文', '精準計時並保存歷程', '即時線上多人對戰', '遠端更新韌體'],
        correctIndex: 1,
      },
    ],
  },
  {
    id: 'en-cognitive-load',
    title: 'Managing Cognitive Load in Deep Work',
    language: 'en',
    text: 'Focused attention depends on minimizing unnecessary context switches. When notifications interrupt a complex task, residual attention lingers on the previous topic. Protecting uninterrupted blocks allows working memory to integrate ideas cleanly.',
    questions: [
      {
        prompt: 'What does focused attention primarily depend on minimizing?',
        options: ['Sleep duration', 'Unnecessary context switches', 'Reading speed', 'Screen brightness'],
        correctIndex: 1,
      },
      {
        prompt: 'What happens when notifications interrupt a complex task?',
        options: [
          'Memory capacity doubles',
          'Residual attention lingers on the previous topic',
          'Visual acuity improves',
          'Reaction time drops to zero',
        ],
        correctIndex: 1,
      },
      {
        prompt: 'What benefit comes from protecting uninterrupted work blocks?',
        options: [
          'Working memory integrates ideas cleanly',
          'Tasks no longer require effort',
          'Keyboards respond faster',
          'More notifications arrive',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 'en-neuroplasticity',
    title: 'Consistency Over Intensity in Skill Learning',
    language: 'en',
    text: 'Short daily practice sessions often outperform rare marathon drills. Neural pathways strengthen through repeated retrieval and timely rest. Tracking objective metrics such as reaction time and error rates reveals steady progress across weeks.',
    questions: [
      {
        prompt: 'What often outperforms rare marathon drills?',
        options: [
          'Short daily practice sessions',
          'Ignoring feedback completely',
          'Training only once a month',
          'Skipping rest periods',
        ],
        correctIndex: 0,
      },
      {
        prompt: 'How do neural pathways strengthen according to the passage?',
        options: [
          'Through passive video watching',
          'Through repeated retrieval and timely rest',
          'By increasing screen contrast',
          'By avoiding difficult tasks',
        ],
        correctIndex: 1,
      },
      {
        prompt: 'Which metrics reveal steady progress across weeks?',
        options: [
          'Font color and margin size',
          'Battery level and volume',
          'Reaction time and error rates',
          'Browser tab count',
        ],
        correctIndex: 2,
      },
    ],
  },
];

export const JAPANESE_BUILTIN_PASSAGES: readonly RsvpPassage[] = [
  {
    id: 'ja-working-memory',
    title: '注意力とワーキングメモリの日常訓練',
    language: 'ja',
    text: '人間の脳は毎日膨大な情報を処理していますが、ワーキングメモリの容量には限りがあります。体系的な視覚探索や抑制制御のトレーニングを行うことで、前頭葉が不要な妨害刺激を遮断し、長時間の読書でも安定した集中リズムを保てるようになります。',
    questions: [
      {
        prompt: '本文で容量に限りがあると述べられている認知資源は何ですか？',
        options: ['長期運動記憶', 'ワーキングメモリ', '聴覚反射速度', '睡眠周期'],
        correctIndex: 1,
      },
      {
        prompt: '視覚探索や抑制制御の訓練はどの脳領域による妨害刺激の遮断を助けますか？',
        options: ['小脳', '前頭葉', '脳幹', '扁桃体'],
        correctIndex: 1,
      },
      {
        prompt: 'これらのトレーニングは長時間の読書にどのような効果がありますか？',
        options: [
          'まばたきの回数を増やす',
          '文字サイズを拡大する',
          '安定した集中リズムを保つ',
          '睡眠を完全に不要にする',
        ],
        correctIndex: 2,
      },
    ],
  },
  {
    id: 'ja-rsvp-orp',
    title: '中央固定表示と高速逐次視覚提示',
    language: 'ja',
    text: '従来の読書では眼球が絶えず跳躍と逆行を繰り返し、余分な時間を消費します。高速逐次視覚提示では単語を画面中央に固定表示して眼球移動のコストを減らし、句読点で自動的に間を取ることで安定した読書リズムを支援します。',
    questions: [
      {
        prompt: '従来の読書で余分な時間を消費する主な眼球の動きは何ですか？',
        options: ['跳躍と逆行', '閉眼休息', '瞳孔拡大', '斜視'],
        correctIndex: 0,
      },
      {
        prompt: '高速逐次視覚提示では句読点でどのように表示時間を調整しますか？',
        options: ['表示を省略する', '時間を半分にする', '自動的に間を取る', '常に10秒停止する'],
        correctIndex: 2,
      },
      {
        prompt: '単語を画面中央に固定する主な利点は何ですか？',
        options: [
          '眼球移動のコストを減らす',
          '印刷ページ数を増やす',
          '句読点をすべて削除する',
          '文章の意味を変える',
        ],
        correctIndex: 0,
      },
    ],
  },
];

export const SPANISH_BUILTIN_PASSAGES: readonly RsvpPassage[] = [
  {
    id: 'es-working-memory',
    title: 'Atención y memoria de trabajo en la práctica diaria',
    language: 'es',
    text: 'El cerebro procesa gran cantidad de información cada día, pero la capacidad de la memoria de trabajo es limitada. Mediante tareas estructuradas de búsqueda visual y control inhibitorio, se practica filtrar distracciones irrelevantes y sostener un ritmo de lectura constante.',
    questions: [
      {
        prompt: '¿Qué recurso cognitivo tiene una capacidad limitada según el texto?',
        options: [
          'La memoria motora a largo plazo',
          'La memoria de trabajo',
          'La velocidad del reflejo auditivo',
          'El ciclo del sueño',
        ],
        correctIndex: 1,
      },
      {
        prompt: '¿Qué ayudan a filtrar las tareas de búsqueda visual y control inhibitorio?',
        options: [
          'El tamaño de la fuente',
          'Distracciones irrelevantes',
          'El brillo de la pantalla',
          'La frecuencia de parpadeo',
        ],
        correctIndex: 1,
      },
      {
        prompt: '¿Qué permite sostener esta práctica durante la lectura?',
        options: [
          'Un ritmo de lectura constante',
          'Eliminar por completo el descanso',
          'Duplicar el número de páginas',
          'Evitar toda puntuación',
        ],
        correctIndex: 0,
      },
    ],
  },
  {
    id: 'es-rsvp-center',
    title: 'Presentación visual serial rápida centrada',
    language: 'es',
    text: 'La lectura tradicional requiere continuos movimientos sacádicos y regresiones oculares que consumen tiempo adicional. Al presentar cada palabra centrada en un punto fijo y pausar brevemente en los signos de puntuación, se reduce el desplazamiento ocular mientras se mantiene el seguimiento del texto.',
    questions: [
      {
        prompt: '¿Qué movimientos oculares consumen tiempo adicional en la lectura tradicional?',
        options: [
          'Sacádicos y regresiones',
          'Cerrar los ojos',
          'Dilatación pupilar',
          'Visión borrosa',
        ],
        correctIndex: 0,
      },
      {
        prompt: '¿Dónde se muestra cada palabra en este modo de presentación?',
        options: [
          'En esquinas aleatorias',
          'Centrada en un punto fijo',
          'Desplazándose en diagonal',
          'Oculta tras el fondo',
        ],
        correctIndex: 1,
      },
      {
        prompt: '¿En qué elementos se realiza una breve pausa automática?',
        options: [
          'En los números pares',
          'En los signos de puntuación',
          'Al cambiar de color',
          'Cada diez minutos',
        ],
        correctIndex: 1,
      },
    ],
  },
];

export const ALL_BUILTIN_PASSAGES: readonly RsvpPassage[] = [
  ...BUILTIN_PASSAGES,
  ...JAPANESE_BUILTIN_PASSAGES,
  ...SPANISH_BUILTIN_PASSAGES,
  ...EXTRA_PASSAGES,
];

export function computeDurationMultiplier(tokenText: string): number {
  const trimmed = tokenText.trim();
  if (/[.!?。！？]$/.test(trimmed)) return 2.0;
  if (/[,;:，、；：]$/.test(trimmed)) return 1.4;
  return 1.0;
}

export function computeTokenDurationMs(tokenText: string, wpm: number): number {
  const safeWpm = Math.min(1000, Math.max(150, wpm));
  const baseMs = 60_000 / safeWpm;
  return baseMs * computeDurationMultiplier(tokenText);
}

export function buildRsvpToken(text: string): RsvpToken {
  return {
    text,
    durationMultiplier: computeDurationMultiplier(text),
  };
}

export function tokenizeRsvpText(text: string): RsvpToken[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const hasJaKana = /[\u3040-\u30ff]/.test(trimmed);
  const hasCjk = /[\u4e00-\u9fff]/.test(trimmed);
  if ((hasJaKana || hasCjk) && typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segLocale = hasJaKana ? 'ja' : 'zh-TW';
    const segmenter = new Intl.Segmenter(segLocale, { granularity: 'word' });
    const rawTokens: string[] = [];
    for (const seg of segmenter.segment(trimmed)) {
      const s = seg.segment.trim();
      if (!s) continue;
      if (/^[,.!?;:，。！？、；：「」『』（）()]+$/.test(s) && rawTokens.length > 0) {
        rawTokens[rawTokens.length - 1] = `${rawTokens[rawTokens.length - 1]}${s}`;
      } else {
        rawTokens.push(s);
      }
    }
    return rawTokens.map((tok) => buildRsvpToken(tok));
  }

  return trimmed
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .map((tok) => buildRsvpToken(tok));
}

export interface RsvpSummaryInput {
  wpm: number;
  hasQuiz: boolean;
  correctAnswers: number;
  totalQuestions: number;
}

export function finalizeRsvpSession(input: RsvpSummaryInput): {
  wpm: number;
  accuracy: number | null;
} {
  return {
    wpm: input.wpm,
    accuracy:
      input.hasQuiz && input.totalQuestions > 0
        ? input.correctAnswers / input.totalQuestions
        : null,
  };
}
