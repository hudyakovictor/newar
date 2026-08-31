/**
 * Дизайн-токены «БУНКЕР» — пост-индастриал гринж 2.0 (редизайн по рефам пользователя):
 * графит/бетон, кислотный лайм как сигнал, красный как опасность/штамп,
 * трафаретная типографика, тейп-лента и рваные карточки. Светлое «бумажное»
 * допускается только точечно (наклейки-ярлыки), БЕЛОГО нет.
 */

/** Основной UI-шрифт — полусжатый, технологичный. */
export const FONT = `'Saira','Rubik','Segoe UI',system-ui,-apple-system,sans-serif`;
/** Дисплейный — Oswald: заголовки, навигация, кнопки (капс, плотный трекинг). */
export const FONT_DISP = `'Oswald','Saira',sans-serif`;
/** Моно — цены, терминал, данные. */
export const FONT_MONO = `'JetBrains Mono',ui-monospace,'SFMono-Regular',Menlo,Consolas,monospace`;
/** Совместимость со старыми импортами. */
export const FONT_HAND = FONT_DISP;

/** Цвета (числа — для Graphics, строки — для Text). */
export const C = {
  // бетон и панели
  bg: 0x0b0c0e,
  bgTop: 0x101214,
  bgBottom: 0x0a0b0d,
  panel: 0x15171a,
  panel2: 0x1c1f23,
  panel3: 0x24282e,
  border: 0x3a4047,
  borderSoft: 0x262b31,
  // «чернила» — приглушённый светлый (не белый!)
  ink: 0xe9e9e2,
  inkSoft: 0xc9ccc7,
  inkDim: 0x93989d,
  // сигнальная палитра
  accent: 0xb9f22c, // кислотный лайм — активные состояния, CTA
  accentDeep: 0x7fae12,
  blue: 0x5db6d2, // инфо-бирюза (чипы, ссылки)
  purple: 0xa98cd9, // epic-редкость
  violet: 0xc4aef0,
  green: 0x8ad24b, // рост/верно
  greenDeep: 0x4c7a22,
  red: 0xe14b3c, // падение/тревога/штамп
  redDeep: 0x8e2a20,
  amber: 0xf2b53c,
  orange: 0xe8813f,
  white: 0xf2f2ec,
  gold: 0xe8c476,
  // текстовые строки
  textDim: '#9aa0a3',
  textFaint: '#62686d',
  textBright: '#e9e9e2',
  cyanSoft: '#5db6d2',
  greenSoft: '#b9f22c',
  redSoft: '#f08a7c',
  amberSoft: '#f4c96e',
  violetSoft: '#cfc0e8',
} as const;

/** Числовые «текстовые» цвета — для Graphics (fillStyle / lineStyle). */
export const CN = {
  textDim: 0x9aa0a3,
  textFaint: 0x62686d,
  textBright: 0xe9e9e2,
  cyanSoft: 0x5db6d2,
  greenSoft: 0xb9f22c,
  redSoft: 0xf08a7c,
  amberSoft: 0xf4c96e,
  violetSoft: 0xcfc0e8,
  ink: 0xe9e9e2,
  inkSoft: 0xc9ccc7,
  inkDim: 0x93989d,
} as const;

/** Размеры шрифтов. */
export const FS = {
  micro: 11,
  small: 13,
  base: 15,
  mid: 17,
  h: 20,
  big: 26,
  hero: 40,
} as const;

/** Радиусы — «бункер»: почти прямые углы, скошенные грани вместо скруглений. */
export const R = {
  sm: 4,
  md: 6,
  lg: 9,
  xl: 12,
} as const;

/** Зерно/помехи стиля — общие для всех сцен. */
export const GRUNGE = {
  grid: 0, // сетки-миллиметровки больше нет: бетон, не тетрадь
  gridAlpha: 0,
  grainAlpha: 0.06,
  vignette: 0.42,
  fogAlpha: 0.05,
  wax: 0x8e2a20,
  tape: '#8f948a',
  stencil: 0xb9f22c, // граффити-трафареты на стенах
  stencilAlpha: 0.07,
} as const;
