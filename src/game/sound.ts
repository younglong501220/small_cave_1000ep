// 晚唐古琴與琵琶 WebAudio 程式化音效合成與關卡氛圍切換系統
import type { StageKey } from './data';

export interface MusicTrackInfo {
  stageKey: StageKey;
  title: string;
  mode: string;
  instruments: string;
  atmosphere: string;
}

interface StageMusicProfile extends MusicTrackInfo {
  /** 基礎宮商角徵羽音高（Hz） */
  scale: number[];
  /** 低音古琴骨幹音（Hz） */
  bass: number[];
  /** 琵琶與古琴樂句音高索引序列 */
  motif: number[];
  /** 節拍間隔（毫秒） */
  beatMs: number;
  /** 古琴出現機率 */
  guqinProb: number;
  /** 泛音出現機率 */
  harmonicProb: number;
  /** 琵琶輪指機率 */
  lunzhiProb: number;
  /** 環境底噪濾波頻率與音量 */
  ambientFreq: number;
  ambientQ: number;
  ambientVol: number;
  /** 殘響混響量 */
  reverbSend: number;
  /** 演奏音量係數 */
  level: number;
}

export const STAGE_MUSIC_PROFILES: Record<StageKey, StageMusicProfile> = {
  hub: {
    stageKey: 'hub',
    title: '小酉夜讀・洞庭古韻',
    mode: '宮調五聲',
    instruments: '古琴為主・清音偶綴',
    atmosphere: '石室燈暖、松風細微',
    scale: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
    bass: [98.0, 110.0, 146.83, 130.81],
    motif: [0, 3, 4, 3, 1, 2, 0, 5, 4, 3, 1, 0],
    beatMs: 1750,
    guqinProb: 0.78,
    harmonicProb: 0.3,
    lunzhiProb: 0.08,
    ambientFreq: 210,
    ambientQ: 1.4,
    ambientVol: 0.018,
    reverbSend: 0.52,
    level: 0.92,
  },
  vol1: {
    stageKey: 'vol1',
    title: '太白破爐・羽調朔風',
    mode: '羽調五聲',
    instruments: '沉鬱古琴・寒音琵琶',
    atmosphere: '風雪封山、丹爐低鳴',
    scale: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0],
    bass: [82.41, 110.0, 98.0, 73.42],
    motif: [2, 0, 3, 2, 5, 4, 2, 1, 0, 2, 3, 1],
    beatMs: 1480,
    guqinProb: 0.72,
    harmonicProb: 0.2,
    lunzhiProb: 0.16,
    ambientFreq: 380,
    ambientQ: 2.2,
    ambientVol: 0.032,
    reverbSend: 0.48,
    level: 0.95,
  },
  vol4: {
    stageKey: 'vol4',
    title: '曲江寫墨・青綠琵琶',
    mode: '商調五聲',
    instruments: '琵琶應和・溫潤古琴',
    atmosphere: '廢園細雨、竹影輕搖',
    scale: [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [110.0, 146.83, 130.81, 123.47],
    motif: [2, 4, 5, 4, 3, 2, 4, 6, 5, 3, 2, 0],
    beatMs: 1120,
    guqinProb: 0.56,
    harmonicProb: 0.24,
    lunzhiProb: 0.28,
    ambientFreq: 300,
    ambientQ: 1.8,
    ambientVol: 0.02,
    reverbSend: 0.44,
    level: 0.92,
  },
  vol2: {
    stageKey: 'vol2',
    title: '坊夜飛丸・清商逐影',
    mode: '商調急拍',
    instruments: '疾彈琵琶・低沉古琴',
    atmosphere: '長安宵禁、斗拱風聲',
    scale: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bass: [98.0, 110.0, 82.41, 130.81],
    motif: [4, 2, 3, 5, 4, 2, 1, 3, 6, 4, 2, 0],
    beatMs: 860,
    guqinProb: 0.46,
    harmonicProb: 0.16,
    lunzhiProb: 0.36,
    ambientFreq: 420,
    ambientQ: 2.0,
    ambientVol: 0.024,
    reverbSend: 0.42,
    level: 0.93,
  },
  vol3: {
    stageKey: 'vol3',
    title: '東市行詩・白傳琴韻',
    mode: '徵調舒緩',
    instruments: '古琴吟揉・細碎琵琶',
    atmosphere: '燭影針肆、詩墨生香',
    scale: [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
    bass: [110.0, 146.83, 123.47, 98.0],
    motif: [0, 3, 4, 5, 4, 3, 2, 4, 6, 5, 3, 1],
    beatMs: 1220,
    guqinProb: 0.72,
    harmonicProb: 0.28,
    lunzhiProb: 0.18,
    ambientFreq: 260,
    ambientQ: 1.5,
    ambientVol: 0.016,
    reverbSend: 0.5,
    level: 0.91,
  },
  vol5: {
    stageKey: 'vol5',
    title: '古塔地獄變・無色鐘磬',
    mode: '羽調深沉',
    instruments: '沉鬱古琴・泛音如磬',
    atmosphere: '素壁風暴、朱砂一筆',
    scale: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0],
    bass: [73.42, 87.31, 98.0, 110.0],
    motif: [0, 2, 1, 3, 5, 3, 2, 0, 4, 2, 1, 0],
    beatMs: 1580,
    guqinProb: 0.82,
    harmonicProb: 0.34,
    lunzhiProb: 0.12,
    ambientFreq: 320,
    ambientQ: 2.6,
    ambientVol: 0.03,
    reverbSend: 0.64,
    level: 0.94,
  },
  vol6: {
    stageKey: 'vol6',
    title: '沁州木僧・齒輪清音',
    mode: '宮調工巧',
    instruments: '規整琵琶・木質泛音',
    atmosphere: '松香工房、銅輪輕轉',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 164.81, 196.0, 146.83],
    motif: [0, 2, 4, 3, 2, 1, 3, 5, 4, 2, 1, 0],
    beatMs: 960,
    guqinProb: 0.54,
    harmonicProb: 0.36,
    lunzhiProb: 0.22,
    ambientFreq: 280,
    ambientQ: 1.6,
    ambientVol: 0.014,
    reverbSend: 0.38,
    level: 0.9,
  },
  vol7: {
    stageKey: 'vol7',
    title: '寒潭木獺・泉石鳴玉',
    mode: '角調清澈',
    instruments: '古琴泛音・跳脫琵琶',
    atmosphere: '奇泉泠泠、碧潭倒影',
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [123.47, 164.81, 146.83, 196.0],
    motif: [2, 4, 6, 5, 4, 2, 3, 5, 7, 5, 4, 1],
    beatMs: 1080,
    guqinProb: 0.58,
    harmonicProb: 0.52,
    lunzhiProb: 0.2,
    ambientFreq: 480,
    ambientQ: 2.8,
    ambientVol: 0.022,
    reverbSend: 0.58,
    level: 0.89,
  },
  vol8: {
    stageKey: 'vol8',
    title: '涼州木鳶・長風破雲',
    mode: '徵調高遠',
    instruments: '昂揚輪指・開闊泛音',
    atmosphere: '佛塔百丈、白雲浩渺',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [110.0, 130.81, 146.83, 196.0],
    motif: [0, 3, 5, 6, 8, 6, 5, 3, 4, 6, 7, 5],
    beatMs: 1140,
    guqinProb: 0.62,
    harmonicProb: 0.44,
    lunzhiProb: 0.34,
    ambientFreq: 360,
    ambientQ: 1.2,
    ambientVol: 0.028,
    reverbSend: 0.6,
    level: 0.94,
  },
  vol9: {
    stageKey: 'vol9',
    title: '屏風踏歌・楓影撥絃',
    mode: '宮調清麗',
    instruments: '輕盈琵琶・古琴泛音',
    atmosphere: '秋葉入畫、屏影重疊',
    scale: [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
    bass: [110.0, 146.83, 130.81, 98.0],
    motif: [1, 3, 4, 2, 5, 4, 3, 1, 2, 4, 6, 4],
    beatMs: 980,
    guqinProb: 0.56,
    harmonicProb: 0.32,
    lunzhiProb: 0.28,
    ambientFreq: 310,
    ambientQ: 1.8,
    ambientVol: 0.018,
    reverbSend: 0.48,
    level: 0.91,
  },
  vol10: {
    stageKey: 'vol10',
    title: '鼻中樂神・陶笛雅樂',
    mode: '角調明朗',
    instruments: '節拍琵琶・泛音清唱',
    atmosphere: '雅樂書齋、舞草搖曳',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 146.83, 196.0, 164.81],
    motif: [0, 2, 4, 5, 4, 2, 3, 5, 6, 4, 2, 0],
    beatMs: 840,
    guqinProb: 0.48,
    harmonicProb: 0.46,
    lunzhiProb: 0.26,
    ambientFreq: 420,
    ambientQ: 2.1,
    ambientVol: 0.016,
    reverbSend: 0.44,
    level: 0.92,
  },
  vol12: {
    stageKey: 'vol12',
    title: '巴蜀寸山・荒祠鏡影',
    mode: '羽調凜冽',
    instruments: '古琴重按・急促輪指',
    atmosphere: '洞庭荒祠、時間凝止',
    scale: [174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0],
    bass: [87.31, 110.0, 98.0, 73.42],
    motif: [0, 3, 2, 4, 5, 3, 1, 2, 4, 2, 1, 0],
    beatMs: 1320,
    guqinProb: 0.78,
    harmonicProb: 0.24,
    lunzhiProb: 0.3,
    ambientFreq: 340,
    ambientQ: 2.4,
    ambientVol: 0.028,
    reverbSend: 0.58,
    level: 0.94,
  },
  vol13: {
    stageKey: 'vol13',
    title: '淮南鬼市・買夢銅錢',
    mode: '商調幽詭',
    instruments: '散音古琴・疏落琵琶',
    atmosphere: '地下燈影、樓閣摺疊',
    scale: [196.0, 233.08, 261.63, 293.66, 349.23, 392.0, 466.16, 523.25],
    bass: [98.0, 116.54, 130.81, 87.31],
    motif: [0, 2, 1, 4, 3, 1, 2, 5, 4, 2, 1, 0],
    beatMs: 1260,
    guqinProb: 0.7,
    harmonicProb: 0.34,
    lunzhiProb: 0.18,
    ambientFreq: 250,
    ambientQ: 2.0,
    ambientVol: 0.025,
    reverbSend: 0.62,
    level: 0.9,
  },
  vol14: {
    stageKey: 'vol14',
    title: '夢中海棠・雙時琴語',
    mode: '宮調柔婉',
    instruments: '古琴吟揉・露滴泛音',
    atmosphere: '三十年前、海棠帶露',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [110.0, 130.81, 146.83, 123.47],
    motif: [2, 4, 5, 3, 4, 2, 1, 3, 5, 4, 2, 0],
    beatMs: 1380,
    guqinProb: 0.76,
    harmonicProb: 0.48,
    lunzhiProb: 0.14,
    ambientFreq: 290,
    ambientQ: 1.5,
    ambientVol: 0.017,
    reverbSend: 0.56,
    level: 0.9,
  },
  vol15: {
    stageKey: 'vol15',
    title: '永夜元宵・交夢破曉',
    mode: '徵調宏暖',
    instruments: '琴瑟和鳴・燈火輪指',
    atmosphere: '萬燈共鳴、微曦初照',
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [123.47, 146.83, 164.81, 196.0],
    motif: [0, 2, 4, 6, 5, 4, 3, 5, 7, 6, 4, 2],
    beatMs: 1080,
    guqinProb: 0.64,
    harmonicProb: 0.42,
    lunzhiProb: 0.32,
    ambientFreq: 330,
    ambientQ: 1.3,
    ambientVol: 0.02,
    reverbSend: 0.55,
    level: 0.94,
  },
  vol11: {
    stageKey: 'vol11',
    title: '青瓷長須・泛音浮碧',
    mode: '角調五聲',
    instruments: '古琴泛音・水滴琵琶',
    atmosphere: '酒盞幽微、碧波輕漾',
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
    bass: [123.47, 146.83, 164.81, 110.0],
    motif: [3, 5, 7, 6, 5, 3, 4, 6, 8, 5, 3, 2],
    beatMs: 1020,
    guqinProb: 0.5,
    harmonicProb: 0.58,
    lunzhiProb: 0.2,
    ambientFreq: 520,
    ambientQ: 3.1,
    ambientVol: 0.022,
    reverbSend: 0.62,
    level: 0.88,
  },
  vol18: {
    stageKey: 'vol18',
    title: '南海魚骨・潮音琵琶',
    mode: '徵調五聲',
    instruments: '輪指琵琶・低弦古琴',
    atmosphere: '海潮拍岸、金波浩蕩',
    scale: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [98.0, 130.81, 146.83, 82.41],
    motif: [0, 3, 5, 4, 6, 5, 3, 2, 0, 4, 3, 1],
    beatMs: 920,
    guqinProb: 0.52,
    harmonicProb: 0.16,
    lunzhiProb: 0.42,
    ambientFreq: 260,
    ambientQ: 0.9,
    ambientVol: 0.036,
    reverbSend: 0.5,
    level: 0.96,
  },
  vol16: {
    stageKey: 'vol16',
    title: '吳洞溶泉・金鱗浮潮',
    mode: '角調深澈',
    instruments: '泛音古琴・水波輪指',
    atmosphere: '溶洞回聲、金眼紅鰭',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [110.0, 130.81, 164.81, 146.83],
    motif: [2, 4, 3, 5, 6, 4, 2, 1, 3, 5, 4, 0],
    beatMs: 1120,
    guqinProb: 0.62,
    harmonicProb: 0.48,
    lunzhiProb: 0.24,
    ambientFreq: 420,
    ambientQ: 2.6,
    ambientVol: 0.028,
    reverbSend: 0.68,
    level: 0.92,
  },
  vol17: {
    stageKey: 'vol17',
    title: '鏡崖胡船・波斯鼓雷',
    mode: '商調雄渾',
    instruments: '急彈琵琶・低弦如鼓',
    atmosphere: '寶船夜航、雷雲滾動',
    scale: [196.0, 233.08, 261.63, 293.66, 349.23, 392.0, 466.16, 523.25],
    bass: [98.0, 130.81, 116.54, 87.31],
    motif: [0, 3, 4, 6, 5, 3, 2, 4, 5, 3, 1, 0],
    beatMs: 880,
    guqinProb: 0.5,
    harmonicProb: 0.22,
    lunzhiProb: 0.44,
    ambientFreq: 310,
    ambientQ: 1.1,
    ambientVol: 0.032,
    reverbSend: 0.54,
    level: 0.95,
  },
  vol19: {
    stageKey: 'vol19',
    title: '葬骨還海・怒潮歸寂',
    mode: '羽調蒼茫',
    instruments: '沉鬱古琴・長韻泛音',
    atmosphere: '白礁巨浪、釋然破曉',
    scale: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0],
    bass: [82.41, 110.0, 98.0, 73.42],
    motif: [0, 2, 4, 3, 2, 0, 1, 3, 5, 3, 2, 0],
    beatMs: 1460,
    guqinProb: 0.8,
    harmonicProb: 0.36,
    lunzhiProb: 0.16,
    ambientFreq: 240,
    ambientQ: 0.85,
    ambientVol: 0.038,
    reverbSend: 0.64,
    level: 0.94,
  },
  seq1: {
    stageKey: 'seq1',
    title: '西市牢丸・燈火煙火',
    mode: '宮調溫煦',
    instruments: '輕快琵琶・暖音古琴',
    atmosphere: '長安晚市、蒸籠生香',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 146.83, 196.0, 164.81],
    motif: [0, 2, 4, 3, 5, 4, 2, 1, 3, 4, 2, 0],
    beatMs: 900,
    guqinProb: 0.52,
    harmonicProb: 0.24,
    lunzhiProb: 0.28,
    ambientFreq: 360,
    ambientQ: 1.5,
    ambientVol: 0.015,
    reverbSend: 0.36,
    level: 0.91,
  },
  seq2: {
    stageKey: 'seq2',
    title: '櫻桃酪蜜・巷暖花開',
    mode: '徵調甘潤',
    instruments: '點撥琵琶・吟揉古琴',
    atmosphere: '沁州小巷、春櫻落盞',
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [123.47, 146.83, 164.81, 196.0],
    motif: [1, 3, 4, 5, 3, 2, 4, 6, 5, 3, 2, 1],
    beatMs: 1020,
    guqinProb: 0.62,
    harmonicProb: 0.34,
    lunzhiProb: 0.22,
    ambientFreq: 330,
    ambientQ: 1.6,
    ambientVol: 0.014,
    reverbSend: 0.42,
    level: 0.9,
  },
  seq3: {
    stageKey: 'seq3',
    title: '碧筩荷酒・月下笑散',
    mode: '角調清逸',
    instruments: '古琴泛音・疏落琵琶',
    atmosphere: '荷風送爽、碧波月圓',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [110.0, 146.83, 130.81, 98.0],
    motif: [2, 4, 5, 6, 4, 3, 2, 4, 5, 3, 1, 0],
    beatMs: 1240,
    guqinProb: 0.72,
    harmonicProb: 0.5,
    lunzhiProb: 0.14,
    ambientFreq: 460,
    ambientQ: 2.2,
    ambientVol: 0.018,
    reverbSend: 0.58,
    level: 0.9,
  },
  seq4: {
    stageKey: 'seq4',
    title: '龍膏暖酒・寒渡燈暖',
    mode: '羽調溫厚',
    instruments: '醇厚古琴・緩撥琵琶',
    atmosphere: '冬夜江風、炭爐微暖',
    scale: [196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88],
    bass: [98.0, 123.47, 110.0, 146.83],
    motif: [0, 2, 3, 2, 4, 3, 1, 2, 5, 3, 2, 0],
    beatMs: 1280,
    guqinProb: 0.78,
    harmonicProb: 0.3,
    lunzhiProb: 0.16,
    ambientFreq: 260,
    ambientQ: 1.4,
    ambientVol: 0.022,
    reverbSend: 0.52,
    level: 0.92,
  },
  seq5: {
    stageKey: 'seq5',
    title: '波斯三勒・南海商歌',
    mode: '商調明朗',
    instruments: '輪指琵琶・亮音古琴',
    atmosphere: '海館燈彩、異果甘香',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
    bass: [110.0, 130.81, 164.81, 146.83],
    motif: [0, 3, 4, 6, 5, 4, 2, 3, 5, 4, 2, 0],
    beatMs: 920,
    guqinProb: 0.54,
    harmonicProb: 0.28,
    lunzhiProb: 0.38,
    ambientFreq: 350,
    ambientQ: 1.2,
    ambientVol: 0.02,
    reverbSend: 0.46,
    level: 0.93,
  },
  seq6: {
    stageKey: 'seq6',
    title: '假仙夜飛・廢園俏調',
    mode: '宮調詼諧',
    instruments: '點撥琵琶・輕靈泛音',
    atmosphere: '槐影浮動、絲滑趣聲',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 164.81, 146.83, 196.0],
    motif: [2, 4, 3, 5, 4, 1, 2, 4, 6, 4, 3, 0],
    beatMs: 820,
    guqinProb: 0.44,
    harmonicProb: 0.32,
    lunzhiProb: 0.28,
    ambientFreq: 400,
    ambientQ: 1.9,
    ambientVol: 0.016,
    reverbSend: 0.36,
    level: 0.9,
  },
  seq7: {
    stageKey: 'seq7',
    title: '山廟石佛・午陽釋疑',
    mode: '角調清朗',
    instruments: '澄澈古琴・泛音點綴',
    atmosphere: '正午貓瞳、蜂蠟融紅',
    scale: [246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [123.47, 146.83, 164.81, 110.0],
    motif: [0, 3, 5, 4, 2, 3, 4, 6, 5, 3, 2, 0],
    beatMs: 1100,
    guqinProb: 0.68,
    harmonicProb: 0.46,
    lunzhiProb: 0.14,
    ambientFreq: 310,
    ambientQ: 1.7,
    ambientVol: 0.018,
    reverbSend: 0.54,
    level: 0.9,
  },
  seq8: {
    stageKey: 'seq8',
    title: '江陵棋局・茶樓琵琶',
    mode: '宮調輕快',
    instruments: '點撥琵琶・對談古琴',
    atmosphere: '木樓茶香、落子清脆',
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [130.81, 146.83, 164.81, 196.0],
    motif: [0, 2, 3, 5, 4, 3, 2, 1, 3, 4, 6, 3],
    beatMs: 880,
    guqinProb: 0.45,
    harmonicProb: 0.14,
    lunzhiProb: 0.24,
    ambientFreq: 340,
    ambientQ: 1.5,
    ambientVol: 0.012,
    reverbSend: 0.3,
    level: 0.9,
  },
  seq9: {
    stageKey: 'seq9',
    title: '鬼火林夜・雛梟輕啼',
    mode: '商調空靈',
    instruments: '幽靜古琴・泛音如星',
    atmosphere: '腐木磷光、貓頭鷹窩',
    scale: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bass: [98.0, 110.0, 130.81, 82.41],
    motif: [1, 3, 2, 4, 5, 3, 1, 2, 4, 2, 0, 1],
    beatMs: 1180,
    guqinProb: 0.66,
    harmonicProb: 0.44,
    lunzhiProb: 0.16,
    ambientFreq: 420,
    ambientQ: 2.0,
    ambientVol: 0.019,
    reverbSend: 0.56,
    level: 0.9,
  },
  seq10: {
    stageKey: 'seq10',
    title: '滄海放龜・千卷圓滿',
    mode: '宮調浩瀚',
    instruments: '琴瑟和鳴・明朗輪指',
    atmosphere: '南海朝陽、三十卷齊',
    scale: [220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bass: [110.0, 146.83, 164.81, 196.0],
    motif: [0, 2, 4, 5, 7, 6, 4, 5, 8, 6, 4, 2],
    beatMs: 1080,
    guqinProb: 0.72,
    harmonicProb: 0.46,
    lunzhiProb: 0.34,
    ambientFreq: 300,
    ambientQ: 1.0,
    ambientVol: 0.028,
    reverbSend: 0.58,
    level: 0.95,
  },
  vol20: {
    stageKey: 'vol20',
    title: '歸卷晨光・太白合鳴',
    mode: '徵羽融和',
    instruments: '琴瑟齊鳴・破曉琵琶',
    atmosphere: '萬卷化蝶、山腳晨曦',
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
    bass: [110.0, 146.83, 130.81, 98.0],
    motif: [0, 2, 4, 6, 5, 4, 3, 5, 7, 6, 4, 2],
    beatMs: 1320,
    guqinProb: 0.8,
    harmonicProb: 0.42,
    lunzhiProb: 0.2,
    ambientFreq: 280,
    ambientQ: 1.2,
    ambientVol: 0.02,
    reverbSend: 0.58,
    level: 0.95,
  },
};

const CHIME_PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: AudioNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private activeStageBus: GainNode | null = null;
  private muted = false;
  private currentStage: StageKey = 'hub';
  private bgmTimer: number | null = null;
  private stepIndex = 0;

  public init(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // 主輸出與柔化壓縮器
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
      compressor.attack.setValueAtTime(0.015, ctx.currentTime);
      compressor.release.setValueAtTime(0.28, ctx.currentTime);

      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(this.muted ? 0.0001 : 0.85, ctx.currentTime);

      const warmth = ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.setValueAtTime(6200, ctx.currentTime);
      warmth.Q.setValueAtTime(0.5, ctx.currentTime);

      compressor.connect(warmth);
      warmth.connect(masterGain);
      masterGain.connect(ctx.destination);
      this.masterGain = compressor;

      // 程式化空間殘響（石室／山洞／茶樓溫潤尾韻）
      const reverb = ctx.createConvolver();
      reverb.buffer = this.createReverbBuffer(ctx, 2.4, 2.6);
      const reverbGain = ctx.createGain();
      reverbGain.gain.setValueAtTime(0.45, ctx.currentTime);
      reverb.connect(reverbGain);
      reverbGain.connect(compressor);
      this.reverbNode = reverb;
      this.reverbGain = reverbGain;

      // 白噪聲緩衝（撥弦瞬態 + 風雪／海潮／石室環境底噪）
      this.noiseBuffer = this.createNoiseBuffer(ctx, 2.5);

      // 環境氛圍底噪循環
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = this.noiseBuffer;
      ambSrc.loop = true;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'bandpass';
      const ambGain = ctx.createGain();
      ambGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(compressor);
      ambSrc.start();

      this.ambientSource = ambSrc;
      this.ambientFilter = ambFilter;
      this.ambientGain = ambGain;

      this.setupStageBus(this.currentStage);
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (this.bgmTimer === null) {
      this.scheduleLoop(this.currentStage);
    }
  }

  public getCurrentTrack(): MusicTrackInfo {
    const p = STAGE_MUSIC_PROFILES[this.currentStage];
    return {
      stageKey: p.stageKey,
      title: p.title,
      mode: p.mode,
      instruments: p.instruments,
      atmosphere: p.atmosphere,
    };
  }

  /** 切換關卡時平滑交叉淡入淡出古琴與琵琶氛圍曲目 */
  public setStageMusic(stageKey: StageKey): void {
    const changed = this.currentStage !== stageKey;
    this.currentStage = stageKey;
    if (!this.ctx || !this.masterGain) return;
    if (!changed && this.activeStageBus) return;

    this.stepIndex = 0;
    this.setupStageBus(stageKey);
    this.scheduleLoop(stageKey);

    // 切場時輕彈一記該曲目的定音古琴泛音，讓過場更有儀式感
    const profile = STAGE_MUSIC_PROFILES[stageKey];
    if (!this.muted) {
      const tonic = profile.scale[0] * 2;
      this.playGuqinHarmonic(tonic, 0.05, 2.8, this.activeStageBus ?? this.masterGain);
    }
  }

  private setupStageBus(stageKey: StageKey): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const profile = STAGE_MUSIC_PROFILES[stageKey];

    // 淡出舊關卡總線
    if (this.activeStageBus) {
      const oldBus = this.activeStageBus;
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setValueAtTime(Math.max(0.0001, oldBus.gain.value), now);
      oldBus.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      window.setTimeout(() => {
        try {
          oldBus.disconnect();
        } catch {
          // already disconnected
        }
      }, 1500);
    }

    // 建立新關卡總線並淡入
    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.exponentialRampToValueAtTime(profile.level, now + 1.45);
    bus.connect(this.masterGain);
    if (this.reverbNode) {
      bus.connect(this.reverbNode);
    }
    this.activeStageBus = bus;

    if (this.reverbGain) {
      this.reverbGain.gain.cancelScheduledValues(now);
      this.reverbGain.gain.setValueAtTime(Math.max(0.05, this.reverbGain.gain.value), now);
      this.reverbGain.gain.linearRampToValueAtTime(profile.reverbSend, now + 1.2);
    }

    if (this.ambientFilter && this.ambientGain) {
      this.ambientFilter.frequency.cancelScheduledValues(now);
      this.ambientFilter.Q.cancelScheduledValues(now);
      this.ambientFilter.frequency.linearRampToValueAtTime(profile.ambientFreq, now + 1.4);
      this.ambientFilter.Q.linearRampToValueAtTime(profile.ambientQ, now + 1.4);

      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.setValueAtTime(Math.max(0.0001, this.ambientGain.gain.value), now);
      this.ambientGain.gain.linearRampToValueAtTime(
        this.muted ? 0.0001 : profile.ambientVol,
        now + 1.6
      );
    }
  }

  private scheduleLoop(stageKey: StageKey): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    const profile = STAGE_MUSIC_PROFILES[stageKey];
    const tick = () => {
      if (this.muted || !this.ctx || document.hidden || this.ctx.state !== 'running') return;
      const p = STAGE_MUSIC_PROFILES[this.currentStage];
      const bus = this.activeStageBus ?? this.masterGain;
      if (!bus) return;

      const idx = this.stepIndex++;
      const motifNoteIdx = p.motif[idx % p.motif.length];
      const freq = p.scale[motifNoteIdx % p.scale.length];

      // 1) 每 4 拍鋪陳古琴低音骨幹弦
      if (idx % 4 === 0 && Math.random() < 0.88) {
        const bassFreq = p.bass[Math.floor(idx / 4) % p.bass.length];
        const slideTo = Math.random() < 0.35 ? bassFreq * (Math.random() < 0.5 ? 1.122 : 0.944) : undefined;
        this.playGuqinNote(bassFreq, 0.068, 3.2, bus, slideTo);
      }

      // 2) 古琴泛音或吟揉主音
      if (Math.random() < p.guqinProb) {
        if (Math.random() < p.harmonicProb) {
          this.playGuqinHarmonic(freq * 2, 0.044, 2.5, bus);
        } else {
          const slide =
            Math.random() < 0.28
              ? p.scale[(motifNoteIdx + (Math.random() < 0.5 ? 1 : -1) + p.scale.length) % p.scale.length]
              : undefined;
          this.playGuqinNote(freq, 0.056, 2.4, bus, slide);
        }
      }

      // 3) 琵琶點撥與輪指（lunzhi）交織晚唐節奏
      if (Math.random() < p.lunzhiProb) {
        const pipaFreq = freq * (Math.random() < 0.35 ? 2 : 1);
        const offsetSec = 0.08 + Math.random() * 0.2;
        this.playPipaLunzhi(pipaFreq, 0.042, offsetSec, bus);
      } else if (Math.random() < 0.56) {
        const altNote = p.scale[(motifNoteIdx + (Math.random() < 0.45 ? 2 : 0)) % p.scale.length];
        const offsetSec = Math.random() < 0.5 ? 0 : (p.beatMs / 1000) * 0.48;
        this.playPipaNote(altNote * (Math.random() < 0.45 ? 2 : 1), 0.048, 0.85, bus, offsetSec);
      }
    };

    // 先延遲半拍輕輕起音，避免與切場泛音擁擠
    this.bgmTimer = window.setInterval(tick, profile.beatMs);
  }

  /** 古琴絲弦撥奏（木腔瞬態 + 低通衰減 + 吟揉微顫與走音滑弦） */
  public playGuqinNote(
    freq: number,
    vol = 0.065,
    dur = 2.6,
    target?: AudioNode,
    slideToFreq?: number,
    delaySec = 0
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = target ?? this.activeStageBus ?? this.masterGain;
    const t0 = ctx.currentTime + delaySec;

    // 絲弦基音與溫潤泛音
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.32, t0);

    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 2, t0);

    if (slideToFreq) {
      // 左手滑音（上滑／下滑）
      const slideStart = t0 + dur * 0.16;
      const slideEnd = t0 + dur * 0.48;
      osc1.frequency.setValueAtTime(freq, slideStart);
      osc1.frequency.exponentialRampToValueAtTime(slideToFreq, slideEnd);
      osc2.frequency.setValueAtTime(freq * 2, slideStart);
      osc2.frequency.exponentialRampToValueAtTime(slideToFreq * 2, slideEnd);
    }

    // 吟揉（yin-nao）微幅揉弦
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(3.6 + Math.random() * 1.1, t0);
    lfoGain.gain.setValueAtTime(0.001, t0);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.007, t0 + 0.32);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.002, t0 + dur);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2800, freq * 5.2), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.45), t0 + dur);
    filter.Q.setValueAtTime(1.6, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.022);
    gain.gain.exponentialRampToValueAtTime(vol * 0.42, t0 + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc1.start(t0);
    osc2.start(t0);
    lfo.start(t0);
    osc1.stop(t0 + dur + 0.08);
    osc2.stop(t0 + dur + 0.08);
    lfo.stop(t0 + dur + 0.08);

    // 輕微指腹擦弦聲
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(Math.min(1800, freq * 3.5), t0);
      nf.Q.setValueAtTime(3.2, t0);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.16, t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(dest);
      n.start(t0);
      n.stop(t0 + 0.07);
    }
  }

  /** 古琴泛音（清冷晶瑩、如珠落玉盤） */
  public playGuqinHarmonic(
    freq: number,
    vol = 0.05,
    dur = 2.6,
    target?: AudioNode,
    delaySec = 0
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = target ?? this.activeStageBus ?? this.masterGain;
    const t0 = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    const over = ctx.createOscillator();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2.002, t0);
    const overG = ctx.createGain();
    overG.gain.setValueAtTime(0.2, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    over.connect(overG);
    overG.connect(gain);
    gain.connect(dest);

    osc.start(t0);
    over.start(t0);
    osc.stop(t0 + dur + 0.06);
    over.stop(t0 + dur + 0.06);
  }

  /** 琵琶清脆彈撥（梨木琴箱共鳴與指甲銳利起音） */
  public playPipaNote(
    freq: number,
    vol = 0.055,
    dur = 0.9,
    target?: AudioNode,
    delaySec = 0
  ): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const dest = target ?? this.activeStageBus ?? this.masterGain;
    const t0 = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 1.004, t0);
    osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.03);

    const body = ctx.createBiquadFilter();
    body.type = 'bandpass';
    body.frequency.setValueAtTime(Math.min(3600, freq * 2.6), t0);
    body.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.35), t0 + dur * 0.7);
    body.Q.setValueAtTime(1.5, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(vol * 0.28, t0 + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(body);
    body.connect(gain);
    gain.connect(dest);

    osc.start(t0);
    osc.stop(t0 + dur + 0.04);

    // 撥片瞬態脆響
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'highpass';
      nf.frequency.setValueAtTime(2200, t0);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.22, t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.025);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(dest);
      n.start(t0);
      n.stop(t0 + 0.032);
    }
  }

  /** 琵琶輪指（lunzhi）：快速四連撥細碎流轉 */
  public playPipaLunzhi(
    freq: number,
    vol = 0.042,
    startDelay = 0,
    target?: AudioNode
  ): void {
    const strokes = [0, 0.075, 0.145, 0.215, 0.285];
    const accents = [1, 0.72, 0.85, 0.68, 0.92];
    strokes.forEach((dt, i) => {
      this.playPipaNote(
        freq * (i === strokes.length - 1 ? 1.003 : 1),
        vol * accents[i],
        i === strokes.length - 1 ? 1.05 : 0.42,
        target,
        startDelay + dt
      );
    });
  }

  /** 印章落款儀式音（低沉木印落紙 + 古琴泛音和鳴） */
  public playSealStamp(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 印泥壓紙低音
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(145, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    thudGain.gain.setValueAtTime(0.18, now);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.2);

    // 泛音餘韻雙響（宮—徵）
    this.playGuqinHarmonic(523.25, 0.08, 2.2, this.masterGain, 0.06);
    this.playGuqinHarmonic(783.99, 0.065, 2.5, this.masterGain, 0.16);
    this.playPipaNote(587.33, 0.045, 0.75, this.masterGain, 0.12);
  }

  /** 金剛鸚鵡清脆鳴叫合成（依情緒發出問候／歡喜／啾啾／慶賀叫聲） */
  public playParrotSquawk(mood: 'hello' | 'happy' | 'chirp' | 'celebrate' = 'chirp'): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const triggerCall = (startFreq: number, endFreq: number, dur: number, delay: number, vol: number) => {
      const t0 = now + delay;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + dur);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(28, t0);
      lfoG.gain.setValueAtTime(startFreq * 0.045, t0);
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((startFreq + endFreq) * 0.72, t0);
      filter.Q.setValueAtTime(3.2, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(vol * 0.65, t0 + dur * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + dur + 0.03);
      lfo.stop(t0 + dur + 0.03);
    };

    if (mood === 'celebrate') {
      triggerCall(980, 1420, 0.16, 0, 0.068);
      triggerCall(1180, 1620, 0.18, 0.19, 0.072);
      triggerCall(1040, 1520, 0.22, 0.4, 0.062);
    } else if (mood === 'happy') {
      triggerCall(920, 1340, 0.15, 0, 0.056);
      triggerCall(1120, 1460, 0.16, 0.18, 0.052);
    } else if (mood === 'hello') {
      triggerCall(1160, 820, 0.22, 0, 0.058);
      triggerCall(980, 1280, 0.14, 0.24, 0.044);
    } else {
      triggerCall(1080 + Math.random() * 140, 1320 + Math.random() * 160, 0.11, 0, 0.042);
    }
  }

  public playPluck(freq: number, vol = 0.09, dur = 0.9): void {
    this.playPipaNote(freq, vol * 0.75, dur, this.masterGain ?? undefined);
  }

  public playChime(idx = 0): void {
    const f = CHIME_PENTATONIC[Math.abs(idx) % CHIME_PENTATONIC.length] * 1.5;
    this.playGuqinHarmonic(f, 0.075, 1.5, this.masterGain ?? undefined);
    this.playPipaNote(f * 0.5, 0.032, 0.7, this.masterGain ?? undefined, 0.02);
  }

  public playPellet(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFluteShrink(shrinking: boolean): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(shrinking ? 520 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(shrinking ? 960 : 440, now + 0.35);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playStep(): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.06);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx && this.ambientGain) {
      const profile = STAGE_MUSIC_PROFILES[this.currentStage];
      const now = this.ctx.currentTime;
      this.ambientGain.gain.cancelScheduledValues(now);
      this.ambientGain.gain.linearRampToValueAtTime(
        this.muted ? 0.0001 : profile.ambientVol,
        now + 0.25
      );
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // 柔和粉紅感噪聲
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 2.2;
    }
    return buffer;
  }

  private createReverbBuffer(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const channel = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        channel[i] = (Math.random() * 2 - 1) * env * 0.55;
      }
    }
    return impulse;
  }

  public dispose(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
      } catch {
        // ignore already stopped
      }
      this.ambientSource = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
