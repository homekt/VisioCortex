import type { Locale } from '../core/preferences';

type Research = readonly [origin: string, goal: string, benefit: string];
const research = {
  schulte: [
    ['此數字表通常歸於精神科醫師 Walter Schulte，早期原始出版年份仍欠明確。後續研究用類似盤面觀察視覺搜尋中的注意力。', '每點中一個數字，就更新下一個目標，並從干擾數字中定位它。比較規則方格與不規則盤面，可以體驗行列線索的作用。', '可練習更有系統地掃描相似盤面，並以完成時間與誤點觀察進步。固定視線是操作提示，程式無法量測眼跳或視野。'],
    ['The number grid is commonly attributed to psychiatrist Walter Schulte. Its original publication date is uncertain.', 'Update the next target after each selection and find it among distractors. Compare regular and irregular layouts.', 'Practice efficient scanning on similar boards. Use completion time and errors. The browser does not measure gaze or visual fields.'],
    ['数字盤は精神科医 Walter Schulte に由来するとされ、初出の年は確定していません。', '一つ探すたびに次の目標を更新し、規則的な盤面と不規則な盤面で探索します。', '似た盤面の探索を効率化できます。時間と誤りを確認します。視線や視野は計測しません。'],
    ['La cuadrícula se atribuye al psiquiatra Walter Schulte. La fecha original de publicación es incierta.', 'Actualiza el objetivo tras cada selección y compara tableros regulares e irregulares.', 'Practica la búsqueda en tableros similares y compara tiempo y errores. La aplicación no mide la mirada ni el campo visual.'],
  ],
  mot: [
    ['Pylyshyn 與 Storm 在 1988 年用相同外觀的移動物，探討人能否同時維持多個目標的位置。', '標記消失後，持續更新目標球的位置。在球靠近、交會時維持正確對應。', '可練習在同類動態盤面少追丟目標，逐步適應較快球速。十題分數是本輪估計，運動場上的遷移證據有限。'],
    ['In 1988 Pylyshyn and Storm used identical moving objects to study simultaneous tracking.', 'Update several target positions after their markers disappear, especially when objects pass close together.', 'Practice tracking at higher speeds on comparable boards. Ten trials give a session estimate. Sport transfer remains uncertain.'],
    ['Pylyshyn と Storm は1988年に、外見が同じ複数の移動物体を同時に追跡できるか研究しました。', '目印が消えた後も、接近する物体の中から複数の目標位置を更新します。', '同条件でより速い追跡を練習できます。10試行の値はその回の推定値で、スポーツへの転移は限定的です。'],
    ['Pylyshyn y Storm estudiaron en 1988 el seguimiento simultáneo de objetos móviles idénticos.', 'Actualiza las posiciones al desaparecer las marcas, en especial cuando se acercan los objetos.', 'Practica a mayor velocidad en tableros comparables. Diez ensayos dan una estimación por sesión. La transferencia deportiva es incierta.'],
  ],
  tmt: [
    ['TMT 在 1944 年納入美國陸軍個別測驗組合，之後用於神經心理衡鑑。', 'A 練視覺搜尋與排序，B 增加數字與字母交替，得同時記住兩條序列做到哪裡。', '可觀察交替是否越做越流暢。一起看 A、B 時間與錯誤，因為 B−A 也會隨 A 表現與盤面改變。'],
    ['TMT entered the US Army Individual Test Battery in 1944 and later neuropsychological assessment.', 'Use A to scan and order numbers. Use B to maintain and alternate number and letter sequences.', 'Watch for smoother alternation. Read B−A alongside both times and errors because layouts and baseline speed also contribute.'],
    ['TMT は1944年の米国陸軍検査に採用され、その後神経心理学的評価に使われました。', 'A は数字の探索と順序づけ、B は数字と文字の二つの系列の交替を求めます。', '規則の交替を練習できます。B−A は両方の時間と誤りとともに確認します。'],
    ['TMT se incorporó a la batería del ejército estadounidense en 1944 y luego a la evaluación neuropsicológica.', 'A exige buscar y ordenar números. B añade la alternancia entre números y letras.', 'Observa si alternas con mayor fluidez. Interpreta B−A junto a ambos tiempos y sus errores.'],
  ],
  stroop: [
    ['Stroop 在 1935 年比較讀字與命名墨色，發現不一致的字義尤其干擾墨色命名。', '看到「紅」字用藍色印出時，保留「答墨色」的規則，選藍色。', '可練習較穩定地按規則作答。在同語言與輸入方式下，查看衝突題速度和正確率。'],
    ['Stroop compared word reading and ink naming in 1935. Incongruent words disrupted ink naming.', 'Keep the ink-color rule active and select blue when RED is printed in blue.', 'Practice following the rule under conflict. Compare speed and accuracy in the same language and input mode.'],
    ['Stroop は1935年に単語の読みとインク色の命名を比較しました。', '「赤」が青で表示されたとき、文字の意味を無視して青を選びます。', '競合がある条件で規則どおりに答える練習です。同じ言語と入力方法で速度と正答率を見ます。'],
    ['Stroop comparó en 1935 la lectura y la identificación del color de tinta.', 'Mantén la regla del color y elige azul cuando ROJO aparezca en azul.', 'Practica responder bajo conflicto. Compara velocidad y aciertos en el mismo idioma y modo de entrada.'],
  ],
  flanker: [
    ['Eriksen 夫婦在 1974 年用中央字母與兩側字母研究干擾。本版改用方向箭頭。', '只答中間箭頭。兩側反向箭頭也可能先引發另一個反應，必須維持對中央目標的選擇。', '可練習短時間內辨認中央目標。連同正確率查看多輪差值，避免把單輪波動當成進步。'],
    ['The Eriksens studied interference from letters flanking a target in 1974. This version uses arrows.', 'Respond to the center arrow despite competing responses suggested by nearby arrows.', 'Practice selecting a brief central target. Compare the effect over several rounds alongside accuracy.'],
    ['Eriksen らは1974年に文字の両側にある刺激の干渉を研究しました。この版は矢印を使います。', '両側の矢印に引きずられず、中央の向きだけを答えます。', '短時間の標的選択を練習できます。複数回の差と正答率を見ます。'],
    ['Los Eriksen estudiaron en 1974 la interferencia de letras laterales. Esta versión usa flechas.', 'Responde solo a la flecha central aunque las demás sugieran otra respuesta.', 'Practica la selección de un estímulo breve. Compara la diferencia y los aciertos en varias rondas.'],
  ],
  sdmt: [
    ['Aaron Smith 的正式 Symbol Digit Modalities Test 於1970年代出版，以限時替換符號和數字觀察表現。', '辨識新符號、查對照表、短暫保留數字並輸入。本版每輪重新配對。', '可練習加快視覺查找與符號轉碼。用限時答對量與錯誤評估策略是否更有效。'],
    ['Aaron Smith’s formal Symbol Digit Modalities Test was published in the 1970s.', 'Recognize a symbol, look up its digit, hold it briefly, and enter it. This app randomizes the mapping.', 'Practice quicker lookup and coding. Check the number correct and errors together.'],
    ['Aaron Smith の正式な検査は1970年代に刊行されました。', '記号を見分け、表で数字を調べて入力します。組み合わせは毎回変わります。', '探索と変換の手順を速める練習です。正解数と誤りを確認します。'],
    ['La prueba formal de Aaron Smith se publicó en los años setenta.', 'Identifica el símbolo, busca su valor y escribe el dígito. La clave cambia en cada ronda.', 'Practica la búsqueda y la codificación. Observa aciertos y errores juntos.'],
  ],
  'dual-n-back': [
    ['Kirchner 在 1958 年用 N-Back 類任務研究快速變化資訊的短期保留。後續雙重版本加入視覺與聽覺兩路輸入。', '每題各自判斷位置、字母是否與 N 步前吻合，並持續更新下一題要用的資訊。', '可練習減少相近 N-Back 任務的漏答與誤按。統合分析發現，其他記憶任務、智力與認知控制的遷移很小。'],
    ['Kirchner studied short-term retention of rapidly changing information in 1958. Later dual variants added two streams.', 'Match locations and sounds to N steps earlier, updating both sequences each trial.', 'Practice reducing misses and false alarms on similar tasks. Meta-analysis found very small transfer to other cognitive measures.'],
    ['Kirchner は1958年に変化する情報の短期保持を研究しました。後の二重版は二系列を使います。', '位置と音をそれぞれ N 個前と照合し、毎試行で更新します。', '似た課題の見逃しと誤反応を減らす練習です。他能力への転移はごく小さいと報告されています。'],
    ['Kirchner estudió en 1958 la retención breve de información cambiante. Las variantes duales añadieron dos flujos.', 'Compara por separado posición y sonido con lo ocurrido N pasos atrás.', 'Practica reducir omisiones y falsas alarmas en tareas similares. La transferencia a otras medidas es muy pequeña.'],
  ],
  corsi: [
    ['Corsi 的 1972 年博士論文用積木點擊研究空間記憶。之後出現標準化版本與逆向程序。', '編碼亮格位置及順序，播完再依原序或倒序重現。', '可練習記下更長的同類位置序列，也可觀察分組或形狀策略是否有幫助。順逆向宜各自比較。'],
    ['Corsi used block tapping in his 1972 thesis on memory. Standardized and backward versions followed.', 'Encode locations in order, then reproduce the whole sequence forward or backward.', 'Practice remembering longer spatial sequences and try grouping them into paths. Compare each direction separately.'],
    ['Corsi は1972年の博士論文でブロックタッピングを用いました。', '点灯する場所と順番を覚え、順方向または逆方向に再現します。', '長い空間系列を覚える練習です。順方向と逆方向は別に比較します。'],
    ['Corsi empleó bloques en su tesis de 1972 sobre memoria. Después se desarrollaron variantes estandarizadas.', 'Codifica los lugares y su orden y reproduce la secuencia hacia delante o hacia atrás.', 'Practica secuencias espaciales más largas y agrúpalas en trayectorias. Compara cada dirección por separado.'],
  ],
  rsvp: [
    ['Forster 在 1970 年以快速逐詞呈現探討句法如何影響字序列辨認。後續研究也用此方法探討視覺注意。', '在文字無法回看的情況下，按節奏辨認詞語、連接句意。全文模式可用於比較一般閱讀。', '可找出自己在不同節奏下仍能理解文章的範圍。用新文章同看理解和實際閱讀時間，單看播放設定無法判斷閱讀進步。'],
    ['Forster used rapid word presentation in 1970 to study how syntax influences word-sequence perception.', 'Recognize words in a fixed stream and integrate their meaning. Full text allows ordinary rereading for comparison.', 'Find a pace you can understand. On unfamiliar passages, compare comprehension and actual reading time.'],
    ['Forster は1970年に、単語を高速で提示して文の構造の影響を調べました。', '一定のテンポで示される語をつなげて文章を理解します。全文表示では読み返せます。', '理解を維持できるテンポを探す練習です。初見の文章で理解度と実際の時間を比べます。'],
    ['Forster usó la presentación rápida de palabras en 1970 para estudiar los efectos de la sintaxis.', 'Integra las palabras a un ritmo fijo. El modo de texto completo permite releer para comparar.', 'Encuentra un ritmo que permita comprender. Compara comprensión y tiempo real con pasajes nuevos.'],
  ],
  'change-detection': [
    ['Luck 與 Vogel 以兩次短暫呈現的圖形研究視覺工作記憶。', '保留第一組圖形的外觀與位置，在短暫空白後比較第二組。', '可練習辨認短間隔前後的變動，同時以命中與誤按觀察是否只是更常猜有變化。'],
    ['Luck and Vogel used brief displays to study visual working memory.', 'Hold the first pattern in mind and compare it with the second after a brief gap.', 'Practice detecting changes. Check hits and false alarms to account for guessing.'],
    ['Luck と Vogel は短い表示で視覚作業記憶を研究しました。', '短い空白をはさんで二つの図形の配置と特徴を比べます。', '変化を検出する練習です。正しく見つけた数と誤反応を確認します。'],
    ['Luck y Vogel estudiaron la memoria de trabajo visual con presentaciones breves.', 'Retén el primer patrón y compáralo con el segundo tras una pausa.', 'Practica detectar cambios y compara detecciones y falsas alarmas.'],
  ],
  'go-no-go': [
    ['Go／No-Go 用頻繁作答建立反應傾向，再以少數停答試次觀察能否克制反應。', '看到「按」就答，看到「停」便等待。兩者共用同一個反應按鍵。', '可練習在同類提示中減少誤按。一起觀察漏答，才能分辨反應控制改善與單純少按。'],
    ['Go/no-go tasks establish a frequent response and use rarer no-go trials to study withholding.', 'Press for Go and wait for Stop, using one response button.', 'Practice avoiding false alarms. Track misses too because pressing less can reduce both hits and false alarms.'],
    ['Go／No-Go 課題は、頻繁な反応を少数の停止試行で抑える能力を調べます。', '「押す」で回答し、「待つ」では次の試行を待ちます。', '誤反応を減らす練習です。見逃しも同時に確認します。'],
    ['Go/no-go establece una respuesta frecuente y usa ensayos raros para estudiar cuándo se retiene.', 'Pulsa ante la señal Pulsa y espera ante Alto.', 'Practica evitar falsas alarmas. Revisa también las omisiones.'],
  ],
  'task-switch': [
    ['規則切換研究會在同一批刺激中混合重複與切換試次，觀察改用另一套規則所需的代價。', '線索先告訴你依奇偶或與 5 的大小分類，再判斷畫面上的數字。', '可練習按新規則正確作答。切換時間差應連同正確率看，避免把搶快後的誤判視為進步。'],
    ['Task-switching research compares repeat and switch trials within mixed blocks.', 'Use the cue to select parity or comparison with 5 before judging the digit.', 'Practice applying a changed rule. Interpret switch cost alongside accuracy.'],
    ['課題切替の研究では、同じ試行群で規則の反復と切替を比べます。', '先に示された偶奇または5との大小の指示で数字を分類します。', '規則が変わった後に正しく答える練習です。切替時間差と正答率を確認します。'],
    ['Los estudios de cambio de tarea comparan ensayos repetidos y de cambio dentro de un bloque mixto.', 'Aplica la pista de paridad o de comparación con 5 al número mostrado.', 'Practica aplicar una regla nueva. Interpreta el coste de cambio junto a los aciertos.'],
  ],
} satisfies Record<string, readonly Research[]>;

export function getTrainingResearch(id: string, locale: Locale): Research | undefined {
  const index = { 'zh-TW': 0, en: 1, ja: 2, es: 3 }[locale];
  return research[id as keyof typeof research]?.[index];
}

export const researchHeadings = {
  'zh-TW': ['訓練緣起', '練習目的', '可期待的好處'],
  en: ['Origins', 'Practice goal', 'Expected benefits'],
  ja: ['研究の背景', '練習の目的', '期待できる効果'],
  es: ['Origen', 'Objetivo de práctica', 'Beneficios esperados'],
} satisfies Record<Locale, readonly string[]>;

export const trainingSources: Partial<Record<string, readonly [string, string]>> = {
  schulte: ['Schulte grid and visual search', 'https://pubmed.ncbi.nlm.nih.gov/35000285/'],
  mot: ['Pylyshyn & Storm (1988)', 'https://pubmed.ncbi.nlm.nih.gov/3153671/'],
  tmt: ['Trail Making Test history', 'https://psytest.psy.med.uni-muenchen.de/tdb2online/en%3Adokumentation%3Atrail_making_tests'],
  stroop: ['Stroop (1935)', 'https://psychclassics.yorku.ca/Stroop/'],
  flanker: ['Eriksen & Eriksen (1974)', 'https://doi.org/10.3758/BF03203267'],
  sdmt: ['Smith (1973), Buros catalog', 'https://marketplace.unl.edu/buros/symbol-digit-modalities-test.html'],
  'dual-n-back': ['Soveri et al. (2017)', 'https://pubmed.ncbi.nlm.nih.gov/28116702/'],
  corsi: ['Kessels et al. (2000)', 'https://pubmed.ncbi.nlm.nih.gov/11296689/'],
  rsvp: ['Forster (1970)', 'https://doi.org/10.3758/BF03210208'],
  'change-detection': ['Luck & Vogel (1997)', 'https://pubmed.ncbi.nlm.nih.gov/9384378/'],
  'go-no-go': ['Verbruggen et al. (2019)', 'https://elifesciences.org/articles/46323'],
  'task-switch': ['Rogers & Monsell (1995)', 'https://doi.org/10.1037/0096-3445.124.2.207'],
};
