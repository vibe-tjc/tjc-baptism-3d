/**
 * True Jesus Church Water Baptism Doctrine & Scriptural Evidence (和合本)
 * Each item maps directly to a 3D camera viewpoint, Blender animation timestamp (0..10s),
 * and a 3D hotspot coordinate in Three.js Y-up space (waterline = Y 0.0).
 */

const sceneSteps = [
  {
    id: 'living-water',
    teaching: {
      hint: '地點？',
      detail: '必須在自然流動的江、河、海、溪等活水中施行，而非靜止死水或人造池。',
      accent: '#38bdf8',
      anchor: [-0.9, 0.02, 0.55],
      calloutOffset: [-40, -58],
      camera: { position: [-2.3, 1.1, 2.9], target: [-1.2, -0.05, 0.35] },
    },
    stepNumber: 1,
    shortTitle: '天然活水',
    title: '在流動的天然活水中施洗',
    badge: '活水・約但河榜樣',
    subtitle: '於江、河、海、溪等天然流動的活水中舉行，而非人造蓄水池。',
    animTime: 0.25,
    underwaterClarity: true,
    showFlowArrows: true,
    showDepthGuide: false,
    hotspotPos: [-1.85, 0.08, 1.35],
    camera: {
      position: [-4.4, 3.65, 6.4],
      target: [0.05, -0.15, 0.0],
    },
    visualFocus:
      '觀察 3D 場景中從上游流向下游的天然河道、河床鵝卵石與水面流動紋理；受洗者在活水中採雙膝跪姿，透過水面可觀察膝腿的位置。',
    explanation:
      '真耶穌教會依據主耶穌在約但河受洗的榜樣，以及施洗約翰選擇「水多」的天然水域施洗的記載，強調洗禮必須在自然流動的活水（江、河、湖、海等）中進行。流動的活水不僅象徵潔淨罪污的泉源，更預表聖靈與屬靈生命的活水湧流。',
    comparison: {
      label: '教義辨明',
      biblical: '天然流動活水（約但河、海、溪流）',
      contrast: '人造室內洗禮池或靜止死水',
      reason: '主耶穌親自從加利利長途來到約但河受洗，為信徒立下於天然活水中受洗的明確榜樣。',
    },
    verses: [
      {
        ref: '馬太福音 3:13',
        text: '當下，耶穌從加利利來到約但河，見了約翰，要受他的洗。',
        highlights: ['來到約但河', '要受他的洗'],
        note: '主耶穌親自選定流動的約但河作為受洗之處，立下活水洗禮的榜樣。',
      },
      {
        ref: '約翰福音 3:23',
        text: '約翰在靠近撒冷的哀嫩也施洗；因為那裏水多，眾人都去受洗。',
        highlights: ['因為那裏水多'],
        note: '本節直接記載約翰選在水多之處施洗，沒有交代施洗姿勢。',
      },
      {
        ref: '撒迦利亞書 13:1',
        text: '那日，必給大衛家和耶路撒冷的居民開一個泉源，洗除罪惡與污穢。',
        highlights: ['開一個泉源', '洗除罪惡與污穢'],
        note: '舊約預言救恩之日必開起潔淨罪污的「活水泉源」，應驗在主寶血與活水洗禮之中。',
      },
    ],
  },
  {
    id: 'jesus-name',
    teaching: {
      hint: '宣告？',
      detail: '遵照使徒行傳的一貫榜樣，施洗者明確宣告「奉主耶穌的名」施洗，叫罪得赦。',
      accent: '#f59e0b',
      anchor: [0.14, 0.4, -0.07],
      calloutOffset: [70, -50],
      camera: { position: [1.2, 0.75, 1.9], target: [0.12, 0.32, -0.07] },
    },
    stepNumber: 2,
    shortTitle: '奉主耶穌聖名',
    title: '奉主耶穌聖名施洗',
    badge: '唯一救名・使徒實踐',
    subtitle: '施洗者宣告：「奉主耶穌聖名給您施洗」，因耶穌是父、子、聖靈的名。',
    animTime: 2.0,
    underwaterClarity: false,
    showFlowArrows: false,
    showDepthGuide: false,
    hotspotPos: [-0.24, 0.85, -0.34],
    camera: {
      position: [1.65, 1.35, 3.05],
      target: [0.08, 0.25, -0.08],
    },
    visualFocus:
      '觀察施洗者高舉右手、莊嚴宣告「奉主耶穌聖名」的姿態，受洗者低首靜心預備領受赦罪的恩典。',
    explanation:
      '《馬太福音》28:19 記載「奉父、子、聖靈的名（原文單數）」，而使徒們實際遵行大使命時，在五旬節、哥尼流家與以弗所，無一例外皆是「奉耶穌基督的名」施洗。這顯明「耶穌」就是父、子、聖靈的名，也是天下人間唯一可靠著得救的聖名。',
    comparison: {
      label: '教義辨明',
      biblical: '奉主耶穌聖名（使徒行傳一致實踐）',
      contrast: '施洗時只稱「父、子、聖靈」，未奉主耶穌聖名',
      reason: '父、子、聖靈是稱謂而非名字；使徒領悟主話語的真意，全數奉「耶穌基督的名」施洗。',
    },
    verses: [
      {
        ref: '使徒行傳 2:38',
        text: '彼得說：「你們各人要悔改，奉耶穌基督的名受洗，叫你們的罪得赦，就必領受所賜的聖靈；」',
        highlights: ['奉耶穌基督的名受洗', '叫你們的罪得赦'],
        note: '五旬節初代教會首次大佈道，彼得明確指示奉耶穌基督的名受洗以得赦罪。',
      },
      {
        ref: '使徒行傳 4:12',
        text: '除他以外，別無拯救；因為在天下人間，沒有賜下別的名，我們可以靠著得救。',
        highlights: ['沒有賜下別的名', '靠著得救'],
        note: '唯有主耶穌的聖名帶有拯救與赦罪的權柄。',
      },
      {
        ref: '使徒行傳 19:5',
        text: '他們聽見這話，就奉主耶穌的名受洗。',
        highlights: ['奉主耶穌的名受洗'],
        note: '保羅在以弗所為先前只受過約翰洗禮的門徒，重新「奉主耶穌的名」施洗（參徒 10:48）。',
      },
      {
        ref: '馬太福音 28:19',
        text: '所以，你們要去，使萬民作我的門徒，奉父、子、聖靈的名給他們施洗。',
        highlights: ['父、子、聖靈的名'],
        note: '原文「名」為單數（τὸ ὄνομα），對照使徒行傳實踐，即指主耶穌的名。',
      },
    ],
  },
  {
    id: 'face-down',
    teaching: {
      hint: '姿勢？',
      detail: '受洗者跪在活水中、低頭面向下入水，效法主在十字架上低頭順服而死。',
      accent: '#fbbf24',
      anchor: [1.12, -0.38, 0.27],
      calloutOffset: [96, 44],
      camera: { position: [1.95, -0.05, 1.7], target: [1.05, -0.38, 0.26] },
    },
    stepNumber: 3,
    shortTitle: '面向下・低下頭',
    title: '低下頭・面向下入水',
    badge: '與主同死・謙卑認罪',
    subtitle: '受洗者雙膝跪在水中，低頭向前、臉朝水面；此時頭仍在水面上。',
    animTime: 4.0,
    underwaterClarity: true,
    showFlowArrows: false,
    showDepthGuide: false,
    hotspotPos: [1.02, 0.16, 0.18],
    camera: {
      position: [0.42, 0.65, 2.55],
      target: [0.40, -0.15, 0.05],
    },
    visualFocus:
      '從側面清楚觀察受洗者「向前俯身、低下頭、臉朝向水面但尚未入水」的姿態，施洗者雙手溫和扶持其肩背，引導向前浸入活水。',
    explanation:
      '真耶穌教會特別持守「低下頭、面向下」的入水姿勢，而非向後仰倒。這一方面效法耶穌在十字架上「低下頭，將靈魂交付神」的死的形狀，使受洗者在主「死的形狀上與祂聯合」；另一方面也表達罪人如稅吏般不敢舉目望天、謙卑悔改的心志。',
    comparison: {
      label: '姿勢對照',
      biblical: '向前低下頭、面向下入水',
      contrast: '向後仰躺、面朝上入水',
      reason: '對照約 19:30 主「低下頭」斷氣，以及羅 6:5「在祂死的形狀上與祂聯合」，並展現罪人謙卑俯伏之意。',
    },
    verses: [
      {
        ref: '約翰福音 19:30',
        text: '耶穌嘗了那醋，就說：「成了！」便低下頭，將靈魂交付神了。',
        highlights: ['便低下頭'],
        note: '本節記載耶穌在十字架上低頭，不是在描寫水洗姿勢；本會將它與羅 6:5 對讀。',
      },
      {
        ref: '羅馬書 6:5',
        text: '我們若在他死的形狀上與他聯合，也要在他復活的形狀上與他聯合；',
        highlights: ['在他死的形狀上與他聯合'],
        note: '受洗時低下頭面向下，正是具體效法主死的形狀，與基督同死。',
      },
      {
        ref: '路加福音 18:13',
        text: '那稅吏遠遠地站著，連舉目望天也不敢，只捶著胸說：「神啊，開恩可憐我這個罪人！」',
        highlights: ['連舉目望天也不敢', '可憐我這個罪人'],
        note: '面向下入水亦表明罪人在聖潔的神面前謙卑悔罪、不敢仰面的敬畏態度。',
      },
    ],
  },
  {
    id: 'full-immersion',
    teaching: {
      hint: '程度？',
      detail: '整個身體連頭頂與背部都完全沒入水面以下，表明與主同死、同埋葬。',
      accent: '#2dd4bf',
      anchor: [0.74, -0.32, 0.2],
      calloutOffset: [120, -92],
      camera: { position: [1.0, 0.2, 2.5], target: [0.7, -0.36, 0.18] },
    },
    stepNumber: 4,
    shortTitle: '全身入水',
    title: '全身完全浸入活水之中',
    badge: '全身浸禮・同埋葬',
    subtitle: '整個人連頭帶身完全沒入水面之下，毫無露出，預表舊人與主一同埋葬。',
    animTime: 6.0,
    underwaterClarity: true,
    showFlowArrows: false,
    showDepthGuide: true,
    hotspotPos: [1.18, -0.42, 0.22],
    camera: {
      position: [0.58, 0.12, 3.55],
      target: [0.58, -0.56, 0.02],
    },
    visualFocus:
      '已自動開啟「水下透視」與水深參考線：可清楚看見受洗者從頭、肩背到雙膝和腳，全都在水面線（0.0m）以下，達成真正的全身浸入。',
    explanation:
      '新約「洗禮」的希臘原文為 βαπτίζω（baptizō），本義即為「完全浸入、沉沒於水中」。聖經多次記載「同下水裡去」、「從水裡上來」，並闡明洗禮是「與基督一同埋葬」。唯獨全身完全沒入水中，才完整體現舊人埋葬與罪污徹底洗淨的真理。',
    comparison: {
      label: '原文與方式',
      biblical: '全身完全浸入水中（βαπτίζω）',
      contrast: '額頭點水禮或灑水禮',
      reason: '埋葬必將全身掩埋，點水或灑水無法符合希臘原文「浸入」之意與「同埋葬」的屬靈真理。',
    },
    verses: [
      {
        ref: '羅馬書 6:4',
        text: '所以，我們藉著洗禮歸入死，和他一同埋葬，原是叫我們一舉一動有新生的樣式，像基督藉著父的榮耀從死裏復活一樣。',
        highlights: ['藉著洗禮歸入死', '和他一同埋葬'],
        note: '全身浸沒水中象徵舊人已死並與基督一同埋葬，為重生新造的人。',
      },
      {
        ref: '歌羅西書 2:12',
        text: '你們既受洗與他一同埋葬，也就在此與他一同復活，都因信那叫他從死裏復活神的功用。',
        highlights: ['受洗與他一同埋葬', '與他一同復活'],
        note: '強調洗禮是因信神的功用，實際經歷與主同埋葬、同復活的屬靈奧秘。',
      },
      {
        ref: '使徒行傳 8:38-39',
        text: '於是吩咐車站住，腓利和太監二人同下水裏去，腓利就給他施洗。從水裏上來，主的靈把腓利提了去，太監也不再見他了，就歡歡喜喜地走路。',
        highlights: ['同下水裏去', '從水裏上來'],
        note: '施洗者與受洗者「同下水裡去」再「從水裡上來」，明確見證使徒時代實行全身浸禮。',
      },
    ],
  },
  {
    id: 'rise-new-life',
    stepNumber: 5,
    shortTitle: '從水裡上來',
    title: '從水裡上來・與主同復活',
    badge: '重生新造・披戴基督',
    subtitle: '完成浸入後隨即從水裡上來，象徵脫離罪惡、披戴基督，一舉一動有新生的樣式。',
    animTime: 8.15,
    underwaterClarity: false,
    showFlowArrows: false,
    showDepthGuide: false,
    hotspotPos: [0.82, 0.72, -0.15],
    camera: {
      position: [2.65, 1.45, 3.65],
      target: [0.22, 0.42, 0.0],
    },
    visualFocus:
      '觀察受洗者由施洗者扶助，從水裡上來後站直，水面漣漪擴散，上方象徵聖靈見證的白鴿與晨光降臨。',
    explanation:
      '受洗者全身浸入水中後，隨即由水裡上來。正如主耶穌受洗後「隨即從水裡上來，天忽然為祂開了」，信徒從水裡上來，象徵舊我已經過去，在主復活的形狀上與祂聯合，成為神重生的兒女，從此披戴基督、行在光明的新生樣式中。',
    comparison: {
      label: '屬靈果效',
      biblical: '赦罪重生、披戴基督（使徒行傳 22:16）',
      contrast: '僅視為外在入教儀式或形式宣告',
      reason: '真耶穌教會相信合乎聖經的洗禮具有神所應許「洗去罪惡、重生成為神兒女」的真實功效。',
    },
    verses: [
      {
        ref: '馬太福音 3:16',
        text: '耶穌受了洗，隨即從水裏上來。天忽然為他開了，他就看見神的靈彷彿鴿子降下，落在他身上。',
        highlights: ['隨即從水裏上來', '神的靈彷彿鴿子降下'],
        note: '耶穌從水裡上來時天開、聖靈如鴿降下，顯明合神心意的洗禮必蒙神悅納與聖靈印證。',
      },
      {
        ref: '使徒行傳 22:16',
        text: '現在你為甚麼耽延呢？起來，求告他的名受洗，洗去你的罪。',
        highlights: ['求告他的名受洗', '洗去你的罪'],
        note: '亞拿尼亞勉勵保羅立即受洗，直接點明洗禮具有「洗去罪惡」的救恩果效。',
      },
      {
        ref: '加拉太書 3:27',
        text: '你們受洗歸入基督的都是披戴基督了。',
        highlights: ['受洗歸入基督', '披戴基督了'],
        note: '洗禮使信徒歸入基督名下，如同穿上潔白義袍，披戴基督的生命。',
      },
    ],
  },
  {
    id: 'spirit-baptizer',
    teaching: {
      hint: '誰在施洗？',
      detail: '由已受水、靈二浸並蒙教會差派的工人施洗；聖靈在洗禮中運行作見證，使罪得赦。',
      accent: '#eab308',
      anchor: [0.3, 1.0, -0.05],
      calloutOffset: [-110, -20],
      camera: { position: [-0.8, 1.6, 3.2], target: [0.25, 0.7, -0.05] },
    },
    stepNumber: 6,
    shortTitle: '聖靈同在',
    title: '聖靈同在',
    badge: '聖靈運行・作見證',
    subtitle: '由已領受聖靈、受主差遣的施洗者執行，藉聖靈運行使活水成為主寶血赦罪的泉源。',
    animTime: 9.8,
    underwaterClarity: false,
    showFlowArrows: true,
    showDepthGuide: false,
    hotspotPos: [0.36, 1.72, 0.06],
    camera: {
      position: [-3.4, 2.35, 5.1],
      target: [0.1, 0.35, 0.0],
    },
    visualFocus:
      '此視角僅供觀察洗禮場景；畫面中的白鴿與光是象徵，不表示每次洗禮都能用肉眼看見聖靈。',
    explanation:
      '教員本指出，有功效的洗禮必須有聖靈在其中運行、作見證。',
    comparison: {
      label: '施洗者資格',
      biblical: '已受洗、領受聖靈且蒙主差遣者',
      contrast: '未領受聖靈或未蒙差遣者自行施洗',
      reason: '主向門徒吹氣說「你們受聖靈」後，才賜下赦罪的權柄（約 20:21-23），顯明聖靈是施洗權柄的關鍵。',
    },
    verses: [
      {
        ref: '約翰壹書 5:6-8',
        text: '這藉著水和血而來的，就是耶穌基督；不是單用水，乃是用水又用血，並且有聖靈作見證，因為聖靈就是真理。作見證的原來有三：就是聖靈、水，與血，這三樣也都歸於一。',
        highlights: ['聖靈、水，與血', '三樣也都歸於一'],
        note: '這段經文談的是聖靈、水與血的見證。教員本引用此處，說明聖靈在洗禮中運行、作見證。',
      },
      {
        ref: '約翰福音 20:21-23',
        text: '耶穌又對他們說：「願你們平安！父怎樣差遣了我，我也照樣差遣你們。」說了這話，就向他們吹一口氣，說：「你們受聖靈！你們赦免誰的罪，誰的罪就赦免了；你們留下誰的罪，誰的罪就留下了。」',
        highlights: ['我也照樣差遣你們', '你們受聖靈', '赦免誰的罪'],
        note: '施洗者須領受聖靈並奉主差遣，方能奉主耶穌聖名執行赦罪的洗禮。',
      },
    ],
  },
];

// Presentation (teaching) mode: one frozen full-immersion moment that shows all five conditions at once.
export const TEACHING_VIEW = {
  animTime: 6.4,
  camera: { position: [-0.35, 1.45, 5.1], target: [0.2, 0.1, 0.0] },
};

export const TEXTBOOK_URL = 'https://edu.tjc.org.tw/wp-content/edu_doc_box_file/docs/IOgpdCBN792e808153970732a0d0d0aaa4783dc6.pdf';
export const BAPTISM_EFFECTS = [
  ['使罪得赦', '徒 2:38；22:16'],
  ['使人重生', '約 3:5；西 2:12'],
  ['使人稱義', '林前 6:11'],
  ['歸屬基督', '加 3:26–29；弗 2:19'],
];

const textbookOrder = [
  ['spirit-baptizer', '聖靈同在', '聖靈有赦罪權柄（約 20:21–23），在洗禮中見證及運行，使水在靈裡成為耶穌的寶血（約壹 5:6–8；來 9:14），並由主的靈親自施洗（約 1:33；林前 6:11）。本會由已受水、靈二浸並蒙教會差派的工人施洗。'],
  ['jesus-name', '奉主耶穌聖名'],
  ['living-water', '在活水中', '本會按耶穌在約但河受洗的榜樣，在天然流動的水中施洗。教員本以活水說明神是生命的源頭（耶 17:13），也對照舊約潔淨禮與除罪泉源的預言（利 14:5–6；亞 13:1）。'],
  ['face-down', '低頭面向下'],
  ['full-immersion', '全身入水'],
];
export const BAPTISM_STEPS = [
  ...textbookOrder.map(([id, shortTitle, explanation], i) => {
    const step = sceneSteps.find((entry) => entry.id === id);
    return { ...step, shortTitle, stepNumber: i + 1, ...(explanation ? { explanation } : {}) };
  }),
  { ...sceneSteps.find((entry) => entry.id === 'rise-new-life'), stepNumber: null, supplemental: true },
];
