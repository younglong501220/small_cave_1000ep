import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AssetSlotConfig, AssetSlotKey } from './data';
import { DEFAULT_ASSET_SLOTS } from './data';
import type { CylinderCollider } from './collision';

export interface MountOptions {
  targetHeight?: number;
  tintColor?: number;
  emissiveColor?: number;
  rotationY?: number;
  autoFitCollider?: boolean;
  isPersistent?: boolean;
  onLoaded?: (model: THREE.Group) => void;
}

interface SlotBinding {
  holder: THREE.Group;
  fallbackFactory: () => THREE.Group;
  targetHeight: number;
  options: MountOptions;
}

// =========================================================
// 1. 複合式晚唐手作 3D 模型產生器（6–12 件子部件，接地於 y = 0）
// =========================================================

export function buildProceduralFairyBoy(): THREE.Group {
  const g = new THREE.Group();

  // 溫潤明亮的晚唐仙童配色
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4cfb0, roughness: 0.62, metalness: 0.02 });
  const blushMat = new THREE.MeshStandardMaterial({
    color: 0xf28d88,
    roughness: 0.78,
    transparent: true,
    opacity: 0.52,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x221b19, roughness: 0.48, metalness: 0.06 });
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfcfaf5, roughness: 0.28, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1b1514, roughness: 0.12, metalness: 0.1 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xd25b55, roughness: 0.45 });
  const dotMat = new THREE.MeshStandardMaterial({
    color: 0xd83b2e,
    emissive: 0x5c110b,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });

  // 仙童衣裳與配飾材質
  const tunicMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.72, metalness: 0.02 });
  const celadonMat = new THREE.MeshStandardMaterial({ color: 0x4ea99a, roughness: 0.62, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x5cb3aa, roughness: 0.68, metalness: 0.03 });
  const redSilkMat = new THREE.MeshStandardMaterial({ color: 0xcf4032, roughness: 0.5, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3bd5d, roughness: 0.28, metalness: 0.78 });
  const jadeMat = new THREE.MeshStandardMaterial({
    color: 0x72dbc0,
    emissive: 0x184f40,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.15,
  });
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x74d2c4,
    roughness: 0.42,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  // ===== 1. 雲紋翹頭履（接地 y = 0）=====
  for (const side of [-1, 1]) {
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(side * 0.125, 0, 0.02);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.035, 0.21), tunicMat);
    sole.position.set(0, 0.0175, 0.01);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), redSilkMat);
    upper.scale.set(0.9, 0.66, 1.45);
    upper.position.set(0, 0.055, 0.015);
    upper.castShadow = true;
    shoeGroup.add(upper);

    // 翹頭金雲鞋尖
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), goldMat);
    toe.scale.set(1.0, 0.75, 1.15);
    toe.position.set(0, 0.065, 0.125);
    shoeGroup.add(toe);

    g.add(shoeGroup);
  }

  // ===== 2. 束腳仙童燈籠褲 =====
  for (const side of [-1, 1]) {
    const lx = side * 0.125;

    // 束腳紅金綁腿口
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.11, 12), redSilkMat);
    cuff.position.set(lx, 0.135, 0);
    cuff.castShadow = true;
    g.add(cuff);

    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.012, 8, 14), goldMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.set(lx, 0.185, 0);
    g.add(cuffTrim);

    // 蓬鬆燈籠褲管
    const puffLeg = new THREE.Mesh(new THREE.SphereGeometry(0.122, 14, 12), pantsMat);
    puffLeg.scale.set(1.0, 1.52, 1.0);
    puffLeg.position.set(lx, 0.34, 0);
    puffLeg.castShadow = true;
    puffLeg.receiveShadow = true;
    g.add(puffLeg);
  }

  // 褲腰連接（避免縫隙）
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.225, 14, 12), pantsMat);
  hips.scale.set(1.05, 0.72, 0.94);
  hips.position.set(0, 0.49, 0);
  hips.castShadow = true;
  g.add(hips);

  // ===== 3. 仙童對襟雲紋短衫與衣擺 =====
  // 可愛微喇下擺（覆蓋腰臀上緣）
  const skirtHem = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.295, 0.2, 16), tunicMat);
  skirtHem.position.y = 0.56;
  skirtHem.castShadow = true;
  skirtHem.receiveShadow = true;
  g.add(skirtHem);

  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.018, 8, 20), celadonMat);
  skirtTrim.rotation.x = Math.PI / 2;
  skirtTrim.position.y = 0.47;
  g.add(skirtTrim);

  // 上衣軀幹
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.235, 0.38, 16), tunicMat);
  torso.position.y = 0.78;
  torso.castShadow = true;
  torso.receiveShadow = true;
  g.add(torso);

  // 正面青綠對襟襟線
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.33, 0.03), celadonMat);
  placket.position.set(0, 0.79, 0.205);
  g.add(placket);
  const goldPiping = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.33, 0.035), goldMat);
  goldPiping.position.set(0, 0.79, 0.208);
  g.add(goldPiping);

  // 交領內襯（朱紅與金邊）
  const innerCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 8, 16), redSilkMat);
  innerCollar.rotation.x = Math.PI / 2 - 0.14;
  innerCollar.position.set(0, 0.94, 0.02);
  g.add(innerCollar);

  // 如意雲肩（貼合肩線的四瓣青綠金邊小雲肩）
  const shoulderCap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.245, 0.06, 16), celadonMat);
  shoulderCap.position.y = 0.918;
  shoulderCap.castShadow = true;
  g.add(shoulderCap);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), celadonMat);
    petal.scale.set(1.05, 0.28, 1.05);
    petal.position.set(Math.cos(a) * 0.195, 0.892, Math.sin(a) * 0.195);
    g.add(petal);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), goldMat);
    bead.position.set(Math.cos(a) * 0.265, 0.872, Math.sin(a) * 0.265);
    g.add(bead);
  }

  // 朱紅絲絛腰帶＋平安玉珮＋流蘇
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.244, 0.085, 16), redSilkMat);
  belt.position.y = 0.635;
  g.add(belt);
  const beltGold = new THREE.Mesh(new THREE.TorusGeometry(0.242, 0.013, 8, 20), goldMat);
  beltGold.rotation.x = Math.PI / 2;
  beltGold.position.y = 0.635;
  g.add(beltGold);

  // 圓形完整平安玉珮（平貼於前襟下方）
  const jadeDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.016, 18), jadeMat);
  jadeDisc.rotation.x = Math.PI / 2;
  jadeDisc.position.set(0, 0.545, 0.262);
  g.add(jadeDisc);
  const jadeRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 18), goldMat);
  jadeRim.position.set(0, 0.545, 0.268);
  g.add(jadeRim);
  const jadeHole = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 6, 12), goldMat);
  jadeHole.position.set(0, 0.545, 0.273);
  g.add(jadeHole);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.028, 0.1, 8), redSilkMat);
  tassel.position.set(0, 0.44, 0.268);
  g.add(tassel);

  // 兩條背面小腰帶飄尾
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.016), redSilkMat);
    tail.position.set(side * 0.06, 0.5, -0.235);
    tail.rotation.set(0.22, 0, side * -0.14);
    g.add(tail);
  }

  // 輕盈仙童披帛（兩側優雅飄出，柔和貼身）
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.17, 0.89, -0.1),
      new THREE.Vector3(side * 0.34, 0.77, -0.14),
      new THREE.Vector3(side * 0.39, 0.52, -0.19),
      new THREE.Vector3(side * 0.32, 0.34, -0.24),
    ]);
    const streamer = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.02, 6, false), ribbonMat);
    g.add(streamer);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), goldMat);
    tip.position.set(side * 0.32, 0.34, -0.24);
    g.add(tip);
  }

  // ===== 4. 廣袖與雙臂（以肩部群組旋轉，袖口滾邊緊密貼合！）=====
  for (const side of [-1, 1]) {
    const sleeveGroup = new THREE.Group();
    sleeveGroup.position.set(side * 0.195, 0.885, 0.02);
    sleeveGroup.rotation.z = side * 0.42;

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.105, 0.24, 12), tunicMat);
    sleeve.position.set(0, -0.12, 0);
    sleeve.castShadow = true;
    sleeveGroup.add(sleeve);

    const sleeveTrim = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.015, 8, 16), celadonMat);
    sleeveTrim.rotation.x = Math.PI / 2;
    sleeveTrim.position.set(0, -0.235, 0);
    sleeveGroup.add(sleeveTrim);

    const sleeveGold = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.006, 6, 16), goldMat);
    sleeveGold.rotation.x = Math.PI / 2;
    sleeveGold.position.set(0, -0.215, 0);
    sleeveGroup.add(sleeveGold);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.042, 0.15, 10), skinMat.clone());
    arm.name = side < 0 ? 'leftArmSkin' : 'rightArmSkin';
    arm.position.set(0, -0.295, 0.01);
    sleeveGroup.add(arm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat);
    hand.position.set(0, -0.37, 0.015);
    sleeveGroup.add(hand);

    g.add(sleeveGroup);
  }

  // ===== 5. 圓潤小童子頭部與可愛五官 =====
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.11, 10), skinMat);
  neck.position.y = 0.96;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.275, 22, 18), skinMat);
  head.scale.set(1.06, 0.97, 1.0);
  head.position.set(0, 1.185, 0.01);
  head.castShadow = true;
  head.receiveShadow = true;
  g.add(head);

  // 可愛小圓耳
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), skinMat);
    ear.scale.set(0.58, 1.0, 0.85);
    ear.position.set(side * 0.285, 1.16, 0.0);
    g.add(ear);
  }

  // 眉心朱砂一點紅（吉祥仙童點睛）
  const bindi = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), dotMat);
  bindi.scale.set(0.85, 1.15, 0.45);
  bindi.position.set(0, 1.255, 0.278);
  g.add(bindi);

  // 眉、大眼睛（眼白＋墨瞳＋雙高光）、腮紅
  for (const side of [-1, 1]) {
    // 彎彎笑眉
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.015, 0.022), hairMat);
    brow.position.set(side * 0.098, 1.252, 0.264);
    brow.rotation.z = side * -0.14;
    brow.rotation.y = side * 0.3;
    g.add(brow);

    // 眼白
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), scleraMat);
    sclera.scale.set(1.02, 1.08, 0.56);
    sclera.position.set(side * 0.1, 1.17, 0.258);
    sclera.rotation.y = side * 0.28;
    g.add(sclera);

    // 黑亮圓瞳孔
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), irisMat);
    iris.scale.set(0.96, 1.05, 0.45);
    iris.position.set(side * 0.102, 1.168, 0.274);
    iris.rotation.y = side * 0.28;
    g.add(iris);

    // 主高光與副高光點
    const hi1 = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), shineMat);
    hi1.position.set(side * 0.102 + 0.014, 1.186, 0.293);
    g.add(hi1);

    const hi2 = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), shineMat);
    hi2.position.set(side * 0.102 - 0.013, 1.154, 0.29);
    g.add(hi2);

    // 上眼瞼弧線（增加神采）
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 6, 14, Math.PI * 0.85), hairMat);
    lash.position.set(side * 0.1, 1.178, 0.274);
    lash.rotation.set(0, side * 0.28, Math.PI * 0.08);
    g.add(lash);

    // 粉潤小腮紅
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), blushMat);
    blush.scale.set(1.22, 0.72, 0.35);
    blush.position.set(side * 0.165, 1.095, 0.22);
    blush.rotation.y = side * 0.48;
    g.add(blush);
  }

  // 小巧圓鼻
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), skinMat);
  nose.scale.set(1.0, 0.88, 0.9);
  nose.position.set(0, 1.12, 0.288);
  g.add(nose);

  // 可愛微笑小嘴
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 8, 16, Math.PI), mouthMat);
  smile.position.set(0, 1.082, 0.266);
  smile.rotation.set(0.24, 0, Math.PI);
  g.add(smile);

  // ===== 6. 仙童雙丫髻髮型（正面頭髮嚴格位於眉毛與眼睛上方！）=====
  // 主髮蓋：向後微傾 0.36 rad，完全露出額頭、眉心朱砂紅點、彎眉與雙眼
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.284, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.4),
    hairMat
  );
  hairCap.scale.set(1.06, 0.99, 1.02);
  hairCap.position.set(0, 1.21, -0.01);
  hairCap.rotation.x = -0.36;
  hairCap.castShadow = true;
  g.add(hairCap);

  // 後腦勺烏黑髮量（第三人稱背面朝 -Z，圓潤飽滿）
  const backHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.282, 18, 14, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.18, Math.PI * 0.64),
    hairMat
  );
  backHair.rotation.y = Math.PI;
  backHair.scale.set(1.05, 1.02, 1.03);
  backHair.position.set(0, 1.185, -0.025);
  g.add(backHair);

  // 可愛額前圓弧短瀏海（整齊落在眉毛與眼睛上方 y >= 1.335，完全不遮眼！）
  const bangs: Array<[number, number, number, number, number]> = [
    [-0.175, 1.34, 0.18, 0.068, 0.25],
    [-0.095, 1.368, 0.218, 0.062, 0.12],
    [0.095, 1.368, 0.218, 0.062, -0.12],
    [0.175, 1.34, 0.18, 0.068, -0.25],
  ];
  bangs.forEach(([bx, by, bz, r, rz]) => {
    const lock = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), hairMat);
    lock.scale.set(1.0, 0.66, 0.56);
    lock.position.set(bx, by, bz);
    lock.rotation.z = rz;
    g.add(lock);
  });

  // 兩側耳前細鬢髮（柔和修飾臉頰，絕不擋眼睛）
  for (const side of [-1, 1]) {
    const sidelock = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.02, 0.2, 8), hairMat);
    sidelock.position.set(side * 0.268, 1.12, 0.04);
    sidelock.rotation.z = side * 0.1;
    g.add(sidelock);
  }

  // 經典仙童雙丫髻（左右圓髻＋紅金髮帶＋背面垂墜小飄帶）
  for (const side of [-1, 1]) {
    const bunX = side * 0.22;
    const bunY = 1.435;
    const bunZ = -0.02;

    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), hairMat);
    bun.position.set(bunX, bunY, bunZ);
    bun.castShadow = true;
    g.add(bun);

    // 髮髻束帶（朱紅絲帶）
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.022, 8, 16), redSilkMat);
    tie.position.set(side * 0.195, 1.385, bunZ);
    tie.rotation.set(Math.PI / 2, side * 0.48, 0);
    g.add(tie);

    // 髮髻金珠
    const goldBead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), goldMat);
    goldBead.position.set(side * 0.24, 1.485, 0.065);
    g.add(goldBead);

    // 髮髻後方小紅絲帶（跑步時背面超可愛！）
    const tail1 = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.2, 0.012), redSilkMat);
    tail1.position.set(side * 0.21, 1.29, -0.11);
    tail1.rotation.set(0.28, 0, side * -0.22);
    g.add(tail1);

    const tail2 = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.15, 0.012), goldMat);
    tail2.position.set(side * 0.245, 1.31, -0.12);
    tail2.rotation.set(0.32, 0, side * -0.4);
    g.add(tail2);
  }

  return g;
}

export function buildProceduralHuman(
  robeColor = 0xc2b295,
  variant: 'player' | 'monk' | 'girl' | 'warrior' = 'player'
): THREE.Group {
  if (variant === 'player') {
    return buildProceduralFairyBoy();
  }
  const g = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6c3a1, roughness: 0.72, metalness: 0.02 });
  const robeMat = new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.88, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: variant === 'monk' ? 0x6b2f1c : variant === 'girl' ? 0x8b3a3a : variant === 'warrior' ? 0x2b323a : 0x2f5f5c,
    roughness: 0.58,
    metalness: 0.08,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d1917, roughness: 0.82, metalness: 0.04 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a356, roughness: 0.3, metalness: 0.85 });

  // 雙腳與鞋履
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.2);
  const shoeL = new THREE.Mesh(shoeGeo, darkMat);
  shoeL.position.set(-0.12, 0.04, 0.03);
  shoeL.castShadow = true;
  g.add(shoeL);
  const shoeR = shoeL.clone();
  shoeR.position.x = 0.12;
  g.add(shoeR);

  // 下裳 / 雙腿
  if (variant === 'girl' || variant === 'monk') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.78, 12), robeMat);
    skirt.position.y = 0.44;
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    g.add(skirt);

    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.39, 0.08, 12), trimMat);
    hem.position.y = 0.09;
    g.add(hem);
  } else {
    const legGeo = new THREE.CylinderGeometry(0.085, 0.07, 0.62, 10);
    const legL = new THREE.Mesh(legGeo, darkMat);
    legL.position.set(-0.12, 0.36, 0);
    legL.castShadow = true;
    g.add(legL);
    const legR = legL.clone();
    legR.position.x = 0.12;
    g.add(legR);

    // 裹腿布
    const wrapGeo = new THREE.CylinderGeometry(0.078, 0.072, 0.18, 8);
    const wrapL = new THREE.Mesh(wrapGeo, robeMat);
    wrapL.position.set(-0.12, 0.18, 0);
    g.add(wrapL);
    const wrapR = wrapL.clone();
    wrapR.position.x = 0.12;
    g.add(wrapR);
  }

  // 上衣軀幹
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.66, 12), robeMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  torso.receiveShadow = true;
  g.add(torso);

  // 交領斜襟
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 6, 14), trimMat);
  collar.rotation.x = Math.PI / 2 - 0.15;
  collar.position.set(0, 1.32, 0.01);
  g.add(collar);

  // 腰帶與玉珮 / 帶扣
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.1, 12), trimMat);
  belt.position.y = 0.78;
  g.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.05), brassMat);
  buckle.position.set(0, 0.78, 0.255);
  g.add(buckle);

  // 雙臂與袖口
  const sleeveGeo = new THREE.CylinderGeometry(0.08, 0.095, 0.34, 8);
  const armGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.32, 8);

  const sleeveL = new THREE.Mesh(sleeveGeo, robeMat);
  sleeveL.position.set(-0.29, 1.16, 0);
  sleeveL.rotation.z = 0.2;
  sleeveL.castShadow = true;
  g.add(sleeveL);
  const sleeveR = sleeveL.clone();
  sleeveR.position.x = 0.29;
  sleeveR.rotation.z = -0.2;
  g.add(sleeveR);

  const armL = new THREE.Mesh(armGeo, skinMat);
  armL.name = 'leftArmSkin';
  armL.position.set(-0.35, 0.88, 0.02);
  armL.rotation.z = 0.12;
  g.add(armL);

  const armR = new THREE.Mesh(armGeo, skinMat);
  armR.name = 'rightArmSkin';
  armR.position.set(0.35, 0.88, 0.02);
  armR.rotation.z = -0.12;
  g.add(armR);

  // 頭部
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.12, 8), skinMat);
  neck.position.y = 1.38;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  g.add(head);

  // 變體裝飾
  if (variant === 'monk') {
    const robeSash = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.055, 8, 16), trimMat);
    robeSash.position.set(0, 1.06, 0.02);
    robeSash.rotation.set(0.45, 0, 0.65);
    g.add(robeSash);
    // 佛珠
    const beads = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 6, 16), darkMat);
    beads.rotation.x = Math.PI / 2 + 0.35;
    beads.position.set(0, 1.24, 0.05);
    g.add(beads);
  } else if (variant === 'girl') {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.218, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      darkMat
    );
    hairCap.position.y = 1.57;
    g.add(hairCap);
    const bunL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), darkMat);
    bunL.position.set(-0.17, 1.72, -0.02);
    g.add(bunL);
    const bunR = bunL.clone();
    bunR.position.x = 0.17;
    g.add(bunR);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 6), brassMat);
    pin.rotation.z = Math.PI / 2 + 0.25;
    pin.position.set(0, 1.72, -0.02);
    g.add(pin);
    // 披帛
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 18, Math.PI), new THREE.MeshStandardMaterial({ color: 0x76b8ae, roughness: 0.5 }));
    scarf.position.set(0, 1.18, -0.08);
    scarf.rotation.z = Math.PI;
    g.add(scarf);
  } else if (variant === 'warrior') {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.218, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      darkMat
    );
    hairCap.position.y = 1.57;
    g.add(hairCap);
    // 斗笠
    const brim = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0x6b5030, roughness: 0.9 })
    );
    brim.position.y = 1.76;
    brim.castShadow = true;
    g.add(brim);
    // 肩甲與佩刀
    const guardGeo = new THREE.BoxGeometry(0.18, 0.08, 0.24);
    const gL = new THREE.Mesh(guardGeo, trimMat);
    gL.position.set(-0.28, 1.32, 0);
    g.add(gL);
    const gR = gL.clone();
    gR.position.x = 0.28;
    g.add(gR);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 1.05), darkMat);
    sword.position.set(-0.28, 0.85, -0.22);
    sword.rotation.x = 0.35;
    g.add(sword);
  } else {
    // 阿白：髮髻＋髮帶＋布巾
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.216, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      darkMat
    );
    hairCap.position.y = 1.57;
    g.add(hairCap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), darkMat);
    bun.position.set(0, 1.78, -0.04);
    g.add(bun);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), trimMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.set(0, 1.73, -0.04);
    g.add(ribbon);
  }

  return g;
}

export function buildProceduralCat(): THREE.Group {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x1a191c, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xf4cf56, emissive: 0x806008, emissiveIntensity: 0.65, roughness: 0.2 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), fur);
  body.scale.set(0.95, 0.8, 1.15);
  body.position.set(0, 0.11, 0);
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), fur);
  head.position.set(0, 0.24, 0.07);
  g.add(head);

  const earGeo = new THREE.ConeGeometry(0.042, 0.088, 4);
  const earL = new THREE.Mesh(earGeo, fur);
  earL.position.set(-0.075, 0.34, 0.07);
  earL.rotation.z = 0.2;
  g.add(earL);
  const earR = earL.clone();
  earR.position.x = 0.075;
  earR.rotation.z = -0.2;
  g.add(earR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
  eyeL.position.set(-0.042, 0.255, 0.168);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.042;
  g.add(eyeR);

  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI * 1.1), fur);
  tail.position.set(0.04, 0.14, -0.11);
  tail.rotation.y = Math.PI / 2;
  g.add(tail);

  return g;
}

export function buildProceduralFalcon(): THREE.Group {
  const g = new THREE.Group();
  const feather = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.78 });
  const tipMat = new THREE.MeshStandardMaterial({ color: 0x2b2017, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xd9a938, roughness: 0.35, metalness: 0.3 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.7, 10), feather);
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), feather);
  head.position.set(0, 0.03, 0.38);
  g.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), beakMat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.02, 0.5);
  g.add(beak);

  const wingGeo = new THREE.BoxGeometry(0.75, 0.03, 0.32);
  const wingL = new THREE.Mesh(wingGeo, feather);
  wingL.position.set(-0.46, 0.04, 0.02);
  wingL.rotation.z = 0.08;
  g.add(wingL);
  const wingR = wingL.clone();
  wingR.position.x = 0.46;
  wingR.rotation.z = -0.08;
  g.add(wingR);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.36), tipMat);
  tail.position.set(0, 0.02, -0.45);
  g.add(tail);

  return g;
}

/** 可互動靈動金剛鸚鵡（鮮紅／明黃／鈷藍三色羽翼，具可動雙翅、長尾、轉頭與開口下喙） */
export function buildProceduralMacaw(): THREE.Group {
  const root = new THREE.Group();

  const scarletMat = new THREE.MeshStandardMaterial({ color: 0xdd3324, roughness: 0.56, metalness: 0.05 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xf4c330, roughness: 0.5, metalness: 0.08 });
  const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x1e60d8, roughness: 0.48, metalness: 0.1 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: 0x2ba4e0, roughness: 0.48, metalness: 0.08 });
  const whitePatchMat = new THREE.MeshStandardMaterial({ color: 0xfaf4e8, roughness: 0.62 });
  const beakUpperMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.34, metalness: 0.06 });
  const beakLowerMat = new THREE.MeshStandardMaterial({ color: 0x232024, roughness: 0.42 });
  const eyeRingMat = new THREE.MeshStandardMaterial({ color: 0xf5cf58, roughness: 0.35 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111014, roughness: 0.12, metalness: 0.2 });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x3b3536, roughness: 0.72 });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.26, 0);
  root.add(bodyPivot);

  // 飽滿鮮紅身軀（面朝 +Z）
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), scarletMat);
  torso.scale.set(0.86, 0.92, 1.48);
  torso.castShadow = true;
  bodyPivot.add(torso);

  // 胸部微亮羽腹
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), scarletMat);
  chest.position.set(0, -0.02, 0.08);
  bodyPivot.add(chest);

  // 可轉動頭部群組
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.085, 0.165);
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), scarletMat);
  head.scale.set(0.96, 0.98, 1.08);
  head.castShadow = true;
  headPivot.add(head);

  // 頭頂俏皮小羽冠（三根彩羽）
  const crestColors = [scarletMat, yellowMat, cobaltMat];
  crestColors.forEach((mat, i) => {
    const feather = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.1, 6), mat);
    feather.position.set((i - 1) * 0.026, 0.118, -0.015 - i * 0.01);
    feather.rotation.x = -0.58 - i * 0.12;
    headPivot.add(feather);
  });

  // 臉頰象牙白斑塊、金色虹膜、黑亮眼珠與反光
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), whitePatchMat);
    cheek.scale.set(0.45, 0.72, 1.08);
    cheek.position.set(side * 0.078, 0.008, 0.042);
    cheek.rotation.y = side * 0.35;
    headPivot.add(cheek);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeRingMat);
    iris.position.set(side * 0.086, 0.03, 0.068);
    headPivot.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), pupilMat);
    pupil.position.set(side * 0.092, 0.03, 0.078);
    headPivot.add(pupil);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 6), shineMat);
    shine.position.set(side * 0.095, 0.038, 0.089);
    headPivot.add(shine);
  }

  // 彎鉤大喙（上喙象牙白，下喙炭黑可開合鳴叫）
  const upperBeakBase = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 8), beakUpperMat);
  upperBeakBase.rotation.x = Math.PI * 0.6;
  upperBeakBase.position.set(0, -0.005, 0.135);
  headPivot.add(upperBeakBase);

  const upperBeakHook = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.068, 8), beakUpperMat);
  upperBeakHook.rotation.x = Math.PI * 0.92;
  upperBeakHook.position.set(0, -0.042, 0.175);
  headPivot.add(upperBeakHook);

  const beakLower = new THREE.Group();
  beakLower.position.set(0, -0.038, 0.098);
  const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.065, 8), beakLowerMat);
  lowerJaw.rotation.x = Math.PI * 0.68;
  lowerJaw.position.set(0, -0.012, 0.028);
  beakLower.add(lowerJaw);
  headPivot.add(beakLower);

  // 可動雙翅（鮮紅肩羽 → 明黃中覆羽 → 鈷藍／天藍飛羽）
  const makeWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.11, 0.055, 0.03);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.22), scarletMat);
    inner.position.set(side * 0.12, 0, -0.02);
    inner.castShadow = true;
    pivot.add(inner);

    const mid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.026, 0.19), yellowMat);
    mid.position.set(side * 0.29, -0.004, -0.05);
    mid.rotation.y = side * -0.15;
    mid.castShadow = true;
    pivot.add(mid);

    const outer = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.15), cobaltMat);
    outer.position.set(side * 0.45, -0.008, -0.09);
    outer.rotation.y = side * -0.28;
    outer.castShadow = true;
    pivot.add(outer);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.18, 4), cyanMat);
    tip.scale.set(0.25, 1.0, 1.0);
    tip.rotation.z = side * -Math.PI / 2;
    tip.rotation.y = side * -0.35;
    tip.position.set(side * 0.59, -0.012, -0.13);
    pivot.add(tip);

    return pivot;
  };

  const leftWingPivot = makeWing(-1);
  const rightWingPivot = makeWing(1);
  bodyPivot.add(leftWingPivot, rightWingPivot);

  // 長尾羽群（隨飛翔／開心擺動）
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.02, -0.18);
  bodyPivot.add(tailPivot);

  const mainTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 0.52), scarletMat);
  mainTail.position.set(0, 0, -0.25);
  mainTail.castShadow = true;
  tailPivot.add(mainTail);

  const mainTailTip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.22), cobaltMat);
  mainTailTip.position.set(0, -0.002, -0.52);
  tailPivot.add(mainTailTip);

  for (const side of [-1, 1]) {
    const sideTail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.36), side < 0 ? cyanMat : cobaltMat);
    sideTail.position.set(side * 0.055, -0.004, -0.19);
    sideTail.rotation.y = side * -0.14;
    tailPivot.add(sideTail);
  }

  // 小巧雙爪（飛行收起、落地跨步）
  const feetGroup = new THREE.Group();
  feetGroup.position.set(0, -0.13, 0.02);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.11, 6), footMat);
    leg.position.set(side * 0.052, -0.04, 0);
    feetGroup.add(leg);
    const claw = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.062), footMat);
    claw.position.set(side * 0.052, -0.095, 0.018);
    feetGroup.add(claw);
  }
  bodyPivot.add(feetGroup);

  root.userData = {
    bodyPivot,
    headPivot,
    leftWingPivot,
    rightWingPivot,
    tailPivot,
    beakLower,
    feetGroup,
  };

  return root;
}

export function buildProceduralKoi(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd64b2e, roughness: 0.32, metalness: 0.12 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xf4cfa0, roughness: 0.4, side: THREE.DoubleSide });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5c842, emissive: 0x6b4c00, roughness: 0.2, metalness: 0.8 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), bodyMat);
  body.scale.set(0.62, 0.72, 1.9);
  body.position.y = 0.28;
  g.add(body);

  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), finMat);
  spot.scale.set(0.6, 0.7, 1.0);
  spot.position.set(0, 0.34, 0.08);
  g.add(spot);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 4), finMat);
  tail.scale.set(0.2, 1.0, 1.0);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.28, -0.62);
  g.add(tail);

  const finL = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), finMat);
  finL.position.set(-0.22, 0.22, 0.12);
  finL.rotation.set(Math.PI / 2, 0.2, -0.5);
  g.add(finL);
  const finR = finL.clone();
  finR.position.x = 0.22;
  finR.rotation.z = 0.5;
  g.add(finR);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), goldMat);
  eyeL.position.set(-0.12, 0.34, 0.42);
  g.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  g.add(eyeR);

  return g;
}

export function buildProceduralPavilion(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6f685c, roughness: 0.9 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x7c2d21, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x264b4b, roughness: 0.48, metalness: 0.1 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a049, roughness: 0.28, metalness: 0.85 });

  // 台基
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.45, 6), stoneMat);
  base1.position.y = 0.225;
  base1.castShadow = true;
  base1.receiveShadow = true;
  g.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.22, 6), stoneMat);
  base2.position.y = 0.55;
  base2.receiveShadow = true;
  g.add(base2);

  // 六根朱紅柱與欄杆
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, 2.6, 8), pillarMat);
    p.position.set(Math.cos(a) * 1.75, 1.9, Math.sin(a) * 1.75);
    p.castShadow = true;
    g.add(p);

    if (i < 5) {
      const nextA = ((i + 1) / 6) * Math.PI * 2;
      const midX = (Math.cos(a) + Math.cos(nextA)) * 0.875;
      const midZ = (Math.sin(a) + Math.sin(nextA)) * 0.875;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.12), pillarMat);
      rail.position.set(midX, 1.12, midZ);
      rail.rotation.y = -((a + nextA) * 0.5) + Math.PI / 2;
      g.add(rail);
    }
  }

  // 額枋與雙層飛簷
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.3, 6), pillarMat);
  beam.position.y = 3.12;
  g.add(beam);

  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(3.15, 1.15, 6), roofMat);
  roof1.position.y = 3.72;
  roof1.castShadow = true;
  g.add(roof1);

  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.1, 6), roofMat);
  roof2.position.y = 4.48;
  roof2.castShadow = true;
  g.add(roof2);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), goldMat);
  finial.position.y = 5.1;
  g.add(finial);

  return g;
}

export function buildProceduralTemple(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x625b52, roughness: 0.92 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xcab899, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6c281e, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.52, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4ad55, roughness: 0.28, metalness: 0.85 });

  // 臺階石基
  const podium = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.7, 4.8), stoneMat);
  podium.position.y = 0.35;
  podium.castShadow = true;
  podium.receiveShadow = true;
  g.add(podium);

  // 殿身牆體與朱門
  const hall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 3.6), wallMat);
  hall.position.y = 2.1;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.1, 0.2), woodMat);
  door.position.set(0, 1.75, 1.82);
  g.add(door);

  // 前廊四柱
  [-2.6, -1.2, 1.2, 2.6].forEach((px) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.8, 8), woodMat);
    col.position.set(px, 2.1, 2.1);
    col.castShadow = true;
    g.add(col);
  });

  // 斗拱層
  const eaveBand = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.36, 4.6), woodMat);
  eaveBand.position.y = 3.55;
  g.add(eaveBand);

  // 重簷廡殿頂
  const roofLower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.6, 1.0, 4), roofMat);
  roofLower.rotation.y = Math.PI / 4;
  roofLower.scale.set(1.2, 1.0, 0.88);
  roofLower.position.y = 4.18;
  roofLower.castShadow = true;
  g.add(roofLower);

  const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.5, 4), roofMat);
  roofUpper.rotation.y = Math.PI / 4;
  roofUpper.scale.set(1.25, 1.0, 0.86);
  roofUpper.position.y = 5.25;
  roofUpper.castShadow = true;
  g.add(roofUpper);

  // 屋脊金飾
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.22), goldMat);
  ridge.position.y = 5.88;
  g.add(ridge);

  return g;
}

export function buildProceduralTree(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x625e57, roughness: 0.92 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.95 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x2c4f3b, roughness: 0.82 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x3b6347, roughness: 0.8 });

  // 石台座
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.42, 8), stoneMat);
  seat.position.y = 0.21;
  seat.receiveShadow = true;
  g.add(seat);

  // 盤曲樹幹
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 2.8, 9), barkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  g.add(trunk);

  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.8, 7), barkMat);
  b1.position.set(0.65, 2.9, 0.25);
  b1.rotation.z = -0.65;
  g.add(b1);

  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.7, 7), barkMat);
  b2.position.set(-0.62, 3.0, -0.2);
  b2.rotation.z = 0.6;
  g.add(b2);

  // 層疊冠葉
  const crowns: Array<[number, number, number, number, THREE.Material]> = [
    [0, 3.9, 0, 1.45, leafMat1],
    [1.15, 3.5, 0.45, 1.15, leafMat2],
    [-1.1, 3.6, -0.35, 1.18, leafMat1],
    [0.25, 4.65, -0.35, 1.1, leafMat2],
    [-0.35, 4.25, 0.85, 0.95, leafMat1],
  ];
  crowns.forEach(([cx, cy, cz, r, mat]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    puff.scale.set(1.15, 0.72, 1.1);
    puff.position.set(cx, cy, cz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
  });

  return g;
}

export function buildProceduralTeapot(): THREE.Group {
  const g = new THREE.Group();
  const celadon = new THREE.MeshPhysicalMaterial({
    color: 0x7cb5aa,
    roughness: 0.2,
    metalness: 0.05,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const rim = new THREE.MeshStandardMaterial({ color: 0xc9a356, roughness: 0.3, metalness: 0.8 });

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.12, 16), celadon);
  foot.position.y = 0.06;
  g.add(foot);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.56, 18, 14), celadon);
  belly.scale.set(1.0, 0.84, 1.0);
  belly.position.y = 0.54;
  belly.castShadow = true;
  g.add(belly);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 16), celadon);
  collar.position.y = 1.02;
  g.add(collar);

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.14, 16), celadon);
  lid.position.y = 1.16;
  g.add(lid);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), rim);
  knob.position.y = 1.3;
  g.add(knob);

  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.72, 10), celadon);
  spout.position.set(0.62, 0.68, 0);
  spout.rotation.z = -0.68;
  g.add(spout);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16, Math.PI * 1.2), celadon);
  handle.position.set(-0.5, 0.62, 0);
  handle.rotation.z = Math.PI * 0.4;
  g.add(handle);

  return g;
}

export function buildProceduralLantern(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5850, roughness: 0.9 });
  const paperMat = new THREE.MeshStandardMaterial({
    color: 0xffd388,
    emissive: 0xff922b,
    emissiveIntensity: 0.85,
    roughness: 0.6,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x38342f, roughness: 0.78 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.24, 6), stoneMat);
  base.position.y = 0.12;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.72, 8), stoneMat);
  shaft.position.y = 0.6;
  shaft.castShadow = true;
  g.add(shaft);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.14, 6), stoneMat);
  deck.position.y = 1.02;
  g.add(deck);

  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.32, 6), paperMat);
  glow.position.y = 1.24;
  g.add(glow);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 6), capMat);
  roof.position.y = 1.5;
  roof.castShadow = true;
  g.add(roof);

  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), stoneMat);
  bead.position.y = 1.66;
  g.add(bead);

  return g;
}

export function buildProceduralTablet(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x625d54, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x45413a, roughness: 0.92 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x99d8cf, emissive: 0x265e56, emissiveIntensity: 0.35, roughness: 0.4 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.68), trimMat);
  base.position.y = 0.17;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.5, 0.28), stoneMat);
  slab.position.y = 1.09;
  slab.castShadow = true;
  slab.receiveShadow = true;
  g.add(slab);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.28, 12, 1, false, 0, Math.PI), stoneMat);
  cap.rotation.set(Math.PI / 2, Math.PI / 2, 0);
  cap.position.y = 1.84;
  g.add(cap);

  const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.02, 0.3), glowMat);
  inlay.position.y = 1.12;
  g.add(inlay);

  return g;
}

export function buildProceduralOtter(bodyColorHex = 0xef5a4a, accentColorHex = 0xfff1dc): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColorHex,
    emissive: bodyColorHex,
    emissiveIntensity: 0.16,
    roughness: 0.42,
    metalness: 0.18,
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: accentColorHex, roughness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x181414, roughness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6bd5a, metalness: 0.78, roughness: 0.25 });

  // 圓潤身軀
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.72, 8, 14), bodyMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  g.add(torso);

  // 淺色肚皮
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), bellyMat);
  belly.scale.set(0.92, 0.55, 1.55);
  belly.position.set(0, 0.22, 0.04);
  g.add(belly);

  // 圓頭、口鼻、黑鼻與雙耳
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 12), bodyMat);
  head.position.set(0, 0.56, 0.46);
  head.castShadow = true;
  g.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bellyMat);
  muzzle.scale.set(1.25, 0.8, 0.95);
  muzzle.position.set(0, 0.51, 0.66);
  g.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), eyeMat);
  nose.position.set(0, 0.55, 0.76);
  g.add(nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), bodyMat);
    ear.position.set(side * 0.19, 0.73, 0.4);
    g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), eyeMat);
    eye.position.set(side * 0.11, 0.61, 0.66);
    g.add(eye);
    // 短胖前掌與後掌
    const fPaw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), bodyMat);
    fPaw.scale.set(1.0, 0.65, 1.3);
    fPaw.position.set(side * 0.24, 0.14, 0.28);
    g.add(fPaw);
    const bPaw = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 8), bodyMat);
    bPaw.scale.set(1.05, 0.65, 1.35);
    bPaw.position.set(side * 0.24, 0.14, -0.26);
    g.add(bPaw);
  }

  // 漸細長尾
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 10), bodyMat);
  tail.rotation.x = -Math.PI / 2 - 0.16;
  tail.position.set(0, 0.28, -0.72);
  g.add(tail);

  // 機關黃銅頸環
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 8, 18), goldMat);
  collar.rotation.x = Math.PI / 2 - 0.3;
  collar.position.set(0, 0.44, 0.33);
  g.add(collar);

  return g;
}

export function buildFallbackForSlot(slotKey: AssetSlotKey, fallbackColor?: number): THREE.Group {
  switch (slotKey) {
    case 'player':
      return buildProceduralHuman(fallbackColor ?? 0xc2b295, 'player');
    case 'monk':
      return buildProceduralHuman(fallbackColor ?? 0xa8642e, 'monk');
    case 'girl':
      return buildProceduralHuman(fallbackColor ?? 0xd89c8a, 'girl');
    case 'warrior':
      return buildProceduralHuman(fallbackColor ?? 0x4b5563, 'warrior');
    case 'cat':
      return buildProceduralCat();
    case 'falcon':
      return buildProceduralFalcon();
    case 'fish':
      return buildProceduralKoi();
    case 'pavilion':
      return buildProceduralPavilion();
    case 'temple':
      return buildProceduralTemple();
    case 'tree':
      return buildProceduralTree();
    case 'teapot':
      return buildProceduralTeapot();
    case 'lantern':
      return buildProceduralLantern();
    case 'tablet':
      return buildProceduralTablet();
    case 'otter':
      return buildProceduralOtter(fallbackColor ?? 0xef5a4a);
  }
}

// =========================================================
// 2. GLB 非同步載入＋包圍盒歸一化＋熱替換引擎
// =========================================================

export class ModelManager {
  public readonly slots: Record<AssetSlotKey, AssetSlotConfig>;
  private readonly loader: GLTFLoader;
  private readonly cache = new Map<string, Promise<THREE.Group>>();
  private readonly slotBindings = new Map<AssetSlotKey, Set<SlotBinding>>();
  private readonly useProceduralOnly = new Set<AssetSlotKey>();
  private loadedCount = 0;
  private totalCount = 0;
  private onProgress?: (loaded: number, total: number) => void;

  constructor(onProgress?: (loaded: number, total: number) => void) {
    this.slots = Object.fromEntries(
      Object.entries(DEFAULT_ASSET_SLOTS).map(([k, v]) => [k, { ...v }])
    ) as Record<AssetSlotKey, AssetSlotConfig>;
    this.loader = new GLTFLoader();
    this.loader.setCrossOrigin('anonymous');
    this.onProgress = onProgress;
  }

  public getProgress(): { loaded: number; total: number } {
    return { loaded: this.loadedCount, total: this.totalCount };
  }

  public getSlotsSnapshot(): Record<AssetSlotKey, AssetSlotConfig> {
    return Object.fromEntries(
      Object.entries(this.slots).map(([k, v]) => [k, { ...v }])
    ) as Record<AssetSlotKey, AssetSlotConfig>;
  }

  private normalizeModel(rawScene: THREE.Group, targetHeight: number): THREE.Group {
    const wrapper = new THREE.Group();
    const clone = rawScene.clone(true);

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material) {
          mesh.material = Array.isArray(mesh.material)
            ? mesh.material.map((m) => m.clone())
            : mesh.material.clone();
        }
      }
    });

    wrapper.add(clone);
    wrapper.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const h = Math.max(size.y, 0.001);
    const s = targetHeight / h;
    clone.scale.setScalar(s);
    clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
    wrapper.userData.normSize = new THREE.Vector3(size.x * s, size.y * s, size.z * s);
    return wrapper;
  }

  private fetchGLB(url: string): Promise<THREE.Group> {
    const existing = this.cache.get(url);
    if (existing) return existing;

    this.totalCount++;
    this.onProgress?.(this.loadedCount, this.totalCount);

    const promise = new Promise<THREE.Group>((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          this.loadedCount++;
          this.onProgress?.(this.loadedCount, this.totalCount);
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          this.loadedCount++;
          this.onProgress?.(this.loadedCount, this.totalCount);
          reject(err);
        }
      );
    });
    this.cache.set(url, promise);
    return promise;
  }

  private clearGroup(holder: THREE.Group): void {
    while (holder.children.length > 0) {
      holder.remove(holder.children[0]);
    }
  }

  private applyStyledNormalized(binding: SlotBinding, model: THREE.Group): void {
    this.clearGroup(binding.holder);
    if (binding.options.tintColor !== undefined) {
      const tint = new THREE.Color(binding.options.tintColor);
      model.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && mat.color) mat.color.multiply(tint);
        }
      });
    }
    if (binding.options.emissiveColor !== undefined) {
      const em = new THREE.Color(binding.options.emissiveColor);
      model.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            mat.emissive = em;
            mat.emissiveIntensity = 0.25;
          }
        }
      });
    }
    if (binding.options.rotationY) {
      model.rotation.y = binding.options.rotationY;
    }
    binding.holder.add(model);

    const cyl = binding.holder.userData.cylCollider as CylinderCollider | undefined;
    const ns = model.userData.normSize as THREE.Vector3 | undefined;
    if (cyl && ns && binding.options.autoFitCollider) {
      cyl.radius = Math.max(0.35, Math.min(3.6, Math.max(ns.x, ns.z) * 0.42));
      cyl.maxY = binding.holder.position.y + ns.y;
    }
    binding.options.onLoaded?.(model);
  }

  public mountToSlot(
    slotKey: AssetSlotKey,
    holder: THREE.Group,
    fallbackFactory: () => THREE.Group,
    options: MountOptions = {}
  ): void {
    const slot = this.slots[slotKey];
    const targetHeight = options.targetHeight ?? slot.targetHeight;

    let set = this.slotBindings.get(slotKey);
    if (!set) {
      set = new Set<SlotBinding>();
      this.slotBindings.set(slotKey, set);
    }

    const binding: SlotBinding = { holder, fallbackFactory, targetHeight, options };
    set.add(binding);

    // 立即掛載高細節手作複合 3D 模型（零延遲、無白畫面、無 404）
    const fallback = fallbackFactory();
    const box = new THREE.Box3().setFromObject(fallback);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const scaleFactor = targetHeight / Math.max(sz.y, 0.001);
    if (Math.abs(scaleFactor - 1) > 0.02) {
      fallback.scale.setScalar(scaleFactor);
    }
    if (options.rotationY) fallback.rotation.y = options.rotationY;
    holder.add(fallback);
    options.onLoaded?.(fallback);

    if (!this.useProceduralOnly.has(slotKey) && slot.url) {
      this.applySlotUrl(slotKey, slot.url, binding);
    }
  }

  /** 直接掛載外部 CC0 GLB 造型並套用鮮明亮色琺瑯塗裝（保留法線/粗糙度細節） */
  public mountDirectUrl(
    url: string,
    holder: THREE.Group,
    fallbackFactory: () => THREE.Group,
    options: {
      targetHeight: number;
      lacquerColor?: number;
      rotationY?: number;
      onLoaded?: (model: THREE.Group) => void;
    }
  ): void {
    const fallback = fallbackFactory();
    const box = new THREE.Box3().setFromObject(fallback);
    const sz = new THREE.Vector3();
    box.getSize(sz);
    const sf = options.targetHeight / Math.max(sz.y, 0.001);
    if (Math.abs(sf - 1) > 0.02) fallback.scale.setScalar(sf);
    if (options.rotationY) fallback.rotation.y = options.rotationY;
    holder.add(fallback);

    this.fetchGLB(url)
      .then((rawScene) => {
        if (!holder.parent) return;
        const model = this.normalizeModel(rawScene, options.targetHeight);
        if (options.lacquerColor !== undefined) {
          const color = new THREE.Color(options.lacquerColor);
          model.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const mesh = c as THREE.Mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const rawMat of mats) {
                const mat = rawMat as THREE.MeshStandardMaterial;
                if (mat && 'color' in mat) {
                  // 移除原本深棕毛皮底圖避免與色彩相乘變黑，保留法線與粗糙度立體感
                  mat.map = null;
                  mat.color.copy(color);
                  if ('roughness' in mat) mat.roughness = 0.36;
                  if ('metalness' in mat) mat.metalness = 0.24;
                  if ('emissive' in mat && mat.emissive) {
                    mat.emissive.copy(color);
                    mat.emissiveIntensity = 0.22;
                  }
                  mat.needsUpdate = true;
                }
              }
            }
          });
        }
        if (options.rotationY) model.rotation.y = options.rotationY;
        this.clearGroup(holder);
        holder.add(model);
        options.onLoaded?.(model);
      })
      .catch(() => {
        // 網路失敗時靜默保留高細節彩色手作水獺
      });
  }

  private applySlotUrl(slotKey: AssetSlotKey, url: string, singleBinding?: SlotBinding): void {
    if (!url) return;
    this.fetchGLB(url)
      .then((rawScene) => {
        const targets = singleBinding
          ? [singleBinding]
          : Array.from(this.slotBindings.get(slotKey) ?? []);
        for (const binding of targets) {
          if (!binding.holder.parent && !binding.options.isPersistent) continue;
          const normalized = this.normalizeModel(rawScene, binding.targetHeight);
          this.applyStyledNormalized(binding, normalized);
        }
      })
      .catch(() => {
        // 若網路不可達或跨域阻擋，靜默保留高品質手作複合 3D 模型
      });
  }

  public overrideSlot(slotKey: AssetSlotKey, newUrl: string, sourceLabel: string): void {
    this.useProceduralOnly.delete(slotKey);
    this.slots[slotKey] = { ...this.slots[slotKey], url: newUrl, source: sourceLabel };
    this.cache.delete(newUrl);
    this.applySlotUrl(slotKey, newUrl);
  }

  public resetSlotToProcedural(slotKey: AssetSlotKey): void {
    this.useProceduralOnly.add(slotKey);
    this.slots[slotKey] = { ...this.slots[slotKey], source: '內建手作水墨模型' };
    const targets = Array.from(this.slotBindings.get(slotKey) ?? []);
    for (const binding of targets) {
      if (!binding.holder.parent && !binding.options.isPersistent) continue;
      this.clearGroup(binding.holder);
      const fallback = binding.fallbackFactory();
      const box = new THREE.Box3().setFromObject(fallback);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const scaleFactor = binding.targetHeight / Math.max(sz.y, 0.001);
      if (Math.abs(scaleFactor - 1) > 0.02) fallback.scale.setScalar(scaleFactor);
      if (binding.options.rotationY) fallback.rotation.y = binding.options.rotationY;
      binding.holder.add(fallback);
      binding.options.onLoaded?.(fallback);
    }
  }

  public clearStageBindings(): void {
    for (const [, set] of this.slotBindings.entries()) {
      for (const entry of Array.from(set)) {
        if (!entry.options.isPersistent) {
          set.delete(entry);
        }
      }
    }
  }
}
