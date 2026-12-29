import { BookOpen, X } from 'lucide-react';
import type { StageGuide } from '../game/data';

interface StageGuideModalProps {
  open: boolean;
  guide: StageGuide;
  onClose: () => void;
}

export function StageGuideModal({ open, guide, onClose }: StageGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b0907]/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stage-guide-title"
    >
      <div className="w-full max-w-[560px] rounded-2xl border border-[#c9a96e]/55 bg-[#17120e] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#c9a96e]/25 pb-3.5">
          <div>
            <div className="flex items-center gap-2 text-xs tracking-[0.18em] text-[#56d1c0]">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{guide.volumeLabel}</span>
            </div>
            <h2
              id="stage-guide-title"
              className="mt-1 text-2xl font-bold tracking-[0.14em] text-[#f2dbb0]"
            >
              {guide.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉操作說明"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#c9a96e]/35 bg-[#241c15] text-[#dec79c] transition-colors hover:bg-[#382b1f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#e6dac4]">
          <span className="mr-2 font-semibold text-[#e2be79]">本卷目標</span>
          {guide.objective}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {guide.controls.map((item) => (
            <div
              key={item.key}
              className="flex items-center gap-2.5 rounded-lg border border-[#c9a96e]/20 bg-[#211a14] px-3 py-2"
            >
              <kbd className="shrink-0 rounded border border-[#c9a96e]/45 bg-[#14100c] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-[#f4dfb6]">
                {item.key}
              </kbd>
              <span className="text-xs leading-snug text-[#d9ccb4]">{item.action}</span>
            </div>
          ))}
        </div>

        <p className="mt-4 rounded-lg border border-[#56d1c0]/30 bg-[#152524] px-3.5 py-2.5 text-xs leading-relaxed text-[#c6ece5]">
          {guide.tip}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#ab9d85]">隨時可按 H 再次打開本卷操作說明</span>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 whitespace-nowrap rounded-lg border border-[#e7c686] bg-gradient-to-br from-[#9d7536] to-[#6d4d1d] px-6 py-2 text-sm font-semibold tracking-[0.16em] text-[#fff5e0] transition-colors hover:brightness-110"
          >
            開始本卷
          </button>
        </div>
      </div>
    </div>
  );
}
