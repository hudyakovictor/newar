/**
 * ATLAS — реестр игровых артов «Бдазар-склада».
 * Всё лежит в /public/art, грузится в BootScene, сцены берут через tx()/portrait().
 * Нет файла — не падаем: tx() вернёт null и сцена дорисует процедурный плейсхолдер.
 */
import type Phaser from 'phaser';

const A = '/art';

export const ENTITY_ART = [
  'fake-breakout-phantom',
  'fomo-wraith',
  'headline-titan',
  'honeypot-mimic',
  'hubris-dragon',
  'leverage-goblin',
  'liquidity-hydra',
  'narrative-siren',
  'rug-pull-phantom',
  'whale-syndicate',
] as const;

export const MEDAL_ART = [
  'signal-call',
  'indicator-read',
  'risk-architect',
  'scam-hunter',
  'news-impact',
  'sequencer',
  'multi-tab-case',
  'portfolio-doctor',
  'pattern-spot',
  'exam',
  'estimate',
  'trading-plan',
  'backtest',
] as const;

export const SKILL_CARD_ART = [
  'liquidity-sweep',
  'whale-alert',
  'token-unlock',
  'devils-advocate',
  'honeypot-test',
  'admin-scanner',
  'macro-pulse',
  'contract-shield',
  'fdv-lens',
  'onchain-flow',
] as const;

export const SCENE_ART = [
  '01-coronation-of-the-last-buyer',
  '02-the-exchange-that-could-not-fail',
  '03-the-stablecoin-funeral',
  '04-the-great-airdrop-census',
  '05-the-republic-of-governance',
  '06-the-memecoin-menagerie',
  '07-the-token-unlock-procession',
  '08-the-onchain-confessional',
  '09-the-revenge-traders-tavern',
  '10-the-department-of-expensive-lessons',
  '20-department-of-decentralized-blame',
] as const;

export const WORLD_ART = [
  '11-loss-aversion-wraith-world',
  '12-revenge-wraith-world',
  '13-unlock-titan-world',
  '14-indicator-cult-world',
  '15-confirmation-cult-world',
  '16-meme-mirage-world',
  '17-insider-syndicate-world',
  '18-token-parasite-world',
  '19-black-swan-night-shift',
] as const;

export const PANO_ART = ['01-coronation-plaza', '02-fomo-carnival', '03-aftermath'] as const;
export const TILE_ART = Array.from({ length: 10 }, (_, i) => `tile-${i + 1}`) as readonly string[];
export const ASSISTANT_ART = ['archivarius'] as const;

/** Полный список загрузок: key → url. */
export function atlasManifest(): { key: string; url: string }[] {
  const out: { key: string; url: string }[] = [];
  for (const e of ENTITY_ART) out.push({ key: `ent-${e}`, url: `${A}/entities/entity-${e}.jpg` });
  for (const m of MEDAL_ART) out.push({ key: `medal-${m}`, url: `${A}/medals/${m}.png` });
  for (const c of SKILL_CARD_ART) out.push({ key: `card-${c}`, url: `${A}/cards/${c}.jpg` });
  for (const s of SCENE_ART) out.push({ key: `scene-${s}`, url: `${A}/scenes/${s}.jpg` });
  for (const w of WORLD_ART) out.push({ key: `world-${w}`, url: `${A}/worlds/${w}.jpg` });
  for (const p of PANO_ART) out.push({ key: `pano-${p}`, url: `${A}/pano/${p}.jpg` });
  for (const t of TILE_ART) out.push({ key: `art-${t}`, url: `${A}/tiles/${t}.jpg` });
  for (const a of ASSISTANT_ART) out.push({ key: `assistant-${a}`, url: `${A}/assistant/${a}.jpg` });
  return out;
}

/** Безопасный ключ текстуры: есть — вернуть, нет — null (плейсхолдер рисует вызывающий). */
export function tx(scene: Phaser.Scene, key: string): string | null {
  return scene.textures.exists(key) ? key : null;
}

/** Портрет сущности по id из entities.ts (смягчаем суффиксы и регистр). */
export function entityArtKey(id: string): string {
  const norm = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const exact = ENTITY_ART.find((e) => e === norm);
  if (exact) return `ent-${exact}`;
  // «hydra» → liquidity-hydra, «goblin» → leverage-goblin…
  const fuzzy = ENTITY_ART.find((e) => e.includes(norm) || norm.split('-').some((p) => p.length > 3 && e.includes(p)));
  return fuzzy ? `ent-${fuzzy}` : '';
}

/** Медальон механики/навыка. */
export function medalArtKey(id: string): string {
  const norm = id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const hit = MEDAL_ART.find((m) => m === norm) ?? MEDAL_ART.find((m) => m.includes(norm) || norm.includes(m));
  return hit ? `medal-${hit}` : '';
}

/** Фон «мира» сущности (для карточки бестиария/испытания). */
export function worldArtKey(entityName: string): string {
  const norm = entityName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const parts = norm.split('-').filter((p) => p.length > 3);
  const hit = WORLD_ART.find((w) => parts.some((p) => w.includes(p)));
  return hit ? `world-${hit}` : '';
}

export const A_BASE = A;
