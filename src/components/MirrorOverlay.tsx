import type { StageKey } from '../game/data';

interface MirrorOverlayProps {
  active: boolean;
  inkCount: number;
  currentStage: StageKey;
}

export function MirrorOverlay({ active, inkCount, currentStage }: MirrorOverlayProps) {
  if (!active) return null;

  let caption = '鏡崖清澈 · 面目如初';
  let opacity = 1;
  let filter = 'none';

  if (inkCount >= 3) {
    caption = '雙臂墨滿 · 鏡中面容模糊，請釋放執念';
    opacity = 0.2;
    filter = 'blur(3px) invert(0.18)';
  } else if (inkCount >= 1) {
    caption = '背負他人的墨跡 · 留意自身空白';
    opacity = 1 - inkCount * 0.25;
  } else if (currentStage === 'seq8') {
    caption = '鏡崖無靈光 · 此案純係人為機關';
  }

  return (
    <div
      className="pointer-events-none fixed left-1/2 top-[43%] z-20 flex h-60 w-60 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-4 border-[#c9a96e] shadow-[0_0_48px_rgba(175,225,240,0.42)]"
      style={{
        background:
          'radial-gradient(circle at 35% 35%, rgba(220,238,245,0.34), rgba(38,56,68,0.72) 70%, rgba(16,20,24,0.92))',
      }}
    >
      <svg
        viewBox="0 0 100 120"
        className="h-[108px] w-[86px] transition-opacity duration-300"
        style={{ opacity, filter }}
      >
        <ellipse cx="50" cy="58" rx="32" ry="42" fill="rgba(232,216,192,0.88)" stroke="#7f6a4f" strokeWidth="2" />
        <path d="M18,45 Q50,8 82,45 Q75,20 50,18 Q25,20 18,45 Z" fill="#1b1815" />
        <circle cx="38" cy="54" r="3.5" fill="#1b1815" />
        <circle cx="62" cy="54" r="3.5" fill="#1b1815" />
        <path d="M40,76 Q50,84 60,76" fill="none" stroke="#4a382b" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className="mt-2 px-5 text-center text-xs tracking-wider text-[#f4ead3]">{caption}</p>
    </div>
  );
}
