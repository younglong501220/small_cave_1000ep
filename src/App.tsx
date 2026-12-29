import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Compass, Eye, Feather, HelpCircle, Music, ScrollText, Volume2, VolumeX, Wrench } from 'lucide-react';
import { XiaoyouEngine } from './game/engine';
import {
  DEFAULT_ASSET_SLOTS,
  STAGE_GUIDES,
  type AssetSlotConfig,
  type AssetSlotKey,
  type HudSnapshot,
  type StageKey,
} from './game/data';
import type { PlayableStageKey } from './game/stories';
import { CatEyeClock } from './components/CatEyeClock';
import { MirrorOverlay } from './components/MirrorOverlay';
import { BookshelfModal } from './components/BookshelfModal';
import { AssetWorkshopModal } from './components/AssetWorkshopModal';
import { MiniMap } from './components/MiniMap';
import { StageGuideModal } from './components/StageGuideModal';
import { StoryArchiveModal } from './components/StoryArchiveModal';

const INITIAL_HUD: HudSnapshot = {
  started: false,
  currentStage: 'hub',
  stageTitle: '小酉山石穴・三十格藏書木架',
  stageSubtitle: '戌時初・暖燈藏書石室',
  bugColor: '#6fd4b5',
  catTime: 0.72,
  inkInventory: [],
  is2DWall: false,
  isShrunk: false,
  eagleMode: false,
  mirrorActive: false,
  wishCount: 0,
  muted: false,
  interactPrompt: null,
  subtitleSpeaker: '',
  subtitleText: '',
  subtitleVisible: false,
  holdRVisible: false,
  holdRTitle: '勿出飛丸——長按【R】收手放下',
  holdRProgress: 0,
  endingVisible: false,
  clearedStages: [],
  glbLoaded: 0,
  glbTotal: 0,
  guideVisible: false,
  miniMap: null,
  aimTargetLocked: false,
  aimTargetIsReal: true,
  aimTargetScreen: null,
  vol1Remaining: 0,
  vol1Total: 0,
  musicTrackTitle: '小酉夜讀・洞庭古韻',
  musicTrackMode: '宮調五聲',
  musicTrackInstruments: '古琴為主・清音偶綴',
  parrotSpeech: null,
  parrotScreen: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<XiaoyouEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [storyModal, setStoryModal] = useState<{
    open: boolean;
    stageKey: PlayableStageKey | null;
    justCleared: boolean;
  }>({ open: false, stageKey: null, justCleared: false });
  const [dockExpanded, setDockExpanded] = useState(true);
  const [assetSlots, setAssetSlots] = useState<Record<AssetSlotKey, AssetSlotConfig>>(DEFAULT_ASSET_SLOTS);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new XiaoyouEngine(container, {
      onHudChange: (snapshot) => setHud(snapshot),
      onOpenBookshelf: () => {
        setWorkshopOpen(false);
        setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
        setShelfOpen(true);
      },
      onToggleBookshelf: () => {
        setWorkshopOpen(false);
        setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
        setShelfOpen((prev) => !prev);
      },
      onToggleWorkshop: () => {
        setShelfOpen(false);
        setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
        setAssetSlots(engine.getAssetSlots());
        setWorkshopOpen((prev) => !prev);
      },
      onCloseModals: () => {
        setShelfOpen(false);
        setWorkshopOpen(false);
        setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
      },
      onStageCleared: (stageKey) => {
        setShelfOpen(false);
        setWorkshopOpen(false);
        setStoryModal({ open: true, stageKey, justCleared: true });
      },
    });
    engineRef.current = engine;
    setAssetSlots(engine.getAssetSlots());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(shelfOpen || workshopOpen || storyModal.open);
  }, [shelfOpen, workshopOpen, storyModal.open]);

  const handleSelectStage = (stage: StageKey) => {
    setShelfOpen(false);
    setWorkshopOpen(false);
    setStoryModal({ open: false, stageKey: null, justCleared: false });
    engineRef.current?.loadStage(stage);
  };

  const handleOpenWorkshop = () => {
    if (engineRef.current) setAssetSlots(engineRef.current.getAssetSlots());
    setShelfOpen(false);
    setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
    setWorkshopOpen(true);
  };

  const handleOpenStory = (stage: PlayableStageKey, justCleared = false) => {
    setShelfOpen(false);
    setWorkshopOpen(false);
    setStoryModal({ open: true, stageKey: stage, justCleared });
  };

  const handlePlayChime = useCallback((idx: number) => {
    engineRef.current?.playChime(idx);
  }, []);

  const handlePlaySealStamp = useCallback(() => {
    engineRef.current?.playSealStamp();
  }, []);

  const handleOverrideSlot = (slotKey: AssetSlotKey, url: string, label: string) => {
    engineRef.current?.overrideAssetSlot(slotKey, url, label);
    if (engineRef.current) setAssetSlots(engineRef.current.getAssetSlots());
  };

  const handleResetSlot = (slotKey: AssetSlotKey) => {
    engineRef.current?.resetAssetSlot(slotKey);
    if (engineRef.current) setAssetSlots(engineRef.current.getAssetSlots());
  };

  const inkCount = hud.inkInventory.length;
  const vignetteOpacity = inkCount >= 3 ? 0.85 : inkCount === 2 ? 0.28 : 0;
  const scaleLabel = hud.isShrunk ? '一寸微觀' : hud.is2DWall ? '壁上墨影' : '常人';
  const anyModalOpen = shelfOpen || workshopOpen || storyModal.open;
  const canReviewCurrentStage =
    hud.currentStage !== 'hub' && hud.clearedStages.includes(hud.currentStage);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#14110e] text-[#efe6d5]">
      {/* 獨立 WebGL 畫布容器 */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* 拓墨滿額邊緣墨暈 */}
      <div
        className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-500"
        style={{
          opacity: vignetteOpacity,
          boxShadow: 'inset 0 0 120px 60px rgba(8, 12, 16, 0.92)',
        }}
      />

      {/* 準星（鎖定目標時切換醒目顏色與提示） */}
      {hud.started && !anyModalOpen && !hud.guideVisible && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
          <div
            className={`relative h-5 w-5 rounded-full border-2 transition-transform duration-150 ${
              hud.aimTargetLocked
                ? hud.aimTargetIsReal
                  ? 'scale-125 border-[#ff7a59]'
                  : 'scale-110 border-[#9ad4ff]'
                : 'border-[#f2e0ba]/75'
            }`}
          >
            <div
              className={`absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${
                hud.aimTargetLocked
                  ? hud.aimTargetIsReal
                    ? 'bg-[#ffd166]'
                    : 'bg-[#b8e2ff]'
                  : 'bg-[#f2e0ba]'
              }`}
            />
          </div>
          {hud.aimTargetLocked && (
            <div
              className={`absolute left-1/2 top-7 -translate-x-1/2 whitespace-nowrap rounded border px-2 py-0.5 text-center text-[11px] font-semibold tracking-wider ${
                hud.aimTargetIsReal
                  ? 'border-[#ff7a59]/80 bg-[#2b1410]/90 text-[#ffe2cc]'
                  : 'border-[#9ad4ff]/80 bg-[#101c28]/90 text-[#d8efff]'
              }`}
            >
              {hud.aimTargetIsReal ? '已鎖定冰妖 · 左鍵／J 發射' : '無影幻象 · 勿射（長按 R）'}
            </div>
          )}
        </div>
      )}

      {/* 畫面投影目標鎖定框 */}
      {hud.started &&
        !anyModalOpen &&
        !hud.guideVisible &&
        hud.aimTargetLocked &&
        hud.aimTargetScreen && (
          <div
            className="pointer-events-none fixed z-10 h-14 w-14 -translate-x-1/2 -translate-y-1/2"
            style={{ left: hud.aimTargetScreen.x, top: hud.aimTargetScreen.y }}
          >
            <span
              className={`absolute left-0 top-0 h-3.5 w-3.5 border-l-2 border-t-2 ${
                hud.aimTargetIsReal ? 'border-[#ff8a5b]' : 'border-[#9ad4ff]'
              }`}
            />
            <span
              className={`absolute right-0 top-0 h-3.5 w-3.5 border-r-2 border-t-2 ${
                hud.aimTargetIsReal ? 'border-[#ff8a5b]' : 'border-[#9ad4ff]'
              }`}
            />
            <span
              className={`absolute bottom-0 left-0 h-3.5 w-3.5 border-b-2 border-l-2 ${
                hud.aimTargetIsReal ? 'border-[#ff8a5b]' : 'border-[#9ad4ff]'
              }`}
            />
            <span
              className={`absolute bottom-0 right-0 h-3.5 w-3.5 border-b-2 border-r-2 ${
                hud.aimTargetIsReal ? 'border-[#ff8a5b]' : 'border-[#9ad4ff]'
              }`}
            />
          </div>
        )}

      {/* 鏡崖圓鏡（按住 Q） */}
      <MirrorOverlay active={hud.mirrorActive} inkCount={inkCount} currentStage={hud.currentStage} />

      {/* 左上角：黑貓瞳孔時辰與關卡名 */}
      {hud.started && (
        <header className="pointer-events-none fixed left-5 top-4 z-20 flex items-center gap-3.5 rounded-xl border border-[#c9a96e]/35 bg-[#16120e]/85 px-4 py-2.5">
          <CatEyeClock openness={hud.catTime} />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-widest text-[#e8cfa0]">
              {hud.stageTitle}
            </h1>
            <p className="mt-0.5 truncate text-xs tracking-wide text-[#c7bca7]">
              {hud.stageSubtitle}
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] tracking-wide text-[#b5a383]">
              <Music className="h-3 w-3 shrink-0 text-[#c9a96e]" />
              {hud.muted ? (
                <span>絲竹暫歇（按 M 復奏）</span>
              ) : (
                <span className="truncate">
                  {hud.musicTrackTitle} · {hud.musicTrackMode}
                </span>
              )}
            </p>
            {hud.currentStage === 'vol1' && hud.vol1Remaining > 0 && (
              <p className="mt-1 tabular-nums text-[11px] font-semibold tracking-wider text-[#9eeeff]">
                山妖冰塊剩餘：{hud.vol1Remaining} / {hud.vol1Total}（左鍵點選或按 J 發射）
              </p>
            )}
          </div>
        </header>
      )}

      {/* 右上角常駐尊號（進入後每個畫面皆顯示） */}
      {hud.started && (
        <aside
          aria-label="尊號題額"
          className="pointer-events-none fixed right-5 top-4 z-50 rounded-lg border border-[#c9a96e]/35 bg-[#16120e]/82 px-3.5 py-2 text-right"
        >
          <div className="text-xs font-semibold tracking-[0.22em] text-[#f2dbb0] sm:text-sm">
            南無無量音聲王佛
          </div>
          <div className="mt-0.5 text-[11px] font-medium tracking-[0.28em] text-[#d6be93] sm:text-xs">
            遊山元帥
          </div>
        </aside>
      )}

      {/* 金剛鸚鵡跟隨說話氣泡 */}
      {hud.started && hud.parrotSpeech && !anyModalOpen && !hud.guideVisible && (
        <div
          className="pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-full rounded-xl border border-[#f2be2c]/70 bg-[#2b1712]/92 px-3 py-1.5 text-xs font-medium tracking-wide text-[#fff3d6] shadow-lg"
          style={
            hud.parrotScreen
              ? { left: hud.parrotScreen.x, top: hud.parrotScreen.y }
              : { right: 24, top: 88, transform: 'none' }
          }
        >
          <span className="mr-1.5 text-[#f7cc54]">金剛鸚鵡</span>
          {hud.parrotSpeech}
          {hud.parrotScreen && (
            <span className="absolute -bottom-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 border-b border-r border-[#f2be2c]/70 bg-[#2b1712]" />
          )}
        </div>
      )}

      {/* 收手鍵 R 進度條 */}
      {hud.holdRVisible && (
        <div className="pointer-events-none fixed left-1/2 top-[35%] z-20 -translate-x-1/2 -translate-y-1/2 rounded-xl border border-[#e6c47e] bg-[#14100c]/95 px-6 py-4 text-center shadow-2xl">
          <div className="text-sm font-semibold tracking-widest text-[#f5deb0]">{hud.holdRTitle}</div>
          <div className="mt-1 text-xs text-[#c8bca6]">看清那是心底捨不得的幻影，而非真妖</div>
          <div className="mx-auto mt-3 h-2 w-56 overflow-hidden rounded-full bg-[#2c241b]">
            <div
              className="h-full bg-gradient-to-r from-[#d7af64] to-[#fff1c9] transition-all duration-75"
              style={{ width: `${Math.round(hud.holdRProgress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* 互動提示 */}
      {hud.started && hud.interactPrompt && !anyModalOpen && !hud.guideVisible && (
        <div className="pointer-events-none fixed left-1/2 top-[61%] z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#d5b26f] bg-[#14100c]/90 px-4 py-1.5 text-xs tracking-wider text-[#f8ebd0] shadow-lg">
          {hud.interactPrompt}
        </div>
      )}

      {/* 中央詩意字幕 */}
      {hud.started && hud.subtitleVisible && !anyModalOpen && !hud.guideVisible && (
        <div
          className="pointer-events-none fixed bottom-32 left-1/2 z-20 w-[88%] max-w-[680px] -translate-x-1/2 px-6 py-3 text-center transition-opacity duration-300 md:left-[calc(50%-96px)]"
          style={{
            background:
              'linear-gradient(90deg, transparent, rgba(16,13,10,0.9) 14%, rgba(16,13,10,0.9) 86%, transparent)',
          }}
        >
          <div className="mb-1 text-xs tracking-[0.2em] text-[#e2be79]">{hud.subtitleSpeaker}</div>
          <div className="text-sm leading-relaxed tracking-wide text-[#f7efe0] md:text-base">
            {hud.subtitleText}
          </div>
        </div>
      )}

      {/* 底部統一可折疊控制塢（保留右下角小地圖空間） */}
      {hud.started && (
        <div className="fixed bottom-4 left-4 right-[206px] z-20 flex max-w-[940px] flex-col items-start">
          <div className="mb-1.5 flex items-center gap-2 self-center">
            <button
              type="button"
              onClick={() => setDockExpanded((v) => !v)}
              className="flex items-center gap-1 whitespace-nowrap rounded-t-md border border-b-0 border-[#c9a96e]/40 bg-[#16120e]/90 px-3 py-1 text-[11px] tracking-wider text-[#dec79c] transition-colors hover:bg-[#241c15]"
            >
              {dockExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              {dockExpanded ? '收合操作列' : '展開操作列'}
            </button>
            {hud.currentStage !== 'hub' && (
              <button
                type="button"
                onClick={() => handleSelectStage('hub')}
                className="flex items-center gap-1 whitespace-nowrap rounded-t-md border border-b-0 border-[#e2be79]/55 bg-[#2a1f13]/92 px-3 py-1 text-[11px] font-medium tracking-wider text-[#f5dfad] transition-colors hover:bg-[#3d2d1b]"
              >
                <Compass className="h-3.5 w-3.5 text-[#ecc980]" />
                回到小酉石穴
              </button>
            )}
          </div>

          {dockExpanded && (
            <div className="flex w-full flex-col gap-2.5 rounded-xl border border-[#c9a96e]/35 bg-[#16120e]/92 px-4 py-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* 拓墨三格狀態 */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[11px] tracking-wider text-[#cbb68f]">雙臂拓墨</span>
                  <div className="flex gap-1.5">
                    {[0, 1, 2].map((idx) => {
                      const label = hud.inkInventory[idx];
                      return (
                        <span
                          key={idx}
                          className={`flex h-7 min-w-[58px] items-center justify-center rounded border px-1.5 text-[11px] ${
                            label
                              ? 'border-[#6bc4b8] bg-[#1a3a38] text-[#e8f7f3]'
                              : 'border-dashed border-[#c9a96e]/35 bg-[#ffffff]/5 text-[#8b806e]'
                          }`}
                        >
                          {label ?? '空白'}
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-xs text-[#b8ccb8] tabular-nums">
                    身形：{scaleLabel} · 願重：{hud.wishCount}
                  </span>
                </div>

                {/* 主要功能按鈕 */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWorkshopOpen(false);
                      setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }));
                      setShelfOpen(true);
                    }}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9a96e]/50 bg-[#261d14] px-3 py-1.5 text-xs text-[#ebd8b4] transition-colors hover:bg-[#3a2c1e]"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    三十卷木架 (Tab)
                  </button>
                  {canReviewCurrentStage && (
                    <button
                      type="button"
                      onClick={() => handleOpenStory(hud.currentStage as PlayableStageKey, false)}
                      className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#d5b26f]/60 bg-[#332414] px-3 py-1.5 text-xs text-[#f3dfb6] transition-colors hover:bg-[#47331d]"
                    >
                      <ScrollText className="h-3.5 w-3.5" />
                      回味故事
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenWorkshop}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#6bc4b8]/55 bg-[#19302e] px-3 py-1.5 text-xs text-[#c7f2eb] transition-colors hover:bg-[#234542]"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    模型工坊 (P)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleEagle()}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs transition-colors ${
                      hud.eagleMode
                        ? 'border-[#ecc980] bg-[#4a381d] text-[#fff1cf]'
                        : 'border-[#c9a96e]/45 bg-[#241c15] text-[#ebd8b4] hover:bg-[#382a1d]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {hud.eagleMode ? '喚回蒼鷹 (F)' : '放鷹俯瞰 (F)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.callParrot()}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#dd5a42]/65 bg-[#361915] px-3 py-1.5 text-xs text-[#ffe0d6] transition-colors hover:bg-[#4d231d]"
                  >
                    <Feather className="h-3.5 w-3.5 text-[#f4c330]" />
                    逗鸚鵡 (Y)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleGuide()}
                    className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs transition-colors ${
                      hud.guideVisible
                        ? 'border-[#ecc980] bg-[#4a381d] text-[#fff1cf]'
                        : 'border-[#c9a96e]/45 bg-[#241c15] text-[#ebd8b4] hover:bg-[#382a1d]'
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    本卷說明 (H)
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleMute()}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9a96e]/45 bg-[#241c15] px-3 py-1.5 text-xs text-[#ebd8b4] transition-colors hover:bg-[#382a1d]"
                  >
                    {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                    {hud.muted ? '絲竹關 (M)' : '絲竹開 (M)'}
                  </button>
                </div>
              </div>

              <div className="border-t border-[#c9a96e]/15 pt-2 text-[11px] leading-relaxed text-[#cfc2ab]">
                WASD 移動 · 空白 跳躍 · 拖曳 轉視角 · 左鍵 飛丸 · E 互動/拓墨 · Q 鏡崖/吹笛 · Y 喚金剛鸚鵡 · G 投射墨橋 · T 貼牆化墨 · C 縮小/恢復 · V 許願 · X 退願/銷墨 · 長按 R 收手
              </div>
            </div>
          )}
        </div>
      )}

      {/* 開場標題畫面（透出背後旋轉的 3D 石穴場景） */}
      {!hud.started && (
        <div
          className="fixed inset-0 z-30 flex flex-col items-center justify-center px-6 text-center"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(28,22,16,0.58), rgba(11,9,7,0.92))',
          }}
        >
          <div className="mb-5 flex flex-col items-center space-y-1.5">
            <p className="text-base font-semibold tracking-[0.34em] text-[#f0d8a8] sm:text-lg">
              南無無量音聲王佛
            </p>
            <p className="text-sm font-medium tracking-[0.42em] text-[#d8c196] sm:text-base">
              遊山元帥
            </p>
            <p className="text-xs tracking-[0.46em] text-[#c2ab84] sm:text-sm">
              音聲禪院
            </p>
            <span className="mt-2 h-px w-16 bg-[#c9a96e]/40" />
          </div>
          <h1 className="text-4xl font-bold tracking-[0.24em] text-[#f3dec0] sm:text-5xl md:text-6xl">
            小酉千卷禪意
          </h1>
          <div className="mb-6 mt-3 flex items-center justify-center gap-4">
            <span className="h-px w-10 bg-[#c9a96e]/55 sm:w-14" />
            <p className="text-lg font-semibold tracking-[0.42em] text-[#e2be79] sm:text-xl md:text-2xl">
              定、拓、縮、願
            </p>
            <span className="h-px w-10 bg-[#c9a96e]/55 sm:w-14" />
          </div>
          <p className="mb-8 max-w-xl text-sm leading-8 tracking-widest text-[#d4c09b] md:text-base">
            「好東西都留不住，那人活這一趟還剩什麼？」
            <br />
            晚唐博物水墨 3D 冒險 · 在五更天學會選擇收手放下
          </p>
          <button
            type="button"
            onClick={() => engineRef.current?.startGame()}
            className="cursor-pointer rounded-lg border border-[#e7c686] bg-gradient-to-br from-[#9d7536] to-[#6d4d1d] px-10 py-3.5 text-base font-semibold tracking-[0.25em] text-[#fff5e0] shadow-2xl transition-transform duration-150 hover:scale-105"
          >
            推開小酉石穴
          </button>
          <p className="mt-5 text-xs tracking-wider text-[#b5a487]">
            內建晚唐手作複合 3D 模型與實體碰撞 · 支援 Mint.gg / CC0 GLB 即時替換
          </p>
        </div>
      )}

      {/* 終卷結局畫面 */}
      {hud.endingVisible && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#0c0a08]/92 px-8 text-center">
          <h2 className="mb-4 text-3xl font-semibold tracking-[0.2em] text-[#f2d9a2]">
            三十卷齊聚 · 化為《酉陽雜俎》
          </h2>
          <p className="mb-7 max-w-xl text-sm leading-8 text-[#e6dac4] md:text-base">
            阿白雙臂與背後的白居易詩、青綠亭榭、長須海潮與金眼紅魚化作漫天水墨蝴蝶，飛入小酉山三十格木架。
            <br />
            山腳早市胡餅攤剛開張，大師兄遞來一張燙手的芝麻胡餅。
            <br />
            餅吃下肚就沒了，但暖意已經融進骨血裡——陪著你往下一條熱鬧的長街走去。
          </p>
          <button
            type="button"
            onClick={() => engineRef.current?.dismissEndingAndReturnHub()}
            className="rounded-md border border-[#c9a96e] bg-[#302418] px-7 py-2.5 text-sm tracking-widest text-[#f3e1bd] transition-colors hover:bg-[#463523]"
          >
            回到小酉山石穴自由漫遊
          </button>
        </div>
      )}

      {/* 右下角：2D 俯視小地圖 */}
      {hud.started && !anyModalOpen && <MiniMap data={hud.miniMap} />}

      {/* 每卷操作說明彈窗 */}
      <StageGuideModal
        open={hud.started && hud.guideVisible && !anyModalOpen && !hud.endingVisible}
        guide={STAGE_GUIDES[hud.currentStage]}
        onClose={() => engineRef.current?.dismissGuide()}
      />

      {/* 三十格藏書木架 */}
      <BookshelfModal
        open={shelfOpen}
        clearedStages={hud.clearedStages}
        onClose={() => setShelfOpen(false)}
        onSelectStage={handleSelectStage}
        onViewStory={(stage) => handleOpenStory(stage, false)}
        onPlaySealStamp={handlePlaySealStamp}
      />

      {/* 卷末人物故事回顧與定・拓・縮・願情境彈窗 */}
      <StoryArchiveModal
        open={storyModal.open}
        stageKey={storyModal.stageKey}
        justCleared={storyModal.justCleared}
        clearedStages={hud.clearedStages}
        onClose={() => setStoryModal((prev) => ({ ...prev, open: false, justCleared: false }))}
        onReplayStage={(stage) => handleSelectStage(stage)}
        onOpenBookshelf={() => {
          setStoryModal({ open: false, stageKey: null, justCleared: false });
          setWorkshopOpen(false);
          setShelfOpen(true);
        }}
        onReturnHub={() => handleSelectStage('hub')}
        onShowEnding={() => {
          setStoryModal({ open: false, stageKey: null, justCleared: false });
          engineRef.current?.showEnding();
        }}
        onPlayChime={handlePlayChime}
        onPlaySealStamp={handlePlaySealStamp}
      />

      {/* CC0 / Mint.gg 模型替換工坊 */}
      <AssetWorkshopModal
        open={workshopOpen}
        slots={assetSlots}
        onClose={() => setWorkshopOpen(false)}
        onOverrideSlot={handleOverrideSlot}
        onResetSlot={handleResetSlot}
      />
    </div>
  );
}
