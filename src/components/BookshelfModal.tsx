import { useEffect, useState } from 'react';
import { BookOpen, Play, Stamp, X } from 'lucide-react';
import { VOLUMES, type StageKey } from '../game/data';
import type { PlayableStageKey } from '../game/stories';
import {
  INK_SEALS,
  loadArtReflections,
  syncUnlockedSeals,
  type InkSealDef,
} from '../game/achievements';
import { InkSealBadge } from './InkSealBadge';

interface BookshelfModalProps {
  open: boolean;
  clearedStages: string[];
  onClose: () => void;
  onSelectStage: (stage: StageKey) => void;
  onViewStory: (stage: PlayableStageKey) => void;
  onPlaySealStamp?: () => void;
}

export function BookshelfModal({
  open,
  clearedStages,
  onClose,
  onSelectStage,
  onViewStory,
  onPlaySealStamp,
}: BookshelfModalProps) {
  const [reflections, setReflections] = useState<Record<string, number>>({});
  const [newSealIds, setNewSealIds] = useState<Set<string>>(new Set());
  const [selectedSeal, setSelectedSeal] = useState<InkSealDef>(INK_SEALS[0]);

  const clearedStagesKey = clearedStages.join(',');

  useEffect(() => {
    if (!open) return;
    const refs = loadArtReflections();
    setReflections(refs);
    const list = clearedStagesKey ? clearedStagesKey.split(',') : [];
    const { newlyEarned } = syncUnlockedSeals(list, refs);
    if (newlyEarned.length > 0) {
      setNewSealIds(new Set(newlyEarned.map((s) => s.id)));
      setSelectedSeal(newlyEarned[0]);
      onPlaySealStamp?.();
    } else {
      setNewSealIds(new Set());
    }
  }, [open, clearedStagesKey, onPlaySealStamp]);

  if (!open) return null;

  const front = VOLUMES.slice(0, 20);
  const sequel = VOLUMES.slice(20);
  const clearedSet = new Set(clearedStages);
  const sealStatuses = INK_SEALS.map((seal) => ({
    seal,
    ...seal.getProgress(clearedStages, reflections),
  }));
  const playableIds = new Set(VOLUMES.filter((v) => v.playable && v.stage && v.stage !== 'hub').map((v) => v.id));
  const clearedPlayableCount = clearedStages.filter((id) => playableIds.has(id)).length;
  const unlockedCount = sealStatuses.filter((s) => s.unlocked).length;
  const selectedStatus = selectedSeal.getProgress(clearedStages, reflections);

  const renderGrid = (items: typeof VOLUMES) => (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((v) => {
        const cleared = clearedSet.has(v.id);
        const playableStage =
          v.playable && v.stage && v.stage !== 'hub' ? (v.stage as PlayableStageKey) : null;
        const statusText = cleared ? '已歸卷' : playableStage ? '可進入 3D 卷章' : '書錄典故';
        const statusColor = cleared
          ? 'text-[#8ad4b0]'
          : playableStage
            ? 'text-[#ecc980]'
            : 'text-[#a39682]';

        return (
          <div
            key={v.id}
            className={`flex flex-col justify-between rounded-lg border p-3 text-left transition-colors ${
              cleared
                ? 'border-[#7cc9a6]/70 bg-[#20332a]/70'
                : playableStage
                  ? 'border-[#c9a96e]/65 bg-[#33271a]/80'
                  : 'border-[#c9a96e]/20 bg-[#1e1812]/70 opacity-85'
            }`}
          >
            <div>
              <div className="mb-1 flex w-full items-center justify-between gap-2 text-[11px]">
                <span className="tabular-nums text-[#c4b192]">{v.num}</span>
                <span className={`whitespace-nowrap ${statusColor}`}>{statusText}</span>
              </div>
              <h3 className="mb-1 text-sm font-semibold text-[#f3e4c4]">{v.title}</h3>
              <p className="text-xs leading-relaxed text-[#bfb29c]">{v.desc}</p>
            </div>

            {playableStage && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2.5">
                <button
                  type="button"
                  onClick={() => onSelectStage(playableStage)}
                  className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded border border-[#c9a96e]/55 bg-[#2a2016] px-2 py-1 text-[11px] font-medium text-[#f2dfb7] transition-colors hover:bg-[#433321]"
                >
                  <Play className="h-3 w-3" />
                  {cleared ? '重遊本卷' : '進入本卷'}
                </button>
                {cleared && (
                  <button
                    type="button"
                    onClick={() => onViewStory(playableStage)}
                    className="flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded border border-[#6fd4b5]/65 bg-[#17352f] px-2 py-1 text-[11px] font-medium text-[#d4fff1] transition-colors hover:bg-[#224c44]"
                  >
                    <BookOpen className="h-3 w-3" />
                    回味故事
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 px-4 pb-5 pt-20 md:px-6 md:pb-6 md:pt-24">
      <div className="ink-scrollbar max-h-[82vh] w-full max-w-[1120px] overflow-y-auto rounded-xl border border-[#9c7b45] bg-[#1a130e] p-5 shadow-2xl md:p-7">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-[#c9a96e]/25 pb-3.5">
          <div>
            <h2 className="text-xl font-semibold tracking-widest text-[#f0d6a2]">
              小酉山石穴 · 三十格藏書木架
            </h2>
            <p className="mt-1 text-xs text-[#c7baa3]">
              《酉陽雜俎》前集二十卷與續集十卷 · 已歸卷{' '}
              <span className="tabular-nums text-[#ecc980]">{clearedPlayableCount}</span> / {playableIds.size} 個可遊玩卷章
              <span className="mx-2 text-[#6e604c]">|</span>
              水墨印章{' '}
              <span className="tabular-nums text-[#f08b7a]">{unlockedCount}</span> / {INK_SEALS.length} 枚
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#c9a96e]/50 bg-[#2a2016] px-3.5 py-2 text-xs text-[#ebd8b4] transition-colors hover:bg-[#3f3020]"
          >
            <X className="h-3.5 w-3.5" />
            合上書架 (Esc)
          </button>
        </div>

        {/* 水墨印章成就展架 */}
        <section className="mb-6 rounded-xl border border-[#c9a96e]/30 bg-[#140f0b] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Stamp className="h-4 w-4 text-[#e0705e]" />
              <h3 className="text-sm font-semibold tracking-[0.16em] text-[#f0d6a2]">
                藏書水墨印章錄
              </h3>
              <span className="text-[11px] text-[#a89a84]">
                解鎖特定卷數與「定・拓・縮・願」四藝心語即可獲頒朱砂／礦彩印記
              </span>
            </div>
            <span className="tabular-nums text-xs text-[#ecc980]">
              已鈐印 {unlockedCount} / {INK_SEALS.length}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
            {sealStatuses.map(({ seal, current, target, unlocked }, idx) => (
              <InkSealBadge
                key={seal.id}
                seal={seal}
                unlocked={unlocked}
                current={current}
                target={target}
                isNew={newSealIds.has(seal.id)}
                size="sm"
                animationDelayMs={idx * 90}
                selected={selectedSeal.id === seal.id}
                onSelect={setSelectedSeal}
              />
            ))}
          </div>

          {/* 選中印章銘文說明 */}
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-[#c9a96e]/15 pt-2.5 text-xs">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold tracking-wider text-[#f3dfb4]">
                「{selectedSeal.characters}」· {selectedSeal.name}
              </span>
              <span className="text-[#c9b99c]">{selectedSeal.requirement}</span>
              <span className="tabular-nums text-[11px] text-[#e2be79]">
                （{selectedStatus.current} / {selectedStatus.target}）
              </span>
            </div>
            <span className="leading-relaxed text-[#a89e8c]">
              {selectedStatus.unlocked ? selectedSeal.lore : '尚未鈐印——歸卷或體悟四藝心語後自動顯現銘文。'}
            </span>
          </div>
        </section>

        <p className="mb-5 text-sm leading-relaxed text-[#d4c7b0]">
          前集二十卷追尋「小酉五奇引」，續集十卷為〈酒食〉人情與〈貶誤〉闢謠。已歸卷的章節可隨時點擊「回味故事」，重溫人物心聲與【定・拓・縮・願】四藝情境。
        </p>

        <h3 className="mb-3 text-sm font-semibold tracking-wider text-[#d9ba82]">
          前集二十卷 · 五奇引主線
        </h3>
        {renderGrid(front)}

        <h3 className="mb-3 mt-7 text-sm font-semibold tracking-wider text-[#d9ba82]">
          續集十卷 · 〈酒食〉五席與〈貶誤〉五樁奇案
        </h3>
        {renderGrid(sequel)}
      </div>
    </div>
  );
}
