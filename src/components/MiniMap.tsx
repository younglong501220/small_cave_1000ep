import { useEffect, useRef } from 'react';
import type { MiniMapSnapshot } from '../game/data';

interface MiniMapProps {
  data: MiniMapSnapshot | null;
}

const SIZE = 168;

export function MiniMap({ data }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== SIZE * dpr || canvas.height !== SIZE * dpr) {
      canvas.width = SIZE * dpr;
      canvas.height = SIZE * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = SIZE / 2;
    const cy = SIZE / 2;
    const scale = (SIZE / 2 - 10) / Math.max(1, data.worldRadius);

    // 1. 深色宣紙底圖
    ctx.fillStyle = '#120f0c';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // 輕微經緯格線
    ctx.strokeStyle = 'rgba(201, 169, 110, 0.1)';
    ctx.lineWidth = 1;
    const step = Math.max(2, Math.round(data.worldRadius / 4));
    for (let g = -data.worldRadius; g <= data.worldRadius; g += step) {
      const p = cx + g * scale;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, SIZE);
      ctx.stroke();

      const q = cy + g * scale;
      ctx.beginPath();
      ctx.moveTo(0, q);
      ctx.lineTo(SIZE, q);
      ctx.stroke();
    }

    // 中心十字參考
    ctx.strokeStyle = 'rgba(201, 169, 110, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx, SIZE - 6);
    ctx.moveTo(6, cy);
    ctx.lineTo(SIZE - 6, cy);
    ctx.stroke();

    const toScreenX = (wx: number) => cx + wx * scale;
    const toScreenY = (wz: number) => cy + wz * scale;

    // 2. 先畫可站立地板與橋樑
    for (const box of data.boxes) {
      if (box.kind !== 'floor' && box.kind !== 'bridge') continue;
      ctx.save();
      ctx.translate(toScreenX(box.cx), toScreenY(box.cz));
      // Three.js +Y rotation rotates local X toward -Z: screenY = wz, so canvas angle = -rotY
      ctx.rotate(-box.rotY);
      const w = Math.max(2, box.hw * 2 * scale);
      const h = Math.max(2, box.hd * 2 * scale);
      ctx.fillStyle = box.kind === 'bridge' ? 'rgba(91, 209, 176, 0.42)' : 'rgba(92, 78, 59, 0.34)';
      ctx.strokeStyle = box.kind === 'bridge' ? 'rgba(123, 232, 205, 0.85)' : 'rgba(180, 155, 116, 0.28)';
      ctx.lineWidth = box.kind === 'bridge' ? 1.2 : 0.8;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // 3. 障礙方塊、牆壁與建築（支援旋轉 OBB，忠實呈現酒盞弧壁與斜置古寺）
    for (const box of data.boxes) {
      if (box.kind === 'floor' || box.kind === 'bridge') continue;
      ctx.save();
      ctx.translate(toScreenX(box.cx), toScreenY(box.cz));
      ctx.rotate(-box.rotY);
      const w = Math.max(2.2, box.hw * 2 * scale);
      const h = Math.max(2.2, box.hd * 2 * scale);
      if (box.kind === 'building') {
        ctx.fillStyle = 'rgba(138, 108, 72, 0.85)';
        ctx.strokeStyle = 'rgba(232, 204, 148, 0.72)';
      } else if (box.kind === 'wall') {
        ctx.fillStyle = 'rgba(126, 170, 168, 0.78)';
        ctx.strokeStyle = 'rgba(196, 232, 228, 0.65)';
      } else {
        ctx.fillStyle = 'rgba(120, 112, 102, 0.82)';
        ctx.strokeStyle = 'rgba(205, 195, 180, 0.45)';
      }
      ctx.lineWidth = 1;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }

    // 4. 圓柱障礙物（古樹、亭台、丹爐、茶壺、燈籠、NPC）
    for (const cyl of data.cylinders) {
      const sx = toScreenX(cyl.x);
      const sy = toScreenY(cyl.z);
      const sr = Math.max(2.4, cyl.radius * scale);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      if (cyl.kind === 'npc') {
        ctx.fillStyle = '#e8c47a';
        ctx.strokeStyle = '#3b2810';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      } else if (cyl.kind === 'lantern') {
        ctx.fillStyle = '#ffaa44';
        ctx.fill();
      } else if (cyl.kind === 'tree') {
        ctx.fillStyle = 'rgba(72, 122, 86, 0.78)';
        ctx.strokeStyle = 'rgba(148, 198, 152, 0.5)';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      } else if (cyl.kind === 'building') {
        ctx.fillStyle = 'rgba(138, 108, 72, 0.82)';
        ctx.strokeStyle = 'rgba(232, 204, 148, 0.7)';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(138, 130, 118, 0.82)';
        ctx.strokeStyle = 'rgba(218, 206, 186, 0.45)';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      }
    }

    // 5. 互動道具與奇石傳送碑
    ctx.font = 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const item of data.interactables) {
      const sx = toScreenX(item.x);
      const sy = toScreenY(item.z);
      ctx.beginPath();
      if (item.isPortal) {
        ctx.moveTo(sx, sy - 5.5);
        ctx.lineTo(sx + 5.5, sy);
        ctx.lineTo(sx, sy + 5.5);
        ctx.lineTo(sx - 5.5, sy);
        ctx.closePath();
        ctx.fillStyle = '#56d1c0';
        ctx.strokeStyle = '#e7fffa';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.arc(sx, sy, 4.6, 0, Math.PI * 2);
        ctx.fillStyle = item.keyHint === 'Q' ? '#6cb8e6' : item.keyHint === 'X' ? '#e6b85c' : '#56d1c0';
        ctx.strokeStyle = '#0f1615';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0d1413';
        ctx.fillText(item.keyHint, sx, sy + 0.4);
      }
    }

    // 6. 目標點（真實冰妖紅點、無影幻影青紫點）
    for (const t of data.targets) {
      const sx = toScreenX(t.x);
      const sy = toScreenY(t.z);
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = t.isReal ? '#e85d52' : '#9b8ce6';
      ctx.strokeStyle = '#fff5f0';
      ctx.lineWidth = 1;
      ctx.fill();
      ctx.stroke();
    }

    // 7. 主角位置與朝向三角箭頭
    const px = toScreenX(data.playerX);
    const py = toScreenY(data.playerZ);
    // In engine.ts, forward = (-sin(yaw), -cos(yaw)) in (x, z); local arrow points (0, -1)
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-data.playerYaw);

    // 視野扇形
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 14, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245, 214, 138, 0.2)';
    ctx.fill();

    // 箭頭本體
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.6, 5.0);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-4.6, 5.0);
    ctx.closePath();
    ctx.fillStyle = '#ffe299';
    ctx.strokeStyle = '#241a0a';
    ctx.lineWidth = 1.2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 8. 方位「北」字標示
    ctx.fillStyle = 'rgba(232, 207, 160, 0.72)';
    ctx.font = 'bold 9px serif';
    ctx.fillText('北', cx, 9);
  }, [data]);

  if (!data) return null;

  return (
    <aside
      aria-label="俯視小地圖"
      className="fixed bottom-4 right-4 z-20 flex w-[184px] flex-col rounded-xl border border-[#c9a96e]/40 bg-[#16120e]/92 p-2 shadow-2xl"
    >
      <div className="mb-1.5 flex items-center justify-between px-0.5 text-[11px] tracking-wider text-[#e8cfa0]">
        <span>俯視地圖</span>
        <span className="tabular-nums text-[10px] text-[#cbb893]">
          X {data.playerX.toFixed(1)} · Z {data.playerZ.toFixed(1)}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#c9a96e]/30 bg-[#120f0c]">
        <canvas
          ref={canvasRef}
          style={{ width: SIZE, height: SIZE }}
          className="block"
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between px-0.5 text-[10px] text-[#c7bca7]">
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#ffe299]" />
          我方
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#56d1c0]" />
          互動
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 rounded-full bg-[#e85d52]" />
          目標
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-2 w-2 bg-[#8a7d6d]" />
          障礙
        </span>
      </div>
    </aside>
  );
}
