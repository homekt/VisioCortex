/**
 * 程式名稱：guides.ts
 * 生成日期：2026-12-05
 * 生成時間：21:38
 * 程式用途：提供英語與日語九大認知訓練模組之科學原理、訓練步驟與指標解讀內容
 */

import type { ExistingModuleId, ModuleGuide } from '../data/moduleGuides';

export const MODULE_GUIDES_EN: Record<ExistingModuleId, ModuleGuide> = {
  schulte: {
    id: 'schulte',
    title: '1. Schulte Table',
    domain: 'Spatial & Visual Search',
    principle:
      'Each selection updates the search target. Irregular boards reduce row and column cues.',
    methods: [
      'Choose Standard Grid (3×3 to 9×9) or Voronoi Shapes (5 geometries × 16/25/36/49 cells), inspect the preview board, and press "Start Training".',
      'Keep your gaze focused near the center and use peripheral vision to tap numbers 1 through K in ascending order (number 1 sits at the amber center anchor in Voronoi mode).',
      'Mistaps do not advance progress and increment errorCount. Press Esc anytime to pause or abandon cleanly.',
    ],
    metricExplanation:
      'Compare elapsed time and errors on the same board type and size. Gaze and visual fields are not measured.',
    higherIsBetter: false,
  },
  mot: {
    id: 'mot',
    title: '2. Multi-Object Tracking (MOT)',
    domain: 'Spatial & Visual Search',
    principle:
      'Once the markers disappear, keep updating the locations of visually identical targets. Close encounters can cause target swaps.',
    methods: [
      'Select total balls M (8–16) and targets T (3–6), then click "Start Training" for a fixed 10-trial session.',
      'Each trial has 4 stages: amber target cue (2s) → uniform elastic-collision motion (8s) → static target selection & confirmation → immediate feedback.',
      'Getting all T targets right multiplies speed by 1.15; any miss divides speed by 1.15. Press Esc mid-trial to freeze the arena.',
    ],
    metricExplanation:
      'The geometric mean speed of the final six trials estimates this session’s tracking pace. Compare full hits with the same ball counts and device.',
    higherIsBetter: true,
  },
  tmt: {
    id: 'tmt',
    title: '3. Trail Making Test (TMT-A / TMT-B)',
    domain: 'Spatial & Visual Search',
    principle:
      'Based on the classic neuropsychological Trail Making Test. TMT-A measures visuomotor scanning speed, whereas TMT-B requires alternating between numeric and alphabetic mental sets to evaluate prefrontal cognitive flexibility (set-shifting). Nodes are generated via Poisson sampling with a cross-product guarantee of zero crossing paths.',
    methods: [
      'Choose TMT-A (1→2→…→25) or TMT-B (1→A→2→B→…→12→L→13) and press "Start Training".',
      'Begin at the amber start node "1" and tap or drag sequentially through all 25 nodes.',
      'Complete both TMT-A and TMT-B on the same device within 24 hours so the dashboard can automatically pair and compute your switching cost ΔT.',
    ],
    metricExplanation:
      'Primary metric is completionTimeMs (lower is better). The dashboard calculates ΔT = TMT-B − TMT-A; smaller ΔT reflects lower rule-switching overhead.',
    higherIsBetter: false,
  },
  stroop: {
    id: 'stroop',
    title: '4. Stroop Test',
    domain: 'Speed & Inhibition Control',
    principle:
      'Exploits the conflict between automatic word reading and color naming to measure prefrontal inhibitory control and conflict monitoring (ACC / DLPFC) when overriding automatic semantic reading in favor of ink color.',
    methods: [
      'Click "Start Test (48)" to run 16 congruent, 24 incongruent, and 8 neutral ("XXXX") trials.',
      'Focus solely on the ink color of the letters and ignore what the word says; each trial allows a 2.5-second response window.',
      'Respond via keyboard R/1 (Red), G/2 (Green), B/3 (Blue), Y/4 (Yellow) or tap the four color buttons below.',
    ],
    metricExplanation:
      'Primary metric is stroopEffectMs (valid incongruent mean RT − valid congruent mean RT, excluding errors and <150ms anticipations). Smaller values denote stronger interference resistance.',
    higherIsBetter: false,
  },
  flanker: {
    id: 'flanker',
    title: '5. Eriksen Flanker Task',
    domain: 'Speed & Inhibition Control',
    principle:
      'A classic spatial selective-attention and response-inhibition paradigm. Arrows flash for a frame-locked 200ms window, challenging the visual system to filter congruent or conflicting flanking arrows and respond exclusively to the center arrow.',
    methods: [
      'Click "Start Test (60)" for 60 balanced trials (30 left, 30 right across congruent, incongruent, and neutral conditions).',
      'Fixate on the central "+" cross and respond strictly to the direction of the middle arrow within the 1.5s window.',
      'Use Left/Right arrow keys, F/J keys, or tap the large Left/Right buttons on touch devices.',
    ],
    metricExplanation:
      'Primary metric is flankerEffectMs (valid incongruent mean RT − valid congruent mean RT, excluding errors and <150ms anticipations). Lower values indicate sharper spatial filtering.',
    higherIsBetter: false,
  },
  sdmt: {
    id: 'sdmt',
    title: '6. Symbol Digit Modalities Test (SDMT)',
    domain: 'Speed & Inhibition Control',
    principle:
      'Measures information processing speed, visual scanning efficiency, and rapid associative pairing. Each session randomly maps 9 geometric SVG symbols to digits 1–9 to eliminate key-memorization bias.',
    methods: [
      'Click "Start Test" to complete 6 untimed practice items before automatically entering the 90-second timed challenge.',
      'Match the central symbol against the top symbol-digit key and enter the corresponding digit (1–9).',
      'Use number keys 1–9 (including numpad) or on-screen digit buttons; wrong entries do not deduct points.',
    ],
    metricExplanation:
      'Primary metric is correctCount (correct matches within 90s), alongside accuracy and error count. Higher counts reflect faster visual coding speed.',
    higherIsBetter: true,
  },
  'dual-n-back': {
    id: 'dual-n-back',
    title: '9. Dual N-Back',
    domain: 'Working Memory & Sequence',
    principle:
      'Simultaneously engages visuospatial (3×3 grid location) and auditory-phonological (8 anti-confusable consonants: C, H, K, L, Q, R, S, T) working memory loops, requiring continuous updating and N-back comparison. Each 20-trial scored block enforces 6 matches and 14 non-matches per channel.',
    methods: [
      'Choose starting difficulty N (1–9) and pace (2500ms / 1200ms / 400ms), then press "Start Training".',
      'The first N steps are warmup items; from step N+1 onward, press KeyA if the grid position matches N steps back, KeyL if the spoken letter matches N steps back, or both if both match.',
      'Scored with symmetric dual-channel event accuracy (partial credit awarded on dual matches). Reaching ≥ 80% recommends N+1; < 50% steps down to N−1.',
    ],
    metricExplanation:
      'Primary metric is accuracy (0%–100% combined channel score: (Hits_V + Hits_A) / (Hits + Misses + FalseAlarms)), logged alongside the challenged N level.',
    higherIsBetter: true,
  },
  corsi: {
    id: 'corsi',
    title: '10. Corsi Block-Tapping Task',
    domain: 'Working Memory & Sequence',
    principle:
      'Inspired by visuospatial working memory span tasks, using an independent normalized asymmetric 9-block layout with randomized rotation/flipping per session. Forward recall practices short-term sequence retention, while backward recall adds sequence reversal. For educational practice only, not a clinical norm.',
    methods: [
      'Select Forward or Backward mode and press "Start Test".',
      'Begins at length L=3 with 2 trials per length; passing at least 1 trial advances to L+1, whereas 2 consecutive misses (2-Strike) end the session.',
      'Watch the amber block sequence, then tap blocks in the same (Forward) or reverse (Backward) order.',
    ],
    metricExplanation:
      'Primary metric is corsiSpan (maximum sequence length passed, 0 if L=3 fails twice), paired with totalScore (Span × total correct trials). Higher spans indicate stronger spatial memory.',
    higherIsBetter: true,
  },
  rsvp: {
    id: 'rsvp',
    title: '11. Rapid Serial Visual Presentation (RSVP)',
    domain: 'Working Memory & Sequence',
    principle:
      'Paced presentation shows tokens in sequence and pauses longer at punctuation. Full text lets you set your own pace and reread.',
    methods: [
      'Choose a built-in passage or paste custom text. Select paced or full-text presentation.',
      'Set the playback speed in paced mode or finish reading manually in full-text mode.',
      'Answer comprehension questions for built-in passages. Custom text records reading time and pace.',
    ],
    metricExplanation:
      'Read comprehension first, then actual reading time and tokens per minute. The playback setting only controls paced presentation. Custom texts have no quiz score.',
    higherIsBetter: true,
  },
};

export const MODULE_GUIDES_JA: Record<ExistingModuleId, ModuleGuide> = {
  schulte: {
    id: 'schulte',
    title: '1. シュルテ表（Schulte Table）',
    domain: '空間・視覚探索',
    principle:
      'タップするたびに探索対象が更新されます。不規則な盤面では行と列の手がかりが減ります。',
    methods: [
      '「標準グリッド (3×3〜9×9)」または「Voronoi 幾何図形」（5形状 × 16/25/36/49 マス）を選び、プレビューを確認して「トレーニング開始」を押します。',
      'できるだけ盤面中央を見つめたまま周辺視野で目標を探し、1 から最大数 K まで昇順にタップします（Voronoi では 1 が中央のオレンジアンカーです）。',
      '誤タップしても進捗は進まず errorCount に記録されます。Esc キーでいつでも一時停止・中止できます。',
    ],
    metricExplanation:
      '同じ盤面の種類と大きさで時間と誤りを比べます。視線と視野は計測しません。',
    higherIsBetter: false,
  },
  mot: {
    id: 'mot',
    title: '2. 複数物体追跡（MOT）',
    domain: '空間・視覚探索',
    principle:
      '目印が消えたら、同じ外見の複数の目標の位置を更新し続けます。接近時には目標を取り違えやすくなります。',
    methods: [
      '総ボール数 M（8〜16個）と標的数 T（3〜6個）を設定し「トレーニング開始」を押します（1セッション固定10試行）。',
      '各試行は4段階で構成されます：オレンジ標的提示（2秒）→ 同色弾性衝突移動（8秒）→ 静止後に T 個選択して確定 → 即時フィードバック。',
      'T 個すべて正解すると次試行の速度が ×1.15、1つでも誤ると ÷1.15 になります。Esc で球体を凍結して一時停止できます。',
    ],
    metricExplanation:
      '最後の6試行の速度の幾何平均を、その回の推定値とします。同じ球数、目標数、端末で全問正解率と合わせて比べます。',
    higherIsBetter: true,
  },
  tmt: {
    id: 'tmt',
    title: '3. トレイルメイキング検査（TMT-A / TMT-B）',
    domain: '空間・視覚探索',
    principle:
      '神経心理学の古典的検査 Trail Making Test に基づきます。TMT-A は視覚走査と視動協調速度を評価し、TMT-B は「数字」と「アルファベット」を交互に切り替えることで前頭葉の実行機能（セットシフティング）を測定します。全ノードは幾何学的非交差アルゴリズムにより線分交差 0% を保証します。',
    methods: [
      'TMT-A（1→2→…→25）または TMT-B（1→A→2→B→…→12→L→13）を選択し「トレーニング開始」を押します。',
      'オレンジ色の始点「1」から順番に、タップまたはドラッグで 25 個すべてのノードを繋ぎます。',
      '同一デバイスで 24 時間以内に TMT-A と TMT-B を各1回完了すると、ダッシュボードが認知切替コスト ΔT を自動算出します。',
    ],
    metricExplanation:
      '主要指標は completionTimeMs（25ノード完了総ミリ秒、低いほど良好）です。ΔT = TMT-B − TMT-A が小さいほどルール切替負荷が低いことを示します。',
    higherIsBetter: false,
  },
  stroop: {
    id: 'stroop',
    title: '4. ストループ検査（Stroop Test）',
    domain: '高速反応・抑制制御',
    principle:
      '自動化された文字読み処理とインク色命名の葛藤を利用し、優位な語義反応を抑制して目標指向の制御（インク色判定）を維持する能力を測定します。主に前帯状皮質（ACC）と背外側前頭前野（DLPFC）の葛藤監視機能を反映します。',
    methods: [
      '「テスト開始（48問）」を押します（一致16問、不一致24問、中性「XXXX」8問）。',
      '文字の意味は無視し「インクの色」のみを 2.5 秒以内に回答してください。',
      'キーボード R/1（赤）、G/2（緑）、B/3（青）、Y/4（黄）または画面下の4色ボタンで回答できます。',
    ],
    metricExplanation:
      '主要指標は stroopEffectMs（不一致有効平均RT − 一致有効平均RT、誤答と150ms未満の先走り反応を除外）です。値が小さいほど語義干渉への抵抗力が高いことを示します。',
    higherIsBetter: false,
  },
  flanker: {
    id: 'flanker',
    title: '5. フランカー課題（Eriksen Flanker）',
    domain: '高速反応・抑制制御',
    principle:
      '空間的選択的注意と反応抑制の標準パラダイムです。リフレッシュレートに同期した整数フレームで 200ms のみ矢印を瞬間呈示し、両側の同方向／逆方向妨害矢印を遮断して中央矢印のみへ反応する能力を鍛えます。',
    methods: [
      '「テスト開始（60問）」を押します（左右各30問、一致・不一致・中性の6条件を均等配置）。',
      '中央の「+」を注視し、瞬間呈示された中央の矢印の向きだけで 1.5 秒以内に回答します。',
      'キーボードの ← / →、F / J、または画面下の左右ボタンで操作します。',
    ],
    metricExplanation:
      '主要指標は flankerEffectMs（不一致有効平均RT − 一致有効平均RT、誤答と150ms未満を除外）です。値が低いほど空間注意の絞り込み精度が優れています。',
    higherIsBetter: false,
  },
  sdmt: {
    id: 'sdmt',
    title: '6. 符号数字モダリティ検査（SDMT）',
    domain: '高速反応・抑制制御',
    principle:
      '情報処理速度、視覚走査効率、短期連想マッピング能力を評価します。毎回 9 種類の幾何学 SVG 記号を 1〜9 にランダム再割り当てするため、暗記による練習効果の偏りを防ぎます。',
    methods: [
      '「テスト開始」を押すと時間無制限の練習 6 問を実施後、自動的に 90 秒間の本番計測へ移行します。',
      '上部の「記号—数字対応表」を参照し、中央に出現した記号に対応する数字（1〜9）を入力します。',
      'キーボードの数字キー 1〜9（テンキー含む）または画面ボタンを使用します。誤答による減点はありません。',
    ],
    metricExplanation:
      '主要指標は correctCount（90秒間の正答数）で、正答率と誤答数も同時記録されます。数値が高いほど視覚探索と符号化速度が高速です。',
    higherIsBetter: true,
  },
  'dual-n-back': {
    id: 'dual-n-back',
    title: '9. デュアル N-Back（Dual N-Back）',
    domain: 'ワーキングメモリ・系列',
    principle:
      '視覚空間（3×3 グリッド位置）と聴覚音韻（識別しやすい8子音 C,H,K,L,Q,R,S,T）の2つの作業記憶ループを同時に負荷し、逐次更新（Updating）と N 手前比較を鍛えます。採点20試行では各チャネルで一致6回・不一致14回を厳密に保証します。',
    methods: [
      '開始 N 値（1〜9）と刺激間隔（2500ms / 1200ms / 400ms）を選び「トレーニング開始」を押します。',
      '最初の N 問はウォームアップです。N+1 問目以降、位置が N 手前と同じなら KeyA、音声文字が同じなら KeyL（両方同じなら両方）を押します。',
      '両チャネル対称イベント正答率で評価され（二重一致で片方のみ押しても50%部分点）、80%以上で N+1、50%未満で N-1 を推奨します。',
    ],
    metricExplanation:
      '主要指標は accuracy（両チャネル総合正答率 0%〜100%：(Hits_V + Hits_A) / (Hits + Misses + FalseAlarms)）です。',
    higherIsBetter: true,
  },
  corsi: {
    id: 'corsi',
    title: '10. コルシブロック・タッピング課題（Corsi Block）',
    domain: 'ワーキングメモリ・系列',
    principle:
      '視空間ワーキングメモリ課題に着想を得た練習モジュールです。独自設計の正規化非対称9ブロック配置を毎回ランダム回転・反転して空間慣性を抑えます。順唱は短期保持、逆唱は系列反転を練習します（教育・練習用であり臨床標準検査ではありません）。',
    methods: [
      '「順唱 (Forward)」または「逆唱 (Backward)」を選び「テスト開始」を押します。',
      '系列長 L=3 から開始し各長さ2試行を実施します。1試行でも正解すれば L+1 へ進み、2回連続で誤答（2-Strike）すると即終了します。',
      'オレンジ色の点灯順を記憶し、順唱は同じ順、逆唱は逆順でブロックをタップします。',
    ],
    metricExplanation:
      '主要指標は corsiSpan（通過した最大系列長、L=3 で2連続誤答時は 0）と総合スコア（Span × 総正答試行数）です。',
    higherIsBetter: true,
  },
  rsvp: {
    id: 'rsvp',
    title: '11. 高速逐次視覚提示（RSVP 速読）',
    domain: 'ワーキングメモリ・系列',
    principle:
      '逐語表示は設定したテンポで進み、句読点で長めに止まります。全文表示は自分のペースで読み返せます。',
    methods: [
      '内蔵文章か自由入力を選び、逐語または全文表示を選びます。',
      '逐語表示では再生速度を調整します。全文表示では読み終えたときにボタンを押します。',
      '内蔵文章では理解度の問題に答えます。自由入力では読書時間とペースを記録します。',
    ],
    metricExplanation:
      'まず理解度、次に実際の読書時間とトークン毎分を見ます。設定値は逐語表示のテンポです。自由入力には理解度の点数はありません。',
    higherIsBetter: true,
  },
};

export const MODULE_GUIDES_ES: Record<ExistingModuleId, ModuleGuide> = {
  schulte: {
    id: 'schulte',
    title: '1. Tabla de Schulte',
    domain: 'Búsqueda espacial y visual',
    principle:
      'Cada selección actualiza el objetivo. El tablero irregular reduce las pistas de filas y columnas.',
    methods: [
      'Elige Cuadrícula estándar (3×3 a 9×9) o Formas Voronoi (5 geometrías × 16/25/36/49 celdas), revisa la vista previa y pulsa "Iniciar práctica".',
      'Mantén la vista cerca del centro y usa la visión periférica para tocar del 1 al K en orden ascendente (en modo Voronoi, el 1 está en el centro ámbar).',
      'Los toques erróneos no avanzan el progreso e incrementan errorCount. Pulsa Esc en cualquier momento para pausar o abandonar.',
    ],
    metricExplanation:
      'Compara tiempo y errores con el mismo tipo y tamaño de tablero. No se mide la mirada ni el campo visual.',
    higherIsBetter: false,
  },
  mot: {
    id: 'mot',
    title: '2. Seguimiento múltiple (MOT)',
    domain: 'Búsqueda espacial y visual',
    principle:
      'Tras desaparecer las marcas, actualiza las posiciones de los objetivos idénticos. Los cruces pueden provocar confusiones.',
    methods: [
      'Configura el total de bolas M (8–16) y los objetivos T (3–6), luego pulsa "Iniciar práctica" para 10 ensayos.',
      'Cada ensayo tiene 4 fases: señal ámbar (2s) → movimiento elástico uniforme (8s) → selección estática y confirmación → retroalimentación inmediata.',
      'Acertar los T objetivos multiplica la velocidad por 1.15; cualquier fallo la divide entre 1.15. Pulsa Esc para congelar la escena.',
    ],
    metricExplanation:
      'La media geométrica de la velocidad de los últimos seis ensayos estima el ritmo de esa sesión. Compara con el mismo número de bolas, objetivos y dispositivo.',
    higherIsBetter: true,
  },
  tmt: {
    id: 'tmt',
    title: '3. Trail Making Test (TMT-A / TMT-B)',
    domain: 'Búsqueda espacial y visual',
    principle:
      'Inspirado en el paradigma neuropsicológico clásico Trail Making Test. TMT-A evalúa la velocidad de exploración visuomotora, mientras que TMT-B alterna secuencias numéricas y alfabéticas para practicar la flexibilidad cognitiva (set-shifting). Los nodos se generan mediante muestreo de Poisson sin cruces de segmentos.',
    methods: [
      'Elige TMT-A (1→2→…→25) o TMT-B (1→A→2→B→…→12→L→13) y pulsa "Iniciar práctica".',
      'Comienza en el nodo inicial ámbar "1" y toca o arrastra secuencialmente por los 25 nodos.',
      'Completa TMT-A y TMT-B en el mismo dispositivo dentro de 24 horas para que el panel calcule el costo de cambio ΔT.',
    ],
    metricExplanation:
      'La métrica principal es completionTimeMs (menor es mejor). El panel calcula ΔT = TMT-B − TMT-A como indicador de costo de alternancia.',
    higherIsBetter: false,
  },
  stroop: {
    id: 'stroop',
    title: '4. Prueba de Stroop',
    domain: 'Velocidad y control inhibitorio',
    principle:
      'Aprovecha el conflicto entre la lectura automática de palabras y la denominación del color de tinta para practicar el control inhibitorio y la supervisión de conflictos (ACC / DLPFC) al suprimir la lectura semántica.',
    methods: [
      'Pulsa "Iniciar prueba (48)" para ejecutar 16 ensayos congruentes, 24 incongruentes y 8 neutros ("XXXX").',
      'Atiende únicamente al color de la tinta e ignora el significado de la palabra; cada ensayo tiene un límite de 2.5 segundos.',
      'Responde con las teclas R/1 (Rojo), G/2 (Verde), B/3 (Azul), Y/4 (Amarillo) o los botones de color inferiores.',
    ],
    metricExplanation:
      'La métrica principal es stroopEffectMs (TR medio válido incongruente − congruente, excluyendo errores y anticipaciones <150ms). Menores valores indican menor interferencia.',
    higherIsBetter: false,
  },
  flanker: {
    id: 'flanker',
    title: '5. Tarea de Flancos (Eriksen Flanker)',
    domain: 'Velocidad y control inhibitorio',
    principle:
      'Paradigma clásico de atención selectiva espacial e inhibición de respuesta. Las flechas parpadean durante 200ms sincronizados con la tasa de refresco, exigiendo filtrar las flechas laterales para responder solo a la flecha central.',
    methods: [
      'Pulsa "Iniciar prueba (60)" para 60 ensayos equilibrados (30 izquierda, 30 derecha en condiciones congruente, incongruente y neutra).',
      'Fija la vista en la "+" central y responde según la flecha del medio dentro de 1.5 segundos.',
      'Usa las flechas ← / →, las teclas F / J o los botones táctiles inferiores.',
    ],
    metricExplanation:
      'La métrica principal es flankerEffectMs (TR medio válido incongruente − congruente, excluyendo errores y <150ms). Valores bajos reflejan mejor filtrado espacial.',
    higherIsBetter: false,
  },
  sdmt: {
    id: 'sdmt',
    title: '6. Prueba de Símbolos y Dígitos (SDMT)',
    domain: 'Velocidad y control inhibitorio',
    principle:
      'Inspirada en el paradigma de sustitución símbolo-dígito para practicar la velocidad de procesamiento, el rastreo visual y el emparejamiento asociativo. Cada sesión asigna aleatoriamente 9 símbolos geométricos SVG a los dígitos 1–9.',
    methods: [
      'Pulsa "Iniciar prueba" para completar 6 ítems de práctica sin tiempo antes del reto cronometrado de 90 segundos.',
      'Compara el símbolo central con la clave superior e ingresa el dígito correspondiente (1–9).',
      'Usa las teclas numéricas 1–9 o los botones en pantalla; los errores no restan puntos.',
    ],
    metricExplanation:
      'La métrica principal es correctCount (aciertos en 90s), junto con la precisión y el conteo de errores. Valores mayores indican mayor velocidad de codificación.',
    higherIsBetter: true,
  },
  'dual-n-back': {
    id: 'dual-n-back',
    title: '9. Dual N-Back',
    domain: 'Memoria de trabajo y secuencias',
    principle:
      'Ejercita simultáneamente los bucles visuoespacial (cuadrícula 3×3) y auditivo (8 señales tonales asociadas a C, H, K, L, Q, R, S, T), requiriendo actualización continua y comparación N pasos atrás. Cada bloque de 20 ensayos puntuados garantiza 6 coincidencias por canal.',
    methods: [
      'Elige el nivel inicial N (1–9) y el ritmo (2500ms / 1200ms / 400ms) y pulsa "Iniciar práctica".',
      'Los primeros N pasos son calentamiento; desde el paso N+1, pulsa KeyA si la posición coincide N pasos atrás, KeyL si el audio coincide, o ambos.',
      'Se evalúa con precisión simétrica de doble canal (crédito parcial en coincidencias dobles). Alcanzar ≥ 80% recomienda N+1; < 50% baja a N−1.',
    ],
    metricExplanation:
      'La métrica principal es accuracy (puntuación combinada 0%–100%: (Hits_V + Hits_A) / (Hits + Misses + FalseAlarms)), registrada junto al nivel N.',
    higherIsBetter: true,
  },
  corsi: {
    id: 'corsi',
    title: '10. Bloques de Corsi',
    domain: 'Memoria de trabajo y secuencias',
    principle:
      'Inspirado en tareas de amplitud de memoria de trabajo visuoespacial mediante un diseño propio normalizado de 9 bloques asimétricos con rotación y volteo aleatorios por sesión. El orden directo practica retención a corto plazo y el inverso añade inversión secuencial. Solo para práctica educativa, no es norma clínica.',
    methods: [
      'Selecciona modo Directo (Forward) o Inverso (Backward) y pulsa "Iniciar prueba".',
      'Comienza en longitud L=3 con 2 ensayos por nivel; acertar al menos 1 avanza a L+1, mientras 2 fallos seguidos (2-Strike) finalizan la sesión.',
      'Observa la secuencia ámbar y toca los bloques en el mismo orden (Directo) o en orden inverso (Inverso).',
    ],
    metricExplanation:
      'La métrica principal es corsiSpan (máxima longitud superada, 0 si L=3 falla dos veces), junto con totalScore (Span × ensayos acertados).',
    higherIsBetter: true,
  },
  rsvp: {
    id: 'rsvp',
    title: '11. Presentación Visual Serial Rápida (RSVP)',
    domain: 'Memoria de trabajo y secuencias',
    principle:
      'La presentación secuencial sigue un ritmo con pausas más largas en signos de puntuación. El texto completo permite releer.',
    methods: [
      'Elige un texto integrado o pega uno propio. Selecciona presentación secuencial o completa.',
      'Ajusta el ritmo en modo secuencial. En modo completo, decide cuándo terminar.',
      'Responde las preguntas de los textos integrados. El texto propio registra tiempo y ritmo.',
    ],
    metricExplanation:
      'Mira primero la comprensión y luego el tiempo y las unidades reales por minuto. El control de ritmo solo ajusta la presentación. Los textos propios no tienen cuestionario.',
    higherIsBetter: true,
  },
};
