// 水墨印章成就系統：隨歸卷數與「定・拓・縮・願」四藝體悟自動解鎖並保存進度
import type { FourArtKey } from './stories';

export const REFLECTION_STORAGE_KEY = 'xiaoyou_art_reflections_v1';
export const EARNED_SEALS_STORAGE_KEY = 'xiaoyou_earned_seals_v1';

export type SealCategory = 'volumes' | 'arts';
export type SealShape = 'square' | 'round';
export type SealColorKey = 'cinnabar' | 'jade' | 'cobalt' | 'slate' | 'gold' | 'imperial';

export interface InkSealDef {
  id: string;
  characters: string; // 二字篆意印文
  name: string;
  category: SealCategory;
  shape: SealShape;
  colorKey: SealColorKey;
  tiltDeg: number;
  requirement: string;
  lore: string;
  getProgress: (cleared: string[], reflections: Record<string, number>) => {
    current: number;
    target: number;
    unlocked: boolean;
  };
}

const countDistinctArts = (reflections: Record<string, number>): Set<FourArtKey> => {
  const result = new Set<FourArtKey>();
  for (const key of Object.keys(reflections)) {
    const [, art] = key.split(':');
    if (art === '定' || art === '拓' || art === '縮' || art === '願') {
      result.add(art);
    }
  }
  return result;
};

const hasArtReflection = (reflections: Record<string, number>, art: FourArtKey): boolean =>
  Object.keys(reflections).some((key) => key.endsWith(`:${art}`));

export const INK_SEALS: InkSealDef[] = [
  // 卷冊里程五印
  {
    id: 'first_scroll',
    characters: '初酉',
    name: '初開一卷',
    category: 'volumes',
    shape: 'square',
    colorKey: 'cinnabar',
    tiltDeg: -2.5,
    requirement: '通關任意 1 卷可遊玩關卡',
    lore: '推開小酉石穴第一頁，學會帶一盞暖燈走入晚唐風雪。',
    getProgress: (cleared) => ({
      current: Math.min(1, cleared.length),
      target: 1,
      unlocked: cleared.length >= 1,
    }),
  },
  {
    id: 'three_scrolls',
    characters: '三餘',
    name: '三卷漸明',
    category: 'volumes',
    shape: 'round',
    colorKey: 'slate',
    tiltDeg: 2.2,
    requirement: '累計歸卷 3 卷',
    lore: '冬者歲之餘，夜者日之餘，陰雨者時之餘——漸通奇譚脈絡。',
    getProgress: (cleared) => ({
      current: Math.min(3, cleared.length),
      target: 3,
      unlocked: cleared.length >= 3,
    }),
  },
  {
    id: 'wang_linu',
    characters: '園安',
    name: '胸中亭榭',
    category: 'volumes',
    shape: 'square',
    colorKey: 'jade',
    tiltDeg: -1.8,
    requirement: '通關前集第 4 卷〈胸中亭榭〉',
    lore: '園毀人安，去見真山真水。願王力奴的手臂只曬今天的陽光。',
    getProgress: (cleared) => ({
      current: cleared.includes('vol4') ? 1 : 0,
      target: 1,
      unlocked: cleared.includes('vol4'),
    }),
  },
  {
    id: 'chess_truth',
    characters: '貶誤',
    name: '棋局溫情',
    category: 'volumes',
    shape: 'round',
    colorKey: 'cobalt',
    tiltDeg: 2.8,
    requirement: '通關續集第 8 卷〈自動鬼棋盤〉',
    lore: '照破無靈光之機關，看見老棋呆故意輸棋的祖孫體貼。',
    getProgress: (cleared) => ({
      current: cleared.includes('seq8') ? 1 : 0,
      target: 1,
      unlocked: cleared.includes('seq8'),
    }),
  },
  {
    id: 'all_six',
    characters: '酉陽',
    name: '萬卷歸架',
    category: 'volumes',
    shape: 'square',
    colorKey: 'imperial',
    tiltDeg: -1.2,
    requirement: '累計歸卷 6 個可遊玩卷章',
    lore: '三十卷水墨蝴蝶飛返石架，化為《酉陽雜俎》流傳千古。',
    getProgress: (cleared) => ({
      current: Math.min(6, cleared.length),
      target: 6,
      unlocked: cleared.length >= 6,
    }),
  },

  // 定拓縮願四藝五印
  {
    id: 'art_ding',
    characters: '心定',
    name: '定之印',
    category: 'arts',
    shape: 'square',
    colorKey: 'slate',
    tiltDeg: 1.8,
    requirement: '於任意卷目完成【定】之心語抉擇',
    lore: '見實則擊，見妄則收；最難的一擊往往是停手放下。',
    getProgress: (_, reflections) => {
      const done = hasArtReflection(reflections, '定');
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'art_ta',
    characters: '留白',
    name: '拓之印',
    category: 'arts',
    shape: 'square',
    colorKey: 'jade',
    tiltDeg: -2.4,
    requirement: '於任意卷目完成【拓】之心語抉擇',
    lore: '暫借他人風景渡河，上岸之後記得洗淨掌心留白。',
    getProgress: (_, reflections) => {
      const done = hasArtReflection(reflections, '拓');
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'art_suo',
    characters: '一寸',
    name: '縮之印',
    category: 'arts',
    shape: 'round',
    colorKey: 'cobalt',
    tiltDeg: 2.1,
    requirement: '於任意卷目完成【縮】之心語抉擇',
    lore: '退後一寸俯身細看，方見酒盞乾坤與桌底藏著的深情。',
    getProgress: (_, reflections) => {
      const done = hasArtReflection(reflections, '縮');
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'art_yuan',
    characters: '敢還',
    name: '願之印',
    category: 'arts',
    shape: 'square',
    colorKey: 'gold',
    tiltDeg: -1.9,
    requirement: '於任意卷目完成【願】之心語抉擇',
    lore: '一願漲一潮，敢借魚骨搭橋，更須敢於回身退願。',
    getProgress: (_, reflections) => {
      const done = hasArtReflection(reflections, '願');
      return { current: done ? 1 : 0, target: 1, unlocked: done };
    },
  },
  {
    id: 'four_arts_master',
    characters: '三昧',
    name: '四藝圓融',
    category: 'arts',
    shape: 'square',
    colorKey: 'imperial',
    tiltDeg: -0.8,
    requirement: '集齊【定・拓・縮・願】全部四枚心印',
    lore: '收放有度、留白自知、大小相依、敢借敢還——已得箇中三昧。',
    getProgress: (_, reflections) => {
      const count = countDistinctArts(reflections).size;
      return { current: count, target: 4, unlocked: count >= 4 };
    },
  },
];

export const SEAL_COLOR_STYLES: Record<
  SealColorKey,
  { border: string; innerBorder: string; bg: string; text: string; ring: string }
> = {
  cinnabar: {
    border: '#c94333',
    innerBorder: '#e27462',
    bg: '#4e1913',
    text: '#ffd8cf',
    ring: 'rgba(209, 69, 51, 0.55)',
  },
  jade: {
    border: '#4db397',
    innerBorder: '#84dac2',
    bg: '#14382f',
    text: '#d6fff2',
    ring: 'rgba(77, 179, 151, 0.5)',
  },
  cobalt: {
    border: '#5f94c9',
    innerBorder: '#9bc4e8',
    bg: '#16283b',
    text: '#dbeeff',
    ring: 'rgba(95, 148, 201, 0.5)',
  },
  slate: {
    border: '#79a8b8',
    innerBorder: '#aed3e0',
    bg: '#172b33',
    text: '#dcf5fc',
    ring: 'rgba(121, 168, 184, 0.5)',
  },
  gold: {
    border: '#d4a64a',
    innerBorder: '#edd086',
    bg: '#382a12',
    text: '#fff0c7',
    ring: 'rgba(212, 166, 74, 0.55)',
  },
  imperial: {
    border: '#e0b860',
    innerBorder: '#d95342',
    bg: '#5c1a14',
    text: '#fff3cf',
    ring: 'rgba(232, 194, 102, 0.65)',
  },
};

export function loadArtReflections(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(REFLECTION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveArtReflections(choices: Record<string, number>): void {
  try {
    window.localStorage.setItem(REFLECTION_STORAGE_KEY, JSON.stringify(choices));
  } catch {
    // ignore storage quota errors
  }
}

export function loadEarnedSealIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(EARNED_SEALS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((s): s is string => typeof s === 'string'));
    }
  } catch {
    // ignore
  }
  return new Set();
}

export function saveEarnedSealIds(ids: Set<string>): void {
  try {
    window.localStorage.setItem(EARNED_SEALS_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

/** 計算目前符合資格的印章並同步寫入已獲得清單，回傳本次「新蓋章」的印章 */
export function syncUnlockedSeals(
  clearedStages: string[],
  reflections: Record<string, number>
): { unlockedIds: Set<string>; newlyEarned: InkSealDef[] } {
  const prevEarned = loadEarnedSealIds();
  const unlockedIds = new Set<string>(prevEarned);
  const newlyEarned: InkSealDef[] = [];

  for (const seal of INK_SEALS) {
    const prog = seal.getProgress(clearedStages, reflections);
    if (prog.unlocked) {
      if (!prevEarned.has(seal.id)) {
        newlyEarned.push(seal);
      }
      unlockedIds.add(seal.id);
    }
  }

  if (newlyEarned.length > 0) {
    saveEarnedSealIds(unlockedIds);
  }

  return { unlockedIds, newlyEarned };
}
