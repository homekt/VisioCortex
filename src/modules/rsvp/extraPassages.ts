import type { RsvpPassage } from './engine';

export const EXTRA_PASSAGES: readonly RsvpPassage[] = [
  {
    id: 'zh-library-exchange',
    title: '社區的種子交換會',
    language: 'zh-TW',
    text: '社區圖書館把入口旁原本閒置的桌子改成種子交換站。居民可以帶來乾燥、完整的種子，裝入紙袋，寫下植物名稱和採收日期，也可以取走一包想試種的種子。圖書館在每月第一個星期六安排志工值班。第一次參加的人即使沒有種子可交換，也能領取一包，回家試種。到了秋天，志工會整理大家的種植筆記，找出適合在附近陽台種植的品種。',
    questions: [
      { prompt: '交換站位於哪裡？', options: ['圖書館入口旁', '車站售票處', '商場二樓', '社區中庭'], correctIndex: 0 },
      { prompt: '種子袋要寫上哪兩項資訊？', options: ['住址和電話', '價格和重量', '植物名稱和採收日期', '花期和領取日期'], correctIndex: 2 },
      { prompt: '沒有種子的初次參加者可以怎麼做？', options: ['等到秋天再參加', '領一包回家試種', '先支付費用', '拿種植筆記來換'], correctIndex: 1 },
    ],
  },
  {
    id: 'zh-train-notebook',
    title: '月台上的速寫簿',
    language: 'zh-TW',
    text: '阿美等火車時，常把沿途看到的景象畫在小本子上。她發現十分鐘足以勾勒街角，卻不夠把每塊招牌畫清楚，於是改成只記下最容易忘記的細節。有一天，她畫下雨後月台牆面的一小塊夕陽，火車進站後就合上本子。回家後她沒有查照片，而是趁著印象還在，用背面的空白補上當時聽見的廣播和鐵軌聲。那一頁最後像一份旅行紀錄，畫面和聲音一起提醒她那天發生了什麼。',
    questions: [
      { prompt: '阿美為何改變速寫方式？', options: ['她忘了帶筆', '車站禁止拍照', '本子沒有空白', '等待時間不夠畫清所有細節'], correctIndex: 3 },
      { prompt: '她在月台上畫了什麼？', options: ['售票機前的隊伍', '牆面上的一小塊夕陽', '一本放在地上的書', '車廂座位的花紋'], correctIndex: 1 },
      { prompt: '她回家後補上哪些內容？', options: ['廣播和鐵軌聲', '下一班車的票價', '朋友拍的照片', '月台的平面圖'], correctIndex: 0 },
    ],
  },
  {
    id: 'en-repair-cafe',
    title: 'Saturday at the Repair Café',
    language: 'en',
    text: 'The repair café opens on the second Saturday of each month. Visitors bring one broken object and sit beside a volunteer while they work on it together. At the last meeting, Nora brought a lamp that flickered. The volunteer showed her how to check the cord before looking inside the base. They found a loose plug and repaired it without buying a new lamp. Nora wrote down the steps and left the note at the welcome desk for the next visitor with the same problem.',
    questions: [
      { prompt: 'When does the repair café open?', options: ['Every weekday', 'On the second Saturday of each month', 'Every Friday morning', 'Only in summer'], correctIndex: 1 },
      { prompt: 'What did Nora bring?', options: ['A clock', 'A bicycle', 'A lamp', 'A radio'], correctIndex: 2 },
      { prompt: 'Why did Nora leave a note?', options: ['To help someone with a similar fault', 'To request a refund', 'To reserve a table', 'To order a new lamp'], correctIndex: 0 },
    ],
  },
  {
    id: 'en-river-count',
    title: 'Counting Birds by the River',
    language: 'en',
    text: 'A group of neighbours counts birds along the river each spring. Before starting, they divide the path into short sections so that one team covers each section. They draw a line on the map where a section ends, and birds flying overhead are recorded in a separate list. On a windy morning, the group delayed its count by an hour and then began at the footbridge. When they finished, they compared their notes for any sightings close to the boundaries before adding the totals.',
    questions: [
      { prompt: 'How did the group divide its work?', options: ['By bird colour', 'By dividing the river path into sections', 'By drawing names from a hat', 'By the ages of the volunteers'], correctIndex: 1 },
      { prompt: 'What did the group do on the windy morning?', options: ['Cancelled the season', 'Moved to another river', 'Delayed the count by an hour', 'Started before sunrise'], correctIndex: 2 },
      { prompt: 'Which notes did they check before adding totals?', options: ['Birds near the section boundaries', 'Everyone’s shoe sizes', 'The café opening times', 'Last year’s breakfast orders'], correctIndex: 0 },
    ],
  },
  {
    id: 'ja-market-map',
    title: '朝市の小さな地図',
    language: 'ja',
    text: '駅前の朝市では、入口で店の位置を示す小さな地図を配っています。以前はすべての店を番号だけで表していましたが、初めて来た人から探しにくいという声がありました。そこで、野菜は葉の絵、パンは麦の絵で示すことにしました。雨の日は一部の店が屋根のある通路へ移るので、地図の近くに当日の変更を書いた紙を置きます。その紙を見れば、買いたいものを早く見つけられます。',
    questions: [
      { prompt: '地図はどこで配っていますか。', options: ['駅の改札', '朝市の入口', '畑の中', 'パン屋の奥'], correctIndex: 1 },
      { prompt: '野菜の店は何の絵で示しますか。', options: ['葉', '魚', '麦', '傘'], correctIndex: 0 },
      { prompt: '雨の日の変更はどこで確認できますか。', options: ['駅の時刻表', '野菜の値札', '地図の近くに置く紙', '店の領収書'], correctIndex: 2 },
    ],
  },
  {
    id: 'ja-classroom-plant',
    title: '窓辺の観察日記',
    language: 'ja',
    text: '教室で豆を育てることになり、班ごとに鉢を一つ受け取りました。佐藤さんの班は、窓辺に鉢を置き、毎朝同じ時刻に茎の長さを測りました。最初の三日間は土の表面に変化が見えませんでしたが、四日目に小さな芽が出ました。班は、長さだけでなく土の乾き具合も日記に書きました。週末に誰が水をやるか決めておいたので、月曜日も観察を続けられました。',
    questions: [
      { prompt: '鉢はどこに置きましたか。', options: ['廊下', '窓辺', '体育館', '机の下'], correctIndex: 1 },
      { prompt: '芽が出たのは何日目ですか。', options: ['一日目', '二日目', '三日目', '四日目'], correctIndex: 3 },
      { prompt: '茎の長さのほかに何を書きましたか。', options: ['土の乾き具合', '教室の人数', '窓の大きさ', '給食の献立'], correctIndex: 0 },
    ],
  },
  {
    id: 'es-radio-barrio',
    title: 'La radio del barrio',
    language: 'es',
    text: 'La radio del barrio abre su estudio a los vecinos los jueves por la tarde. Cada invitado puede grabar una historia de hasta tres minutos. Para preparar el programa, Marta entrevista a los participantes antes de encender el micrófono. Así decide el orden de las historias y avisa si falta algún detalle importante. Esta semana, el programa terminará con el relato de un panadero que lleva treinta años en la misma calle. Las familias podrán escuchar la grabación el sábado por la mañana.',
    questions: [
      { prompt: '¿Cuándo abre el estudio a los vecinos?', options: ['Los lunes por la mañana', 'Los jueves por la tarde', 'Los viernes por la noche', 'Los domingos al mediodía'], correctIndex: 1 },
      { prompt: '¿Cuánto puede durar cada historia?', options: ['Un minuto', 'Diez minutos', 'Tres minutos', 'Media hora'], correctIndex: 2 },
      { prompt: '¿Quién cierra el programa de esta semana?', options: ['Un panadero', 'Una médica', 'Un músico', 'Una jardinera'], correctIndex: 0 },
    ],
  },
  {
    id: 'es-museo-domingo',
    title: 'Un domingo en el museo',
    language: 'es',
    text: 'El museo del puerto ofrece una visita especial el primer domingo de cada mes. El grupo empieza en el patio, donde la guía reparte una tarjeta con tres objetos para buscar. Durante la visita los participantes apuntan el material y el uso de cada objeto. Al final, todos regresan al patio y comparan sus notas. Si alguien no ha encontrado un objeto, la guía muestra una fotografía y explica en qué sala estaba. La actividad dura una hora y termina antes de que cierre la cafetería.',
    questions: [
      { prompt: '¿Dónde empieza la visita?', options: ['En la cafetería', 'En la sala de mapas', 'En el patio', 'En el muelle'], correctIndex: 2 },
      { prompt: '¿Qué anota el grupo sobre cada objeto?', options: ['Su precio y su color', 'Su material y su uso', 'El nombre del dueño y su edad', 'La fecha de venta'], correctIndex: 1 },
      { prompt: '¿Qué hace la guía si alguien no encuentra un objeto?', options: ['Cambia la tarjeta', 'Amplía la visita media hora', 'Envía a todos a la cafetería', 'Muestra una fotografía y dice en qué sala estaba'], correctIndex: 3 },
    ],
  },
];
