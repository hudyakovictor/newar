/** Размеры игрового холста (логические, вертикальный телефон 1:2.17 ~ 1080×2340 @2x). */
export const GAME_W = 540;
export const GAME_H = 1170;

/** Служебные зоны оболочки. */
export const STATUS_H = 34; // фейковый статус-бар устройства
export const TOPBAR_H = 60; // верхний бар игры (аватар/финансы/настройки)
export const BOTTOMBAR_H = 74; // нижний бар разделов

/** Игровое поле между барами. */
export const FIELD_TOP = STATUS_H + TOPBAR_H;
export const FIELD_BOTTOM = GAME_H - BOTTOMBAR_H;

/** Боковой отступ контента. */
export const MARGIN = 18;
export const SCREEN_W = GAME_W - MARGIN * 2;
