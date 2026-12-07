import type { Locale } from '../../core/preferences';
import type { PracticeId } from './engine';

export const practiceLabels = {
  'zh-TW': {
    'change-detection': ['12. 視覺變化偵測', '先記住一組圖形，短暫空白後判斷是否變動。'],
    'go-no-go': ['7. 反應／不反應', '看到「按」時作答，遇到「停」時等下一題。'],
    'task-switch': ['8. 線索式規則切換', '依提示用奇偶或大小規則判斷同一個數字。'],
  },
  en: {
    'change-detection': ['12. Visual Change Detection', 'Remember a pattern and judge whether it changes.'],
    'go-no-go': ['7. Go / No-Go', 'Respond to Go and wait when you see Stop.'],
    'task-switch': ['8. Cued Task Switching', 'Follow the cue to judge parity or magnitude.'],
  },
  ja: {
    'change-detection': ['12. 視覚変化検出', '図形を覚え、短い空白のあとに変化を判断します。'],
    'go-no-go': ['7. Go／No-Go', '「押す」には反応し、「待つ」では次の試行を待ちます。'],
    'task-switch': ['8. 手がかり付き課題切替', '指示に従って偶奇または大小を答えます。'],
  },
  es: {
    'change-detection': ['12. Detección de cambios', 'Recuerda el patrón y decide si ha cambiado.'],
    'go-no-go': ['7. Responder / esperar', 'Responde a Pulsa y espera cuando aparezca Alto.'],
    'task-switch': ['8. Cambio de regla con pista', 'Usa la pista para decidir paridad o magnitud.'],
  },
} satisfies Record<Locale, Record<PracticeId, readonly [string, string]>>;

export const practiceCopy = {
  'zh-TW': { same: '相同', changed: '有變化', go: '按', stop: '停', parity: '奇偶', magnitude: '與 5 比大小', odd: '奇數', even: '偶數', low: '小於 5', high: '大於 5', correct: '正確', incorrect: '答錯或逾時', memorize: '記住圖形', decide: '與前一組相比', rule: '依提示選答案', demoDone: '展示完成，現在可以開始練習。', hits: '命中', omissions: '漏答', falseAlarms: '誤按', switchCost: '切換時間差', accuracy: '正確率', unavailable: '樣本不足', progress: '試次', error: '本輪成績未能儲存。', keys: '可點選答案，也可使用左右方向鍵或空白鍵。' },
  en: { same: 'Same', changed: 'Changed', go: 'Go', stop: 'Stop', parity: 'Parity', magnitude: 'Compare with 5', odd: 'Odd', even: 'Even', low: 'Below 5', high: 'Above 5', correct: 'Correct', incorrect: 'Incorrect or timed out', memorize: 'Remember the pattern', decide: 'Compare with the first pattern', rule: 'Choose using the cue', demoDone: 'Demo complete. You can start practicing.', hits: 'Hits', omissions: 'Misses', falseAlarms: 'False alarms', switchCost: 'Switch cost', accuracy: 'Accuracy', unavailable: 'Insufficient trials', progress: 'Trial', error: 'This session could not be saved.', keys: 'Select an answer or use the arrow keys or Space.' },
  ja: { same: '同じ', changed: '変化あり', go: '押す', stop: '待つ', parity: '偶奇', magnitude: '5との比較', odd: '奇数', even: '偶数', low: '5未満', high: '5より大きい', correct: '正解', incorrect: '不正解または時間切れ', memorize: '図形を覚える', decide: '最初の図形と比較', rule: '指示に従って答える', demoDone: 'デモが終了しました。練習を開始できます。', hits: '検出', omissions: '見逃し', falseAlarms: '誤反応', switchCost: '切替時間差', accuracy: '正答率', unavailable: '試行数不足', progress: '試行', error: '結果を保存できませんでした。', keys: 'ボタン、左右の矢印キー、またはスペースキーを使えます。' },
  es: { same: 'Igual', changed: 'Distinto', go: 'Pulsa', stop: 'Alto', parity: 'Paridad', magnitude: 'Comparar con 5', odd: 'Impar', even: 'Par', low: 'Menor que 5', high: 'Mayor que 5', correct: 'Correcto', incorrect: 'Incorrecto o fuera de tiempo', memorize: 'Memoriza el patrón', decide: 'Compara con el primer patrón', rule: 'Responde según la pista', demoDone: 'Demostración completa. Ya puedes practicar.', hits: 'Detecciones', omissions: 'Omisiones', falseAlarms: 'Falsas alarmas', switchCost: 'Coste de cambio', accuracy: 'Aciertos', unavailable: 'Ensayos insuficientes', progress: 'Ensayo', error: 'No se pudo guardar la sesión.', keys: 'Selecciona una respuesta o usa las flechas o la barra espaciadora.' },
} satisfies Record<Locale, Record<string, string>>;
