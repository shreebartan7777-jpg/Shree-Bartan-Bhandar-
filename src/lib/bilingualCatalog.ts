import type {Product} from '../types/database';

type Lang = 'hi' | 'en';

interface PhraseRule {
  pattern: RegExp;
  hi: string;
  en: string;
}

/**
 * Multi-word utensil, pooja, cookware & finish phrases (ordered longest/most-specific first).
 * Handles common Main-App English/Hinglish typos like "indection", "multy", "itching".
 */
const PHRASE_RULES: PhraseRule[] = [
  {
    pattern: /\b(?:pital|brass)\s+(?:ke|ka|ki)?\s*(?:pooja|puja)\s+(?:ke\s+)?(?:bartan|items?|utensils?)\b|पीतल\s+(?:के\s+)?पूजा\s+(?:के\s+)?बर्तन/gi,
    hi: 'पीतल के पूजा बर्तन',
    en: 'Brass Pooja Utensils',
  },
  {
    pattern: /\b(?:tamba|tambe|copper)\s+(?:ke|ka|ki)?\s*(?:pooja|puja)\s+(?:ke\s+)?(?:bartan|items?|utensils?)\b|तांबे?\s+(?:के\s+)?पूजा\s+(?:के\s+)?बर्तन/gi,
    hi: 'तांबे के पूजा बर्तन',
    en: 'Copper Pooja Utensils',
  },
  {
    pattern: /\b(?:pooja|puja)\s+(?:ke\s+)?(?:bartan|items?|utensils?)\b|पूजा\s+(?:के\s+)?बर्तन/gi,
    hi: 'पूजा के बर्तन',
    en: 'Pooja Utensils',
  },
  {
    pattern: /\b(?:itching|etching|engraved|nakkashi(?:dar)?)\s+(?:pooja|puja)\s+thali\b|(?:नक्काशीदार|इचिंग|इटचिंग)\s+पूजा\s+थाली/gi,
    hi: 'नक्काशीदार पूजा थाली',
    en: 'Etching Pooja Thali',
  },
  {
    pattern: /\b(?:itching|etching|engraved|nakkashi(?:dar)?)\s+thali\b|(?:नक्काशीदार|इचिंग|इटचिंग)\s+थाली/gi,
    hi: 'नक्काशीदार थाली',
    en: 'Etching Thali',
  },
  {
    pattern: /\b(?:pooja|puja)\s+thali\b|पूजा\s+(?:की\s+)?थाली/gi,
    hi: 'पूजा थाली',
    en: 'Pooja Thali',
  },
  {
    pattern: /\b(?:aarti|arti)\s+thali\b|आरती\s+(?:की\s+)?थाली/gi,
    hi: 'आरती थाली',
    en: 'Aarti Thali',
  },
  {
    pattern: /\bstainless\s+steel\b|स्टेनलेस\s+स्टील/gi,
    hi: 'स्टेनलेस स्टील',
    en: 'Stainless Steel',
  },
  {
    pattern: /\bhard\s+anodis?zed\b|हार्ड\s+एनोडाइज्ड/gi,
    hi: 'हार्ड एनोडाइज्ड',
    en: 'Hard Anodized',
  },
  {
    pattern: /\bnon[-\s]?stick\b|नॉन[-\s]?स्टिक/gi,
    hi: 'नॉन-स्टिक',
    en: 'Non-Stick',
  },
  {
    pattern: /\btri[-\s]?ply\b|ट्राई[-\s]?प्लाई/gi,
    hi: 'ट्राई-प्लाई',
    en: 'Tri-Ply',
  },
  {
    pattern: /\bcast\s+iron\b|कास्ट\s+आयरन/gi,
    hi: 'कास्ट आयरन',
    en: 'Cast Iron',
  },
  {
    pattern: /\b(?:multy|multi(?:purpose)?)\s+(?:kadhai|kadai|karahi)\b|मल्टी\s+(?:कड़ाही|कढ़ाई)/gi,
    hi: 'मल्टी कड़ाही',
    en: 'Multi Kadhai',
  },
  {
    pattern: /\b(?:induction|indection)\s+base\b|इंडक्शन\s+बेस/gi,
    hi: 'इंडक्शन बेस',
    en: 'Induction Base',
  },
  {
    pattern: /\b(?:induction|indection)\s+(?:tawa|tava)\b|इंडक्शन\s+तवा/gi,
    hi: 'इंडक्शन तवा',
    en: 'Induction Tawa',
  },
  {
    pattern: /\b(?:induction|indection)\s+(?:kadhai|kadai|karahi)\b|इंडक्शन\s+(?:कड़ाही|कढ़ाई)/gi,
    hi: 'इंडक्शन कड़ाही',
    en: 'Induction Kadhai',
  },
  {
    pattern: /\b(?:induction|indection)\s+(?:cooker|pressure\s+cooker)\b|इंडक्शन\s+(?:प्रेशर\s+)?कुकर/gi,
    hi: 'इंडक्शन कुकर',
    en: 'Induction Cooker',
  },
  {
    pattern: /\bpressure\s+cooker\b|प्रेशर\s+कुकर/gi,
    hi: 'प्रेशर कुकर',
    en: 'Pressure Cooker',
  },
  {
    pattern: /\bgas\s+(?:regulator|reguletor|regulater)s?\b|गैस\s+रेगुलेटर/gi,
    hi: 'गैस रेगुलेटर',
    en: 'Gas Regulator',
  },
  {
    pattern: /\b(?:bharat|bharath)\s+gas\b|भारत\s+गैस/gi,
    hi: 'भारत गैस',
    en: 'Bharat Gas',
  },
  {
    pattern: /\b(?:indane|inden)\s+gas\b|इंडेन\s+गैस/gi,
    hi: 'इंडेन गैस',
    en: 'Indane Gas',
  },
  {
    pattern: /\bindian\s+gas\b|इंडियन\s+गैस/gi,
    hi: 'इंडियन गैस',
    en: 'Indian Gas',
  },
  {
    pattern: /\bhp\s+gas\b|(?:एचपी|HP)\s+गैस/gi,
    hi: 'HP गैस',
    en: 'HP Gas',
  },
  {
    pattern: /\bgas\s+(?:stove|chulha)\b|गैस\s+चूल्हा/gi,
    hi: 'गैस चूल्हा',
    en: 'Gas Stove',
  },
  {
    pattern: /\bgas\s+(?:pipe|hose|tube)\b|गैस\s+पाइप/gi,
    hi: 'गैस पाइप',
    en: 'Gas Pipe',
  },
  {
    pattern: /\bsuraksha\s+(?:pipe|hose)\b|सुरक्षा\s+पाइप/gi,
    hi: 'सुरक्षा पाइप',
    en: 'Suraksha Pipe',
  },
  {
    pattern: /\bgas\s+lighter\b|गैस\s+लाइटर/gi,
    hi: 'गैस लाइटर',
    en: 'Gas Lighter',
  },
  {
    pattern: /\bglass\s+top\b|ग्लास\s+टॉप/gi,
    hi: 'ग्लास टॉप',
    en: 'Glass Top',
  },
  {
    pattern: /\bbrass\s+burner\b|पीतल\s+बर्नर/gi,
    hi: 'पीतल बर्नर',
    en: 'Brass Burner',
  },
  {
    pattern: /\bauto\s+ignition\b|ऑटो\s+इग्निशन/gi,
    hi: 'ऑटो इग्निशन',
    en: 'Auto Ignition',
  },
  {
    pattern: /\bsafety\s+valve\b|सेफ्टी\s+वाल्व/gi,
    hi: 'सेफ्टी वाल्व',
    en: 'Safety Valve',
  },
  {
    pattern: /\bcylinder\s+trolley\b|सिलेंडर\s+ट्रॉली/gi,
    hi: 'सिलेंडर ट्रॉली',
    en: 'Cylinder Trolley',
  },
  {
    pattern: /\belectric\s+kettle\b|इलेक्ट्रिक\s+केतली/gi,
    hi: 'इलेक्ट्रिक केतली',
    en: 'Electric Kettle',
  },
  {
    pattern: /\bhand\s+blender\b|हैंड\s+ब्लेंडर/gi,
    hi: 'हैंड ब्लेंडर',
    en: 'Hand Blender',
  },
  {
    pattern: /\brice\s+cooker\b|राइस\s+कुकर/gi,
    hi: 'राइस कुकर',
    en: 'Rice Cooker',
  },
  {
    pattern: /\bsandwich\s+maker\b|सैंडविच\s+मेकर/gi,
    hi: 'सैंडविच मेकर',
    en: 'Sandwich Maker',
  },
  {
    pattern: /\bwater\s+(?:filter|purifier)\b|वॉटर\s+(?:फिल्टर|प्यूरीफायर)/gi,
    hi: 'वॉटर फिल्टर',
    en: 'Water Filter',
  },
  {
    pattern: /\bsteam\s+iron\b|स्टीम\s+आयरन/gi,
    hi: 'स्टीम आयरन',
    en: 'Steam Iron',
  },
  {
    pattern: /\bdry\s+iron\b|ड्राई\s+आयरन/gi,
    hi: 'ड्राई आयरन',
    en: 'Dry Iron',
  },
  {
    pattern: /\bimmersion\s+rod\b|इमर्शन\s+रॉड/gi,
    hi: 'इमर्शन रॉड',
    en: 'Immersion Rod',
  },
  {
    pattern: /\bheavy\s+duty\b|हैवी\s+ड्यूटी/gi,
    hi: 'हैवी ड्यूटी',
    en: 'Heavy Duty',
  },
  {
    pattern: /\bfood\s+grade\b|फूड\s+ग्रेड/gi,
    hi: 'फूड ग्रेड',
    en: 'Food Grade',
  },
  {
    pattern: /\bpuri\s+press\b|पूरी\s+प्रेस/gi,
    hi: 'पूरी प्रेस',
    en: 'Puri Press',
  },
  {
    pattern: /\broti\s+maker\b|रोटी\s+मेकर/gi,
    hi: 'रोटी मेकर',
    en: 'Roti Maker',
  },
  {
    pattern: /\bsev\s+sancha\b|सेव\s+सांचा/gi,
    hi: 'सेव सांचा',
    en: 'Sev Sancha',
  },
  {
    pattern: /\bpapad\s+jali\b|पापड़\s+जाली/gi,
    hi: 'पापड़ जाली',
    en: 'Papad Jali',
  },
  {
    pattern: /\bghee\s+(?:pot|dani)\b|घी\s+दानी/gi,
    hi: 'घी दानी',
    en: 'Ghee Pot',
  },
  {
    pattern: /\bmilk\s+(?:boiler|pot)\b|मिल्क\s+बॉयलर/gi,
    hi: 'मिल्क बॉयलर',
    en: 'Milk Boiler',
  },
  {
    pattern: /\bquarter\s+plate\b|क्वार्टर\s+प्लेट/gi,
    hi: 'क्वार्टर प्लेट',
    en: 'Quarter Plate',
  },
  {
    pattern: /\bdinner\s+plate\b|डिनर\s+प्लेट/gi,
    hi: 'डिनर प्लेट',
    en: 'Dinner Plate',
  },
  {
    pattern: /\bdinner\s+set\b|डिनर\s+सेट/gi,
    hi: 'डिनर सेट',
    en: 'Dinner Set',
  },
  {
    pattern: /\blemon\s+set\b|लेमन\s+सेट/gi,
    hi: 'लेमन सेट',
    en: 'Lemon Set',
  },
  {
    pattern: /\bpudding\s+set\b|पुडिंग\s+सेट/gi,
    hi: 'पुडिंग सेट',
    en: 'Pudding Set',
  },
  {
    pattern: /\bhalwa\s+set\b|हलवा\s+सेट/gi,
    hi: 'हलवा सेट',
    en: 'Halwa Set',
  },
  {
    pattern: /\bice\s*cream\s+set\b|आइस\s*क्रीम\s+सेट/gi,
    hi: 'आइसक्रीम सेट',
    en: 'Ice Cream Set',
  },
  {
    pattern: /\b(?:tea|cup)\s+set\b|(?:टी|कप)\s+सेट/gi,
    hi: 'टी सेट',
    en: 'Tea Set',
  },
  {
    pattern: /\bgift\s+set\b|गिफ्ट\s+सेट/gi,
    hi: 'गिफ्ट सेट',
    en: 'Gift Set',
  },
  {
    pattern: /\b(?:wedding|shadi)\s+(?:set|bartan|gift)\b|शादी\s+(?:के\s+)?(?:बर्तन|गिफ्ट|सेट)/gi,
    hi: 'शादी गिफ्ट सेट',
    en: 'Wedding Gift Set',
  },
  {
    pattern: /\bdonga\s+set\b|डोंगा\s+सेट/gi,
    hi: 'डोंगा सेट',
    en: 'Donga Set',
  },
  {
    pattern: /\bserving\s+bowl\b|सर्विंग\s+बाउल/gi,
    hi: 'सर्विंग बाउल',
    en: 'Serving Bowl',
  },
  {
    pattern: /\bserving\s+spoon\b|परोसने\s+की\s+चम्मच/gi,
    hi: 'सर्विंग चम्मच',
    en: 'Serving Spoon',
  },
  {
    pattern: /\b(?:tiffin|lunch)\s+box\b|(?:टिफिन|लंच)\s+बॉक्स/gi,
    hi: 'टिफिन बॉक्स',
    en: 'Tiffin Box',
  },
  {
    pattern: /\bwater\s+bottle\b|पानी\s+की\s+बोतल|वॉटर\s+बोतल/gi,
    hi: 'पानी की बोतल',
    en: 'Water Bottle',
  },
  {
    pattern: /\bwater\s+jug\b|पानी\s+का\s+जग|वॉटर\s+जग/gi,
    hi: 'पानी का जग',
    en: 'Water Jug',
  },
  {
    pattern: /\bwater\s+camper\b|वॉटर\s+कैंपर/gi,
    hi: 'वॉटर कैंपर',
    en: 'Water Camper',
  },
  {
    pattern: /\b(?:thermos|thermas|vacuum)\s+flask\b|थर्मस\s+फ्लास्क/gi,
    hi: 'थर्मस फ्लास्क',
    en: 'Thermos Flask',
  },
  {
    pattern: /\b(?:hot\s*pot\s+casserole|hot\s*pot)\b|हॉट\s*पॉट(?:\s+कैसरोल)?/gi,
    hi: 'हॉटपॉट कैसरोल',
    en: 'Hotpot Casserole',
  },
  {
    pattern: /\bfry(?:ing)?\s+pan\b|फ्राई\s*पैन/gi,
    hi: 'फ्राई पैन',
    en: 'Fry Pan',
  },
  {
    pattern: /\btadka\s+pan\b|तड़का\s+पैन/gi,
    hi: 'तड़का पैन',
    en: 'Tadka Pan',
  },
  {
    pattern: /\b(?:sauce|chai|tea)\s+pan\b|(?:सॉस|चाय)\s+पैन/gi,
    hi: 'चाय पैन',
    en: 'Sauce Pan',
  },
  {
    pattern: /\broti\s+(?:tawa|tava)\b|रोटी\s+(?:का\s+)?तवा/gi,
    hi: 'रोटी तवा',
    en: 'Roti Tawa',
  },
  {
    pattern: /\bdosa\s+(?:tawa|tava)\b|दोसा\s+तवा/gi,
    hi: 'दोसा तवा',
    en: 'Dosa Tawa',
  },
  {
    pattern: /\bidli\s+(?:maker|stand|cooker)\b|इडली\s+(?:मेकर|स्टैंड|कुकर)/gi,
    hi: 'इडली मेकर',
    en: 'Idli Maker',
  },
  {
    pattern: /\bdhokla\s+(?:maker|stand)\b|ढोकला\s+(?:मेकर|स्टैंड)/gi,
    hi: 'ढोकला मेकर',
    en: 'Dhokla Maker',
  },
  {
    pattern: /\b(?:appam\s+patra|appe\s+(?:pan|maker))\b|अप्पम\s+पात्र|अप्पे\s+पैन/gi,
    hi: 'अप्पम पात्र',
    en: 'Appam Patra',
  },
  {
    pattern: /\bmixer\s+grinder\b|मिक्सर\s+ग्राइंडर/gi,
    hi: 'मिक्सर ग्राइंडर',
    en: 'Mixer Grinder',
  },
  {
    pattern: /\b(?:masala\s+(?:box|dabba|dani))\b|मसाला\s+(?:दानी|डब्बा|बॉक्स)/gi,
    hi: 'मसाला दानी',
    en: 'Masala Box',
  },
  {
    pattern: /\bdry\s*fruit\s+box\b|ड्राई\s*फ्रूट\s+बॉक्स/gi,
    hi: 'ड्राई फ्रूट बॉक्स',
    en: 'Dry Fruit Box',
  },
  {
    pattern: /\b(?:roti|chapati)\s+box\b|(?:रोटी|चपाती)\s+बॉक्स/gi,
    hi: 'रोटी बॉक्स',
    en: 'Chapati Box',
  },
  {
    pattern: /\b(?:oil\s+(?:dispenser|can)|tel\s+dani)\b|तेल\s+दानी|ऑयल\s+डिस्पेंसर/gi,
    hi: 'तेल दानी',
    en: 'Oil Dispenser',
  },
  {
    pattern: /\b(?:storage|anaj|atta|flour)\s+(?:drum|tanki)\b|अनाज\s+(?:टंकी|ड्रम)/gi,
    hi: 'अनाज ड्रम / टंकी',
    en: 'Storage Drum',
  },
  {
    pattern: /\b(?:kitchen|dish|plate|bartan)\s+(?:stand|rack)\b|बर्तन\s+(?:स्टैंड|रैक)/gi,
    hi: 'बर्तन स्टैंड',
    en: 'Utensil Stand',
  },
  {
    pattern: /\bakhand\s+jyot\b|अखंड\s+ज्योत/gi,
    hi: 'अखंड ज्योत',
    en: 'Akhand Jyot',
  },
  {
    pattern: /\bagarbatti\s+stand\b|अगरबत्ती\s+स्टैंड/gi,
    hi: 'अगरबत्ती स्टैंड',
    en: 'Agarbatti Stand',
  },
  {
    pattern: /\bdhoop\s+dani\b|धूप\s+दानी/gi,
    hi: 'धूप दानी',
    en: 'Dhoop Dani',
  },
  {
    pattern: /\bother\s+utensils\b|अन्य\s+बर्तन/gi,
    hi: 'अन्य बर्तन',
    en: 'Other Utensils',
  },
  {
    pattern: /\butensils?\s+collection\b|बर्तन\s+संग्रह/gi,
    hi: 'बर्तन संग्रह',
    en: 'Utensils Collection',
  },
  {
    pattern: /\bheavy\s+gauge\b|हैवी\s+गेज/gi,
    hi: 'हैवी गेज',
    en: 'Heavy Gauge',
  },
  {
    pattern: /\bmirror\s+finish\b|मिरर\s+फिनिश/gi,
    hi: 'मिरर फिनिश',
    en: 'Mirror Finish',
  },
  {
    pattern: /\b(?:premium|high\s+quality)\s+metal\b|उच्च\s+गुणवत्ता\s+धातु/gi,
    hi: 'उच्च गुणवत्ता धातु',
    en: 'Premium Metal',
  },
];

/**
 * Single-word English/Hinglish -> Hindi dictionary (lowercased keys)
 */
const EN_TO_HI_WORD: Record<string, string> = {
  // Metals & Materials
  steel: 'स्टील',
  stainless: 'स्टेनलेस',
  brass: 'पीतल',
  pital: 'पीतल',
  copper: 'तांबा',
  tamba: 'तांबा',
  tambe: 'तांबे',
  bronze: 'कांसा',
  kansa: 'कांसा',
  kasa: 'कांसा',
  aluminium: 'एल्युमिनियम',
  aluminum: 'एल्युमिनियम',
  hindalium: 'हिंडालियम',
  iron: 'लोहा',
  loha: 'लोहा',
  lohe: 'लोहे',
  ceramic: 'सिरेमिक',
  melamine: 'मेलामाइन',
  glassware: 'कांच',
  kanch: 'कांच',
  plastic: 'प्लास्टिक',
  silicone: 'सिलिकॉन',
  wooden: 'लकड़ी',
  wood: 'लकड़ी',
  lakdi: 'लकड़ी',
  metal: 'धातु',

  // Utensils & Categories
  bartan: 'बर्तन',
  utensil: 'बर्तन',
  utensils: 'बर्तन',
  cookware: 'कुकवेयर',
  serveware: 'सर्ववेयर',
  kitchenware: 'किचनवेयर',
  crockery: 'क्रॉकरी',
  cutlery: 'कटलरी',
  tableware: 'टेबलवेयर',
  drinkware: 'ड्रिंकवेयर',
  appliances: 'उपकरण',
  kadhai: 'कड़ाही',
  kadai: 'कड़ाही',
  karahi: 'कड़ाही',
  cooker: 'कुकर',
  pressure: 'प्रेशर',
  patila: 'पतीला',
  patile: 'पतीले',
  ganji: 'गंजी',
  bhagona: 'भगोना',
  tope: 'पतीला',
  handi: 'हांडी',
  tawa: 'तवा',
  tava: 'तवा',
  roti: 'रोटी',
  dosa: 'दोसा',
  pan: 'पैन',
  fry: 'फ्राई',
  tadka: 'तड़का',
  sauce: 'सॉस',
  thali: 'थाली',
  thal: 'थाल',
  plate: 'प्लेट',
  plates: 'प्लेटें',
  quarter: 'क्वार्टर',
  katori: 'कटोरी',
  bowl: 'बाउल',
  bowls: 'बाउल',
  donga: 'डोंगा',
  casserole: 'कैसरोल',
  hotpot: 'हॉटपॉट',
  parat: 'परात',
  tasla: 'तसला',
  chalni: 'छलनी',
  chhalni: 'छलनी',
  channi: 'छन्नी',
  strainer: 'छलनी',
  glass: 'गिलास',
  gilas: 'गिलास',
  tumbler: 'गिलास',
  mug: 'मग',
  cup: 'कप',
  jug: 'जग',
  bottle: 'बोतल',
  flask: 'फ्लास्क',
  thermos: 'थर्मस',
  thermas: 'थर्मस',
  kettle: 'केतली',
  ketli: 'केतली',
  tea: 'चाय',
  chai: 'चाय',
  coffee: 'कॉफी',
  milk: 'दूध',
  dudh: 'दूध',
  doodh: 'दूध',
  water: 'पानी',
  pani: 'पानी',
  spoon: 'चम्मच',
  spoons: 'चम्मच',
  chamach: 'चम्मच',
  chammach: 'चम्मच',
  fork: 'कांटा',
  ladle: 'कलछी',
  kalchi: 'कलछी',
  jhari: 'झारा',
  jhara: 'झारा',
  palta: 'पलटा',
  spatula: 'स्पैचुला',
  chimta: 'चिमटा',
  pakad: 'पकड़',
  sansi: 'संसी',
  belan: 'बेलन',
  chakla: 'चकला',
  khalbatta: 'खलबट्टा',
  grater: 'कद्दूकस',
  kaddukas: 'कद्दूकस',
  knife: 'चाकू',
  chaku: 'चाकू',
  peeler: 'छीलनी',
  dabba: 'डब्बा',
  dibba: 'डिब्बा',
  container: 'कंटेनर',
  containers: 'कंटेनर',
  tiffin: 'टिफिन',
  lunch: 'लंच',
  box: 'बॉक्स',
  drum: 'ड्रम',
  tanki: 'टंकी',
  balti: 'बाल्टी',
  bucket: 'बाल्टी',
  tub: 'टब',
  tray: 'ट्रे',
  basket: 'टोकरी',
  tokri: 'टोकरी',
  stand: 'स्टैंड',
  rack: 'रैक',
  stove: 'चूल्हा',
  chulha: 'चूल्हा',
  gas: 'गैस',
  burner: 'बर्नर',
  induction: 'इंडक्शन',
  indection: 'इंडक्शन',
  mixer: 'मिक्सर',
  grinder: 'ग्राइंडर',
  juicer: 'जूसर',
  toaster: 'टोस्टर',
  electric: 'इलेक्ट्रिक',
  automatic: 'ऑटोमैटिक',

  // Pooja & Festival items
  pooja: 'पूजा',
  puja: 'पूजा',
  aarti: 'आरती',
  arti: 'आरती',
  diya: 'दीया',
  deepak: 'दीपक',
  jyot: 'ज्योत',
  ghanti: 'घंटी',
  ghanta: 'घंटा',
  bell: 'घंटी',
  kalash: 'कलश',
  lota: 'लोटा',
  panchpatra: 'पंचपात्र',
  achmani: 'आचमनी',
  shankh: 'शंख',
  singhasan: 'सिंहासन',
  sinhasan: 'सिंहासन',
  murti: 'मूर्ति',
  idol: 'मूर्ति',
  camphor: 'कपूर',
  kapoor: 'कपूर',

  // Finishes, Sizes, Descriptors & Connectors
  itching: 'नक्काशीदार',
  etching: 'नक्काशीदार',
  engraved: 'नक्काशीदार',
  nakkashi: 'नक्काशीदार',
  multy: 'मल्टी',
  multi: 'मल्टी',
  multipurpose: 'मल्टीपर्पस',
  set: 'सेट',
  combo: 'कॉम्बो',
  gift: 'गिफ्ट',
  wedding: 'शादी',
  shadi: 'शादी',
  dinner: 'डिनर',
  halwa: 'हलवा',
  lemon: 'लेमन',
  kitchen: 'किचन',
  home: 'घरेलू',
  hotel: 'होटल',
  catering: 'केटरिंग',
  commercial: 'कमर्शियल',
  new: 'नया',
  special: 'स्पेशल',
  premium: 'प्रीमियम',
  deluxe: 'डीलक्स',
  royal: 'रॉयल',
  super: 'सुपर',
  classic: 'क्लासिक',
  diamond: 'डायमंड',
  platinum: 'प्लैटिनम',
  supreme: 'सुप्रीम',
  heavy: 'भारी',
  light: 'हल्का',
  mini: 'मिनी',
  small: 'छोटा',
  chota: 'छोटा',
  medium: 'मध्यम',
  big: 'बड़ा',
  large: 'बड़ा',
  bada: 'बड़ा',
  jumbo: 'जंबो',
  extra: 'एक्स्ट्रा',
  double: 'डबल',
  single: 'सिंगल',
  triple: 'ट्रिपल',
  round: 'गोल',
  square: 'चौकोर',
  oval: 'अंडाकार',
  designer: 'डिजाइनर',
  printed: 'प्रिंटेड',
  plain: 'प्लेन',
  hammered: 'हैमर्ड',
  laser: 'लेज़र',
  mirror: 'मिरर',
  matte: 'मैट',
  color: 'रंगीन',
  colour: 'रंगीन',
  golden: 'गोल्डन',
  silver: 'सिल्वर',
  finish: 'फिनिश',
  base: 'बेस',
  lid: 'ढक्कन',
  dhakkan: 'ढक्कन',
  handle: 'हैंडल',
  quality: 'क्वालिटी',
  original: 'ओरिजिनल',
  piece: 'पीस',
  pieces: 'पीस',
  pcs: 'पीस',
  pc: 'पीस',
  ltr: 'लीटर',
  liter: 'लीटर',
  litre: 'लीटर',
  liters: 'लीटर',
  litres: 'लीटर',
  ml: 'मिली',
  kg: 'किलो',
  gm: 'ग्राम',
  no: 'नं.',
  number: 'नंबर',
  ke: 'के',
  ka: 'का',
  ki: 'की',
  aur: 'और',
  and: 'और',
  with: 'के साथ',
  for: 'के लिए',
  other: 'अन्य',
  all: 'सभी',

  // Gas, Stove & Cooker Spare Parts / Accessories
  regulator: 'रेगुलेटर',
  reguletor: 'रेगुलेटर',
  regulater: 'रेगुलेटर',
  reguletar: 'रेगुलेटर',
  ragulator: 'रेगुलेटर',
  indian: 'इंडियन',
  india: 'इंडिया',
  indain: 'इंडियन',
  indiyan: 'इंडियन',
  indean: 'इंडियन',
  indane: 'इंडेन',
  inden: 'इंडेन',
  bharat: 'भारत',
  bharath: 'भारत',
  bhaarat: 'भारत',
  suraksha: 'सुरक्षा',
  pipe: 'पाइप',
  hose: 'पाइप',
  tube: 'ट्यूब',
  rubber: 'रबर',
  lighter: 'लाइटर',
  spark: 'स्पार्क',
  ignition: 'इग्निशन',
  igniter: 'इग्नाइटर',
  auto: 'ऑटो',
  manual: 'मैनुअल',
  knob: 'नॉब',
  switch: 'स्विच',
  button: 'बटन',
  valve: 'वाल्व',
  cock: 'कॉक',
  nozzle: 'नोजल',
  jet: 'जेट',
  ring: 'रिंग',
  flame: 'फ्लेम',
  top: 'टॉप',
  toughened: 'टफन्ड',
  tempered: 'टेम्पर्ड',
  body: 'बॉडी',
  frame: 'फ्रेम',
  support: 'सपोर्ट',
  cylinder: 'सिलेंडर',
  trolley: 'ट्रॉली',
  whistle: 'सीटी',
  weight: 'वेट',
  gasket: 'गैस्केट',
  washer: 'वाशर',
  safety: 'सेफ्टी',
  spare: 'स्पेयर',
  part: 'पार्ट',
  parts: 'पार्ट्स',
  cover: 'कवर',
  cap: 'कैप',
  inner: 'इनर',
  outer: 'आउटर',

  // Extra Kitchen Appliances, Tools, Colors & Attributes
  infrared: 'इन्फ्रारेड',
  cooktop: 'कुकटॉप',
  heater: 'हीटर',
  immersion: 'इमर्शन',
  rod: 'रॉड',
  geyser: 'गीज़र',
  blender: 'ब्लेंडर',
  chopper: 'चॉपर',
  cutter: 'कटर',
  slicer: 'स्लाइसर',
  opener: 'ओपनर',
  masher: 'मैशर',
  whisk: 'व्हिस्क',
  beater: 'बीटर',
  mixi: 'मिक्सी',
  mixy: 'मिक्सी',
  sandwich: 'सैंडविच',
  maker: 'मेकर',
  grill: 'ग्रिल',
  oven: 'ओवन',
  fryer: 'फ्रायर',
  steamer: 'स्टीमर',
  boiler: 'बॉयलर',
  filter: 'फिल्टर',
  purifier: 'प्यूरीफायर',
  dispenser: 'डिस्पेंसर',
  insulated: 'इंसुलेटेड',
  thermosteel: 'थर्मोस्टील',
  vacuum: 'वैक्यूम',
  sipper: 'सिपर',
  fridge: 'फ्रिज',
  sports: 'स्पोर्ट्स',
  school: 'स्कूल',
  office: 'ऑफिस',
  executive: 'एग्जीक्यूटिव',
  smart: 'स्मार्ट',
  pro: 'प्रो',
  plus: 'प्लस',
  max: 'मैक्स',
  ultra: 'अल्ट्रा',
  prime: 'प्राइम',
  elite: 'एलीट',
  gold: 'गोल्ड',
  rose: 'रोज़',
  black: 'ब्लैक',
  red: 'रेड',
  blue: 'ब्लू',
  green: 'ग्रीन',
  yellow: 'येलो',
  white: 'व्हाइट',
  pink: 'पिंक',
  purple: 'पर्पल',
  orange: 'ऑरेंज',
  brown: 'ब्राउन',
  grey: 'ग्रे',
  gray: 'ग्रे',
  maroon: 'मैरून',
  floral: 'फ्लोरल',
  marble: 'मार्बल',
  granite: 'ग्रेनाइट',
  coating: 'कोटिंग',
  coated: 'कोटेड',
  anodized: 'एनोडाइज्ड',
  satin: 'सैटिन',
  polished: 'पॉलिश्ड',
  polish: 'पॉलिश',
  embossed: 'एम्बॉस्ड',
  etched: 'नक्काशीदार',
  carving: 'कार्विंग',
  fancy: 'फैंसी',
  modern: 'मॉडर्न',
  traditional: 'पारंपरिक',
  regular: 'रेगुलर',
  standard: 'स्टैंडर्ड',
  compact: 'कॉम्पैक्ट',
  portable: 'पोर्टेबल',
  foldable: 'फोल्डेबल',
  airtight: 'एयरटाइट',
  leakproof: 'लीकप्रूफ',
  unbreakable: 'अनब्रेकेबल',
  virgin: 'वर्जिन',
  food: 'फूड',
  grade: 'ग्रेड',
  pure: 'शुद्ध',
  export: 'एक्सपोर्ट',
  genuine: 'जेनुइन',
  high: 'हाई',
  low: 'लो',
  deep: 'डीप',
  flat: 'फ्लैट',
  concave: 'कॉनकेव',
  convex: 'कॉनवेक्स',
  curved: 'कर्व्ड',
  straight: 'स्ट्रेट',
  wide: 'वाइड',
  tall: 'टॉल',
  long: 'लॉन्ग',
  short: 'शॉर्ट',
  full: 'फुल',
  half: 'हाफ',
  pack: 'पैक',
  pair: 'जोड़ी',
  dozen: 'दर्जन',
  jar: 'जार',
  canister: 'कैनिस्टर',
  matka: 'मटका',
  degchi: 'देगची',
  puri: 'पूरी',
  press: 'प्रेस',
  sev: 'सेव',
  sancha: 'सांचा',
  mold: 'मोल्ड',
  mould: 'मोल्ड',
  cake: 'केक',
  baking: 'बेकिंग',
  pizza: 'पिज्जा',
  pasta: 'पास्ता',
  noodle: 'नूडल',
  soup: 'सूप',
  salad: 'सलाद',
  fruit: 'फ्रूट',
  vegetable: 'सब्जी',
  spice: 'मसाला',
  masala: 'मसाला',
  oil: 'तेल',
  ghee: 'घी',
  pot: 'पॉट',
  sugar: 'शुगर',
  salt: 'नमक',
  pepper: 'पेपर',
  pickle: 'अचार',
  curd: 'दही',
  butter: 'बटर',
  paneer: 'पनीर',
  roaster: 'रोस्टर',
  papad: 'पापड़',
  jali: 'जाली',
  net: 'नेट',
  mesh: 'मेश',
  colander: 'कोलेंडर',
  drainer: 'ड्रेनर',
  dustbin: 'डस्टबिन',
  mop: 'मॉप',
  wiper: 'वाइपर',
  brush: 'ब्रश',
  scrubber: 'स्क्रबर',
  cleaner: 'क्लीनर',
  holder: 'होल्डर',
  hanger: 'हैंगर',
  hook: 'हुक',
  organizer: 'ऑर्गनाइजर',
  stool: 'स्टूल',
  mat: 'मैट',
  coaster: 'कोस्टर',
  napkin: 'नैपकिन',
  tissue: 'टिश्यू',
  dining: 'डाइनिंग',
  serving: 'सर्विंग',
  storage: 'स्टोरेज',
  cooking: 'कुकिंग',
  mandir: 'मंदिर',
  diwali: 'दिवाली',
  navratri: 'नवरात्रि',
  silicon: 'सिलिकॉन',
  bamboo: 'बैम्बू',
  sheesham: 'शीशम',
  teak: 'सागौन',
  duty: 'ड्यूटी',
  gauge: 'गेज',
  svachh: 'स्वच्छ',

  // Common Main-App Spelling Variants
  alluminium: 'एल्युमिनियम',
  almunium: 'एल्युमिनियम',
  stenless: 'स्टेनलेस',
  stainles: 'स्टेनलेस',
  presure: 'प्रेशर',
  preser: 'प्रेशर',
  coker: 'कुकर',
  stov: 'चूल्हा',
  litr: 'लीटर',
  leter: 'लीटर',
  bottel: 'बोतल',
  botle: 'बोतल',
  tifen: 'टिफिन',
  tifin: 'टिफिन',
  casserol: 'कैसरोल',
  casrol: 'कैसरोल',
  camper: 'कैंपर',
  inch: 'इंच',
  cm: 'सेमी',
  mm: 'मिमी',

  // Popular Utensil, Gas & Kitchen Brands / Names
  hawkins: 'हॉकिन्स',
  futura: 'फ्यूचुरा',
  contura: 'कोंटूरा',
  prestige: 'प्रेस्टीज',
  pigeon: 'पिजन',
  butterfly: 'बटरफ्लाई',
  bajaj: 'बजाज',
  milton: 'मिल्टन',
  cello: 'सेलो',
  vinod: 'विनोद',
  nirlon: 'निरलॉन',
  borosil: 'बोरोसिल',
  wonderchef: 'वंडरशेफ',
  sujata: 'सुजाता',
  philips: 'फिलिप्स',
  usha: 'उषा',
  preethi: 'प्रीति',
  maharaja: 'महाराजा',
  whiteline: 'व्हाइटलाइन',
  havells: 'हैवेल्स',
  crompton: 'क्रॉम्पटन',
  orient: 'ओरिएंट',
  surya: 'सूर्या',
  sunflame: 'सनफ्लेम',
  lifelong: 'लाइफलॉन्ग',
  glen: 'ग्लेन',
  faber: 'फेबर',
  elica: 'एलिका',
  kaff: 'कैफ',
  hindware: 'हिंदवेयर',
  signoraware: 'सिग्नोरावेयर',
  jaypee: 'जेपी',
  nayasa: 'नयासा',
  tupperware: 'टपरवेयर',
  treo: 'ट्रियो',
  laopala: 'लाओपाला',
  corelle: 'कोरेल',
  bergner: 'बर्गनर',
  meyer: 'मेयर',
  stahl: 'स्टाल',
  anjali: 'अंजलि',
  ganesh: 'गणेश',
  greenchef: 'ग्रीनशेफ',
  impex: 'इम्पेक्स',
  pexpo: 'पेक्सपो',
  dubblin: 'डबलिन',
  vaya: 'वाया',
  oliveware: 'ऑलिववेयर',
  steelo: 'स्टीलो',
  pristine: 'प्रिस्टीन',
  kraft: 'क्राफ्ट',
  boss: 'बॉस',
  inalsa: 'इनाल्सा',
  kent: 'केंट',
  united: 'यूनाइटेड',
  shree: 'श्री',
  shri: 'श्री',
  sai: 'साईं',
  krishna: 'कृष्णा',
  mahadev: 'महादेव',
  balaji: 'बालाजी',
  laxmi: 'लक्ष्मी',
  kuber: 'कुबेर',
  swadeshi: 'स्वदेशी',
  kamal: 'कमल',
  lotus: 'कमल',
  peacock: 'मोर',
  mor: 'मोर',
  star: 'स्टार',
  sun: 'सन',
  king: 'किंग',
  queen: 'क्वीन',
  master: 'मास्टर',
  chef: 'शेफ',
  crown: 'क्राउन',
  crystal: 'क्रिस्टल',
  pearl: 'पर्ल',
  neelam: 'नीलम',
  tulsi: 'तुलसी',
  ganga: 'गंगा',
  narmada: 'नर्मदा',
  kashi: 'काशी',
};

/**
 * Single-word Hindi -> English dictionary (used when lang === 'en')
 */
const HI_TO_EN_WORD: Record<string, string> = {
  // Metals & Materials
  स्टील: 'Steel',
  स्टेनलेस: 'Stainless',
  पीतल: 'Brass',
  तांबा: 'Copper',
  तांबे: 'Copper',
  कांसा: 'Bronze',
  एल्युमिनियम: 'Aluminium',
  हिंडालियम: 'Hindalium',
  लोहा: 'Iron',
  लोहे: 'Iron',
  सिरेमिक: 'Ceramic',
  मेलामाइन: 'Melamine',
  कांच: 'Glass',
  प्लास्टिक: 'Plastic',
  सिलिकॉन: 'Silicone',
  लकड़ी: 'Wooden',
  धातु: 'Metal',

  // Utensils & Categories
  बर्तन: 'Utensils',
  कुकवेयर: 'Cookware',
  सर्ववेयर: 'Serveware',
  किचनवेयर: 'Kitchenware',
  क्रॉकरी: 'Crockery',
  कटलरी: 'Cutlery',
  टेबलवेयर: 'Tableware',
  उपकरण: 'Appliances',
  कड़ाही: 'Kadhai',
  कढ़ाई: 'Kadhai',
  कुकर: 'Cooker',
  प्रेशर: 'Pressure',
  पतीला: 'Patila',
  पतीले: 'Patila',
  गंजी: 'Ganji',
  भगोना: 'Bhagona',
  हांडी: 'Handi',
  तवा: 'Tawa',
  तवे: 'Tawa',
  रोटी: 'Roti',
  दोसा: 'Dosa',
  पैन: 'Pan',
  फ्राई: 'Fry',
  तड़का: 'Tadka',
  सॉस: 'Sauce',
  थाली: 'Thali',
  थाल: 'Thal',
  प्लेट: 'Plate',
  प्लेटें: 'Plates',
  कटोरी: 'Katori',
  बाउल: 'Bowl',
  डोंगा: 'Donga',
  कैसरोल: 'Casserole',
  हॉटपॉट: 'Hotpot',
  परात: 'Parat',
  तसला: 'Tasla',
  छलनी: 'Strainer',
  छन्नी: 'Strainer',
  गिलास: 'Glass',
  ग्लास: 'Glass',
  मग: 'Mug',
  कप: 'Cup',
  जग: 'Jug',
  बोतल: 'Bottle',
  फ्लास्क: 'Flask',
  थर्मस: 'Thermos',
  केतली: 'Kettle',
  चाय: 'Tea',
  कॉफी: 'Coffee',
  दूध: 'Milk',
  पानी: 'Water',
  चम्मच: 'Spoon',
  कांटा: 'Fork',
  कलछी: 'Ladle',
  झारा: 'Jhara',
  पलटा: 'Palta',
  स्पैचुला: 'Spatula',
  चिमटा: 'Chimta',
  पकड़: 'Pakad',
  संसी: 'Sansi',
  बेलन: 'Belan',
  चकला: 'Chakla',
  खलबट्टा: 'Khalbatta',
  इमामदस्ता: 'Imamdasta',
  कद्दूकस: 'Grater',
  चाकू: 'Knife',
  छीलनी: 'Peeler',
  डब्बा: 'Box',
  डिब्बा: 'Box',
  कंटेनर: 'Container',
  टिफिन: 'Tiffin',
  बॉक्स: 'Box',
  ड्रम: 'Drum',
  टंकी: 'Tanki',
  बाल्टी: 'Bucket',
  टब: 'Tub',
  ट्रे: 'Tray',
  टोकरी: 'Basket',
  स्टैंड: 'Stand',
  रैक: 'Rack',
  चूल्हा: 'Stove',
  गैस: 'Gas',
  बर्नर: 'Burner',
  इंडक्शन: 'Induction',
  मिक्सर: 'Mixer',
  ग्राइंडर: 'Grinder',
  जूसर: 'Juicer',
  टोस्टर: 'Toaster',
  इलेक्ट्रिक: 'Electric',

  // Pooja & Festival items
  पूजा: 'Pooja',
  आरती: 'Aarti',
  दीया: 'Diya',
  दीपक: 'Deepak',
  ज्योत: 'Jyot',
  घंटी: 'Bell',
  घंटा: 'Bell',
  कलश: 'Kalash',
  लोटा: 'Lota',
  पंचपात्र: 'Panchpatra',
  आचमनी: 'Achmani',
  शंख: 'Shankh',
  सिंहासन: 'Singhasan',
  मूर्ति: 'Idol',
  कपूर: 'Camphor',

  // Descriptors & Hinglish cleanup in English mode
  नक्काशीदार: 'Etching',
  इचिंग: 'Etching',
  इटचिंग: 'Etching',
  मल्टी: 'Multi',
  सेट: 'Set',
  कॉम्बो: 'Combo',
  गिफ्ट: 'Gift',
  शादी: 'Wedding',
  डिनर: 'Dinner',
  हलवा: 'Halwa',
  लेमन: 'Lemon',
  किचन: 'Kitchen',
  घरेलू: 'Home',
  होटल: 'Hotel',
  केटरिंग: 'Catering',
  कमर्शियल: 'Commercial',
  नया: 'New',
  स्पेशल: 'Special',
  प्रीमियम: 'Premium',
  डीलक्स: 'Deluxe',
  रॉयल: 'Royal',
  सुपर: 'Super',
  क्लासिक: 'Classic',
  डायमंड: 'Diamond',
  प्लैटिनम: 'Platinum',
  सुप्रीम: 'Supreme',
  भारी: 'Heavy',
  हल्का: 'Light',
  मिनी: 'Mini',
  छोटा: 'Small',
  छोटी: 'Small',
  मध्यम: 'Medium',
  बड़ा: 'Large',
  बड़ी: 'Large',
  जंबो: 'Jumbo',
  एक्स्ट्रा: 'Extra',
  डबल: 'Double',
  सिंगल: 'Single',
  ट्रिपल: 'Triple',
  गोल: 'Round',
  चौकोर: 'Square',
  अंडाकार: 'Oval',
  डिजाइनर: 'Designer',
  प्रिंटेड: 'Printed',
  प्लेन: 'Plain',
  हैमर्ड: 'Hammered',
  लेज़र: 'Laser',
  मिरर: 'Mirror',
  मैट: 'Matte',
  रंगीन: 'Colored',
  गोल्डन: 'Golden',
  सिल्वर: 'Silver',
  फिनिश: 'Finish',
  बेस: 'Base',
  ढक्कन: 'Lid',
  हैंडल: 'Handle',
  क्वालिटी: 'Quality',
  ओरिजिनल: 'Original',
  पीस: 'Pcs',
  लीटर: 'Ltr',
  मिली: 'ml',
  किलो: 'Kg',
  ग्राम: 'gm',
  नंबर: 'No.',
  अन्य: 'Other',
  सभी: 'All',
  और: '&',
  रेगुलेटर: 'Regulator',
  इंडियन: 'Indian',
  इंडेन: 'Indane',
  भारत: 'Bharat',
  एचपी: 'HP',
  पाइप: 'Pipe',
  लाइटर: 'Lighter',
  सुरक्षा: 'Suraksha',
  सिलेंडर: 'Cylinder',
  ट्रॉली: 'Trolley',
  वाल्व: 'Valve',
  सेफ्टी: 'Safety',
  सीटी: 'Whistle',
  गैस्केट: 'Gasket',
  वाशर: 'Washer',
  रबर: 'Rubber',
  नॉब: 'Knob',
  स्विच: 'Switch',
  ऑटो: 'Auto',
  इग्निशन: 'Ignition',
  टफन्ड: 'Toughened',
  कवर: 'Cover',
  मिक्सी: 'Mixer',
  ब्लेंडर: 'Blender',
  चॉपर: 'Chopper',
  फिल्टर: 'Filter',
  थर्मोस्टील: 'Thermosteel',
  वैक्यूम: 'Vacuum',
  इंसुलेटेड: 'Insulated',
  एयरटाइट: 'Airtight',
  कैंपर: 'Camper',
  ड्यूटी: 'Duty',
  गेज: 'Gauge',
  मटका: 'Matka',
  मसाला: 'Masala',
  तेल: 'Oil',
  घी: 'Ghee',
  पापड़: 'Papad',
  जाली: 'Jali',
  सांचा: 'Sancha',
  पूरी: 'Puri',
  प्रेस: 'Press',
  मंदिर: 'Mandir',
};

/**
 * Normalizes Hinglish / typo English words to clean English when lang === 'en'
 */
const EN_CLEANUP_WORD: Record<string, string> = {
  pital: 'Brass',
  tamba: 'Copper',
  tambe: 'Copper',
  kansa: 'Bronze',
  kasa: 'Bronze',
  loha: 'Iron',
  lohe: 'Iron',
  kanch: 'Glassware',
  lakdi: 'Wooden',
  bartan: 'Utensils',
  itching: 'Etching',
  multy: 'Multi',
  indection: 'Induction',
  gilas: 'Glass',
  chamach: 'Spoon',
  chammach: 'Spoon',
  balti: 'Bucket',
  chulha: 'Stove',
  ghanti: 'Bell',
  ghanta: 'Bell',
  puja: 'Pooja',
  arti: 'Aarti',
  shadi: 'Wedding',
  ketli: 'Kettle',
  dudh: 'Milk',
  doodh: 'Milk',
  pani: 'Water',
  chai: 'Tea',
  kalchi: 'Ladle',
  chaku: 'Knife',
  bada: 'Large',
  chota: 'Small',
  nakkashi: 'Etching',
  reguletor: 'Regulator',
  regulater: 'Regulator',
  reguletar: 'Regulator',
  ragulator: 'Regulator',
  bharath: 'Bharat',
  bhaarat: 'Bharat',
  inden: 'Indane',
  indain: 'Indian',
  indiyan: 'Indian',
  indean: 'Indian',
  alluminium: 'Aluminium',
  almunium: 'Aluminium',
  stenless: 'Stainless',
  stainles: 'Stainless',
  presure: 'Pressure',
  preser: 'Pressure',
  coker: 'Cooker',
  stov: 'Stove',
  bottel: 'Bottle',
  botle: 'Bottle',
  tifen: 'Tiffin',
  tifin: 'Tiffin',
  casserol: 'Casserole',
  casrol: 'Casserole',
  mixi: 'Mixer',
  mixy: 'Mixer',
};

// Hinglish / Hindi postpositions that should be dropped cleanly when rendering English titles
const EN_DROP_CONNECTORS = new Set(['ka', 'ke', 'ki', 'का', 'के', 'की']);

/**
 * Semantic synonym groups used by `bilingualProductMatch` across Hindi, English & Hinglish.
 */
const BILINGUAL_SYNONYM_GROUPS: string[][] = [
  ['कड़ाही', 'कढ़ाई', 'kadhai', 'kadai', 'karahi'],
  ['मल्टी', 'multi', 'multy', 'multipurpose'],
  ['इंडक्शन', 'induction', 'indection'],
  ['नक्काशीदार', 'इचिंग', 'इटचिंग', 'एंचिंग', 'etching', 'itching', 'engraved', 'nakkashi'],
  ['पतीला', 'पतीले', 'गंजी', 'भगोना', 'patila', 'patile', 'ganji', 'bhagona', 'tope'],
  ['डोंगा', 'कैसरोल', 'हॉटपॉट', 'donga', 'casserole', 'hotpot', 'hot pot', 'serving bowl'],
  ['चूल्हा', 'गैस', 'स्टोव', 'chulha', 'gas', 'stove', 'burner', 'lpg'],
  ['कुकर', 'प्रेशर', 'cooker', 'pressure'],
  ['तवा', 'तवे', 'tawa', 'tava', 'roti', 'dosa'],
  ['थाली', 'थाल', 'प्लेट', 'thali', 'thal', 'plate', 'dinner set'],
  ['कटोरी', 'बाउल', 'katori', 'bowl'],
  ['चम्मच', 'कलछी', 'स्पैचुला', 'chamach', 'chammach', 'spoon', 'ladle', 'kalchi', 'spatula'],
  ['गिलास', 'ग्लास', 'टंबलर', 'glass', 'gilas', 'tumbler'],
  ['लोटा', 'कलश', 'lota', 'kalash'],
  ['पूजा', 'आरती', 'pooja', 'puja', 'aarti', 'arti'],
  ['दीया', 'दीपक', 'ज्योत', 'diya', 'deepak', 'jyot'],
  ['घंटी', 'घंटा', 'ghanti', 'ghanta', 'bell'],
  ['बर्तन', 'bartan', 'utensil', 'utensils', 'cookware', 'kitchenware'],
  ['बाल्टी', 'टब', 'balti', 'bucket', 'tub'],
  ['डब्बा', 'डिब्बा', 'टिफिन', 'बॉक्स', 'कंटेनर', 'dabba', 'dibba', 'tiffin', 'lunch', 'box', 'container'],
  ['ड्रम', 'टंकी', 'drum', 'tanki', 'storage'],
  ['बोतल', 'फ्लास्क', 'थर्मस', 'bottle', 'flask', 'thermos', 'thermas'],
  ['जग', 'कैंपर', 'jug', 'camper'],
  ['केतली', 'चाय', 'पैन', 'kettle', 'ketli', 'tea', 'chai', 'saucepan', 'pan'],
  ['स्टील', 'स्टेनलेस', 'steel', 'stainless', 'ss'],
  ['पीतल', 'brass', 'pital'],
  ['तांबा', 'तांबे', 'copper', 'tamba', 'tambe'],
  ['कांसा', 'bronze', 'kansa', 'kasa'],
  ['एल्युमिनियम', 'हिंडालियम', 'aluminium', 'aluminum', 'hindalium'],
  ['लोहा', 'लोहे', 'कास्ट', 'iron', 'loha', 'lohe', 'cast iron'],
  ['कांच', 'सिरेमिक', 'मेलामाइन', 'glassware', 'kanch', 'ceramic', 'melamine'],
  ['नॉनस्टिक', 'नॉन स्टिक', 'नॉन-स्टिक', 'nonstick', 'non-stick', 'non stick'],
  ['सेट', 'कॉम्बो', 'set', 'combo'],
  ['गिफ्ट', 'शादी', 'gift', 'wedding', 'shadi'],
  ['इडली', 'ढोकला', 'अप्पम', 'अप्पे', 'idli', 'dhokla', 'appam', 'appe'],
  ['परात', 'तसला', 'छलनी', 'छन्नी', 'parat', 'tasla', 'chalni', 'chhalni', 'channi', 'strainer'],
  ['ट्रे', 'स्टैंड', 'रैक', 'टोकरी', 'tray', 'stand', 'rack', 'basket', 'tokri'],
  ['मिक्सर', 'ग्राइंडर', 'जूसर', 'mixer', 'grinder', 'juicer'],
  ['चिमटा', 'पकड़', 'संसी', 'बेलन', 'चकला', 'चाकू', 'chimta', 'pakad', 'sansi', 'belan', 'chakla', 'knife', 'chaku'],
  ['मसाला', 'दानी', 'masala', 'masala box', 'masala dabba'],
  ['रेगुलेटर', 'regulator', 'reguletor', 'regulater', 'reguletar', 'ragulator'],
  ['भारत', 'bharat', 'bharath', 'bhaarat'],
  ['इंडेन', 'इंडियन', 'indane', 'inden', 'indian', 'indain', 'indiyan', 'indean'],
  ['एचपी', 'hp', 'hpgas'],
  ['पाइप', 'सुरक्षा', 'pipe', 'hose', 'tube', 'suraksha'],
  ['लाइटर', 'lighter', 'igniter'],
  ['सीटी', 'वेट', 'गैस्केट', 'वाल्व', 'whistle', 'weight', 'gasket', 'valve', 'washer'],
  ['सिलेंडर', 'ट्रॉली', 'cylinder', 'trolley'],
  ['लीटर', 'ltr', 'liter', 'litre'],
  ['पीस', 'pc', 'pcs', 'piece'],
];

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function lookupEnToHiWord(lower: string): string | null {
  if (EN_TO_HI_WORD[lower]) return EN_TO_HI_WORD[lower];
  if (lower.length > 4 && lower.endsWith('ies')) {
    const singular = `${lower.slice(0, -3)}y`;
    if (EN_TO_HI_WORD[singular]) return EN_TO_HI_WORD[singular];
  }
  if (lower.length > 3 && lower.endsWith('es')) {
    const singular = lower.slice(0, -2);
    if (EN_TO_HI_WORD[singular]) return EN_TO_HI_WORD[singular];
  }
  if (lower.length > 3 && lower.endsWith('s')) {
    const singular = lower.slice(0, -1);
    if (EN_TO_HI_WORD[singular]) return EN_TO_HI_WORD[singular];
  }
  return null;
}

/**
 * Fallback Devanagari -> Roman transliterator for brand names & unseen Hindi words.
 */
export function transliterateDevanagariToRoman(input: string): string {
  const consonants: Record<string, string> = {
    क: 'k',
    ख: 'kh',
    ग: 'g',
    घ: 'gh',
    ङ: 'ng',
    च: 'ch',
    छ: 'chh',
    ज: 'j',
    झ: 'jh',
    ञ: 'ny',
    ट: 't',
    ठ: 'th',
    ड: 'd',
    ढ: 'dh',
    ण: 'n',
    त: 't',
    थ: 'th',
    द: 'd',
    ध: 'dh',
    न: 'n',
    प: 'p',
    फ: 'ph',
    ब: 'b',
    भ: 'bh',
    म: 'm',
    य: 'y',
    र: 'r',
    ल: 'l',
    व: 'v',
    श: 'sh',
    ष: 'sh',
    स: 's',
    ह: 'h',
    क़: 'q',
    ख़: 'kh',
    ग़: 'g',
    ज़: 'z',
    ड़: 'r',
    ढ़: 'rh',
    फ़: 'f',
  };

  const vowels: Record<string, string> = {
    अ: 'a',
    आ: 'aa',
    इ: 'i',
    ई: 'ee',
    उ: 'u',
    ऊ: 'oo',
    ऋ: 'ri',
    ए: 'e',
    ऐ: 'ai',
    ओ: 'o',
    औ: 'au',
    ऑ: 'o',
  };

  const matras: Record<string, string> = {
    'ा': 'a',
    'ि': 'i',
    'ी': 'i',
    'ु': 'u',
    'ू': 'u',
    'ृ': 'ri',
    'े': 'e',
    'ै': 'ai',
    'ो': 'o',
    'ौ': 'au',
    'ॉ': 'o',
  };

  const chars = Array.from(input);
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];

    // Check nukta combinations
    if (next === '़' && consonants[ch + next]) {
      const base = consonants[ch + next];
      const after = chars[i + 2];
      i++;
      if (after === '्') {
        out += base;
        i++;
      } else if (after && matras[after]) {
        out += base + matras[after];
        i++;
      } else {
        const isWordEnd = !after || !DEVANAGARI_RE.test(after);
        out += base + (isWordEnd ? '' : 'a');
      }
      continue;
    }

    if (vowels[ch]) {
      out += vowels[ch];
      continue;
    }

    if (consonants[ch]) {
      const base = consonants[ch];
      if (next === '्') {
        out += base;
        i++;
      } else if (next && matras[next]) {
        out += base + matras[next];
        i++;
      } else {
        const isWordEnd = !next || !DEVANAGARI_RE.test(next);
        out += base + (isWordEnd ? '' : 'a');
      }
      continue;
    }

    if (ch === 'ं' || ch === 'ँ') {
      out += 'n';
    } else if (ch === 'ः') {
      out += 'h';
    } else if (matras[ch]) {
      out += matras[ch];
    } else if (ch !== '्' && ch !== '़') {
      out += ch;
    }
  }
  return out;
}

/**
 * Fallback Latin (Hinglish/brand) -> Devanagari phonetic transliterator for unseen words.
 */
export function transliterateRomanToDevanagari(word: string): string {
  const lower = word.toLowerCase().trim();
  if (!lower) return word;
  // Preserve short uppercase codes/model tokens like SS, LPG, XL, HD
  if (word.length <= 3 && word === word.toUpperCase()) {
    return word;
  }

  const digraphConsonants: Array<[string, string]> = [
    ['ksh', 'क्ष'],
    ['gya', 'ज्ञ'],
    ['shr', 'श्र'],
    ['chh', 'छ'],
    ['kh', 'ख'],
    ['gh', 'घ'],
    ['ch', 'च'],
    ['jh', 'झ'],
    ['th', 'थ'],
    ['dh', 'ध'],
    ['ph', 'फ'],
    ['bh', 'भ'],
    ['sh', 'श'],
    ['ng', 'ंग'],
    ['ny', 'न्य'],
  ];

  const singleConsonants: Record<string, string> = {
    k: 'क',
    c: 'क',
    q: 'क',
    g: 'ग',
    j: 'ज',
    t: 'त',
    d: 'द',
    n: 'न',
    p: 'प',
    f: 'फ',
    b: 'ब',
    m: 'म',
    y: 'य',
    r: 'र',
    l: 'ल',
    v: 'व',
    w: 'व',
    s: 'स',
    h: 'ह',
    z: 'ज़',
    x: 'क्स',
  };

  const indepVowels: Array<[string, string]> = [
    ['aa', 'आ'],
    ['ee', 'ई'],
    ['oo', 'ऊ'],
    ['ai', 'ऐ'],
    ['au', 'औ'],
    ['ou', 'औ'],
    ['a', 'अ'],
    ['e', 'ए'],
    ['i', 'इ'],
    ['o', 'ओ'],
    ['u', 'उ'],
  ];

  const matraVowels: Array<[string, string]> = [
    ['aa', 'ा'],
    ['ee', 'ी'],
    ['oo', 'ू'],
    ['ai', 'ै'],
    ['au', 'ौ'],
    ['ou', 'ौ'],
    ['a', ''],
    ['e', 'े'],
    ['i', 'ि'],
    ['o', 'ो'],
    ['u', 'ु'],
  ];

  let i = 0;
  let result = '';
  let prevWasConsonant = false;

  while (i < lower.length) {
    const slice = lower.slice(i);

    if (slice[0] === 'x' && !prevWasConsonant && i === 0) {
      result += 'एक्स';
      i += 1;
      prevWasConsonant = false;
      continue;
    }

    // Check consonant digraphs first
    let matchedConsonant: string | null = null;
    let consumed = 0;
    for (const [pat, dev] of digraphConsonants) {
      if (slice.startsWith(pat)) {
        matchedConsonant = dev;
        consumed = pat.length;
        break;
      }
    }

    if (!matchedConsonant) {
      const ch = slice[0];
      if (ch === 'c' && (slice[1] === 'e' || slice[1] === 'i' || slice[1] === 'y')) {
        matchedConsonant = 'स';
        consumed = 1;
      } else if (singleConsonants[ch]) {
        matchedConsonant = singleConsonants[ch];
        consumed = 1;
      }
    }

    if (matchedConsonant) {
      if (prevWasConsonant && matchedConsonant !== 'ंग') {
        result += '्';
      }
      result += matchedConsonant;
      i += consumed;
      // Handle doubled consonant like 'tt' or 'll'
      if (consumed === 1 && lower[i] === lower[i - 1]) {
        i += 1;
      }
      prevWasConsonant = true;
      continue;
    }

    // Vowels
    if (prevWasConsonant) {
      let matchedMatra = false;
      for (const [pat, matra] of matraVowels) {
        if (slice.startsWith(pat)) {
          // Final 'a' after a consonant in Hinglish words (like "Pital", "Sujata")
          if (pat === 'a' && i + 1 === lower.length) {
            result += 'ा';
          } else {
            result += matra;
          }
          i += pat.length;
          matchedMatra = true;
          break;
        }
      }
      if (!matchedMatra) {
        i += 1;
      }
      prevWasConsonant = false;
      continue;
    } else {
      let matchedVowel = false;
      for (const [pat, vowel] of indepVowels) {
        if (slice.startsWith(pat)) {
          result += vowel;
          i += pat.length;
          matchedVowel = true;
          break;
        }
      }
      if (!matchedVowel) {
        i += 1;
      }
      prevWasConsonant = false;
    }
  }

  return result || word;
}

function titleCaseWord(word: string): string {
  if (!word) return word;
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Automatically localizes a product name, category name, or metal type between Hindi and English.
 * Preserves brand/model tokens, numbers, and punctuation cleanly.
 */
export function localizeCatalogText(
  rawText: string | null | undefined,
  lang: Lang
): string {
  const input = (rawText ?? '').trim();
  if (!input) return '';

  // Placeholder markers so phrase replacements are not re-translated word-by-word
  const placeholders: string[] = [];
  let working = input;

  for (const rule of PHRASE_RULES) {
    working = working.replace(rule.pattern, () => {
      const idx = placeholders.length;
      placeholders.push(lang === 'hi' ? rule.hi : rule.en);
      return ` __PHRASE_${idx}__ `;
    });
  }

  // Tokenize into words, phrase markers, whitespace, and punctuation
  const tokens = working.split(/(\s+|[,./()&+-])/);
  const outTokens: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok) continue;

    // Phrase marker
    const markerMatch = /^__PHRASE_(\d+)__$/.exec(tok);
    if (markerMatch) {
      outTokens.push(placeholders[Number(markerMatch[1])] ?? '');
      continue;
    }

    // Whitespace / punctuation
    if (/^\s+$/.test(tok) || /^[,./()&+-]$/.test(tok)) {
      outTokens.push(tok);
      continue;
    }

    // Alphanumeric combo like "3Ltr", "5L", "6Pc", "12No"
    const numUnitMatch = /^(\d+(?:\.\d+)?)(ltr|l|ml|kg|gm|g|pc|pcs|no)$/i.exec(tok);
    if (numUnitMatch) {
      const num = numUnitMatch[1];
      const unitKey = numUnitMatch[2].toLowerCase();
      if (lang === 'hi') {
        const hiUnit = EN_TO_HI_WORD[unitKey] || (unitKey === 'l' ? 'लीटर' : unitKey === 'g' ? 'ग्राम' : unitKey);
        outTokens.push(`${num} ${hiUnit}`);
      } else {
        const enUnit =
          unitKey === 'l' || unitKey === 'ltr'
            ? 'Ltr'
            : unitKey === 'pc' || unitKey === 'pcs'
            ? 'Pcs'
            : unitKey === 'no'
            ? 'No.'
            : unitKey;
        outTokens.push(`${num} ${enUnit}`);
      }
      continue;
    }

    if (lang === 'hi') {
      if (DEVANAGARI_RE.test(tok)) {
        outTokens.push(tok);
      } else {
        const lower = tok.toLowerCase();
        const mapped = lookupEnToHiWord(lower);
        if (mapped) {
          outTokens.push(mapped);
        } else {
          // Preserve unknown brand/model words cleanly instead of garbled phonetic guessing
          outTokens.push(tok);
        }
      }
    } else {
      // lang === 'en'
      const lower = tok.toLowerCase();
      if (EN_DROP_CONNECTORS.has(lower)) {
        // Drop redundant ka/ke/ki connectors so "Pital ke bartan" becomes "Brass Utensils"
        continue;
      }
      if (DEVANAGARI_RE.test(tok)) {
        if (HI_TO_EN_WORD[tok]) {
          outTokens.push(HI_TO_EN_WORD[tok]);
        } else {
          outTokens.push(titleCaseWord(transliterateDevanagariToRoman(tok)));
        }
      } else if (EN_CLEANUP_WORD[lower]) {
        outTokens.push(EN_CLEANUP_WORD[lower]);
      } else {
        outTokens.push(tok);
      }
    }
  }

  return outTokens
    .join('')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.)])/g, '$1')
    .replace(/([(])\s+/g, '$1')
    .trim();
}

// ---------- Smart Voice & Text Search Matching Engine ----------

const SEARCH_FILLER_TOKENS = new Set([
  'ka',
  'ke',
  'ki',
  'ko',
  'me',
  'mein',
  'se',
  'par',
  'pe',
  'aur',
  'wala',
  'wali',
  'wale',
  'dikhao',
  'dikhaye',
  'dikhana',
  'chahiye',
  'milega',
  'kya',
  'hai',
  'batao',
  'bataiye',
  'के',
  'का',
  'की',
  'को',
  'में',
  'से',
  'पर',
  'पे',
  'और',
  'वाला',
  'वाली',
  'वाले',
  'दिखाओ',
  'दिखाइए',
  'चाहिए',
  'मिलेगा',
  'क्या',
  'है',
  'बताओ',
  'बताइए',
  'of',
  'in',
  'for',
  'with',
  'and',
  'the',
  'a',
  'an',
  'to',
  'show',
  'me',
  'find',
  'search',
  'please',
  'want',
  'need',
]);

const GENERIC_UTENSIL_TOKENS = new Set([
  'बर्तन',
  'bartan',
  'utensil',
  'utensils',
]);

function normalizePhoneticLatin(input: string): string {
  const roman = DEVANAGARI_RE.test(input)
    ? transliterateDevanagariToRoman(input)
    : input;
  return roman
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/chh/g, 'ch')
    .replace(/sh/g, 's')
    .replace(/w/g, 'v')
    .replace(/q/g, 'k')
    .replace(/z/g, 'j')
    .replace(/oo/g, 'u')
    .replace(/ee/g, 'i')
    .replace(/aa/g, 'a')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1');
}

function editDistanceBounded(a: string, b: string, maxDist: number): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

function expandTokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  const hiForm = localizeCatalogText(token, 'hi').toLowerCase();
  const enForm = localizeCatalogText(token, 'en').toLowerCase();
  if (hiForm) variants.add(hiForm);
  if (enForm) variants.add(enForm);

  for (const group of BILINGUAL_SYNONYM_GROUPS) {
    const matchesGroup = group.some((term) => {
      if (term === token || term === hiForm || term === enForm) return true;
      if (token.length >= 3 && (term.includes(token) || token.includes(term))) {
        return true;
      }
      return false;
    });
    if (matchesGroup) {
      for (const term of group) {
        variants.add(term.toLowerCase());
      }
    }
  }

  return Array.from(variants);
}

/**
 * Matches customer search or voice transcript (Hindi, English, or Hinglish)
 * against a product regardless of which script/language the shopkeeper used in Main App.
 */
export function bilingualProductMatch(product: Product, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const rawJoined = [
    product.name,
    product.category,
    product.metal_type,
    product.size_spec,
    product.description,
    product.barcode,
  ]
    .filter(Boolean)
    .join(' ');

  const localizedHi = localizeCatalogText(rawJoined, 'hi');
  const localizedEn = localizeCatalogText(rawJoined, 'en');

  const haystack = `${rawJoined} ${localizedHi} ${localizedEn}`.toLowerCase();

  if (haystack.includes(q)) return true;

  const haystackTokens = Array.from(
    new Set(
      haystack
        .split(/[\s,./()&+\-:|]+/)
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
  const haystackPhonetics = haystackTokens
    .map((t) => normalizePhoneticLatin(t))
    .filter((p) => p.length >= 2);

  const rawQueryTokens = q
    .split(/[\s,./()&+\-:|]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  // Strip spoken/grammar filler words ("ke", "ka", "dikhao", "show me", etc.)
  const meaningfulTokens = rawQueryTokens.filter(
    (t) => !SEARCH_FILLER_TOKENS.has(t)
  );
  const tokensToCheck =
    meaningfulTokens.length > 0 ? meaningfulTokens : rawQueryTokens;

  // Treat generic "bartan"/"utensils" as optional if more specific tokens are present
  const specificTokens = tokensToCheck.filter(
    (t) => !GENERIC_UTENSIL_TOKENS.has(t)
  );
  const activeTokens =
    specificTokens.length > 0 ? specificTokens : tokensToCheck;

  return activeTokens.every((token) => {
    if (haystack.includes(token)) return true;

    const variants = expandTokenVariants(token);
    for (const v of variants) {
      if (haystack.includes(v)) return true;
    }

    // Phonetic / transliteration + bounded typo tolerance fallback
    const tokenPhonetic = normalizePhoneticLatin(token);
    if (tokenPhonetic.length >= 2) {
      for (const hp of haystackPhonetics) {
        if (hp === tokenPhonetic) return true;
        if (tokenPhonetic.length >= 4 && hp.includes(tokenPhonetic)) return true;
        if (tokenPhonetic.length >= 4 && hp.length >= 4) {
          const maxDist = tokenPhonetic.length >= 7 ? 2 : 1;
          if (editDistanceBounded(tokenPhonetic, hp, maxDist) <= maxDist) {
            return true;
          }
        }
      }
    }

    return false;
  });
}

const PRIMARY_UTENSIL_TYPES = new Set([
  'glass',
  'tumbler',
  'cooker',
  'kadhai',
  'patila',
  'ganji',
  'bhagona',
  'handi',
  'tawa',
  'thali',
  'thal',
  'plate',
  'katori',
  'bowl',
  'donga',
  'casserole',
  'hotpot',
  'parat',
  'tasla',
  'chalni',
  'strainer',
  'mug',
  'cup',
  'jug',
  'bottle',
  'flask',
  'thermos',
  'kettle',
  'spoon',
  'fork',
  'ladle',
  'spatula',
  'chimta',
  'belan',
  'chakla',
  'grater',
  'knife',
  'peeler',
  'dabba',
  'box',
  'container',
  'tiffin',
  'drum',
  'tanki',
  'bucket',
  'balti',
  'tub',
  'tray',
  'basket',
  'stand',
  'rack',
  'stove',
  'chulha',
  'burner',
  'regulator',
  'pipe',
  'lighter',
  'cylinder',
  'trolley',
  'mixer',
  'grinder',
  'juicer',
  'toaster',
  'blender',
  'chopper',
  'diya',
  'deepak',
  'ghanti',
  'bell',
  'kalash',
  'lota',
  'panchpatra',
  'shankh',
  'singhasan',
  'murti',
  'idol',
  'idli',
  'dhokla',
  'appam',
  'pan',
  'pot',
  'jar',
  'camper',
  'iron',
  'rod',
  'filter',
  'puri',
  'press',
  'sancha',
  'jali',
]);

const CANONICAL_SIMILAR_WORD: Record<string, string> = {
  gilas: 'glass',
  gilaas: 'glass',
  tumbler: 'glass',
  kadai: 'kadhai',
  karahi: 'kadhai',
  patile: 'patila',
  tope: 'patila',
  tava: 'tawa',
  tave: 'tawa',
  plates: 'plate',
  bowls: 'bowl',
  spoons: 'spoon',
  chamach: 'spoon',
  chammach: 'spoon',
  dibba: 'dabba',
  thermas: 'thermos',
  ketli: 'kettle',
  reguletor: 'regulator',
  regulater: 'regulator',
  hose: 'pipe',
  tube: 'pipe',
  coker: 'cooker',
  stov: 'stove',
  bottel: 'bottle',
  botle: 'bottle',
  tifen: 'tiffin',
  tifin: 'tiffin',
  casserol: 'casserole',
  casrol: 'casserole',
  mixi: 'mixer',
  mixy: 'mixer',
  chulha: 'stove',
  kalchi: 'ladle',
  chaku: 'knife',
  balti: 'bucket',
};

const IGNORE_SIMILAR_TOKENS = new Set([
  'steel',
  'stainless',
  'brass',
  'copper',
  'bronze',
  'aluminium',
  'aluminum',
  'hindalium',
  'iron',
  'plastic',
  'melamine',
  'ceramic',
  'silicone',
  'wooden',
  'heavy',
  'light',
  'small',
  'medium',
  'large',
  'big',
  'mini',
  'jumbo',
  'extra',
  'new',
  'special',
  'premium',
  'deluxe',
  'royal',
  'super',
  'classic',
  'set',
  'combo',
  'pcs',
  'pc',
  'piece',
  'pieces',
  'ltr',
  'liter',
  'litre',
  'ml',
  'kg',
  'gm',
  'no',
  'of',
  'with',
  'for',
  'and',
  'in',
  'ke',
  'ka',
  'ki',
  'utensil',
  'utensils',
  'bartan',
]);

function extractCanonicalTokens(text: string | null | undefined): string[] {
  const enText = localizeCatalogText(text, 'en').toLowerCase();
  if (!enText) return [];
  const rawTokens = enText
    .split(/[\s,./()&+\-:|]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t));

  return Array.from(
    new Set(rawTokens.map((t) => CANONICAL_SIMILAR_WORD[t] || t))
  );
}

/**
 * Returns Flipkart-style similar products & varieties for a selected product.
 * Prioritizes matching utensil types (e.g. other Glasses / other Cookers), then same category.
 */
export function getSimilarProducts(
  target: Product,
  allProducts: Product[],
  limit = 16
): Product[] {
  if (!allProducts || allProducts.length <= 1) return [];

  const targetCat = localizeCatalogText(target.category, 'en')
    .trim()
    .toLowerCase();
  const targetMetal = localizeCatalogText(target.metal_type, 'en')
    .trim()
    .toLowerCase();
  const targetTokens = extractCanonicalTokens(target.name);
  const targetCatTokens = extractCanonicalTokens(target.category);
  const namePrimaryTypes = targetTokens.filter((t) =>
    PRIMARY_UTENSIL_TYPES.has(t)
  );
  const targetPrimaryTypes = new Set(
    namePrimaryTypes.length > 0
      ? namePrimaryTypes
      : targetCatTokens.filter((t) => PRIMARY_UTENSIL_TYPES.has(t))
  );
  const targetKeywords = new Set(
    targetTokens.filter(
      (t) => !PRIMARY_UTENSIL_TYPES.has(t) && !IGNORE_SIMILAR_TOKENS.has(t)
    )
  );
  const targetPrice = Number(target.selling_price || target.price || 0);

  const scored: Array<{product: Product; score: number; priceDiff: number}> = [];

  for (const cand of allProducts) {
    if (cand.id === target.id) continue;

    let score = 0;
    const candCat = localizeCatalogText(cand.category, 'en')
      .trim()
      .toLowerCase();
    const candMetal = localizeCatalogText(cand.metal_type, 'en')
      .trim()
      .toLowerCase();
    const candTokens = extractCanonicalTokens(cand.name);
    const candCatTokens = extractCanonicalTokens(cand.category);
    const candPrimaryPool = new Set([
      ...candTokens.filter((t) => PRIMARY_UTENSIL_TYPES.has(t)),
      ...candCatTokens.filter((t) => PRIMARY_UTENSIL_TYPES.has(t)),
    ]);

    let sharedPrimaryCount = 0;
    for (const pt of candPrimaryPool) {
      if (targetPrimaryTypes.has(pt)) {
        sharedPrimaryCount++;
      }
    }
    let sharedKeywordCount = 0;
    for (const tok of candTokens) {
      if (!PRIMARY_UTENSIL_TYPES.has(tok) && targetKeywords.has(tok)) {
        sharedKeywordCount++;
      }
    }

    const sameCategory = Boolean(targetCat && candCat && targetCat === candCat);
    const sameMetal = Boolean(
      targetMetal && candMetal && targetMetal === candMetal
    );

    if (sharedPrimaryCount > 0) {
      score += sharedPrimaryCount * 120;
    }
    if (sameCategory) {
      score += 60;
    }
    if (sharedKeywordCount > 0) {
      score += sharedKeywordCount * 25;
    }
    if (sameMetal) {
      score += 10;
    }

    // Require at least a matching utensil type, same category, or shared meaningful keyword
    if (score >= 25) {
      const candPrice = Number(cand.selling_price || cand.price || 0);
      scored.push({
        product: cand,
        score,
        priceDiff: Math.abs(targetPrice - candPrice),
      });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.priceDiff - b.priceDiff ||
      b.product.id - a.product.id
  );

  return scored.slice(0, limit).map((entry) => entry.product);
}
