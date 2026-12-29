import { useEffect, useState } from 'react';
import { BookOpen, Compass, RotateCcw, Sparkles, Stamp, X } from 'lucide-react';
import {
  FOUR_ART_META,
  VOLUME_STORIES,
  type FourArtKey,
  type PlayableStageKey,
} from '../game/stories';
import {
  INK_SEALS,
  loadArtReflections,
  saveArtReflections,
  syncUnlockedSeals,
  type InkSealDef,
} from '../game/achievements';
import { InkSealBadge } from './InkSealBadge';

const ART_ORDER: FourArtKey[] = ['定', '拓', '縮', '願'];

interface StoryArchiveModalProps {
  open: boolean;
  stageKey: PlayableStageKey | null;
  justCleared: boolean;
  clearedStages: string[];
  onClose: () => void;
  onReplayStage: (stageKey: PlayableStageKey) => void;
  onOpenBookshelf: () => void;
  onReturnHub: () => void;
  onShowEnding?: () => void;
  onPlayChime?: (noteIndex: number) => void;
  onPlaySealStamp?: () => void;
}

export function StoryArchiveModal({
  open,
  stageKey,
  justCleared,
  clearedStages,
  onClose,
  onReplayStage,
  onOpenBookshelf,
  onReturnHub,
  onShowEnding,
  onPlayChime,
  onPlaySealStamp,
}: StoryArchiveModalProps) {
  const [activeTab, setActiveTab] = useState<'story' | 'arts'>('story');
  const [activeArt, setActiveArt] = useState<FourArtKey>('定');
  const [savedChoices, setSavedChoices] = useState<Record<string, number>>(() =>
    loadArtReflections()
  );
  const [newlyAwardedSeals, setNewlyAwardedSeals] = useState<InkSealDef[]>([]);

  const clearedStagesKey = clearedStages.join(',');

  useEffect(() => {
    if (!open || !stageKey) return;
    const story = VOLUME_STORIES[stageKey];
    const refs = loadArtReflections();
    setSavedChoices(refs);
    setActiveTab('story');
    setActiveArt(story.coreArt);

    const list = clearedStagesKey ? clearedStagesKey.split(',') : [];
    const effectiveCleared =
      justCleared && !list.includes(stageKey) ? [...list, stageKey] : list;
    const { newlyEarned } = syncUnlockedSeals(effectiveCleared, refs);
    setNewlyAwardedSeals(newlyEarned);
    if (newlyEarned.length > 0) {
      onPlaySealStamp?.();
    }
  }, [open, stageKey, justCleared, clearedStagesKey, onPlaySealStamp]);

  if (!open || !stageKey) return null;

  const story = VOLUME_STORIES[stageKey];
  const artData = story.fourArts[activeArt];
  const artMeta = FOUR_ART_META[activeArt];
  const choiceKey = `${stageKey}:${activeArt}`;
  const selectedIdx = savedChoices[choiceKey];

  const effectiveCleared =
    justCleared && !clearedStages.includes(stageKey)
      ? [...clearedStages, stageKey]
      : clearedStages;
  const artSeals = INK_SEALS.filter((s) => s.category === 'arts');

  const handleSelectArt = (art: FourArtKey) => {
    setActiveArt(art);
    onPlayChime?.(ART_ORDER.indexOf(art));
  };

  const handleChooseReflection = (idx: number) => {
    const next = { ...savedChoices, [choiceKey]: idx };
    setSavedChoices(next);
    saveArtReflections(next);

    const { newlyEarned } = syncUnlockedSeals(effectiveCleared, next);
    if (newlyEarned.length > 0) {
      setNewlyAwardedSeals((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        return [...prev, ...newlyEarned.filter((s) => !seen.has(s.id))];
      });
      onPlaySealStamp?.();
    } else {
      onPlayChime?.(4 + idx);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090705]/86 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-archive-title"
    >
      <div className="ink-scrollbar flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[#c9a96e]/55 bg-[#17120e] shadow-2xl">
        {/* 頂部卷首 */}
        <div className="flex items-start justify-between gap-4 border-b border-[#c9a96e]/25 px-6 pb-4 pt-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs tracking-[0.18em]">
              <span className="flex items-center gap-1.5 text-[#ecc980]">
                <BookOpen className="h-3.5 w-3.5" />
                {story.volumeLabel}
              </span>
              {justCleared && (
                <span className="rounded border border-[#7cc9a6]/60 bg-[#183026] px-2 py-0.5 text-[11px] tracking-wider text-[#9de3be]">
                  本卷已歸架 · 卷末回味
                </span>
              )}
              <span className="text-[#ab9e87]">· {story.eraAndPlace}</span>
            </div>
            <h2
              id="story-archive-title"
              className="mt-1.5 text-2xl font-bold tracking-[0.16em] text-[#f4dfb6]"
            >
              {story.title}
              <span className="ml-3 text-sm font-normal tracking-wider text-[#cbb68e]">
                {story.character}
              </span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉回味卷軸"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#c9a96e]/35 bg-[#241c15] text-[#dec79c] transition-colors hover:bg-[#382b1f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 雙頁籤切換 */}
        <div className="flex items-center gap-2 border-b border-[#c9a96e]/20 bg-[#130f0b] px-6 py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('story')}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-4 py-1.5 text-xs font-semibold tracking-wider transition-colors ${
              activeTab === 'story'
                ? 'border-[#e2be79] bg-[#362819] text-[#fff0cf]'
                : 'border-[#c9a96e]/25 bg-transparent text-[#bfb097] hover:bg-[#231b13]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            人物故事與原典
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('arts');
              onPlayChime?.(ART_ORDER.indexOf(activeArt));
            }}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-4 py-1.5 text-xs font-semibold tracking-wider transition-colors ${
              activeTab === 'arts'
                ? 'border-[#6fd4b5] bg-[#16302b] text-[#d6fff2]'
                : 'border-[#c9a96e]/25 bg-transparent text-[#bfb097] hover:bg-[#231b13]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            四藝情境・定拓縮願
          </button>
        </div>

        {/* 主體內容（可捲動） */}
        <div className="ink-scrollbar flex-1 overflow-y-auto px-6 py-5">
          {/* 本次新獲水墨印章動態頒授欄 */}
          {newlyAwardedSeals.length > 0 && (
            <div className="mb-4 rounded-xl border border-[#c94333]/55 bg-[#231311] px-4 py-3.5">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-[#f6bfb5]">
                <Stamp className="h-4 w-4 text-[#e0705e]" />
                獲頒新水墨印章成就
              </div>
              <div className="flex flex-wrap items-start gap-5">
                {newlyAwardedSeals.map((seal, idx) => (
                  <div key={seal.id} className="flex items-center gap-3">
                    <InkSealBadge
                      seal={seal}
                      unlocked
                      current={1}
                      target={1}
                      isNew
                      size="md"
                      animationDelayMs={idx * 160}
                    />
                    <p className="max-w-[200px] text-xs leading-relaxed text-[#e6cbc4]">
                      {seal.lore}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'story' ? (
            <div className="space-y-4">
              <blockquote className="rounded-xl border border-[#c9a96e]/35 bg-[#201811] px-5 py-3.5 text-center text-sm font-medium leading-relaxed tracking-wider text-[#f3dfb4] md:text-base">
                {story.signatureQuote}
              </blockquote>

              <div className="space-y-3">
                {story.storyBeats.map((beat, idx) => (
                  <section
                    key={beat.heading}
                    className="rounded-xl border border-[#c9a96e]/20 bg-[#1c1610] px-5 py-3.5"
                  >
                    <h3 className="mb-1.5 flex items-center gap-2 text-sm font-semibold tracking-widest text-[#e2be79]">
                      <span className="tabular-nums text-[11px] text-[#ab9978]">
                        0{idx + 1}
                      </span>
                      {beat.heading}
                    </h3>
                    <p className="text-sm leading-7 tracking-wide text-[#e2d6bf]">
                      {beat.text}
                    </p>
                  </section>
                ))}
              </div>

              <div className="rounded-lg border border-[#c9a96e]/20 bg-[#14100c] px-4 py-3 text-xs leading-relaxed text-[#beb09a]">
                <span className="mr-2 font-semibold text-[#d9ba82]">原典意趣</span>
                {story.originLore}
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#56d1c0]/30 bg-[#122421] px-4 py-3">
                <p className="text-xs leading-relaxed text-[#c9efe8]">
                  想從【定・拓・縮・願】四種心境重新走進「{story.title}」的箇中三昧嗎？
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('arts');
                    onPlayChime?.(ART_ORDER.indexOf(story.coreArt));
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg border border-[#6fd4b5]/70 bg-[#1b3c36] px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[#dcfff4] transition-colors hover:bg-[#245048]"
                >
                  進入四藝情境
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 四藝切換按鈕列 */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ART_ORDER.map((art) => {
                  const meta = FOUR_ART_META[art];
                  const isActive = activeArt === art;
                  const isCore = story.coreArt === art;
                  const answered = savedChoices[`${stageKey}:${art}`] !== undefined;
                  return (
                    <button
                      key={art}
                      type="button"
                      onClick={() => handleSelectArt(art)}
                      className={`flex flex-col items-center rounded-xl border px-3 py-2.5 transition-colors ${
                        isActive
                          ? `${meta.border} ${meta.bg}`
                          : 'border-[#c9a96e]/20 bg-[#1b1510] hover:bg-[#261e16]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="text-lg font-bold tracking-widest"
                          style={{ color: isActive ? meta.accent : '#d8cab0' }}
                        >
                          {art}
                        </span>
                        {isCore && (
                          <span className="text-[10px] tracking-wide text-[#e2be79]">
                            本卷主藝
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 text-[10px] tracking-wide text-[#aba08c]">
                        {answered ? '已留心語' : '點擊體悟'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 當前藝境卡片 */}
              <div className={`rounded-2xl border ${artMeta.border} ${artMeta.bg} p-5`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <span
                      className="text-xs font-semibold tracking-[0.2em]"
                      style={{ color: artMeta.accent }}
                    >
                      【{artData.art}】· {artMeta.motto}
                    </span>
                    <h3 className="mt-1 text-lg font-bold tracking-wider text-[#f5ead4]">
                      {artData.subtitle}
                    </h3>
                  </div>
                </div>

                <p className="mt-3.5 text-sm leading-7 tracking-wide text-[#e8decb]">
                  {artData.insight}
                </p>

                <div className="mt-5 rounded-xl border border-white/10 bg-[#110e0b]/70 p-4">
                  <div className="mb-2.5 text-xs font-semibold tracking-wider text-[#e2be79]">
                    靜心一問：{artData.prompt}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {artData.choices.map((choice, idx) => {
                      const picked = selectedIdx === idx;
                      return (
                        <button
                          key={choice.label}
                          type="button"
                          onClick={() => handleChooseReflection(idx)}
                          className={`rounded-lg border px-3.5 py-2.5 text-left text-xs leading-relaxed transition-colors ${
                            picked
                              ? 'border-[#e7c686] bg-[#36291a] text-[#fff2d4]'
                              : 'border-[#c9a96e]/30 bg-[#1e1812] text-[#d5c8b1] hover:border-[#c9a96e]/65 hover:bg-[#2a2118]'
                          }`}
                        >
                          {choice.label}
                        </button>
                      );
                    })}
                  </div>

                  {selectedIdx !== undefined && artData.choices[selectedIdx] && (
                    <p
                      className="mt-3.5 border-t border-white/10 pt-3 text-sm leading-7 tracking-wide"
                      style={{ color: artMeta.accent }}
                    >
                      「{artData.choices[selectedIdx].response}」
                    </p>
                  )}
                </div>
              </div>

              {/* 四藝心印進度列 */}
              <div className="rounded-xl border border-[#c9a96e]/20 bg-[#130f0b] px-4 py-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-semibold tracking-wider text-[#e2be79]">
                    <Stamp className="h-3.5 w-3.5" />
                    定・拓・縮・願 四藝心印
                  </span>
                  <span className="text-[11px] text-[#aba08c]">
                    留心語即自動鈐印
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {artSeals.map((seal) => {
                    const prog = seal.getProgress(effectiveCleared, savedChoices);
                    const isNew = newlyAwardedSeals.some((s) => s.id === seal.id);
                    return (
                      <InkSealBadge
                        key={seal.id}
                        seal={seal}
                        unlocked={prog.unlocked}
                        current={prog.current}
                        target={prog.target}
                        isNew={isNew}
                        size="sm"
                      />
                    );
                  })}
                </div>
              </div>

              <p className="text-center text-xs leading-relaxed text-[#b9ab93]">
                {story.closingNote}
              </p>
            </div>
          )}
        </div>

        {/* 底部操作列 */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#c9a96e]/25 bg-[#130f0b] px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onReplayStage(stageKey)}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#c9a96e]/40 bg-[#241c15] px-3.5 py-1.5 text-xs text-[#ebd8b4] transition-colors hover:bg-[#382b1e]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重遊本卷
            </button>
            <button
              type="button"
              onClick={onOpenBookshelf}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#c9a96e]/40 bg-[#241c15] px-3.5 py-1.5 text-xs text-[#ebd8b4] transition-colors hover:bg-[#382b1e]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              翻閱三十卷
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stageKey === 'vol20' && onShowEnding ? (
              <button
                type="button"
                onClick={onShowEnding}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e7c686] bg-gradient-to-br from-[#9d7536] to-[#6d4d1d] px-5 py-1.5 text-xs font-semibold tracking-widest text-[#fff5e0] transition-colors hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5" />
                觀賞終卷結語
              </button>
            ) : justCleared ? (
              <button
                type="button"
                onClick={onReturnHub}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e7c686] bg-gradient-to-br from-[#9d7536] to-[#6d4d1d] px-5 py-1.5 text-xs font-semibold tracking-widest text-[#fff5e0] transition-colors hover:brightness-110"
              >
                <Compass className="h-3.5 w-3.5" />
                回到小酉石穴
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#e7c686] bg-gradient-to-br from-[#9d7536] to-[#6d4d1d] px-5 py-1.5 text-xs font-semibold tracking-widest text-[#fff5e0] transition-colors hover:brightness-110"
              >
                合上卷軸
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
