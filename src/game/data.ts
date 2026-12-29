export type StageKey =
  | 'hub'
  | 'vol1'
  | 'vol2'
  | 'vol3'
  | 'vol4'
  | 'vol5'
  | 'vol6'
  | 'vol7'
  | 'vol8'
  | 'vol9'
  | 'vol10'
  | 'vol11'
  | 'vol12'
  | 'vol13'
  | 'vol14'
  | 'vol15'
  | 'vol16'
  | 'vol17'
  | 'vol18'
  | 'vol19'
  | 'vol20'
  | 'seq1'
  | 'seq2'
  | 'seq3'
  | 'seq4'
  | 'seq5'
  | 'seq6'
  | 'seq7'
  | 'seq8'
  | 'seq9'
  | 'seq10';

export type AssetSlotKey =
  | 'player'
  | 'monk'
  | 'girl'
  | 'warrior'
  | 'cat'
  | 'falcon'
  | 'fish'
  | 'pavilion'
  | 'temple'
  | 'tree'
  | 'teapot'
  | 'lantern'
  | 'tablet'
  | 'otter';

export interface VolumeEntry {
  id: string;
  num: string;
  title: string;
  stage: StageKey | null;
  desc: string;
  playable?: boolean;
}

export interface AssetSlotConfig {
  name: string;
  targetHeight: number;
  url: string;
  source: string;
}

export interface MiniMapBox {
  cx: number;
  cz: number;
  hw: number;
  hd: number;
  rotY: number;
  kind: 'floor' | 'wall' | 'obstacle' | 'building' | 'bridge';
}

export interface MiniMapCylinder {
  x: number;
  z: number;
  radius: number;
  kind: 'npc' | 'prop' | 'building' | 'tree' | 'lantern';
}

export interface MiniMapInteractable {
  x: number;
  z: number;
  label: string;
  keyHint: 'E' | 'Q' | 'G' | 'V' | 'X';
  isPortal?: boolean;
}

export interface MiniMapTarget {
  x: number;
  z: number;
  isReal: boolean;
}

export interface MiniMapSnapshot {
  stageKey: StageKey;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  worldRadius: number;
  boxes: MiniMapBox[];
  cylinders: MiniMapCylinder[];
  interactables: MiniMapInteractable[];
  targets: MiniMapTarget[];
}

export interface StageGuideControl {
  key: string;
  action: string;
}

export interface StageGuide {
  stageKey: StageKey;
  volumeLabel: string;
  title: string;
  objective: string;
  controls: StageGuideControl[];
  tip: string;
}

export interface HudSnapshot {
  started: boolean;
  currentStage: StageKey;
  stageTitle: string;
  stageSubtitle: string;
  bugColor: string;
  catTime: number;
  inkInventory: string[];
  is2DWall: boolean;
  isShrunk: boolean;
  eagleMode: boolean;
  mirrorActive: boolean;
  wishCount: number;
  muted: boolean;
  interactPrompt: string | null;
  subtitleSpeaker: string;
  subtitleText: string;
  subtitleVisible: boolean;
  holdRVisible: boolean;
  holdRTitle: string;
  holdRProgress: number;
  endingVisible: boolean;
  clearedStages: string[];
  glbLoaded: number;
  glbTotal: number;
  guideVisible: boolean;
  miniMap: MiniMapSnapshot | null;
  aimTargetLocked: boolean;
  aimTargetIsReal: boolean;
  aimTargetScreen: { x: number; y: number } | null;
  vol1Remaining: number;
  vol1Total: number;
  musicTrackTitle: string;
  musicTrackMode: string;
  musicTrackInstruments: string;
  parrotSpeech: string | null;
  parrotScreen: { x: number; y: number } | null;
}

export const VOLUMES: VolumeEntry[] = [
  { id: 'vol1', num: '前集 1', title: '破爐夜', stage: 'vol1', desc: '太白山風雪丹洞：韋自東護爐、黑貓報更、見實則擊・見妄則收。', playable: true },
  { id: 'vol2', num: '前集 2', title: '飛丸僧', stage: 'vol2', desc: '長安宵禁坊牆：放蒼鷹避護門草，荒寺百尺斗拱飛丸追小飛。', playable: true },
  { id: 'vol3', num: '前集 3', title: '行詩圖', stage: 'vol3', desc: '長安東市針肆：小葛入隊，從葛清背上拓下白居易行詩圖解救執念。', playable: true },
  { id: 'vol4', num: '前集 4', title: '胸中亭榭', stage: 'vol4', desc: '曲江韋氏廢園：拓三幅墨圖（上限三格）、貼牆化墨與投射青綠亭台。', playable: true },
  { id: 'vol5', num: '前集 5', title: '地獄變', stage: 'vol5', desc: '趙景公寺古塔：穿行吳道子無色水墨壁畫風暴，收回【龍腦針墨】。', playable: true },
  { id: 'vol6', num: '前集 6', title: '布施木僧', stage: 'vol6', desc: '沁州工巧坊：小樂入隊，縮小鑽入木僧腹腔齒輪庫取出卡死銅錢。', playable: true },
  { id: 'vol7', num: '前集 7', title: '捉魚木獺', stage: 'vol7', desc: '沁州後山寒潭：擊響奇泉調配重石，讓三隻機關木獺浮水交還木簪。', playable: true },
  { id: 'vol8', num: '前集 8', title: '涼州木鳶', stage: 'vol8', desc: '涼州百丈佛塔：修補木鳶乘雲海滑翔歸鄉，收回【魯般木楔】。', playable: true },
  { id: 'vol9', num: '前集 9', title: '屏風踏歌', stage: 'vol9', desc: '江陵古宅廳堂：轉動六扇屏風角度接通光影，送真實秋葉入畫。', playable: true },
  { id: 'vol10', num: '前集 10', title: '鼻中樂神', stage: 'vol10', desc: '雅樂書齋陶笛：撥琴弦破隔音陣，在舞草節拍跳躍中安慰小樂。', playable: true },
  { id: 'vol11', num: '前集 11', title: '長須國', stage: 'vol11', desc: '洞庭湖畔客棧：縮小潛入青瓷酒盞海底城，踩舞草開閘並倒回真海。', playable: true },
  { id: 'vol12', num: '前集 12', title: '巴蜀盆景', stage: 'vol12', desc: '洞庭荒祠對決：葉限攜鏡崖現身，碎解【寸山瓦盆】停駐的時間。', playable: true },
  { id: 'vol13', num: '前集 13', title: '買夢錢', stage: 'vol13', desc: '淮南地下鬼市：解鎖【願】於重力摺疊樓閣造路，退願歸還原夢。', playable: true },
  { id: 'vol14', num: '前集 14', title: '夢中折花', stage: 'vol14', desc: '城南古宅雙時空：從三十年前的夢裡折回帶露海棠，開啟現實暗格。', playable: true },
  { id: 'vol15', num: '前集 15', title: '兩處同夢', stage: 'vol15', desc: '永不天亮元宵城：四人同夢共鳴，以鏡崖引進晨光收回【交夢玉枕】。', playable: true },
  { id: 'vol16', num: '前集 16', title: '金眼紅鰭', stage: 'vol16', desc: '嶺南吳洞水寨：以翠紡羽衣乘溶洞氣流救族人，計算水位退願。', playable: true },
  { id: 'vol17', num: '前集 17', title: '鏡崖胡船', stage: 'vol17', desc: '南海波斯寶船：晃動船艙以鏡崖鑑別三十件奇寶真偽，擊鼓借雷。', playable: true },
  { id: 'vol18', num: '前集 18', title: '金鞋與海潮', stage: 'vol18', desc: '南海陀汗王城：魚骨造橋引發漲潮，以鏡崖辨妄並「退願」讓大海退潮。', playable: true },
  { id: 'vol19', num: '前集 19', title: '葬骨還海', stage: 'vol19', desc: '海濱怒潮巨礁：救起白瓷化的盧先生，親手鬆手將神魚骨還給大海。', playable: true },
  { id: 'vol20', num: '前集 20', title: '歸千卷', stage: 'vol20', desc: '太白山駐世爐：縮小解凍長安盆景，五更面對同伴幻影長按 R 收手。', playable: true },
  { id: 'seq1', num: '續集 1', title: '籠上牢丸', stage: 'seq1', desc: '〈酒食〉長安西市：親手蒸羊肉籠上牢丸裝入舊食盒，解開潔癖書吏心結。', playable: true },
  { id: 'seq2', num: '續集 2', title: '櫻桃饎與胡餅', stage: 'seq2', desc: '〈酒食〉沁州巷：熬櫻桃酪蜜偷換食盤，化解十年賭氣老木匠師兄弟。', playable: true },
  { id: 'seq3', num: '續集 3', title: '荷葉碧筩酒', stage: 'seq3', desc: '〈酒食〉江陵荷亭：以荷葉連莖吸飲清酒，讓苦思三十年的書生幽魂笑散。', playable: true },
  { id: 'seq4', num: '續集 4', title: '龍膏酒暖寒', stage: 'seq4', desc: '〈酒食〉淮南渡口：調黑亮龍膏暖酒，喚醒賣衣買夢的凍僵老腳夫。', playable: true },
  { id: 'seq5', num: '續集 5', title: '波斯三勒漿', stage: 'seq5', desc: '〈酒食〉南海商館：放鷹尋三勒果釀漿，替沉船失意的老胡商醒酒開智。', playable: true },
  { id: 'seq6', num: '續集 6', title: '假仙夜飛', stage: 'seq6', desc: '〈貶誤〉長安廢園：鏡崖無靈光！放鷹見槐樹蠶絲滑輪，飛丸打落假仙。', playable: true },
  { id: 'seq7', num: '續集 7', title: '石佛流血淚', stage: 'seq7', desc: '〈貶誤〉沁州山廟：見黑貓瞳縮成線，縮入眼槽發現正午日光融化紫草蜂蠟。', playable: true },
  { id: 'seq8', num: '續集 8', title: '自動鬼棋盤', stage: 'seq8', desc: '〈貶誤〉江陵茶樓：鏡崖照無靈光，縮小鑽進空心棋盤揭破吸鐵石親孫案。', playable: true },
  { id: 'seq9', num: '續集 9', title: '鬼火引路樹', stage: 'seq9', desc: '〈貶誤〉淮南義莊：飛丸敲落發光腐朽夜光木，露出樹洞裡一窩小貓頭鷹。', playable: true },
  { id: 'seq10', num: '續集 10', title: '不死千年龜', stage: 'seq10', desc: '〈貶誤〉南海碼頭：3D 放大鑑定偽刻年號與核桃青皮塗舊，放生海龜。', playable: true },
];

export const DEFAULT_ASSET_SLOTS: Record<AssetSlotKey, AssetSlotConfig> = {
  player: {
    name: '主角・阿白（仙童小童子）',
    targetHeight: 1.54,
    url: '',
    source: '內建手作・仙童小童子',
  },
  monk: {
    name: '引路前輩・大師兄',
    targetHeight: 1.78,
    url: 'https://cdn.mint.gg/owned-artifacts/2f897131bd403f4d5bf9d4eaa5e8b4a32808cb9ebb3daf6c81fe0895b3e27c13',
    source: '內建手作／Mint.gg CC0 (Monk)',
  },
  girl: {
    name: '仕女／葉限',
    targetHeight: 1.68,
    url: 'https://cdn.mint.gg/owned-artifacts/9970fdcf48bc47ce9c5aba4fe882fbb1a768cdfd8f17990b846d553fbffde4c8',
    source: '內建手作／Mint.gg CC0 (Girl)',
  },
  warrior: {
    name: '韋自東／俠客',
    targetHeight: 1.82,
    url: 'https://cdn.mint.gg/owned-artifacts/8c9775f099aeef6745b12edc497646205f6532db2fde1349e606cd5d8b19e55e',
    source: '內建手作／Mint.gg CC0 (Warrior)',
  },
  cat: {
    name: '竹簍黑貓',
    targetHeight: 0.42,
    url: 'https://cdn.mint.gg/owned-artifacts/a6fa8bcaee86790d036ee29caf1f4cb682e89ae870ecfca1b209f905d565ec08',
    source: '內建手作／Mint.gg CC0 (Cat)',
  },
  falcon: {
    name: '肉攫蒼鷹',
    targetHeight: 0.85,
    url: 'https://cdn.mint.gg/owned-artifacts/52c9d69fba4e02134f173d9f94a50799ad6ab8fce58706ce15a7aa0c6a07abb1',
    source: '內建手作／Mint.gg CC0 (Falcon)',
  },
  fish: {
    name: '金眼紅鰭神魚',
    targetHeight: 0.85,
    url: 'https://cdn.mint.gg/owned-artifacts/f6bd878c01f6bab0409ed1e839d77287ed1e6f27381259eb8f7b6be2c2584e9e',
    source: '內建手作／Mint.gg CC0 (Koi Fish)',
  },
  pavilion: {
    name: '唐風亭榭建築',
    targetHeight: 5.2,
    url: 'https://cdn.mint.gg/owned-artifacts/931d0917988d500b1e29747ec0fde1c830737dc4507f37c4973888d74cca3a79',
    source: '內建手作／Mint.gg CC0 (Pavilion)',
  },
  temple: {
    name: '古寺木構大殿',
    targetHeight: 6.0,
    url: 'https://cdn.mint.gg/owned-artifacts/22a64b2cd94f73add18276d159dc6d8f879e989dd113b2e77176351083b7dd3f',
    source: '內建手作／Mint.gg CC0 (Temple)',
  },
  tree: {
    name: '古樹石台',
    targetHeight: 5.5,
    url: 'https://cdn.mint.gg/owned-artifacts/f70b59f2d6d44b301fa3b1e3b02e65070ef3a86872672ae97939965c93fb7a53',
    source: '內建手作／Mint.gg CC0 (Banyan Tree)',
  },
  teapot: {
    name: '青瓷茶壺',
    targetHeight: 1.45,
    url: 'https://cdn.mint.gg/owned-artifacts/2991ebab5736db72043cd63cb692e0ff76e81bbde8dc82ebdb6b4de8ac3d93ce',
    source: '內建手作／Mint.gg CC0 (Teapot)',
  },
  lantern: {
    name: '古風燈籠',
    targetHeight: 1.65,
    url: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Lantern/glTF-Binary/Lantern.glb',
    source: '內建手作／Khronos CC0 (Lantern)',
  },
  tablet: {
    name: '舊園石碑',
    targetHeight: 2.1,
    url: 'https://cdn.mint.gg/owned-artifacts/13dc3706bb45d8b2bb303fdc5971158d50ce7ae2850f9412ce38eae4e051f0bd',
    source: '內建手作／Mint.gg CC0 (Stone Tablet)',
  },
  otter: {
    name: '捉魚機關木獺',
    targetHeight: 1.05,
    url: 'https://cdn.mint.gg/owned-artifacts/c75e004c073a619414d03aeb5bf2647404124df09abe60d4c19c3b1e81a58ed1',
    source: '內建手作／Mint.gg CC0 (River Otter)',
  },
};

export const OTTER_VARIANT_MODELS: ReadonlyArray<{
  url: string;
  label: string;
  colorName: string;
  colorHex: number;
  accentHex: number;
  targetHeight: number;
  rotY: number;
}> = [
  {
    url: 'https://cdn.mint.gg/owned-artifacts/c75e004c073a619414d03aeb5bf2647404124df09abe60d4c19c3b1e81a58ed1',
    label: '朱砂河獺',
    colorName: '朱砂紅',
    colorHex: 0xef5a4a,
    accentHex: 0xffd1b8,
    targetHeight: 1.08,
    rotY: Math.PI * 0.42,
  },
  {
    url: 'https://cdn.mint.gg/owned-artifacts/bd9457ae38cefe14cc1ee80bd0a706354eadc8e4ea8a277cb5a66912d292c286',
    label: '石青圓獺',
    colorName: '石青藍',
    colorHex: 0x2fc7e6,
    accentHex: 0xd0f7ff,
    targetHeight: 1.15,
    rotY: 0,
  },
  {
    url: 'https://cdn.mint.gg/owned-artifacts/e7b7246af1ff537873a22dc143163fc8221c751b802d6a016d587b0f19e3db24',
    label: '琥珀海獺',
    colorName: '琥珀金',
    colorHex: 0xf5b935,
    accentHex: 0xfff0c2,
    targetHeight: 1.05,
    rotY: -Math.PI * 0.42,
  },
];

export interface MintCatalogItem {
  name?: string;
  title?: string;
  tags?: string[];
  category?: string;
  glb?: string;
  url?: string;
  hash?: string;
}

export const STAGE_GUIDES: Record<StageKey, StageGuide> = {
  hub: {
    stageKey: 'hub',
    volumeLabel: '小酉山石穴',
    title: '三十格藏書木架',
    objective: '走近三十塊發光奇石碑按 E 進入對應卷冊，或翻閱藏書木架挑選關卡（三十卷全開！）。',
    controls: [
      { key: 'WASD / Shift', action: '移動 / 奔跑' },
      { key: '空白鍵', action: '跳躍' },
      { key: '滑鼠拖曳 / ←→', action: '轉動視角' },
      { key: 'E', action: '進入奇石 / 對話大師兄' },
      { key: 'Tab / B', action: '開啟三十卷木架' },
      { key: 'P', action: '開啟模型工坊' },
      { key: 'F', action: '放鷹俯瞰全場' },
      { key: 'M / H', action: '開關絲竹 / 本頁說明' },
    ],
    tip: '右下角 2D 俯視小地圖會即時標記奇石碑（青色）、大師兄與障礙物的位置與方向。',
  },
  vol1: {
    stageKey: 'vol1',
    volumeLabel: '前集 第 1 卷',
    title: '破爐夜',
    objective: '站在火光圈旁用飛丸擊碎四周 4 處發光山妖冰塊；五更幻影現身時，認清「無影」並長按 R 收手。',
    controls: [
      { key: '滑鼠左鍵 / J', action: '朝準星或直接點擊冰妖發射火光飛丸' },
      { key: '滑鼠拖曳 / ←→', action: '轉動視角尋找四周冰妖' },
      { key: 'WASD', action: '繞行駐世爐與火光圈' },
      { key: '長按 R', action: '五更無影幻影時收手放下' },
      { key: 'F', action: '放鷹俯瞰確認冰妖方位' },
      { key: 'Q', action: '舉鏡崖觀察真妄' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '對準冰妖時準星會亮起紅色鎖定框，也可直接用滑鼠左鍵點選畫面中的發光冰塊；擊碎 4 處後面對無影幻影請長按 R 收手。',
  },
  vol2: {
    stageKey: 'vol2',
    volumeLabel: '前集 第 2 卷',
    title: '飛丸僧',
    objective: '① 在坊牆前按 Q 吹笛安撫 2 叢「護門草」，② 用飛丸（左鍵 / J）擊落荒寺斗拱高處 3 枚發光「飛丸標的」，③ 與廊下的小飛對話歸卷。',
    controls: [
      { key: 'Q', action: '舉鏡崖／吹笛安撫護門草' },
      { key: '滑鼠左鍵 / J', action: '發射飛丸擊落斗拱高處 3 枚標的' },
      { key: 'F', action: '放鷹俯瞰坊牆與斗拱方位' },
      { key: 'E', action: '與小飛對話收卷' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '可按 F 放蒼鷹看清高處三枚金色斗拱標的；擊落全部 3 枚後，回到荒寺前與小飛對話即可完成本卷。',
  },
  vol3: {
    stageKey: 'vol3',
    volumeLabel: '前集 第 3 卷',
    title: '行詩圖',
    objective: '在東市針肆拓取葛清背上化出的 3 幅白居易行詩圖（上限 3 格），再走到中央錦繡屏風按 G（或 E）釋懷化蝶，解開葛清執念。',
    controls: [
      { key: 'E', action: '拓取行詩圖 / 與小葛對話 / 釋懷歸卷' },
      { key: 'G', action: '在中央屏風前投射並釋放三幅行詩' },
      { key: 'X', action: '若墨格已滿可洗去最末一幅拓墨' },
      { key: 'F', action: '放鷹俯瞰三座詩屏位置' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '拓滿 3 幅詩圖時腳步會變沉，這是執念太重的徵兆；走到中央金色圓環按 G 或 E 即可化為墨蝶還原空白。',
  },
  vol4: {
    stageKey: 'vol4',
    volumeLabel: '前集 第 4 卷',
    title: '胸中亭榭',
    objective: '拓取三幅園景（含「水榭曲橋」）投射過水，安撫護門草，再貼著北方墨壁化墨橫越至望月樓挖出殘碑。',
    controls: [
      { key: 'E', action: '拓取墨圖 / 挖出殘碑' },
      { key: 'G', action: '在水邊青圈投射「水榭曲橋」' },
      { key: 'Q', action: '舉鏡崖 / 吹笛安撫護門草' },
      { key: 'T', action: '貼近北方墨壁化為 2D 橫越' },
      { key: 'X', action: '銷去雙臂最末一幅拓墨' },
      { key: 'WASD / 空白', action: '移動 / 跳躍' },
    ],
    tip: '雙臂最多容納 3 幅拓墨；滿 3 幅時移動會變慢且出現墨暈，可用 G 投射或 X 銷墨。',
  },
  vol5: {
    stageKey: 'vol5',
    volumeLabel: '前集 第 5 卷',
    title: '地獄變',
    objective: '① 在趙景公寺壁畫前按 Q 舉鏡崖照破 2 處紫色虛妄「墨煞」，② 貼近北方無色墨壁按 T 化為 2D 橫渡斷崖，③ 至古塔祭壇按 E 收回【龍腦針墨】。',
    controls: [
      { key: 'Q', action: '舉鏡崖照破紫色壁畫幻影' },
      { key: 'T', action: '貼近北方無色墨壁化墨橫越' },
      { key: 'E', action: '收回古塔【龍腦針墨】歸卷' },
      { key: 'F', action: '放鷹俯瞰墨壁與古塔祭壇' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '穿過旋轉的無色水墨風暴時可沿左右石燈停步；貼上北牆按 T 後左右移動就能平穩渡至東側古塔祭壇。',
  },
  vol6: {
    stageKey: 'vol6',
    volumeLabel: '前集 第 6 卷',
    title: '布施木僧',
    objective: '在工巧坊巨型木僧胸前的發光入口按 E（或按 C 縮小走入），鑽進腹腔齒輪庫取出 3 枚「卡死銅錢」，再與小樂一同讓木僧重啟慈悲鐘聲。',
    controls: [
      { key: 'E', action: '進入木僧胸腔入口 / 取出卡死銅錢 / 歸卷' },
      { key: 'C', action: '縮小為一寸 / 恢復常人大小' },
      { key: 'WASD / 空白', action: '閃避轉動齒輪與取幣' },
      { key: 'F', action: '放鷹俯瞰齒輪庫內銅錢位置' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '在木僧腳邊的青光圓環直接按 E 就能自動縮小並踏入腹腔；3 枚發光銅錢都附有金色標記菱形，集齊後即可解開齒輪。',
  },
  vol7: {
    stageKey: 'vol7',
    volumeLabel: '前集 第 7 卷',
    title: '捉魚木獺',
    objective: '擊響寒潭邊 3 處發光「奇泉音石」（飛丸左鍵 / J 或靠近按 E 皆可），讓三隻機關木獺浮出水面，再至潭中石台按 E 拾回【木簪】。',
    controls: [
      { key: '滑鼠左鍵 / J / E', action: '擊響 3 處奇泉音石調配重石' },
      { key: 'E', action: '木獺全數浮水後拾回中央木簪' },
      { key: 'F', action: '放鷹俯瞰三處音石與寒潭' },
      { key: 'WASD / 空白', action: '踏石跳躍渡潭' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '每擊響一處音石，就會有一隻銅製木獺自寒潭浮起；3 隻都浮水後中央石台會升起金光木簪。',
  },
  vol8: {
    stageKey: 'vol8',
    volumeLabel: '前集 第 8 卷',
    title: '涼州木鳶',
    objective: '登上雲海浮台收集 3 件修補木鳶的零件（竹翼筋、桑紙帆、魯般木楔），回到中央木鳶逐一安裝後按 E 乘雲滑翔歸鄉。',
    controls: [
      { key: 'E', action: '拾取零件 / 安裝木鳶 / 乘雲起飛' },
      { key: 'V', action: '於斷橋金色圓環喚出風步雲橋' },
      { key: 'WASD / 空白', action: '跳躍穿梭佛塔雲台' },
      { key: 'F', action: '放鷹俯瞰三件零件方位' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '缺口前的金色圓環可按 V 喚出雲橋；安裝 3 件零件後再按 E，即可乘木鳶滑翔過雲海收回【魯般木楔】。',
  },
  vol9: {
    stageKey: 'vol9',
    volumeLabel: '前集 第 9 卷',
    title: '屏風踏歌',
    objective: '① 走近 3 處未對齊的木屏風按 E 轉動接通金色光影，② 拾取東側庭院的「真實秋葉」，③ 送到中央屏風畫境按 E 歸卷。',
    controls: [
      { key: 'E', action: '轉動屏風接光 / 拾取秋葉 / 送葉入畫' },
      { key: 'Q', action: '舉鏡崖確認光影連通處' },
      { key: 'F', action: '放鷹俯瞰六扇屏風佈局' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '發光菱形標記會指示還沒轉正的屏風；三組光影全數接通後，金色秋葉會在畫前亮起！',
  },
  vol10: {
    stageKey: 'vol10',
    volumeLabel: '前集 第 10 卷',
    title: '鼻中樂神',
    objective: '① 依序撥響書齋內 3 條發光「古琴弦」破除隔音陣（飛丸左鍵 / J 或靠近按 E），② 走到舞草花台按 Q 吹笛安撫小樂。',
    controls: [
      { key: 'E / 左鍵 / J', action: '撥響 3 條古琴弦破除隔音陣' },
      { key: 'Q', action: '吹笛共鳴舞草並安慰小樂' },
      { key: 'F', action: '放鷹俯瞰琴弦與書齋佈局' },
      { key: 'WASD / 空白', action: '隨節拍移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '三條琴弦分別代表宮、商、羽三音，全部撥響後隔音結界會化為金粉消散。',
  },
  vol11: {
    stageKey: 'vol11',
    volumeLabel: '前集 第 11 卷',
    title: '長須國',
    objective: '① 在常人狀態去左方茶壺按 E 把活水倒入中央「青瓷酒盞」，② 走到酒盞正南方發光入口按 E（或按 C 縮小走入），③ 在酒盞內吹 Q 展開舞草並按 E 開鹽晶水門，④ 恢復常人到北緣放歸洞庭湖。',
    controls: [
      { key: 'E', action: '倒水 / 進入酒盞入口 / 開水門 / 放歸真海' },
      { key: 'C', action: '縮小為一寸 / 恢復常人大小' },
      { key: 'Q', action: '吹笛展開三葉「舞草」踏板' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'F', action: '放鷹俯瞰青瓷酒盞出口' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '左方茶壺只用來倒水，倒完後提示會自動消失並出現水花；要進入的是桌中央圓形「青瓷酒盞」正南方的發光入口。',
  },
  vol12: {
    stageKey: 'vol12',
    volumeLabel: '前集 第 12 卷',
    title: '巴蜀盆景',
    objective: '① 與葉限對話借得鏡崖之力，② 按 Q 照破 3 處凍結時間的紫色「靜止時影」，③ 按 E 碎解中央【寸山瓦盆】讓時間重新流動。',
    controls: [
      { key: 'Q', action: '舉鏡崖照破 3 處靜止時影' },
      { key: 'E', action: '與葉限對話 / 碎解【寸山瓦盆】' },
      { key: 'F', action: '放鷹俯瞰荒祠與瓦盆陣法' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '三處紫晶時影分別守在西、北、東三方，全數照破後中央瓦盆會浮現暖金光芒。',
  },
  vol13: {
    stageKey: 'vol13',
    volumeLabel: '前集 第 13 卷',
    title: '買夢錢',
    objective: '① 在兩處斷裂鬼市階梯金色圓環按 V（或 E）許願造出光橋，② 拾取兩枚「買夢錢」交予老腳夫，③ 按 X 退願歸還原夢並收卷。',
    controls: [
      { key: 'V / E', action: '許願造出重力摺疊光橋' },
      { key: 'X / E', action: '退願歸還「買夢錢」與原夢' },
      { key: 'F', action: '放鷹俯瞰摺疊樓閣方位' },
      { key: 'WASD / 空白', action: '穿梭鬼市懸空樓閣' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '造好光橋取得買夢錢後，回到中央鬼市祭台按 X 或 E 退願，即可讓摺疊樓閣恢復安穩。',
  },
  vol14: {
    stageKey: 'vol14',
    volumeLabel: '前集 第 14 卷',
    title: '夢中折花',
    objective: '① 在古宅中央青色光門按 E 步入「三十年前夢境庭院」，② 折取發光的「帶露海棠」，③ 返回現實古宅開啟北方暗格歸卷。',
    controls: [
      { key: 'E', action: '切換雙時空 / 折取帶露海棠 / 開啟現實暗格' },
      { key: 'Q', action: '舉鏡崖觀照古宅今昔' },
      { key: 'F', action: '放鷹俯瞰古宅雙時空庭院' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '場地左側是「今夜冷清古宅」、右側是「三十年前暖光海棠院」，走到中央銅鏡光門按 E 就能穿梭往返！',
  },
  vol15: {
    stageKey: 'vol15',
    volumeLabel: '前集 第 15 卷',
    title: '兩處同夢',
    objective: '① 走近元宵城四處發光花燈分別喚醒 4 位同伴（小飛、小葛、小樂、葉限）同夢共鳴，② 回到中央高台按 Q 舉鏡崖引進晨光，收回【交夢玉枕】。',
    controls: [
      { key: 'E', action: '喚醒四位同伴達成同夢共鳴' },
      { key: 'Q', action: '在中央高台引進晨光收回玉枕' },
      { key: 'F', action: '放鷹俯瞰四座元宵花燈方位' },
      { key: 'WASD / 空白', action: '穿梭不夜元宵長街' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '四盞同伴花燈都附有色彩菱形標記；點亮 4/4 後天邊會透出微曦，回中央按 Q（或 E）即可迎來破曉。',
  },
  vol16: {
    stageKey: 'vol16',
    volumeLabel: '前集 第 16 卷',
    title: '金眼紅鰭',
    objective: '① 在溶洞兩處金色圓環按 V（或 E）喚出「翠紡羽衣」浮橋，② 救出東西兩側受困族人（0/2），③ 回中央神魚祭台按 X（或 E）退願降潮。',
    controls: [
      { key: 'V / E', action: '喚出翠紡羽衣浮橋' },
      { key: 'E', action: '救起受困族人' },
      { key: 'X / E', action: '於中央神魚祭台退願降潮' },
      { key: 'F', action: '放鷹俯瞰溶洞水位與族人' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '每救出一位族人，洞內水位就會略微抬高；兩人都平安後回中央按 X 退願，水勢便會溫柔退去。',
  },
  vol17: {
    stageKey: 'vol17',
    volumeLabel: '前集 第 17 卷',
    title: '鏡崖胡船',
    objective: '① 在晃動的波斯寶船甲板上按 Q（或 E）舉鏡崖照破 3 處「紫光贗寶」，② 走到船頭擊響「借雷胡鼓」（E 或飛丸左鍵 / J）破開風浪。',
    controls: [
      { key: 'Q / E', action: '舉鏡崖照破 3 處紫光贗寶' },
      { key: 'E / 左鍵 / J', action: '擊響船頭借雷胡鼓破浪' },
      { key: 'F', action: '放鷹俯瞰胡船甲板與奇珍' },
      { key: 'WASD / 空白', action: '在甲板上移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '分辨完真假奇寶後，船頭大鼓會亮起暖金光引，敲響即可借雷開路。',
  },
  vol18: {
    stageKey: 'vol18',
    volumeLabel: '前集 第 18 卷',
    title: '金鞋與海潮',
    objective: '在兩處斷裂屋頂金色圓環按 V 許願搭藤橋前往王城，靠近透明紫色「幻影寶塔」按 Q 照破，最後按 X 退還三件金色奢願讓海潮退去。',
    controls: [
      { key: 'V', action: '魚骨許願搭出巨藤橋（共兩段，會漲潮）' },
      { key: 'X', action: '歸還三件金色奢願 / 退願拆橋（退潮）' },
      { key: 'Q', action: '舉鏡崖照破紫色「幻影寶塔」' },
      { key: 'WASD / 空白', action: '跨越屋頂與藤橋' },
      { key: 'F', action: '放鷹俯瞰三件奢願方位' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '透明紫色方塊是海氣幻影，按 Q 照破消散即可，不用退還；退還純金重甲、百斛珠箱與純金鞋（0/3→3/3）即可通關。',
  },
  vol19: {
    stageKey: 'vol19',
    volumeLabel: '前集 第 19 卷',
    title: '葬骨還海',
    objective: '① 與白瓷化的盧先生對話並拾取東西巨礁上的 2 段「神魚骨」，② 走到北岸怒潮祭壇按 X（或 E）親手鬆手葬骨還海。',
    controls: [
      { key: 'E', action: '與盧先生對話 / 拾取兩段神魚骨' },
      { key: 'X / E', action: '於北岸祭壇鬆手將神魚骨還海' },
      { key: 'F', action: '放鷹俯瞰巨礁與祭壇位置' },
      { key: 'WASD / 空白', action: '跳躍跨越海濱巨礁' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '真正的寶物不在手裡抓緊，而在該還給大海時安穩鬆手。',
  },
  seq1: {
    stageKey: 'seq1',
    volumeLabel: '續集 第 1 卷',
    title: '籠上牢丸',
    objective: '① 在長安西市蒐集 3 味食材（鮮羊肉餡、清麥麵皮、陳年椒桂），② 回中央竹蒸籠按 E 蒸熟籠上牢丸，③ 裝入舊食盒交給潔癖書吏。',
    controls: [
      { key: 'E', action: '採買食材 / 蒸熟牢丸 / 交付書吏' },
      { key: 'F', action: '放鷹俯瞰西市三處攤位' },
      { key: 'WASD / 空白', action: '穿梭西市燈街' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '三味食材齊全後，中央竹蒸籠會升起金色光引；蒸熟熱氣騰騰交給書吏就能解開他的心結。',
  },
  seq2: {
    stageKey: 'seq2',
    volumeLabel: '續集 第 2 卷',
    title: '櫻桃饎與胡餅',
    objective: '① 採摘「熟櫻桃果」與「山野花蜜」（0/2），② 回中央銅鍋按 E 熬煮櫻桃饎酪蜜，③ 送到石桌食盤偷換熱點，化解木匠師兄弟賭氣。',
    controls: [
      { key: 'E', action: '採摘材料 / 熬煮酪蜜 / 偷換食盤' },
      { key: 'F', action: '放鷹俯瞰沁州巷與櫻桃樹' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '兩位老師傅背對背賭氣了十年，一盤溫熱香甜的櫻桃酪蜜就能讓他們破涕為笑。',
  },
  seq3: {
    stageKey: 'seq3',
    volumeLabel: '續集 第 3 卷',
    title: '荷葉碧筩酒',
    objective: '① 踏荷石拾取「碧翠荷葉連莖」與「洞庭清酒壺」（0/2），② 在中央荷亭斟酒調成碧筩酒（E），③ 敬予苦思三十年的書生幽魂（E 或 Q）。',
    controls: [
      { key: 'E', action: '採荷葉取清酒 / 斟酒 / 敬酒書生' },
      { key: 'Q', action: '以清風和鳴陪書生乾杯' },
      { key: 'F', action: '放鷹俯瞰月夜荷塘方位' },
      { key: 'WASD / 空白', action: '踏荷石漫步荷亭' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '把清酒倒入帶莖荷葉中吸飲，清香透心，連三十年的執念都能笑著散去。',
  },
  seq8: {
    stageKey: 'seq8',
    volumeLabel: '續集 第 8 卷',
    title: '自動鬼棋盤',
    objective: '舉鏡崖照出棋盤毫無靈光（純屬人間機關），按 C 縮小並順著木凳爬進空心棋桌夾層，拆穿吸鐵石機關。',
    controls: [
      { key: 'Q', action: '舉鏡崖檢驗棋盤是否有靈氣' },
      { key: 'C', action: '縮小為一寸 / 恢復常人大小' },
      { key: 'E', action: '拆穿桌底吸鐵石機關' },
      { key: 'WASD / 空白', action: '順木凳階梯跳入夾層' },
      { key: 'F', action: '放鷹俯瞰棋桌與木凳位置' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '本卷屬〈貶誤〉篇：常人進不去桌底，縮小後從南方兩階木凳走進去即可找到孫子與磁鐵。',
  },
  seq4: {
    stageKey: 'seq4',
    volumeLabel: '續集 第 4 卷',
    title: '龍膏酒暖寒',
    objective: '① 在淮南寒夜渡口蒐集「黑亮龍膏」與「陳釀米酒」（0/2），② 至中央銅爐按 E 溫成龍膏暖酒，③ 送到北岸渡頭交給老腳夫暖身。',
    controls: [
      { key: 'E', action: '取得材料 / 溫酒 / 送給老腳夫' },
      { key: 'F', action: '放鷹俯瞰渡口燈火' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '黑亮龍膏如漆醇香，溫進熱米酒裡最能驅散冬夜寒氣。',
  },
  seq5: {
    stageKey: 'seq5',
    volumeLabel: '續集 第 5 卷',
    title: '波斯三勒漿',
    objective: '① 在南海商館蒐集三種異果（訶黎勒、毗黎勒、庵摩勒），② 回中央石臼按 E 釀成「波斯三勒漿」，③ 端給沉船失意的老胡商醒酒。',
    controls: [
      { key: 'E', action: '收集三勒果 / 釀漿 / 敬老胡商' },
      { key: 'F', action: '放鷹俯瞰商館三處攤位' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '三勒漿甘涼醒神，一碗下肚連海浪的苦澀都能化成重新出發的勇氣。',
  },
  seq6: {
    stageKey: 'seq6',
    volumeLabel: '續集 第 6 卷',
    title: '假仙夜飛',
    objective: '① 在廢園對半空假仙按 Q 舉鏡崖確認「毫無靈光」，② 擊落（飛丸左鍵 / J 或靠近按 E）兩側古槐高處的 2 處「蠶絲滑輪」，揭穿騙局。',
    controls: [
      { key: 'Q', action: '舉鏡崖檢驗假仙是否有靈光' },
      { key: '左鍵 / J / E', action: '擊落兩處隱藏的蠶絲滑輪' },
      { key: 'F', action: '放鷹俯瞰槐樹滑輪機關' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '本卷屬〈貶誤〉篇：會飛的未必是神仙，抬頭看兩棵古槐樹梢就能找到細絲滑輪。',
  },
  seq7: {
    stageKey: 'seq7',
    volumeLabel: '續集 第 7 卷',
    title: '石佛流血淚',
    objective: '① 觀察山廟階前黑貓（瞳縮成線代表正午日光猛烈），② 按 C 縮小（或直接按 E）檢視 2 處「紫草蜂蠟槽」，③ 回中央告示碑公布真相。',
    controls: [
      { key: 'C', action: '縮小身形觀察眼槽細節' },
      { key: 'E', action: '檢視兩處紫草蜂蠟 / 公布真相' },
      { key: 'F', action: '放鷹俯瞰山廟石像與黑貓' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '所謂「石佛流血淚」，其實只是正午烈陽融化了眼槽裡塗紅的紫草蜂蠟。',
  },
  seq9: {
    stageKey: 'seq9',
    volumeLabel: '續集 第 9 卷',
    title: '鬼火引路樹',
    objective: '① 在義莊古槐林用飛丸（左鍵 / J 或靠近按 E）敲落 3 塊發青光的腐朽「夜光木」，② 走近中央樹洞按 E 安撫一窩可愛的小貓頭鷹。',
    controls: [
      { key: '左鍵 / J / E', action: '敲落 3 塊發光腐朽夜光木' },
      { key: 'E', action: '查看並安撫樹洞小貓頭鷹' },
      { key: 'F', action: '放鷹俯瞰古槐林方位' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '綠幽幽的「鬼火」其實是腐木磷光，夜裡閃閃發亮眼睛的也只是可愛的小貓頭鷹。',
  },
  seq10: {
    stageKey: 'seq10',
    volumeLabel: '續集 第 10 卷',
    title: '不死千年龜',
    objective: '① 走近南海碼頭大龜按 Q（或 E）鑑定 2 處破綻（偽刻年號、核桃青皮塗舊痕），② 按 E 將海龜溫柔放歸碧海！',
    controls: [
      { key: 'Q / E', action: '鑑定龜殼偽刻年號與染色痕跡' },
      { key: 'E', action: '揭穿後將海龜放生回大海' },
      { key: 'F', action: '放鷹俯瞰碼頭與大海' },
      { key: 'WASD / 空白', action: '移動與跳躍' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '本卷為〈續集十卷〉收官之篇：拆穿偽造古董之後，放牠自由游回碧藍大海才是最好的結局。',
  },
  vol20: {
    stageKey: 'vol20',
    volumeLabel: '前集 第 20 卷',
    title: '歸千卷',
    objective: '按 C 縮小走入北方「永恆長安盆景」，對三座凍結花燈按 Q 映入真雪；五更時分按 C 恢復常人並長按 R 放下幻影。',
    controls: [
      { key: 'C', action: '縮小進入盆景 / 恢復常人' },
      { key: 'Q', action: '縮小時用鏡崖將真雪映入花燈' },
      { key: '長按 R', action: '五更面對四位同伴幻影時收手' },
      { key: 'WASD / 空白', action: '移動與跳入盆景基座' },
      { key: 'F', action: '放鷹俯瞰三座花燈位置' },
      { key: 'H', action: '再次檢視操作說明' },
    ],
    tip: '解凍 3 座花燈後將迎來終章五更幻影，長按 R 不被挽留即可讓三十卷水墨化蝶歸架。',
  },
};

