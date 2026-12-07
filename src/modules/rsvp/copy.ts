export const readingLabels = {
  'zh-TW': { mode: '閱讀呈現方式', paced: '逐詞播放', full: '全文閱讀', finish: '讀完了', rate: '實際呈現／閱讀（詞元／分）', duration: '閱讀時間', modeCompare: '用未讀過、語言與難度相近的文章，比較理解正確率和閱讀時間。' },
  en: { mode: 'Reading presentation', paced: 'Word by word', full: 'Full text', finish: 'Finish reading', rate: 'Actual pace (tokens/min)', duration: 'Reading time', modeCompare: 'Use unfamiliar passages of similar language and difficulty to compare comprehension and reading time.' },
  ja: { mode: '表示方法', paced: '逐語表示', full: '全文表示', finish: '読み終えた', rate: '実際のペース（トークン／分）', duration: '読書時間', modeCompare: '同じ言語と難易度の初見の文章で理解度と読書時間を比較します。' },
  es: { mode: 'Presentación de lectura', paced: 'Palabra por palabra', full: 'Texto completo', finish: 'Terminar lectura', rate: 'Ritmo real (unidades/min)', duration: 'Tiempo de lectura', modeCompare: 'Compara la comprensión y el tiempo con textos nuevos de idioma y dificultad similares.' },
} as const;

export const bankLabels = {
  'zh-TW': {
    builtIn: '內建文章', imported: '自訂題庫', tools: '擴充閱讀題庫', sample: '下載 JSON 範本',
    upload: '匯入 JSON 題庫', done: (count: number) => count ? `已新增 ${count} 篇文章。` : '這些文章已在題庫中。',
    readError: '無法讀取自訂題庫。', storageError: '無法儲存題庫，本次匯入未完成。',
    format: (field: string) => `題庫格式不符，請檢查 ${field}。`,
    duplicate: (id: string) => `文章 ID「${id}」已存在。請使用新的 ID。`,
    limit: '請使用 512 KB 以下的檔案。自訂題庫最多可儲存 100 篇。',
    instructions: '下載範本後以 UTF-8 編輯。每篇需有唯一 id、標題、語言、正文和 3 題四選一題目。correctIndex 以 0 起算（第一個選項為 0）。匯入後可離線使用。',
  },
  en: {
    builtIn: 'Built-in passages', imported: 'Imported passages', tools: 'Add reading passages', sample: 'Download JSON template',
    upload: 'Import JSON reading bank', done: (count: number) => count ? `Added ${count} passage(s).` : 'These passages are already in your library.',
    readError: 'Could not load the imported reading bank.', storageError: 'Could not save the reading bank.',
    format: (field: string) => `Invalid reading bank. Check ${field}.`, duplicate: (id: string) => `Passage ID “${id}” is already used. Choose a new ID.`,
    limit: 'Use a file of 512 KB or less. The imported bank holds up to 100 passages.',
    instructions: 'Edit the template in UTF-8. Each passage needs a unique ID, title, language, text, and three questions with four options. correctIndex starts at 0. Imported passages are available offline.',
  },
  ja: {
    builtIn: '内蔵の文章', imported: '追加した文章', tools: '読解問題を追加', sample: 'JSONテンプレートをダウンロード',
    upload: 'JSON問題集を読み込む', done: (count: number) => count ? `${count}編の文章を追加しました。` : '選んだ文章はすでに追加されています。',
    readError: '追加した問題集を読み込めません。', storageError: '問題集を保存できません。',
    format: (field: string) => `形式が違います。 ${field} を確認してください。`, duplicate: (id: string) => `「${id}」は使用済みです。別のIDを指定してください。`,
    limit: '512 KB以下のファイルを選んでください。追加できる文章は100編までです。',
    instructions: 'テンプレートをUTF-8で編集します。各文章には固有ID、題名、言語、本文と四択問題3問が必要です。correctIndex は0から始まります。追加後はオフラインで使えます。',
  },
  es: {
    builtIn: 'Textos integrados', imported: 'Textos importados', tools: 'Añadir textos de lectura', sample: 'Descargar plantilla JSON',
    upload: 'Importar textos JSON', done: (count: number) => count ? `Se añadieron ${count} textos.` : 'Estos textos ya están en tu biblioteca.',
    readError: 'No se pudieron cargar los textos importados.', storageError: 'No se pudo guardar la biblioteca.',
    format: (field: string) => `Formato inválido. Revisa ${field}.`, duplicate: (id: string) => `El ID «${id}» ya está en uso. Usa otro ID.`,
    limit: 'Usa un archivo de hasta 512 KB. La biblioteca admite 100 textos importados.',
    instructions: 'Edita la plantilla en UTF-8. Cada texto necesita un ID único, un título, idioma, contenido y tres preguntas con cuatro opciones. correctIndex empieza en 0. Los textos importados funcionan sin conexión.',
  },
} as const;
