import * as THREE from 'three';

export type InkPattern = 'waves' | 'mountain' | 'wood' | 'grid' | 'stone' | 'tiles';

export function makeInkTexture(
  title: string,
  bgHex = '#e8dec8',
  fgHex = '#1b282b',
  pattern: InkPattern = 'waves',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = bgHex;
    g.fillRect(0, 0, 256, 256);

    // 宣紙纖維顆粒
    for (let i = 0; i < 480; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(65, 48, 32, 0.065)' : 'rgba(255, 250, 240, 0.07)';
      g.fillRect((i * 73) % 256, (i * 137) % 256, 2, 2);
    }

    g.strokeStyle = fgHex;
    g.lineWidth = 3;

    if (pattern === 'waves') {
      for (let y = 32; y < 240; y += 32) {
        g.beginPath();
        for (let x = 0; x <= 256; x += 14) {
          const yy = y + Math.sin(x * 0.065 + y) * 9;
          if (x === 0) g.moveTo(x, yy);
          else g.lineTo(x, yy);
        }
        g.stroke();
      }
    } else if (pattern === 'mountain') {
      g.fillStyle = 'rgba(35, 76, 78, 0.28)';
      g.beginPath();
      g.moveTo(0, 256);
      g.lineTo(58, 122);
      g.lineTo(118, 178);
      g.lineTo(182, 66);
      g.lineTo(256, 198);
      g.lineTo(256, 256);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = 'rgba(24, 52, 56, 0.36)';
      g.beginPath();
      g.moveTo(0, 256);
      g.lineTo(86, 148);
      g.lineTo(154, 198);
      g.lineTo(212, 132);
      g.lineTo(256, 256);
      g.closePath();
      g.fill();
    } else if (pattern === 'wood') {
      g.strokeStyle = 'rgba(32, 18, 9, 0.36)';
      g.lineWidth = 2;
      for (let y = 8; y < 256; y += 12) {
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(85, y + 6, 170, y - 6, 256, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(22, 12, 6, 0.22)';
      g.beginPath();
      g.moveTo(0, 128);
      g.lineTo(256, 128);
      g.stroke();
    } else if (pattern === 'grid') {
      g.strokeStyle = fgHex;
      g.lineWidth = 2;
      for (let i = 20; i <= 236; i += 24) {
        g.beginPath();
        g.moveTo(i, 20);
        g.lineTo(i, 236);
        g.stroke();
        g.beginPath();
        g.moveTo(20, i);
        g.lineTo(236, i);
        g.stroke();
      }
      g.fillStyle = fgHex;
      const pts = [68, 188];
      for (const px of pts) {
        for (const py of pts) {
          g.beginPath();
          g.arc(px, py, 4, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (pattern === 'stone') {
      g.strokeStyle = 'rgba(20, 18, 14, 0.32)';
      g.lineWidth = 2;
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(256, y);
        g.stroke();
        const offset = r % 2 === 0 ? 0 : 32;
        for (let x = offset; x < 256; x += 64) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 64);
          g.stroke();
        }
      }
    } else if (pattern === 'tiles') {
      g.strokeStyle = 'rgba(15, 22, 24, 0.45)';
      g.lineWidth = 2.5;
      for (let x = 0; x < 256; x += 24) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, 256);
        g.stroke();
        for (let y = 0; y < 256; y += 22) {
          g.beginPath();
          g.arc(x + 12, y + 10, 11, 0.15 * Math.PI, 0.85 * Math.PI);
          g.stroke();
        }
      }
    }

    if (title) {
      g.fillStyle = '#8b2720';
      g.fillRect(18, 18, 32, Math.min(4, title.length) * 20 + 14);
      g.fillStyle = '#f9edd9';
      g.font = 'bold 17px serif';
      g.textAlign = 'center';
      for (let i = 0; i < title.length && i < 4; i++) {
        g.fillText(title[i], 34, 39 + i * 19);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePlaqueTexture(
  text: string,
  width = 512,
  height = 160,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  if (g) {
    // 深漆木匾底色（帶中央溫潤微光）
    const bg = g.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#2a1a11');
    bg.addColorStop(0.5, '#1d110a');
    bg.addColorStop(1, '#140b06');
    g.fillStyle = bg;
    g.fillRect(0, 0, width, height);

    // 細緻木紋與金漆微粒
    for (let y = 6; y < height; y += 9) {
      g.strokeStyle = y % 18 === 0 ? 'rgba(130, 86, 40, 0.14)' : 'rgba(10, 5, 2, 0.28)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(width * 0.3, y + 3, width * 0.7, y - 3, width, y);
      g.stroke();
    }
    for (let i = 0; i < 180; i++) {
      g.fillStyle = i % 3 === 0 ? 'rgba(235, 195, 108, 0.08)' : 'rgba(255, 238, 200, 0.04)';
      g.fillRect((i * 97) % width, (i * 61) % height, 2, 2);
    }

    // 雙層描金外框與回紋角飾
    const padOuter = Math.round(height * 0.07);
    const padInner = Math.round(height * 0.14);
    g.strokeStyle = '#dfb55c';
    g.lineWidth = Math.max(4, Math.round(height * 0.032));
    g.strokeRect(padOuter, padOuter, width - padOuter * 2, height - padOuter * 2);

    g.strokeStyle = 'rgba(218, 174, 82, 0.78)';
    g.lineWidth = Math.max(2, Math.round(height * 0.015));
    g.strokeRect(padInner, padInner, width - padInner * 2, height - padInner * 2);

    // 四角雲雷小金釘
    const cornerOff = padInner + Math.round(height * 0.055);
    const corners: Array<[number, number]> = [
      [cornerOff, cornerOff],
      [width - cornerOff, cornerOff],
      [cornerOff, height - cornerOff],
      [width - cornerOff, height - cornerOff],
    ];
    g.fillStyle = '#e8c46f';
    for (const [cx, cy] of corners) {
      g.beginPath();
      g.arc(cx, cy, Math.max(3, height * 0.024), 0, Math.PI * 2);
      g.fill();
    }

    // 描金書法大字
    const maxFontByH = Math.round(height * 0.56);
    const maxFontByW = Math.floor((width * 0.78) / Math.max(1, text.length * 1.15));
    const fontSize = Math.min(maxFontByH, maxFontByW);
    g.font = `700 ${fontSize}px "Noto Serif TC", "Songti TC", "PMingLiU", serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';

    // 等距字距渲染（匾額器宇軒昂）
    const chars = Array.from(text);
    const gap = fontSize * 0.22;
    const totalW = chars.length * fontSize + Math.max(0, chars.length - 1) * gap;
    let curX = (width - totalW) / 2 + fontSize / 2;
    const cy = height / 2 + fontSize * 0.04;

    const textGrad = g.createLinearGradient(0, cy - fontSize * 0.5, 0, cy + fontSize * 0.5);
    textGrad.addColorStop(0, '#fff2c2');
    textGrad.addColorStop(0.52, '#f1c764');
    textGrad.addColorStop(1, '#c8922f');

    for (const ch of chars) {
      g.save();
      g.shadowColor = 'rgba(0, 0, 0, 0.85)';
      g.shadowBlur = 6;
      g.shadowOffsetY = 3;
      g.fillStyle = textGrad;
      g.fillText(ch, curX, cy);
      g.restore();
      curX += fontSize + gap;
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface VolumeSlotTextureOptions {
  series: '前集' | '續集';
  number: number;
  title: string;
  state: 'cleared' | 'playable' | 'reference';
  maxAnisotropy?: number;
}

export function makeVolumeSlotTexture(opts: VolumeSlotTextureOptions): THREE.CanvasTexture {
  const { series, number, title, state, maxAnisotropy = 4 } = opts;
  const W = 192;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  if (g) {
    // 依完成與否 / 可遊玩狀態區分色彩
    const palette =
      state === 'cleared'
        ? {
            bgTop: '#f3d382',
            bgBot: '#cc9b40',
            outerBorder: '#fff2be',
            innerBorder: 'rgba(104, 66, 16, 0.52)',
            seriesCol: '#5f3c0d',
            numCol: '#241404',
            titleCol: '#382208',
            tagBg: '#9f2a1f',
            tagBorder: '#f6d88d',
            tagText: '#fff3d6',
            tagLabel: '已歸卷 ✓',
          }
        : state === 'playable'
          ? {
              bgTop: '#357e75',
              bgBot: '#1f544e',
              outerBorder: '#97efe0',
              innerBorder: 'rgba(205, 255, 245, 0.42)',
              seriesCol: '#c6fff3',
              numCol: '#f2fffc',
              titleCol: '#dcfcf5',
              tagBg: '#123834',
              tagBorder: '#79e0ce',
              tagText: '#c8fff3',
              tagLabel: '待讀',
            }
          : {
              bgTop: '#413427',
              bgBot: '#2c2218',
              outerBorder: '#7e6545',
              innerBorder: 'rgba(182, 152, 108, 0.25)',
              seriesCol: '#b89f7c',
              numCol: '#e0cfa9',
              titleCol: '#bfa988',
              tagBg: '#251c14',
              tagBorder: '#695338',
              tagText: '#9c8667',
              tagLabel: '書錄',
            };

    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, palette.bgTop);
    bg.addColorStop(1, palette.bgBot);
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);

    // 宣紙纖維
    for (let i = 0; i < 120; i++) {
      g.fillStyle = i % 2 === 0 ? 'rgba(255, 250, 235, 0.06)' : 'rgba(20, 12, 4, 0.06)';
      g.fillRect((i * 53) % W, (i * 97) % H, 2, 2);
    }

    // 雙框線
    g.strokeStyle = palette.outerBorder;
    g.lineWidth = 6;
    g.strokeRect(7, 7, W - 14, H - 14);
    g.strokeStyle = palette.innerBorder;
    g.lineWidth = 2;
    g.strokeRect(15, 15, W - 30, H - 30);

    // 上方「前集／續集」標記
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = palette.seriesCol;
    g.font = '700 22px "Noto Serif TC", "Songti TC", serif';
    g.fillText(`${series}`, W / 2, 46);

    // 細分割線
    g.strokeStyle = palette.innerBorder;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(46, 66);
    g.lineTo(W - 46, 66);
    g.stroke();

    // 中央醒目大號書卷號碼
    g.fillStyle = palette.numCol;
    g.font = '700 78px "Noto Serif TC", Georgia, serif';
    g.fillText(`${number}`, W / 2, 118);

    // 簡短卷名
    const shortTitle = title.length > 5 ? `${title.slice(0, 4)}…` : title;
    g.fillStyle = palette.titleCol;
    g.font = '700 25px "Noto Serif TC", "Songti TC", serif';
    g.fillText(shortTitle, W / 2, 174);

    // 底部印章／狀態標籤
    const tagW = state === 'cleared' ? 124 : 96;
    const tagH = 34;
    const tagX = (W - tagW) / 2;
    const tagY = 200;
    g.fillStyle = palette.tagBg;
    g.fillRect(tagX, tagY, tagW, tagH);
    g.strokeStyle = palette.tagBorder;
    g.lineWidth = 2;
    g.strokeRect(tagX, tagY, tagW, tagH);

    g.fillStyle = palette.tagText;
    g.font = '700 20px "Noto Serif TC", "Songti TC", serif';
    g.fillText(palette.tagLabel, W / 2, tagY + tagH / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

