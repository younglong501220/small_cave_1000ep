import type { CSSProperties } from 'react';
import { SEAL_COLOR_STYLES, type InkSealDef } from '../game/achievements';

interface InkSealBadgeProps {
  seal: InkSealDef;
  unlocked: boolean;
  current: number;
  target: number;
  isNew?: boolean;
  size?: 'sm' | 'md';
  animationDelayMs?: number;
  onSelect?: (seal: InkSealDef) => void;
  selected?: boolean;
}

export function InkSealBadge({
  seal,
  unlocked,
  current,
  target,
  isNew = false,
  size = 'md',
  animationDelayMs = 0,
  onSelect,
  selected = false,
}: InkSealBadgeProps) {
  const palette = SEAL_COLOR_STYLES[seal.colorKey];
  const isRound = seal.shape === 'round';
  const isSmall = size === 'sm';
  const boxSize = isSmall ? 'h-12 w-12' : 'h-14 w-14';
  const charSize = isSmall ? 'text-xs leading-[1.1]' : 'text-sm leading-[1.12]';

  const sealStyle = {
    '--seal-tilt': `${seal.tiltDeg}deg`,
    transform: unlocked ? `rotate(${seal.tiltDeg}deg)` : undefined,
    animationDelay: isNew ? `${animationDelayMs}ms` : undefined,
    borderColor: unlocked ? palette.border : 'rgba(201, 169, 110, 0.25)',
    backgroundColor: unlocked ? palette.bg : 'rgba(28, 22, 17, 0.55)',
    color: unlocked ? palette.text : 'rgba(170, 156, 134, 0.52)',
  } as CSSProperties;

  const content = (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex items-center justify-center">
        {unlocked && isNew && (
          <span
            className={`seal-ink-ripple pointer-events-none absolute inset-0 border-2 ${
              isRound ? 'rounded-full' : 'rounded-md'
            }`}
            style={{
              borderColor: palette.ring,
              animationDelay: `${animationDelayMs + 220}ms`,
            }}
          />
        )}
        <div
          className={`relative flex items-center justify-center border-2 transition-colors ${boxSize} ${
            isRound ? 'rounded-full' : 'rounded-[5px]'
          } ${unlocked ? (isNew ? 'seal-stamp-animate' : 'shadow-md') : 'border-dashed opacity-70'}`}
          style={sealStyle}
        >
          {/* 內框雙線（朱砂篆印質感） */}
          <span
            className={`pointer-events-none absolute inset-[3px] border ${
              isRound ? 'rounded-full' : 'rounded-[3px]'
            }`}
            style={{
              borderColor: unlocked ? palette.innerBorder : 'rgba(201, 169, 110, 0.14)',
              opacity: unlocked ? 0.78 : 0.6,
            }}
          />
          <span
            className={`relative z-10 flex flex-col items-center justify-center font-bold tracking-[0.06em] ${charSize}`}
          >
            <span>{seal.characters[0]}</span>
            <span>{seal.characters[1]}</span>
          </span>
        </div>
      </div>

      <div className="text-center">
        <div
          className={`text-[11px] font-semibold tracking-wider ${
            unlocked ? 'text-[#f2dfc0]' : 'text-[#9e907a]'
          }`}
        >
          {seal.name}
        </div>
        <div className="tabular-nums text-[10px] tracking-wide text-[#ab9d86]">
          {unlocked ? (isNew ? '新授印記' : '已鈐印') : `${current} / ${target}`}
        </div>
      </div>
    </div>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(seal)}
        className={`group flex flex-col items-center rounded-xl border p-2.5 transition-colors ${
          selected
            ? 'border-[#e5c27b] bg-[#2c2117]'
            : unlocked
              ? 'border-[#c9a96e]/30 bg-[#1f1812]/80 hover:border-[#c9a96e]/65 hover:bg-[#281f17]'
              : 'border-[#c9a96e]/15 bg-[#17120e]/60 hover:border-[#c9a96e]/35 hover:bg-[#1f1914]'
        }`}
        title={`${seal.name}：${seal.requirement}`}
      >
        {content}
      </button>
    );
  }

  return <div className="flex flex-col items-center">{content}</div>;
}
