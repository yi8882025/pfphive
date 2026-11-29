/**
 * Short card labels ("Cute girl") in each locale, built from an image's mood + subject
 * (or style) tags. Plain data, safe to import from client components.
 */
type Words = { join: string; w: Record<string, string> };

const ZH: Words = {
  join: '',
  w: {
    cute: '可爱', dark: '暗黑', moody: '氛围感', cool: '酷', funny: '搞怪', sad: '伤感', dreamy: '梦幻', aggressive: '凶',
    girl: '女生', boy: '男生', cat: '猫咪', dog: '狗狗', fox: '狐狸', demon: '恶魔', angel: '天使', vampire: '吸血鬼', samurai: '武士', mecha: '机甲', landscape: '风景', object: '物件', abstract: '抽象',
    anime: '动漫', chibi: 'Q版', manga: '漫画', pixel: '像素', '3d': '3D', cartoon: '卡通', aesthetic: '高级感', retro: '复古', cyberpunk: '赛博朋克', 'soft-pastel': '奶油风', gothic: '哥特',
  },
};
const ZHTW: Words = {
  join: '',
  w: {
    ...ZH.w,
    funny: '搞笑', sad: '傷感', dreamy: '夢幻', moody: '氛圍感', dark: '暗黑', aggressive: '兇',
    girl: '女生', boy: '男生', cat: '貓咪', fox: '狐狸', demon: '惡魔', vampire: '吸血鬼', mecha: '機甲', landscape: '風景', abstract: '抽象',
    anime: '動漫', manga: '漫畫', pixel: '像素', cartoon: '卡通', aesthetic: '質感', retro: '復古', cyberpunk: '賽博龐克', 'soft-pastel': '奶油風', gothic: '哥德',
  },
};
const JA: Words = {
  join: '',
  w: {
    cute: 'かわいい', dark: 'ダーク', moody: 'エモい', cool: 'かっこいい', funny: 'おもしろ', sad: '切ない', dreamy: 'ゆめかわ', aggressive: 'ワイルド',
    girl: '女の子', boy: '男の子', cat: '猫', dog: '犬', fox: 'きつね', demon: '悪魔', angel: '天使', vampire: '吸血鬼', samurai: '侍', mecha: 'メカ', landscape: '風景', object: 'モノ', abstract: '抽象',
    anime: 'アニメ', chibi: 'ちびキャラ', manga: '漫画', pixel: 'ドット絵', '3d': '3D', cartoon: 'カートゥーン', aesthetic: 'おしゃれ', retro: 'レトロ', cyberpunk: 'サイバーパンク', 'soft-pastel': 'パステル', gothic: 'ゴシック',
  },
};
const KO: Words = {
  join: ' ',
  w: {
    cute: '귀여운', dark: '어두운', moody: '감성', cool: '멋진', funny: '웃긴', sad: '슬픈', dreamy: '몽환적인', aggressive: '거친',
    girl: '여자', boy: '남자', cat: '고양이', dog: '강아지', fox: '여우', demon: '악마', angel: '천사', vampire: '뱀파이어', samurai: '사무라이', mecha: '메카', landscape: '풍경', object: '사물', abstract: '추상',
    anime: '애니', chibi: '치비', manga: '만화', pixel: '픽셀', '3d': '3D', cartoon: '카툰', aesthetic: '감성', retro: '레트로', cyberpunk: '사이버펑크', 'soft-pastel': '파스텔', gothic: '고딕',
  },
};
/** pt: subject noun + gender; mood adjective as [masculine, feminine] */
const PT_SUBJ: Record<string, [string, 'm' | 'f']> = {
  girl: ['Menina', 'f'], boy: ['Menino', 'm'], cat: ['Gato', 'm'], dog: ['Cachorro', 'm'], fox: ['Raposa', 'f'], demon: ['Demônio', 'm'], angel: ['Anjo', 'm'],
  vampire: ['Vampiro', 'm'], samurai: ['Samurai', 'm'], mecha: ['Mecha', 'm'], landscape: ['Paisagem', 'f'], object: ['Objeto', 'm'], abstract: ['Arte abstrata', 'f'],
};
const PT_MOOD: Record<string, [string, string]> = {
  cute: ['fofo', 'fofa'], dark: ['dark', 'dark'], moody: ['melancólico', 'melancólica'], cool: ['estiloso', 'estilosa'], funny: ['engraçado', 'engraçada'],
  sad: ['triste', 'triste'], dreamy: ['sonhador', 'sonhadora'], aggressive: ['bravo', 'brava'],
};
const PT_STYLE: Record<string, string> = {
  anime: 'Anime', chibi: 'Chibi', manga: 'Mangá', pixel: 'Pixel art', '3d': '3D', cartoon: 'Cartoon', aesthetic: 'Aesthetic', retro: 'Retrô', cyberpunk: 'Cyberpunk', 'soft-pastel': 'Pastel', gothic: 'Gótico',
};
const PT_WORDS: Record<string, string> = { ...PT_STYLE, ...Object.fromEntries(Object.entries(PT_SUBJ).map(([k, v]) => [k, v[0]])), ...Object.fromEntries(Object.entries(PT_MOOD).map(([k, v]) => [k, v[0]])) };
function ptTitle(tags: string[]): string {
  const subject = tags.find((t) => PT_SUBJ[t]);
  const mood = tags.find((t) => PT_MOOD[t]);
  if (subject) {
    const [noun, g] = PT_SUBJ[subject];
    return mood ? `${noun} ${PT_MOOD[mood][g === 'f' ? 1 : 0]}` : noun;
  }
  return PT_STYLE[tags[0]] ?? '';
}

const MOODS = new Set(['cute', 'dark', 'moody', 'cool', 'funny', 'sad', 'dreamy', 'aggressive']);
const SUBJECTS = new Set(['girl', 'boy', 'cat', 'dog', 'fox', 'demon', 'angel', 'vampire', 'samurai', 'mecha', 'landscape', 'object', 'abstract']);
const ALL: Record<string, Words> = { zh: ZH, 'zh-TW': ZHTW, ja: JA, ko: KO };

const COLOR_NAMES: Record<string, Record<string, string>> = {
  en: { black: 'Black', white: 'White', purple: 'Purple', pink: 'Pink', red: 'Red', blue: 'Blue', green: 'Green', yellow: 'Yellow', orange: 'Orange', multicolor: 'Colorful' },
  pt: { black: 'Preto', white: 'Branco', purple: 'Roxo', pink: 'Rosa', red: 'Vermelho', blue: 'Azul', green: 'Verde', yellow: 'Amarelo', orange: 'Laranja', multicolor: 'Colorido' },
  zh: { black: '黑色', white: '白色', purple: '紫色', pink: '粉色', red: '红色', blue: '蓝色', green: '绿色', yellow: '黄色', orange: '橙色', multicolor: '多彩' },
  'zh-TW': { black: '黑色', white: '白色', purple: '紫色', pink: '粉色', red: '紅色', blue: '藍色', green: '綠色', yellow: '黃色', orange: '橘色', multicolor: '繽紛' },
  ja: { black: '黒', white: '白', purple: '紫', pink: 'ピンク', red: '赤', blue: '青', green: '緑', yellow: '黄色', orange: 'オレンジ', multicolor: 'カラフル' },
  ko: { black: '블랙', white: '화이트', purple: '퍼플', pink: '핑크', red: '레드', blue: '블루', green: '그린', yellow: '옐로', orange: '오렌지', multicolor: '컬러풀' },
};
export function colorName(key: string, locale: string): string {
  return (COLOR_NAMES[locale] ?? COLOR_NAMES.en)[key] ?? key;
}
const SHOWN: Record<string, (n: number) => string> = {
  en: (n) => `${n} shown`,
  pt: (n) => `${n} exibidos`,
  zh: (n) => `筛选出 ${n} 张`,
  'zh-TW': (n) => `篩選出 ${n} 張`,
  ja: (n) => `${n}件を表示中`,
  ko: (n) => `${n}개 표시 중`,
};
export function shownText(n: number, locale: string): string {
  return (SHOWN[locale] ?? SHOWN.en)(n);
}
const COLOR_LABEL: Record<string, string> = { en: 'Color', pt: 'Cor', zh: '颜色', 'zh-TW': '顏色', ja: '色', ko: '색상' };
export function colorLabel(locale: string): string {
  return COLOR_LABEL[locale] ?? COLOR_LABEL.en;
}

/** One tag in this locale (lightbox chips); English tags stay as they are. */
export function tagWord(tag: string, locale: string): string {
  if (locale === 'pt') return PT_WORDS[tag] ?? tag;
  return ALL[locale]?.w[tag] ?? tag;
}

/** Card label for an image in this locale; falls back to the English title. */
export function cardTitle(img: { title?: string; tags: string[] }, locale: string): string {
  if (locale === 'pt') return ptTitle(img.tags) || img.title || '';
  const L = ALL[locale];
  if (!L) return img.title ?? '';
  // label = mood + subject, or the style
  const mood = img.tags.find((t) => MOODS.has(t));
  const subject = img.tags.find((t) => SUBJECTS.has(t));
  const style = img.tags[0];
  const parts = [mood, subject].filter((x): x is string => !!x && !!L.w[x]).map((x) => L.w[x]);
  if (parts.length) return parts.join(L.join);
  return (style && L.w[style]) || img.title || '';
}

/* ---------- plain filter chips ---------- */
const CHIP_TERMS: Record<string, string[]> = {"chibi": ["chibi"], "cyberpunk": ["cyberpunk"], "manga": ["manga", "black and white"], "gothic": ["gothic", "goth"], "retro": ["retro", "90s"], "neon": ["neon", "cyberpunk"], "pastel": ["soft-pastel", "pastel"], "@pair": ["@pair"], "best": ["best friend", "bestie", "twin"], "cat": ["cat"], "blackcat": ["black cat"], "animals": ["cat", "dog", "fox"], "catears": ["cat ear", "cat-ear"], "night": ["night", "moon", "star"], "nightsky": ["star", "night sky", "moon"], "nightcity": ["city", "neon"], "rain": ["rain"], "flowers": ["flower", "rose", "sakura", "cherry"], "sakura": ["sakura", "cherry"], "red": ["red"], "blue": ["blue"], "landscape": ["landscape", "sunset", "sky"], "film": ["film"], "minimal": ["aesthetic", "minimal", "beige", "soft"], "muted": ["aesthetic", "beige", "film", "soft"], "cool": ["cool"], "sad": ["sad", "tear", "crying"], "fantasy": ["angel", "demon", "vampire", "fox", "witch", "kitsune"], "gamer": ["gamer", "gaming", "player"], "hood": ["hood"], "sunglasses": ["sunglasses"], "sunset": ["sunset"], "silhouette": ["back to back", "looking away", "silhouette"], "back": ["back to back", "looking away"], "girl": ["girl"], "boy": ["boy"], "demon": ["demon"], "redeyes": ["red eye", "red-eye"], "glitch": ["glitch"], "kawaii": ["cute", "kawaii", "chibi"], "sky": ["sky", "cloud"], "gentle": ["gentle", "dreamy", "soft"], "sweet": ["cute"], "orangecat": ["orange tabby", "orange cat"], "blackhair": ["black hair"], "lofi": ["lo-fi", "lofi", "film"], "pink": ["pink"], "purple": ["purple"], "black": ["black"], "romantic": ["romantic", "love", "heart", "kiss"], "funny": ["funny"]};
const CHIP_KEY: Record<string, string> = {"Animals": "animals", "Attitude": "cool", "Best friends": "best", "Black & white": "manga", "Black cat": "blackcat", "Blue": "blue", "Boy": "boy", "Cat ears": "catears", "Cherry blossom": "sakura", "Chibi": "chibi", "Couple": "@pair", "Crying": "sad", "Cyberpunk": "cyberpunk", "Demon": "demon", "Fantasy": "fantasy", "Film grain": "film", "Flowers": "flowers", "Gamer": "gamer", "Girl": "girl", "Glitch": "glitch", "Gothic": "gothic", "Hood": "hood", "Kawaii": "kawaii", "Kitten": "cat", "Landscape": "landscape", "Lo-fi": "lofi", "Manga": "manga", "Neon": "neon", "Night": "night", "Night city": "nightcity", "Night sky": "nightsky", "Pastel": "pastel", "Q版": "chibi", "Rain": "rain", "Red accent": "red", "Red eyes": "redeyes", "Retro": "retro", "Sky": "sky", "Split scene": "@pair", "Sunglasses": "sunglasses", "くすみカラー": "muted", "ちびキャラ": "chibi", "ねこ耳": "catears", "カップル": "@pair", "ゴシック": "gothic", "サイバーパンク": "cyberpunk", "シンプル": "minimal", "ネオン": "neon", "パステル": "pastel", "モノクロ": "manga", "レトロ": "retro", "一左一右": "@pair", "低饱和": "muted", "冷色调": "blue", "冷酷": "cool", "剪影": "silhouette", "友達": "best", "哥德風": "gothic", "哥特": "gothic", "夕焼け": "sunset", "夜景": "nightcity", "夜空": "nightsky", "小動物": "animals", "日系少年": "boy", "极简": "minimal", "極簡": "minimal", "橘猫": "orangecat", "橘貓": "orangecat", "温柔": "gentle", "漫画线稿": "manga", "漫画風": "manga", "甜妹": "sweet", "粉彩": "pastel", "紅色": "red", "背影": "back", "胶片感": "film", "花朵": "flowers", "賽博龐克": "cyberpunk", "赛博朋克": "cyberpunk", "閨蜜": "best", "闺蜜": "best", "雨夜": "rain", "雨天": "rain", "霓虹": "neon", "風景": "landscape", "马卡龙色": "pastel", "黑猫": "blackcat", "黑白漫畫": "manga", "黑貓": "blackcat", "黒猫": "blackcat", "黒髪": "blackhair", "검은 고양이": "blackcat", "고딕": "gothic", "네온": "neon", "레트로": "retro", "만화풍": "manga", "사이버펑크": "cyberpunk", "우정": "best", "치비": "chibi", "파스텔": "pastel", "판타지": "fantasy", "풍경": "landscape", "Mangá": "manga", "Gato preto": "blackcat", "Gótico": "gothic", "Chuva": "rain", "Azul": "blue", "Flores": "flowers", "Rosa": "pink", "Roxo": "purple", "Preto": "black", "Romântico": "romantic", "Engraçado": "funny", "Estiloso": "cool"};

/**
 * Whether an image belongs under a plain (unlinked) filter chip. Chip names are
 * localized, so they map to tag / color keys, words of the English alt text, or
 * '@pair' (one half of a matching set). Unknown chips fall back to a text match.
 */
export function chipMatches(img: { tags: string[]; alt: string; color?: string; setId?: number }, chip: string): boolean {
  const key = CHIP_KEY[chip];
  const alt = img.alt.toLowerCase();
  if (!key) {
    const c = chip.toLowerCase();
    return img.tags.some((t) => t.toLowerCase().includes(c)) || alt.includes(c);
  }
  return CHIP_TERMS[key].some((t) => (t === '@pair' ? !!img.setId : img.tags.includes(t) || img.color === t || alt.includes(t)));
}
