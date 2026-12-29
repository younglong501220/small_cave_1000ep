import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  OTTER_VARIANT_MODELS,
  type AssetSlotConfig,
  type AssetSlotKey,
  type HudSnapshot,
  type MiniMapBox,
  type MiniMapCylinder,
  type MiniMapInteractable,
  type MiniMapSnapshot,
  type MiniMapTarget,
  type StageKey,
} from './data';
import { VOLUMES } from './data';
import type { PlayableStageKey } from './stories';
import { SoundEngine } from './sound';
import {
  makeContactShadowTexture,
  makeInkTexture,
  makePlaqueTexture,
  makeVolumeSlotTexture,
} from './textures';
import { buildFallbackForSlot, buildProceduralMacaw, buildProceduralOtter, ModelManager } from './models';
import type { BoxCollider, CylinderCollider, StageBounds } from './collision';
import { resolvePlayerCollisions } from './collision';

const STORAGE_KEY = 'xiaoyou_cleared_stages_v1';

interface InteractableItem {
  mesh: THREE.Object3D;
  label: string;
  radius: number;
  action: () => void;
  condition: () => boolean;
  isPortal?: boolean;
}

interface InkWallDef {
  axis: 'x';
  min: number;
  max: number;
  fixedCoord: number;
  yMin: number;
  yMax: number;
}

interface PelletEntity {
  group: THREE.Group;
  vel: THREE.Vector3;
  prevPos: THREE.Vector3;
  life: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface MirageItem {
  mesh: THREE.Mesh;
  isFake: boolean;
}

type DynamicUpdater = (elapsed: number, dt: number) => void;

// 預先配置可重用數學物件，避免渲染迴圈產生垃圾回收
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _desiredCam = new THREE.Vector3();
const _targetCam = new THREE.Vector3();
const _targetCenter = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _pelletOrigin = new THREE.Vector3();
const _aimPoint = new THREE.Vector3();
const _segAB = new THREE.Vector3();
const _segAP = new THREE.Vector3();
const _closestPt = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class XiaoyouEngine {
  private readonly container: HTMLElement;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly stageRoot: THREE.Group;
  private readonly clock = new THREE.Clock();
  private readonly sound = new SoundEngine();
  private readonly modelManager: ModelManager;
  private readonly maxAnisotropy: number;
  private readonly contactShadowTex: THREE.CanvasTexture;

  private readonly playerGroup = new THREE.Group();
  private readonly playerVisualHolder = new THREE.Group();
  private readonly eagleHolder = new THREE.Group();
  private readonly parrotGroup = new THREE.Group();
  private parrotModel: THREE.Group | null = null;
  private readonly parrotPos = new THREE.Vector3(0.9, 1.4, 7.2);
  private readonly parrotDesired = new THREE.Vector3();
  private readonly parrotMoveDir = new THREE.Vector3();
  private readonly parrotProjVec = new THREE.Vector3();
  private readonly inkOrbitRing: THREE.Mesh;
  private readonly playerShadow: THREE.Mesh;

  private readonly playerPos = new THREE.Vector3(0, 0.1, 7.5);
  private readonly playerVel = new THREE.Vector3(0, 0, 0);
  private readonly stageResetPos = new THREE.Vector3(0, 0.5, 5);
  private onGround = false;

  private readonly colliders: BoxCollider[] = [];
  private readonly cylinderColliders: CylinderCollider[] = [];
  private readonly interactables: InteractableItem[] = [];
  private readonly inkWalls: InkWallDef[] = [];
  private readonly pellets: PelletEntity[] = [];
  private readonly particles: BurstParticle[] = [];
  private readonly mirages: MirageItem[] = [];
  private readonly dynamicUpdaters: DynamicUpdater[] = [];

  private readonly keys: Record<string, boolean> = {};
  private isDragging = false;
  private mouseDownBtn = -1;
  private downMouseX = 0;
  private downMouseY = 0;
  private dragDistance = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private modalOpen = false;
  private guideVisible = false;
  private stageBounds: StageBounds | undefined;
  private miniMapRadius = 21;
  private lastEmittedX = 9999;
  private lastEmittedZ = 9999;
  private lastEmittedYaw = 9999;
  private aimTargetObj: THREE.Object3D | null = null;
  private aimTargetLocked = false;
  private aimTargetIsReal = true;
  private aimTargetScreen: { x: number; y: number } | null = null;
  private lastAimScreenX = -999;
  private lastAimScreenY = -999;
  private vol1Remaining = 0;
  private vol1Total = 0;
  private frameId = 0;
  private disposed = false;
  private lastHudEmit = 0;
  private stepAccum = 0;
  private subtitleTimer: number | null = null;
  private finaleTimer: number | null = null;
  private stageTransitionTimer: number | null = null;

  private started = false;
  private currentStage: StageKey = 'hub';
  private stageTitle = '小酉山石穴・三十格藏書木架';
  private stageSubtitle = '戌時・暖燈藏書石室';
  private bugColor = '#6fd4b5';
  private clearedStages = new Set<string>();
  private inkInventory: string[] = [];
  private is2DWall = false;
  private wallData: InkWallDef | null = null;
  private isShrunk = false;
  private targetScale = 1.0;
  private currentScale = 1.0;
  private eagleMode = false;
  private mirrorActive = false;
  private wishCount = 0;
  private tideLevel = -2.0;
  private targetTideLevel = -2.0;
  private catTime = 0.72;
  private holdRProgress = 0;
  private awaitingLetGo = false;
  private holdRTitle = '勿出飛丸——長按【R】收手放下';
  private endingVisible = false;
  private cameraYaw = 0.0;
  private cameraPitch = 0.34;
  private interactPrompt: string | null = null;
  private subtitleSpeaker = '';
  private subtitleText = '';
  private subtitleVisible = false;
  private parrotMode: 'hover' | 'walk' | 'orbit' = 'hover';
  private parrotModeTimer = 0;
  private parrotExciteTimer = 0;
  private parrotOrbitAngle = 0;
  private parrotChatterTimer = 8.0;
  private parrotSpeech: string | null = null;
  private parrotSpeechTimer = 0;
  private parrotScreen: { x: number; y: number } | null = null;
  private lastParrotScreenX = -999;
  private lastParrotScreenY = -999;
  private parrotLastActionSpeak = -999;
  private stageFlags: {
    bridge1?: boolean;
    soothedGrass?: boolean;
    pouredWater?: boolean;
    danceOpen?: boolean;
    gateOpened?: boolean;
    onProject?: () => void;
    onWish?: () => void;
    onUnwish?: () => void;
  } = {};

  private readonly onHudChange: (snapshot: HudSnapshot) => void;
  private readonly onOpenBookshelf: () => void;
  private readonly onToggleBookshelf: () => void;
  private readonly onToggleWorkshop: () => void;
  private readonly onCloseModals: () => void;
  private readonly onStageCleared?: (stageKey: PlayableStageKey) => void;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHudChange: (snapshot: HudSnapshot) => void;
      onOpenBookshelf: () => void;
      onToggleBookshelf: () => void;
      onToggleWorkshop: () => void;
      onCloseModals: () => void;
      onStageCleared?: (stageKey: PlayableStageKey) => void;
    }
  ) {
    this.container = container;
    this.onHudChange = callbacks.onHudChange;
    this.onOpenBookshelf = callbacks.onOpenBookshelf;
    this.onToggleBookshelf = callbacks.onToggleBookshelf;
    this.onToggleWorkshop = callbacks.onToggleWorkshop;
    this.onCloseModals = callbacks.onCloseModals;
    this.onStageCleared = callbacks.onStageCleared;

    this.loadClearedProgress();

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'crosshair';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.contactShadowTex = makeContactShadowTexture();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16120e);
    this.scene.fog = new THREE.FogExp2(0x16120e, 0.018);

    // Studio RoomEnvironment reflection map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.03,
      450
    );

    const hemi = new THREE.HemisphereLight(0xf6e8cf, 0x2c241b, 0.88);
    this.scene.add(hemi);

    this.stageRoot = new THREE.Group();
    this.scene.add(this.stageRoot);

    this.modelManager = new ModelManager(() => {
      this.emitHud(true);
    });

    // 主角阿白群組
    this.scene.add(this.playerGroup);
    this.playerGroup.add(this.playerVisualHolder);

    // 柔和接地陰影圓片
    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.y = 0.02;
    this.playerGroup.add(this.playerShadow);

    // 拓墨青光環
    this.inkOrbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.022, 8, 36),
      new THREE.MeshBasicMaterial({ color: 0x56d1c0, transparent: true, opacity: 0.0 })
    );
    this.inkOrbitRing.rotation.x = Math.PI / 2;
    this.inkOrbitRing.position.y = 0.98;
    this.playerGroup.add(this.inkOrbitRing);

    // 高空蒼鷹
    this.eagleHolder.visible = false;
    this.scene.add(this.eagleHolder);

    // 靈動伴飛金剛鸚鵡（已移除背後竹簍、黑貓與肩頭圓球）
    this.parrotModel = buildProceduralMacaw();
    this.parrotGroup.add(this.parrotModel);
    this.parrotGroup.scale.setScalar(0.92);
    this.parrotGroup.position.copy(this.parrotPos);
    this.scene.add(this.parrotGroup);

    this.modelManager.mountToSlot('player', this.playerVisualHolder, () => buildFallbackForSlot('player'), {
      isPersistent: true,
    });
    this.modelManager.mountToSlot('falcon', this.eagleHolder, () => buildFallbackForSlot('falcon'), {
      isPersistent: true,
    });

    this.loadHub();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHud(true);
    this.scheduleNextFrame();
  }

  private loadClearedProgress(): void {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.clearedStages = new Set(parsed.filter((s): s is string => typeof s === 'string'));
        }
      }
    } catch {
      // ignore storage failure
    }
  }

  private saveClearedProgress(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(this.clearedStages)));
    } catch {
      // ignore storage failure
    }
  }

  public startGame(): void {
    this.sound.init();
    this.started = true;
    this.endingVisible = false;
    this.loadHub();
    this.emitHud(true);
  }

  public setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.isDragging = false;
  }

  public dismissGuide(): void {
    if (!this.guideVisible) return;
    this.guideVisible = false;
    this.emitHud(true);
  }

  public toggleGuide(): void {
    if (!this.started || this.modalOpen) return;
    this.guideVisible = !this.guideVisible;
    this.isDragging = false;
    this.emitHud(true);
  }

  public toggleEagle(): void {
    this.sound.init();
    this.eagleMode = !this.eagleMode;
    this.eagleHolder.visible = this.eagleMode;
    this.sound.playChime(0);
    this.showSubtitle('肉攫蒼鷹', this.eagleMode ? '蒼鷹盤旋高空，俯瞰全場路線與暗道。' : '喚回蒼鷹，回到阿白身側。', 2400);
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.sound.init();
    this.sound.toggleMute();
    this.emitHud(true);
  }

  public dismissEndingAndReturnHub(): void {
    this.endingVisible = false;
    this.loadHub();
    this.emitHud(true);
  }

  public showEnding(): void {
    this.endingVisible = true;
    this.emitHud(true);
  }

  public playChime(index = 0): void {
    this.sound.init();
    this.sound.playChime(index);
  }

  public playSealStamp(): void {
    this.sound.init();
    this.sound.playSealStamp();
  }

  /** 主動喚起金剛鸚鵡在頭上盤旋、拍翅並說話 */
  public callParrot(): void {
    this.sound.init();
    const lines = [
      '嘎—！小主人叫我呀！',
      '南無無量音聲王佛！',
      '看我的紅黃藍大翅膀！',
      '小主人，我一直都在你身邊喔！',
      '飛高高囉！嘎嘎——！',
    ];
    const line = lines[Math.floor(Math.random() * lines.length)];
    this.parrotMode = 'orbit';
    this.parrotModeTimer = 4.2;
    this.parrotExciteTimer = 4.2;
    this.parrotSpeak(line, 'happy', 3400);
  }

  private parrotSpeak(
    text: string,
    mood: 'hello' | 'happy' | 'chirp' | 'celebrate' = 'chirp',
    durationMs = 3200
  ): void {
    this.parrotSpeech = text;
    this.parrotSpeechTimer = durationMs / 1000;
    this.sound.playParrotSquawk(mood);
    this.emitHud(true);
  }

  private exciteParrot(kind: 'action' | 'celebrate' | 'greet', line?: string): void {
    const now = this.clock.elapsedTime;
    if (kind === 'celebrate') {
      this.parrotMode = 'orbit';
      this.parrotModeTimer = 6.0;
      this.parrotExciteTimer = 6.0;
      this.parrotSpeak(line ?? '好耶！又歸一卷啦！飛高高慶祝囉！', 'celebrate', 4200);
      return;
    }
    if (kind === 'greet') {
      this.parrotMode = 'hover';
      this.parrotModeTimer = 4.5;
      this.parrotExciteTimer = 2.4;
      this.parrotSpeak(line ?? '嘎—！小主人，我陪你進去冒險囉！', 'hello', 3500);
      return;
    }
    // 一般動作：開心拍翅膀、偶爾短暫盤旋並說話
    this.parrotExciteTimer = Math.max(this.parrotExciteTimer, 2.1);
    if (this.parrotMode === 'walk') {
      this.parrotMode = 'hover';
      this.parrotModeTimer = 3.2;
    }
    if (Math.random() < 0.32 && this.parrotMode !== 'orbit') {
      this.parrotMode = 'orbit';
      this.parrotModeTimer = 2.6;
    }
    if (now - this.parrotLastActionSpeak > 4.2) {
      this.parrotLastActionSpeak = now;
      const cheer = [
        '嘎嘎！小主人好厲害！',
        '拍拍翅膀！加油加油！',
        '嘿嘿，我飛起來陪你！',
        '啾啾！這樣好好玩！',
      ];
      this.parrotSpeak(line ?? cheer[Math.floor(Math.random() * cheer.length)], 'happy', 2600);
    } else {
      this.sound.playParrotSquawk('chirp');
    }
  }

  private resetParrotNearPlayer(greeting?: string): void {
    const s = Math.max(0.14, this.currentScale);
    this.parrotPos.set(
      this.playerPos.x + 0.9 * s,
      this.playerPos.y + 1.45 * s,
      this.playerPos.z - 0.15 * s
    );
    this.parrotGroup.position.copy(this.parrotPos);
    if (greeting && this.started) {
      this.exciteParrot('greet', greeting);
    }
  }

  private addNpcStoryDialogue(
    mesh: THREE.Object3D,
    label: string,
    speaker: string,
    lines: string[],
    radius = 2.8
  ): void {
    let idx = 0;
    this.addInteractable(mesh, label, radius, () => {
      const text = lines[idx % lines.length];
      idx++;
      this.showSubtitle(speaker, text, 6200);
      this.sound.playChime(idx % 5);
    });
  }

  private openClearedStoryAfterPause(stageKey: PlayableStageKey, delayMs = 2000): void {
    if (this.stageTransitionTimer !== null) {
      window.clearTimeout(this.stageTransitionTimer);
    }
    this.stageTransitionTimer = window.setTimeout(() => {
      this.stageTransitionTimer = null;
      this.onStageCleared?.(stageKey);
    }, delayMs);
  }

  public getAssetSlots(): Record<AssetSlotKey, AssetSlotConfig> {
    return this.modelManager.getSlotsSnapshot();
  }

  public overrideAssetSlot(slotKey: AssetSlotKey, url: string, label: string): void {
    this.modelManager.overrideSlot(slotKey, url, label);
    this.showSubtitle('模型工坊', `已更新「${this.modelManager.slots[slotKey].name}」的外型來源。`, 3000);
    this.emitHud(true);
  }

  public resetAssetSlot(slotKey: AssetSlotKey): void {
    this.modelManager.resetSlotToProcedural(slotKey);
    this.showSubtitle('模型工坊', `已將「${this.modelManager.slots[slotKey].name}」還原為手作水墨模型。`, 2800);
    this.emitHud(true);
  }

  public loadStage(key: StageKey): void {
    this.endingVisible = false;
    if (key === 'hub') {
      this.guideVisible = false;
      this.loadHub();
      this.resetParrotNearPlayer('嘎—！回到小酉石穴啦！');
    } else {
      if (key === 'vol1') this.loadVol1();
      else if (key === 'vol2') this.loadVol2();
      else if (key === 'vol3') this.loadVol3();
      else if (key === 'vol4') this.loadVol4();
      else if (key === 'vol5') this.loadVol5();
      else if (key === 'vol6') this.loadVol6();
      else if (key === 'vol7') this.loadVol7();
      else if (key === 'vol8') this.loadVol8();
      else if (key === 'vol9') this.loadVol9();
      else if (key === 'vol10') this.loadVol10();
      else if (key === 'vol11') this.loadVol11();
      else if (key === 'vol12') this.loadVol12();
      else if (key === 'vol13') this.loadVol13();
      else if (key === 'vol14') this.loadVol14();
      else if (key === 'vol15') this.loadVol15();
      else if (key === 'vol16') this.loadVol16();
      else if (key === 'vol17') this.loadVol17();
      else if (key === 'vol18') this.loadVol18();
      else if (key === 'vol19') this.loadVol19();
      else if (key === 'vol20') this.loadVol20();
      else if (key === 'seq1') this.loadSeq1();
      else if (key === 'seq2') this.loadSeq2();
      else if (key === 'seq3') this.loadSeq3();
      else if (key === 'seq4') this.loadSeq4();
      else if (key === 'seq5') this.loadSeq5();
      else if (key === 'seq6') this.loadSeq6();
      else if (key === 'seq7') this.loadSeq7();
      else if (key === 'seq8') this.loadSeq8();
      else if (key === 'seq9') this.loadSeq9();
      else if (key === 'seq10') this.loadSeq10();
      this.guideVisible = this.started;
      this.isDragging = false;
      const greetings: Record<Exclude<StageKey, 'hub'>, string> = {
        vol1: '好冷喔！小心火圈外的冰妖！',
        vol2: '宵禁囉！快用飛丸打下高處的三個標的！',
        vol3: '好多白居易的詩！記得幫小葛放輕鬆！',
        vol4: '嘎！好多墨畫！我們去幫幫王力奴！',
        vol5: '黑白風暴好酷！舉鏡崖照破紫影吧！',
        vol6: '哇！好大的木僧！縮小鑽進去看看！',
        vol7: '碧潭裡有彩獺！敲響三顆音石吧！',
        vol8: '雲海好高喔！修好木鳶一起飛吧！',
        vol9: '把三組屏風轉正，秋葉就能入畫囉！',
        vol10: '撥響三條古琴弦，陪小樂吹笛子吧！',
        vol11: '縮小去青瓷酒盞玩水囉！',
        vol12: '哇！葉限的鏡崖來了！照破靜止時影！',
        vol13: '淮南鬼市亮綠綠的！記得退願還夢喔！',
        vol14: '右邊是三十年前的院子！快去折帶露海棠！',
        vol15: '好多元宵花燈！喚醒四位同伴迎天亮！',
        vol16: '溶洞裡有金眼紅鰭神魚！記得退願降潮喔！',
        vol17: '胡船好搖喔！舉鏡崖抓出假寶貝！',
        vol18: '哇！大海亮晶晶的！記得退願喔！',
        vol19: '海浪好大…鬆手把魚骨還給大海吧！',
        vol20: '最後一卷啦！小主人我一直陪你！',
        seq1: '好香喔！我們來蒸熱呼呼的牢丸吧！',
        seq2: '櫻花飄飄的！熬甜櫻桃酪給兩位老爺爺！',
        seq3: '荷葉當酒杯好涼快喔！陪書生笑散吧！',
        seq4: '好冷喔！調一壺熱騰騰的龍膏暖酒！',
        seq5: '異果好香！釀三勒漿替老胡商醒酒！',
        seq6: '哼哼！抬頭看樹梢，抓假仙的滑輪！',
        seq7: '小黑貓瞇瞇眼！一定有太陽的秘密！',
        seq8: '嘎嘎！茶樓棋盤真的會自己動嗎？',
        seq9: '不是鬼火啦！敲掉夜光木看小貓頭鷹！',
        seq10: '第三十卷啦！放海龜自由回大海吧！',
      };
      this.resetParrotNearPlayer(greetings[key]);
    }
    this.emitHud(true);
  }

  private showSubtitle(speaker: string, text: string, duration = 4500): void {
    this.subtitleSpeaker = speaker;
    this.subtitleText = text;
    this.subtitleVisible = true;
    if (this.subtitleTimer !== null) window.clearTimeout(this.subtitleTimer);
    if (duration > 0) {
      this.subtitleTimer = window.setTimeout(() => {
        this.subtitleVisible = false;
        this.emitHud(true);
      }, duration);
    }
    this.emitHud(true);
  }

  private markCleared(stageKey: string): void {
    this.clearedStages.add(stageKey);
    this.saveClearedProgress();
    this.sound.playChime(5);
    this.exciteParrot('celebrate', '太棒啦！小主人完成這卷囉！飛高高慶祝！');
    this.emitHud(true);
  }

  private clearStage(): void {
    if (this.stageTransitionTimer !== null) {
      window.clearTimeout(this.stageTransitionTimer);
      this.stageTransitionTimer = null;
    }
    if (this.finaleTimer !== null) {
      window.clearTimeout(this.finaleTimer);
      this.finaleTimer = null;
    }

    while (this.stageRoot.children.length > 0) {
      this.stageRoot.remove(this.stageRoot.children[0]);
    }
    this.modelManager.clearStageBindings();
    this.colliders.length = 0;
    this.cylinderColliders.length = 0;
    this.interactables.length = 0;
    this.inkWalls.length = 0;
    this.pellets.length = 0;
    this.particles.length = 0;
    this.mirages.length = 0;
    this.dynamicUpdaters.length = 0;

    this.aimTargetObj = null;
    this.aimTargetLocked = false;
    this.aimTargetIsReal = true;
    this.aimTargetScreen = null;
    this.vol1Remaining = 0;
    this.vol1Total = 0;

    this.inkInventory = [];
    this.is2DWall = false;
    this.wallData = null;
    this.isShrunk = false;
    this.targetScale = 1.0;
    this.currentScale = 1.0;
    this.eagleMode = false;
    this.eagleHolder.visible = false;
    this.mirrorActive = false;
    this.wishCount = 0;
    this.holdRProgress = 0;
    this.awaitingLetGo = false;
    this.interactPrompt = null;
    this.stageFlags = {};
    this.playerGroup.scale.set(1, 1, 1);
    this.syncInkVisuals();
  }

  private syncInkVisuals(): void {
    const count = this.inkInventory.length;
    (this.inkOrbitRing.material as THREE.MeshBasicMaterial).opacity = count * 0.28;
    const armTint = count >= 1 ? 0x1f6266 : 0xf4cfb0;
    const armTintR = count >= 2 ? 0x1f6266 : 0xf4cfb0;
    this.playerVisualHolder.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mesh.name === 'leftArmSkin' && mat?.color) {
          mat.color.setHex(armTint);
        } else if (mesh.name === 'rightArmSkin' && mat?.color) {
          mat.color.setHex(armTintR);
        } else if (mat?.emissive) {
          mat.emissive.setHex(count >= 2 ? 0x104742 : 0x000000);
          mat.emissiveIntensity = count * 0.2;
        }
      }
    });
  }

  private addCylinderCollider(
    x: number,
    minY: number,
    maxY: number,
    z: number,
    radius: number,
    kind: CylinderCollider['kind'] = 'prop'
  ): CylinderCollider {
    const col: CylinderCollider = { x, z, minY, maxY, radius, active: true, kind };
    this.cylinderColliders.push(col);
    return col;
  }

  private addBoxColliderOnly(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rotY = 0,
    kind: BoxCollider['kind'] = 'building'
  ): BoxCollider {
    const col: BoxCollider = {
      cx: x,
      cz: z,
      hw: w / 2,
      hd: d / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      rotY,
      active: true,
      kind,
    };
    this.colliders.push(col);
    return col;
  }

  /**
   * 依已載入 GLB 模型在「玩家高度帶」的真實頂點包圍範圍，動態貼合旋轉方盒（OBB）碰撞體。
   * 避免古寺台基、石階、石燈籠超出預設碰撞盒導致主角沒入階梯，同時忽略高處屋簷以免形成空氣牆。
   */
  private fitBoxColliderToModelFootprint(
    model: THREE.Object3D,
    col: BoxCollider,
    baseY: number,
    centerX: number,
    centerZ: number,
    rotY: number,
    maxSampleY = 2.2
  ): void {
    model.updateWorldMatrix(true, true);
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);
    const tmp = new THREE.Vector3();

    let minLX = Infinity;
    let maxLX = -Infinity;
    let minLZ = Infinity;
    let maxLZ = -Infinity;
    let hitCount = 0;

    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const posAttr = mesh.geometry.attributes.position;
      if (!posAttr || posAttr.count === 0) return;
      const stride = Math.max(1, Math.floor(posAttr.count / 1800));
      for (let i = 0; i < posAttr.count; i += stride) {
        tmp.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
        const ly = tmp.y - baseY;
        if (ly < 0.06 || ly > maxSampleY) continue;
        const dx = tmp.x - centerX;
        const dz = tmp.z - centerZ;
        const lx = dx * rightX + dz * rightZ;
        const lz = dx * fwdX + dz * fwdZ;
        if (lx < minLX) minLX = lx;
        if (lx > maxLX) maxLX = lx;
        if (lz < minLZ) minLZ = lz;
        if (lz > maxLZ) maxLZ = lz;
        hitCount++;
      }
    });

    if (hitCount > 0 && maxLX > minLX && maxLZ > minLZ) {
      const midLX = (minLX + maxLX) * 0.5;
      const midLZ = (minLZ + maxLZ) * 0.5;
      col.cx = centerX + rightX * midLX + fwdX * midLZ;
      col.cz = centerZ + rightZ * midLX + fwdZ * midLZ;
      col.hw = Math.max(1.2, (maxLX - minLX) * 0.5 + 0.08);
      col.hd = Math.max(1.2, (maxLZ - minLZ) * 0.5 + 0.08);
      col.rotY = rotY;
    }
  }

  /**
   * 依已載入 GLB 模型底座／樹幹頂點半徑動態校正圓柱碰撞體（只增不減，確保不穿模也不過度縮小）。
   */
  private fitCylinderColliderToModelFootprint(
    model: THREE.Object3D,
    holder: THREE.Object3D | null,
    baseY: number,
    centerX: number,
    centerZ: number,
    maxSampleY = 1.9,
    maxAllowedRadius = 3.2
  ): void {
    const cyl = holder?.userData?.cylCollider as CylinderCollider | undefined;
    if (!cyl) return;
    model.updateWorldMatrix(true, true);
    const tmp = new THREE.Vector3();
    let maxR = cyl.radius;
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const posAttr = mesh.geometry.attributes.position;
      if (!posAttr || posAttr.count === 0) return;
      const stride = Math.max(1, Math.floor(posAttr.count / 1200));
      for (let i = 0; i < posAttr.count; i += stride) {
        tmp.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
        const ly = tmp.y - baseY;
        if (ly < 0.08 || ly > maxSampleY) continue;
        const r = Math.hypot(tmp.x - centerX, tmp.z - centerZ);
        if (r > maxR && r <= maxAllowedRadius) maxR = r;
      }
    });
    cyl.radius = Math.min(maxAllowedRadius, maxR + 0.06);
  }

  private addBox(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    colorOrMat: number | THREE.Material,
    addCollider = true,
    kind: BoxCollider['kind'] = 'obstacle'
  ): THREE.Mesh {
    const mat =
      typeof colorOrMat === 'number'
        ? new THREE.MeshStandardMaterial({ color: colorOrMat, roughness: 0.86, metalness: 0.04 })
        : colorOrMat;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.stageRoot.add(mesh);

    if (addCollider) {
      const col: BoxCollider = {
        cx: x,
        cz: z,
        hw: w / 2,
        hd: d / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        active: true,
        mesh,
        kind,
      };
      this.colliders.push(col);
      mesh.userData.collider = col;
    }
    return mesh;
  }

  private addContactShadow(x: number, y: number, z: number, radius = 0.85): void {
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.48,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y + 0.02, z);
    this.stageRoot.add(disc);
  }

  private addModelProp(
    slotKey: AssetSlotKey,
    x: number,
    y: number,
    z: number,
    options: {
      targetHeight?: number;
      tintColor?: number;
      emissiveColor?: number;
      rotationY?: number;
      colliderRadius?: number;
      colliderKind?: CylinderCollider['kind'];
      noCollider?: boolean;
      onLoaded?: (model: THREE.Group) => void;
    } = {}
  ): THREE.Group {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    this.stageRoot.add(holder);
    const th = options.targetHeight ?? this.modelManager.slots[slotKey].targetHeight;

    if (!options.noCollider) {
      const r = options.colliderRadius ?? Math.min(2.6, Math.max(0.32, th * 0.25));
      const inferredKind: CylinderCollider['kind'] =
        options.colliderKind ??
        (slotKey === 'tree'
          ? 'tree'
          : slotKey === 'pavilion' || slotKey === 'temple'
            ? 'building'
            : slotKey === 'lantern'
              ? 'lantern'
              : 'prop');
      holder.userData.cylCollider = this.addCylinderCollider(x, y, y + th, z, r, inferredKind);
      this.addContactShadow(x, y, z, Math.max(0.6, r * 1.15));
    }

    this.modelManager.mountToSlot(slotKey, holder, () => buildFallbackForSlot(slotKey), {
      targetHeight: th,
      tintColor: options.tintColor,
      emissiveColor: options.emissiveColor,
      rotationY: options.rotationY,
      autoFitCollider: !options.colliderRadius,
      onLoaded: options.onLoaded,
    });
    return holder;
  }

  private addLantern(x: number, y: number, z: number, color = 0xffaa44, intensity = 1.6, dist = 16): THREE.Group {
    const holder = this.addModelProp('lantern', x, y, z, {
      targetHeight: 1.68,
      colliderRadius: 0.34,
      colliderKind: 'lantern',
    });
    const light = new THREE.PointLight(color, intensity, dist, 1.6);
    light.position.set(x, y + 1.25, z);
    this.stageRoot.add(light);
    return holder;
  }

  private addNpcFigure(
    x: number,
    y: number,
    z: number,
    slotKey: 'monk' | 'girl' | 'warrior' | 'player',
    fallbackColor: number,
    options: {
      targetHeight?: number;
      rotationY?: number;
      colliderRadius?: number;
      noCollider?: boolean;
      onLoaded?: (model: THREE.Group) => void;
    } = {}
  ): THREE.Group {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    this.stageRoot.add(holder);
    const th = options.targetHeight ?? this.modelManager.slots[slotKey].targetHeight;

    if (!options.noCollider) {
      const r = options.colliderRadius ?? Math.max(0.16, 0.44 * (th / 1.75));
      holder.userData.cylCollider = this.addCylinderCollider(x, y, y + th, z, r, 'npc');
      this.addContactShadow(x, y, z, r * 1.4);
    }

    this.modelManager.mountToSlot(slotKey, holder, () => buildFallbackForSlot(slotKey, fallbackColor), {
      targetHeight: th,
      rotationY: options.rotationY,
      onLoaded: options.onLoaded,
    });
    return holder;
  }

  private addInteractable(
    mesh: THREE.Object3D,
    label: string,
    radius: number,
    action: () => void,
    condition: () => boolean = () => true,
    isPortal = false
  ): void {
    this.interactables.push({ mesh, label, radius, action, condition, isPortal });
  }

  private addOutdoorHorizon(groundColor: number, rockColor: number, radius: number, count: number): void {
    // 延伸自然地平線避免懸空方盒感
    const outer = new THREE.Mesh(
      new THREE.CircleGeometry(180, 48),
      new THREE.MeshStandardMaterial({ color: groundColor, roughness: 0.96 })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -1.2;
    outer.receiveShadow = true;
    this.stageRoot.add(outer);

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.92, metalness: 0.04 });
    const inst = new THREE.InstancedMesh(rockGeo, rockMat, count);
    inst.castShadow = false;
    inst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = radius + (i % 4) * 2.5;
      const sx = 1.6 + (i % 5) * 0.6;
      const sy = 2.0 + (i % 6) * 0.85;
      dummy.position.set(Math.cos(a) * dist, -0.8 + sy * 0.35, Math.sin(a) * dist);
      dummy.scale.set(sx, sy, sx * 0.9);
      dummy.rotation.set(i * 0.2, a, i * 0.15);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.computeBoundingSphere();
    this.stageRoot.add(inst);
  }

  // =========================================================
  // 關卡 0：小酉山石穴（三十格藏書木架 Hub）
  // =========================================================
  private loadHub(): void {
    this.clearStage();
    this.currentStage = 'hub';
    this.sound.setStageMusic('hub');
    this.stageTitle = '小酉山石穴・三十格藏書木架';
    this.stageSubtitle = '戌時初・寫實模型與實體碰撞已就緒';
    this.bugColor = '#6fd4b5';
    this.catTime = 0.72;

    this.scene.background = new THREE.Color(0x18130e);
    this.scene.fog = new THREE.FogExp2(0x18130e, 0.017);

    const key = new THREE.DirectionalLight(0xffd291, 1.35);
    key.position.set(10, 20, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -22;
    key.shadow.camera.right = 22;
    key.shadow.camera.top = 22;
    key.shadow.camera.bottom = -22;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    this.stageRoot.add(key);

    const rim = new THREE.DirectionalLight(0x7ca2b8, 0.5);
    rim.position.set(-14, 12, -16);
    this.stageRoot.add(rim);

    this.stageBounds = { minX: -18.5, maxX: 18.5, minZ: -18.5, maxZ: 18.5 };
    this.miniMapRadius = 20.5;

    const floorTex = makeInkTexture('', '#4d3f2f', '#2a1f14', 'wood', this.maxAnisotropy);
    floorTex.repeat.set(6, 6);
    this.addBox(40, 1, 40, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), true, 'floor');
    this.addOutdoorHorizon(0x211b15, 0x352e27, 22, 24);

    // 寫實建築造景（古寺改用旋轉方盒 OBB 精準貼合矩形台基，並在正面門梁懸掛「音聲禪院」匾額）
    const templePlaqueFrameMat = new THREE.MeshStandardMaterial({
      color: 0x3b2212,
      roughness: 0.58,
      metalness: 0.14,
    });
    const templePlaqueTex = makePlaqueTexture('音聲禪院', 512, 160, this.maxAnisotropy);
    const templePlaqueFaceMat = new THREE.MeshStandardMaterial({
      map: templePlaqueTex,
      emissiveMap: templePlaqueTex,
      emissive: new THREE.Color(0xfff0c4),
      emissiveIntensity: 0.52,
      roughness: 0.4,
      metalness: 0.18,
    });
    const templePlaque = new THREE.Group();
    const templePlaqueBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 0.52, 0.12),
      [
        templePlaqueFrameMat,
        templePlaqueFrameMat,
        templePlaqueFrameMat,
        templePlaqueFrameMat,
        templePlaqueFaceMat,
        templePlaqueFrameMat,
      ]
    );
    templePlaqueBoard.castShadow = true;
    templePlaque.add(templePlaqueBoard);

    // 匾額外框微凸木條（僅貼合上下外緣，避免遮字）
    const tTrimTop = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.045, 0.15), templePlaqueFrameMat);
    tTrimTop.position.set(0, 0.28, 0);
    templePlaque.add(tTrimTop);
    const tTrimBot = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.045, 0.15), templePlaqueFrameMat);
    tTrimBot.position.set(0, -0.28, 0);
    templePlaque.add(tTrimBot);

    const templeRotY = 0.55;
    const placeTemplePlaque = (localY: number, localZ: number) => {
      templePlaque.position.set(
        -13.5 + Math.sin(templeRotY) * localZ,
        localY,
        -12.5 + Math.cos(templeRotY) * localZ
      );
      templePlaque.rotation.y = templeRotY;
    };
    placeTemplePlaque(3.52, 2.62);
    this.stageRoot.add(templePlaque);

    const templeCol = this.addBoxColliderOnly(6.8, 6.5, 4.8, -13.5, 3.25, -12.5, templeRotY, 'building');
    this.addModelProp('temple', -13.5, 0, -12.5, {
      targetHeight: 6.5,
      rotationY: templeRotY,
      noCollider: true,
      onLoaded: (model) => {
        // 動態貼合古寺石基、階梯、石燈籠與前廊柱的真實佔地範圍（忽略上方屋簷）
        this.fitBoxColliderToModelFootprint(model, templeCol, 0, -13.5, -12.5, templeRotY, 2.25);

        const isGlb = Boolean(model.userData.normSize);
        if (!isGlb) {
          // 內建木構古寺：掛於斗拱層前緣正中，位於朱門之上
          placeTemplePlaque(3.52, 2.62);
          return;
        }
        // 外部 GLB 古寺：先強制同步父層與子層世界矩陣，再於前廊橫梁／柱面高度做射線偵測，將匾額掛在橫梁最前方以免被遮擋
        model.updateWorldMatrix(true, true);
        const raycaster = new THREE.Raycaster();
        const fwd = new THREE.Vector3(Math.sin(templeRotY), 0, Math.cos(templeRotY));
        const right = new THREE.Vector3(Math.cos(templeRotY), 0, -Math.sin(templeRotY));
        const templeOrigin = new THREE.Vector3(-13.5, 0, -12.5);
        const targetY = 2.9;
        let maxLocalZ = -Infinity;
        for (const oy of [2.68, 2.82, 2.94]) {
          for (const ox of [-1.0, -0.55, -0.25, 0, 0.25, 0.55, 1.0]) {
            const originWorld = templeOrigin
              .clone()
              .addScaledVector(right, ox)
              .addScaledVector(fwd, 7.5);
            originWorld.y = oy;
            raycaster.set(originWorld, fwd.clone().negate());
            raycaster.far = 12;
            const hits = raycaster.intersectObject(model, true);
            if (hits.length > 0) {
              const rel = hits[0].point.clone().sub(templeOrigin);
              const distZ = rel.dot(fwd);
              if (distZ > 0.5 && distZ < 4.5 && distZ > maxLocalZ) maxLocalZ = distZ;
            }
          }
        }
        const safeZ = maxLocalZ > 0.5 ? maxLocalZ + 0.14 : 2.98;
        placeTemplePlaque(targetY, safeZ);
      },
    });
    this.addContactShadow(-13.5, 0, -12.5, 4.4);
    this.addModelProp('tree', 13.5, 0, -11.5, {
      targetHeight: 6.0,
      rotationY: -0.4,
      colliderRadius: 1.7,
      onLoaded: (m) => this.fitCylinderColliderToModelFootprint(m, m.parent, 0, 13.5, -11.5, 1.8, 2.6),
    });
    this.addModelProp('pavilion', 13.5, 0, 9.5, {
      targetHeight: 5.2,
      rotationY: -2.2,
      colliderRadius: 2.3,
      onLoaded: (m) => this.fitCylinderColliderToModelFootprint(m, m.parent, 0, 13.5, 9.5, 2.1, 3.2),
    });

    // 石階步道標引
    const stoneTex = makeInkTexture('', '#6d6253', '#383028', 'stone', this.maxAnisotropy);
    const walkway = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 16),
      new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 })
    );
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, 0.02, 0.5);
    walkway.receiveShadow = true;
    this.stageRoot.add(walkway);

    // 三十格藏書木架與上方「三十格藏書」匾額（前緣碰撞延伸至書格正面，避免主角貼近時沒入書格）
    const shelfBg = this.addBox(14.4, 6.2, 0.9, 0, 3.1, -11.2, 0x4b321d, false, 'building');
    this.addBoxColliderOnly(14.8, 6.4, 1.32, 0, 3.2, -11.02, 0, 'building');
    const shelfFrameTop = this.addBox(15.2, 0.35, 1.3, 0, 6.3, -11.2, 0x624024, false);
    shelfFrameTop.castShadow = true;

    const shelfBracketMat = new THREE.MeshStandardMaterial({ color: 0x3f2614, roughness: 0.65 });
    for (const bx of [-2.2, 2.2]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.32), shelfBracketMat);
      bracket.position.set(bx, 6.62, -10.82);
      bracket.castShadow = true;
      this.stageRoot.add(bracket);
    }

    const shelfSignTex = makePlaqueTexture('三十格藏書', 768, 160, this.maxAnisotropy);
    const shelfSignSideMat = new THREE.MeshStandardMaterial({
      color: 0x3b2212,
      roughness: 0.58,
      metalness: 0.14,
    });
    const shelfSignFaceMat = new THREE.MeshStandardMaterial({
      map: shelfSignTex,
      emissiveMap: shelfSignTex,
      emissive: new THREE.Color(0xfff0c4),
      emissiveIntensity: 0.38,
      roughness: 0.42,
      metalness: 0.18,
    });
    const shelfSign = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 1.18, 0.28),
      [
        shelfSignSideMat,
        shelfSignSideMat,
        shelfSignSideMat,
        shelfSignSideMat,
        shelfSignFaceMat,
        shelfSignSideMat,
      ]
    );
    shelfSign.position.set(0, 7.22, -10.82);
    shelfSign.castShadow = true;
    this.stageRoot.add(shelfSign);

    const sTrimTop = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.12, 0.36), shelfSignSideMat);
    sTrimTop.position.set(0, 7.85, -10.82);
    this.stageRoot.add(sTrimTop);
    const sTrimBot = new THREE.Mesh(new THREE.BoxGeometry(6.48, 0.12, 0.36), shelfSignSideMat);
    sTrimBot.position.set(0, 6.59, -10.82);
    this.stageRoot.add(sTrimBot);

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 10; c++) {
        const idx = r * 10 + c;
        const vol = VOLUMES[idx];
        const volId = vol ? vol.id : idx < 20 ? `vol${idx + 1}` : `seq${idx - 19}`;
        const cleared = this.clearedStages.has(volId);
        const playable = Boolean(vol?.playable);
        const state: 'cleared' | 'playable' | 'reference' = cleared
          ? 'cleared'
          : playable
            ? 'playable'
            : 'reference';
        const slotTex = makeVolumeSlotTexture({
          series: idx < 20 ? '前集' : '續集',
          number: idx < 20 ? idx + 1 : idx - 19,
          title: vol ? vol.title : `卷${idx + 1}`,
          state,
          maxAnisotropy: this.maxAnisotropy,
        });
        const sideMat = new THREE.MeshStandardMaterial({
          color: cleared ? 0xb88b32 : playable ? 0x2a6159 : 0x2b2118,
          emissive: cleared ? 0x453008 : playable ? 0x0f2a25 : 0x000000,
          roughness: 0.65,
        });
        const faceMat = new THREE.MeshStandardMaterial({
          map: slotTex,
          emissiveMap: slotTex,
          emissive: cleared
            ? new THREE.Color(0xdcb463)
            : playable
              ? new THREE.Color(0x52a699)
              : new THREE.Color(0x000000),
          emissiveIntensity: cleared ? 0.34 : playable ? 0.30 : 0,
          roughness: 0.58,
        });
        const slotMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.98, 1.28, 0.36),
          [sideMat, sideMat, sideMat, sideMat, faceMat, sideMat]
        );
        slotMesh.position.set(-5.4 + c * 1.2, 4.75 - r * 1.65, -10.55);
        this.stageRoot.add(slotMesh);
      }
    }
    this.addInteractable(shelfBg, '按 E 翻閱小酉三十卷木架', 5.2, () => this.onOpenBookshelf());

    // 大師兄與暖燈（移近藏書架入口，讓兩翼二十四道碑陣通道更寬敞）
    const monk = this.addNpcFigure(-2.9, 0, -6.4, 'monk', 0xa8642e, { rotationY: 0.42 });
    this.addLantern(-1.4, 0, -6.6, 0xff963b, 2.2, 16);
    this.addLantern(2.8, 0, -8.8, 0xffbe68, 1.8, 14);
    this.addInteractable(monk, '按 E 與大師兄對話', 2.8, () => {
      this.showSubtitle(
        '大師兄',
        '「小師妹！帶眾人去領略禪意。好東西都留不住，那人活這一趟還剩什麼？去三十卷裡走一遭，自會明白。」',
        6400
      );
      this.sound.playChime(2);
    });

    // 三十道奇石傳送碑（左右兩翼各十五道對稱三欄五列，中央保留十二米開闊碑道直通書架）
    const portals: Array<{ x: number; z: number; col: number; stage: StageKey; label: string }> = [
      // 左翼：前集 1–15
      { x: -13.6, z: -6.6, col: 0x90c8d8, stage: 'vol1', label: '前集 1 卷〈破爐夜〉' },
      { x: -13.6, z: -3.7, col: 0x7986cb, stage: 'vol2', label: '前集 2 卷〈飛丸僧〉' },
      { x: -13.6, z: -0.8, col: 0xe59c6b, stage: 'vol3', label: '前集 3 卷〈行詩圖〉' },
      { x: -13.6, z: 2.1, col: 0x4ba39a, stage: 'vol4', label: '前集 4 卷〈胸中亭榭〉' },
      { x: -13.6, z: 5.0, col: 0xd06d5c, stage: 'vol5', label: '前集 5 卷〈地獄變〉' },
      { x: -9.8, z: -6.6, col: 0xcfa968, stage: 'vol6', label: '前集 6 卷〈布施木僧〉' },
      { x: -9.8, z: -3.7, col: 0x4db6ac, stage: 'vol7', label: '前集 7 卷〈捉魚木獺〉' },
      { x: -9.8, z: -0.8, col: 0x81c7e8, stage: 'vol8', label: '前集 8 卷〈涼州木鳶〉' },
      { x: -9.8, z: 2.1, col: 0xf09f65, stage: 'vol9', label: '前集 9 卷〈屏風踏歌〉' },
      { x: -9.8, z: 5.0, col: 0x8dd69b, stage: 'vol10', label: '前集 10 卷〈鼻中樂神〉' },
      { x: -6.0, z: -6.6, col: 0x64b5f6, stage: 'vol11', label: '前集 11 卷〈長須國〉' },
      { x: -6.0, z: -3.7, col: 0xb48cd9, stage: 'vol12', label: '前集 12 卷〈巴蜀盆景〉' },
      { x: -6.0, z: -0.8, col: 0x5cc4a8, stage: 'vol13', label: '前集 13 卷〈買夢錢〉' },
      { x: -6.0, z: 2.1, col: 0xf2a7b8, stage: 'vol14', label: '前集 14 卷〈夢中折花〉' },
      { x: -6.0, z: 5.0, col: 0xffd166, stage: 'vol15', label: '前集 15 卷〈兩處同夢〉' },
      // 右翼：前集 16–20 與 續集 1–10
      { x: 6.0, z: -6.6, col: 0x4dd0e1, stage: 'vol16', label: '前集 16 卷〈金眼紅鰭〉' },
      { x: 6.0, z: -3.7, col: 0xffa759, stage: 'vol17', label: '前集 17 卷〈鏡崖胡船〉' },
      { x: 6.0, z: -0.8, col: 0xe2b857, stage: 'vol18', label: '前集 18 卷〈金鞋與海潮〉' },
      { x: 6.0, z: 2.1, col: 0x9fc4de, stage: 'vol19', label: '前集 19 卷〈葬骨還海〉' },
      { x: 6.0, z: 5.0, col: 0xf4e3b2, stage: 'vol20', label: '前集 20 卷〈歸千卷〉終章' },
      { x: 9.8, z: -6.6, col: 0xf29f6d, stage: 'seq1', label: '續集 1 卷〈籠上牢丸〉' },
      { x: 9.8, z: -3.7, col: 0xf59bb5, stage: 'seq2', label: '續集 2 卷〈櫻桃饎與胡餅〉' },
      { x: 9.8, z: -0.8, col: 0x67d4b3, stage: 'seq3', label: '續集 3 卷〈荷葉碧筩酒〉' },
      { x: 9.8, z: 2.1, col: 0x8eaac4, stage: 'seq4', label: '續集 4 卷〈龍膏酒暖寒〉' },
      { x: 9.8, z: 5.0, col: 0xf2b56b, stage: 'seq5', label: '續集 5 卷〈波斯三勒漿〉' },
      { x: 13.6, z: -6.6, col: 0xb9b0f2, stage: 'seq6', label: '續集 6 卷〈假仙夜飛〉' },
      { x: 13.6, z: -3.7, col: 0xe58787, stage: 'seq7', label: '續集 7 卷〈石佛流血淚〉' },
      { x: 13.6, z: -0.8, col: 0xd9806c, stage: 'seq8', label: '續集 8 卷〈自動鬼棋盤〉' },
      { x: 13.6, z: 2.1, col: 0x82e0aa, stage: 'seq9', label: '續集 9 卷〈鬼火引路樹〉' },
      { x: 13.6, z: 5.0, col: 0x5dade2, stage: 'seq10', label: '續集 10 卷〈不死千年龜〉' },
    ];
    portals.forEach((p) => {
      const stone = this.addModelProp('tablet', p.x, 0, p.z, { targetHeight: 2.1, tintColor: 0xa6a098, colliderRadius: 0.62 });
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32),
        new THREE.MeshStandardMaterial({ color: p.col, emissive: p.col, emissiveIntensity: 0.7, roughness: 0.2 })
      );
      orb.position.set(p.x, 2.6, p.z);
      this.stageRoot.add(orb);
      this.dynamicUpdaters.push((t) => {
        orb.rotation.y = t * 1.4;
        orb.position.y = 2.6 + Math.sin(t * 2 + p.x) * 0.14;
      });
      this.addInteractable(stone, `按 E 進入 ${p.label}`, 2.7, () => this.loadStage(p.stage), () => true, true);
    });

    this.stageResetPos.set(0, 0.2, 7.5);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.32;
    this.showSubtitle('小酉山石穴', '走近發光奇石按 E 進入關卡，或按 Tab 翻閱三十卷木架、按 P 開啟模型替換工坊。', 5500);
  }

  // =========================================================
  // 關卡 1：序卷・第 1 卷〈破爐夜〉
  // =========================================================
  private loadVol1(): void {
    this.clearStage();
    this.currentStage = 'vol1';
    this.sound.setStageMusic('vol1');
    this.stageTitle = '序卷・第 1 卷〈破爐夜〉';
    this.stageSubtitle = '子時風雪・見實則擊，見妄則收';
    this.bugColor = '#9ad1f5';
    this.catTime = 0.85;

    this.scene.background = new THREE.Color(0x0d131c);
    this.scene.fog = new THREE.FogExp2(0x0d131c, 0.028);

    const moon = new THREE.DirectionalLight(0x8cb8db, 0.8);
    moon.position.set(-12, 20, -10);
    moon.castShadow = true;
    this.stageRoot.add(moon);

    const fireLight = new THREE.PointLight(0xff8138, 3.2, 28, 1.5);
    fireLight.position.set(0, 2.2, -1.6);
    this.stageRoot.add(fireLight);

    this.stageBounds = { minX: -16.8, maxX: 16.8, minZ: -16.8, maxZ: 16.8 };
    this.miniMapRadius = 18.5;

    const stoneTex = makeInkTexture('', '#303844', '#182029', 'stone', this.maxAnisotropy);
    stoneTex.repeat.set(5, 5);
    this.addBox(36, 1, 36, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');
    this.addOutdoorHorizon(0x161c26, 0x263140, 20, 22);

    this.addModelProp('tree', -11, 0, -10, { targetHeight: 5.4, tintColor: 0x9ab8d4, colliderRadius: 1.5 });
    this.addLantern(4.5, 0, -3.0, 0xffaa44, 1.8, 14);

    // 駐世爐（複合造型＋實體碰撞）
    const furnace = new THREE.Group();
    furnace.position.set(0, 0, -2.5);
    const bronze = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.48, metalness: 0.72 });
    const ember = new THREE.MeshStandardMaterial({ color: 0xff7b29, emissive: 0xff4500, emissiveIntensity: 1.2, roughness: 0.4 });
    const legs = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.8, 8), bronze);
      leg.position.set(Math.cos(a) * 0.85, 0.4, Math.sin(a) * 0.85);
      leg.castShadow = true;
      return leg;
    });
    legs.forEach((l) => furnace.add(l));
    const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.0, 1.25, 16), bronze);
    cauldron.position.y = 1.25;
    cauldron.castShadow = true;
    furnace.add(cauldron);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.14, 10, 24), bronze);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.85;
    furnace.add(rim);
    const fireCore = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.15, 8), ember);
    fireCore.position.y = 2.0;
    furnace.add(fireCore);
    this.stageRoot.add(furnace);
    this.addCylinderCollider(0, 0, 2.3, -2.5, 1.38);
    this.addContactShadow(0, 0, -2.5, 1.9);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.48, 48),
      new THREE.MeshBasicMaterial({ color: 0xffaa44, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.03, 0);
    this.stageRoot.add(ring);

    const wei = this.addNpcFigure(-2.4, 0, -1.0, 'warrior', 0x4b5563, { rotationY: 0.45 });
    this.addNpcStoryDialogue(wei, '按 E 與韋自東對話', '韋自東', [
      '「我守這座爐子守到忘了是第幾年。外頭的山妖好對付，難的是天快亮時，霧裡會走出你最想再見一面的人。」',
      '「記住火光照在地上的樣子——真物都有影子；若看見誰笑著喊你放下武器，卻連半寸影子也沒有，千萬別出飛丸。」',
    ]);

    // 飄雪
    const snowGeo = new THREE.BufferGeometry();
    const pts: number[] = [];
    for (let i = 0; i < 420; i++) {
      pts.push((Math.random() - 0.5) * 32, Math.random() * 14, (Math.random() - 0.5) * 32);
    }
    snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xdbeeff, size: 0.14 }));
    this.stageRoot.add(snow);
    this.dynamicUpdaters.push((t, dt) => {
      snow.rotation.y += dt * 0.08;
      fireCore.scale.y = 0.92 + Math.sin(t * 9) * 0.14;
      fireLight.intensity = 3.0 + Math.sin(t * 11) * 0.35;
    });

    let remainingReal = 4;
    let phase2Spawned = false;
    let phantomGroup: THREE.Group | null = null;
    this.vol1Remaining = 4;
    this.vol1Total = 4;

    const spawnPhase2 = () => {
      phase2Spawned = true;
      this.vol1Remaining = 0;
      this.catTime = 0.14;
      this.stageSubtitle = '五更破曉・無影幻象，請長按 R 收手';
      phantomGroup = this.addNpcFigure(0, 0, -10.5, 'warrior', 0x8eaac4, {
        noCollider: true,
        onLoaded: (m) => {
          m.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = false;
              (c as THREE.Mesh).material = new THREE.MeshBasicMaterial({
                color: 0x9ec8e8,
                transparent: true,
                opacity: 0.68,
              });
            }
          });
        },
      });
      phantomGroup.userData.isTarget = true;
      phantomGroup.userData.isReal = false;
      phantomGroup.userData.onHit = () => {
        if (phantomGroup) {
          this.spawnBurst(this.getTargetCenter(phantomGroup, _targetCenter), 0xb6d6f2, 10, 3.8);
          phantomGroup.position.z = -9.0;
        }
        this.showSubtitle('大師兄', '「見妄則收！那人腳下沒有影子，出丸反而震碎心神！請長按【R】收手！」', 4500);
        this.holdRProgress = 0;
        this.emitHud(true);
      };

      this.awaitingLetGo = true;
      this.holdRTitle = '勿出飛丸——長按【R】收手放下';
      this.holdRProgress = 0;
      this.showSubtitle('亡兄幻影（五更濃霧）', '「天亮收工了，放下武器陪我喝碗酒！」——看清腳下無影，長按 R 收手。', 7000);

      this.dynamicUpdaters.push((_t, dt) => {
        if (!this.awaitingLetGo || !phantomGroup) return;
        if (phantomGroup.position.z < -3.6) {
          phantomGroup.position.z += dt * 0.6;
        }
        if (this.holdRProgress >= 1.0) {
          this.awaitingLetGo = false;
          this.stageRoot.remove(phantomGroup);
          phantomGroup = null;
          this.markCleared('vol1');
          this.showSubtitle('大師兄', '「好！見實則擊，見妄則收。如今這五件奇引已散落天下，我們且靜下來回味這一夜。」', 4200);
          this.openClearedStoryAfterPause('vol1', 2100);
        }
      });
      this.emitHud(true);
    };

    // 4 處真實發光冰妖（皆具雪地實體陰影且避開駐世爐正後方視線）
    const demonCoords: Array<{ x: number; y: number; z: number }> = [
      { x: -8.2, y: 2.0, z: -5.6 },
      { x: -3.6, y: 2.35, z: -10.2 },
      { x: 3.9, y: 2.35, z: -10.0 },
      { x: 8.4, y: 2.0, z: -5.2 },
    ];
    demonCoords.forEach((pos, i) => {
      const demonGroup = new THREE.Group();
      demonGroup.position.set(pos.x, pos.y, pos.z);

      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.82, 0),
        new THREE.MeshStandardMaterial({
          color: 0xa6ebff,
          emissive: 0x228ec7,
          emissiveIntensity: 0.95,
          roughness: 0.16,
          metalness: 0.18,
        })
      );
      core.castShadow = true;
      demonGroup.add(core);

      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48, 0),
        new THREE.MeshBasicMaterial({ color: 0xe6faff, transparent: true, opacity: 0.9 })
      );
      demonGroup.add(shard);

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.045, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x7cd8ff, transparent: true, opacity: 0.85 })
      );
      demonGroup.add(halo);

      // 冰妖下方的雪地投影，與五更無影幻象形成鮮明對比
      const shadowDisc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 2.2),
        new THREE.MeshBasicMaterial({
          map: this.contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.56,
        })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.set(pos.x, 0.03, pos.z);
      this.stageRoot.add(shadowDisc);

      demonGroup.userData.isTarget = true;
      demonGroup.userData.isReal = true;
      demonGroup.userData.onHit = () => {
        if (!demonGroup.userData.isTarget) return;
        demonGroup.userData.isTarget = false;
        this.spawnBurst(demonGroup.position, 0x9eeeff, 14, 7.2);
        this.stageRoot.remove(demonGroup);
        this.stageRoot.remove(shadowDisc);
        remainingReal--;
        this.vol1Remaining = remainingReal;
        this.catTime = Math.max(0.22, this.catTime - 0.16);
        this.sound.playChime(3);
        if (remainingReal > 0) {
          this.showSubtitle('韋自東', `擊碎實物山妖！還剩 ${remainingReal} 處冰妖，留意黑貓瞳孔變化。`, 3000);
        } else if (!phase2Spawned) {
          spawnPhase2();
        }
        this.emitHud(true);
      };
      this.stageRoot.add(demonGroup);
      this.dynamicUpdaters.push((t) => {
        if (demonGroup.userData.isTarget) {
          core.rotation.y = t * 1.4 + i;
          core.rotation.x = Math.sin(t * 0.9 + i) * 0.3;
          halo.rotation.x = t * 1.8 + i;
          halo.rotation.y = t * 1.2;
          demonGroup.position.y = pos.y + Math.sin(t * 2.2 + i) * 0.28;
        }
      });
    });

    this.stageResetPos.set(0, 0.2, 2.6);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.06;
    this.showSubtitle('第 1 卷・破爐夜', '左鍵直接點選發光冰妖，或對準紅框準星按左鍵／J 發射火光飛丸（共 4 處）。', 6000);
  }

  // 共用輔助：目標浮動金色/青色菱形標記
  private addObjectiveBeacon(
    x: number,
    y: number,
    z: number,
    color: number,
    isVisible: () => boolean,
    size = 0.24
  ): THREE.Mesh {
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(size),
      new THREE.MeshBasicMaterial({ color })
    );
    beacon.position.set(x, y, z);
    this.stageRoot.add(beacon);
    this.dynamicUpdaters.push((t) => {
      beacon.visible = isVisible();
      if (beacon.visible) {
        beacon.rotation.y = t * 2.1;
        beacon.position.y = y + Math.sin(t * 2.8 + x) * 0.16;
      }
    });
    return beacon;
  }

  // 共用輔助：通關後浮現的返回小酉石穴金色傳送門
  private addStageReturnPortal(
    x: number,
    y: number,
    z: number,
    isReady: () => boolean
  ): THREE.Group {
    const exitGroup = new THREE.Group();
    exitGroup.position.set(x, y, z);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42),
      new THREE.MeshStandardMaterial({
        color: 0xf4d58d,
        emissive: 0xe6ad3a,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      })
    );
    orb.position.y = 1.35;
    exitGroup.add(orb);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.18, 32),
      new THREE.MeshStandardMaterial({
        color: 0xffdf7e,
        emissive: 0xffb347,
        emissiveIntensity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    exitGroup.add(ring);
    exitGroup.visible = false;
    this.stageRoot.add(exitGroup);
    this.dynamicUpdaters.push((t) => {
      exitGroup.visible = isReady();
      if (exitGroup.visible) {
        orb.rotation.y = t * 1.6;
        orb.position.y = 1.35 + Math.sin(t * 2.5) * 0.14;
      }
    });
    this.addInteractable(
      exitGroup,
      '按 E 離開此卷，返回小酉石穴',
      3.4,
      () => this.loadStage('hub'),
      isReady,
      true
    );
    return exitGroup;
  }

  // =========================================================
  // 前集 第 2 卷〈飛丸僧〉：長安宵禁坊牆・荒寺斗拱飛丸
  // =========================================================
  private loadVol2(): void {
    this.clearStage();
    this.currentStage = 'vol2';
    this.sound.setStageMusic('vol2');
    this.stageTitle = '前集 第 2 卷〈飛丸僧〉';
    this.stageSubtitle = '長安宵禁坊牆・護門草 0/2｜飛丸標的 0/3';
    this.bugColor = '#a8b8ff';
    this.catTime = 0.75;

    this.scene.background = new THREE.Color(0x141928);
    this.scene.fog = new THREE.FogExp2(0x141928, 0.017);

    const moon = new THREE.DirectionalLight(0xc8d9ff, 1.35);
    moon.position.set(12, 24, 14);
    moon.castShadow = true;
    this.stageRoot.add(moon);
    this.stageRoot.add(new THREE.AmbientLight(0x465278, 0.78));
    this.stageBounds = { minX: -16.5, maxX: 16.5, minZ: -16.5, maxZ: 14.5 };

    const groundTex = makeInkTexture('青石坊道', '#32384a', '#1e2330', 'tiles', this.maxAnisotropy);
    groundTex.repeat.set(6, 6);
    this.addBox(36, 0.8, 34, 0, -0.4, -1, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 }), true, 'floor');
    this.addOutdoorHorizon(0x191f30, 0x262e42, 30, 22);

    // 宵禁坊牆兩翼（中央留通道由護門草看守）
    const wallTex = makeInkTexture('長安坊牆', '#5c5852', '#34302d', 'stone', this.maxAnisotropy);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.88 });
    this.addBox(12, 3.6, 1.2, -9.2, 1.8, 1.5, wallMat, true, 'wall');
    this.addBox(12, 3.6, 1.2, 9.2, 1.8, 1.5, wallMat, true, 'wall');
    // 坊門楣
    this.addBox(7.2, 0.55, 1.6, 0, 4.1, 1.5, new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.8 }), false, 'wall');
    this.addBox(0.55, 4.2, 0.55, -3.2, 2.1, 1.5, new THREE.MeshStandardMaterial({ color: 0x452f24, roughness: 0.85 }), true, 'wall');
    this.addBox(0.55, 4.2, 0.55, 3.2, 2.1, 1.5, new THREE.MeshStandardMaterial({ color: 0x452f24, roughness: 0.85 }), true, 'wall');

    // 荒寺大殿與左右石燈
    const vol2TempleCol: BoxCollider = { cx: 0, cz: -10.5, hw: 4.5, hd: 2.8, minY: 0, maxY: 6.0, active: true, kind: 'building' };
    this.colliders.push(vol2TempleCol);
    this.addModelProp('temple', 0, 0, -10.5, {
      targetHeight: 6.4,
      noCollider: true,
      onLoaded: (m) => this.fitBoxColliderToModelFootprint(m, vol2TempleCol, 0, 0, -10.5, 0, 2.1),
    });
    this.addLantern(-3.8, 0, -3.8, 0xffaa4f, 1.9, 15);
    this.addLantern(3.8, 0, -3.8, 0xffaa4f, 1.9, 15);
    this.addLantern(-3.6, 0, 3.4, 0x8bb6ff, 1.4, 12);
    this.addLantern(3.6, 0, 3.4, 0x8bb6ff, 1.4, 12);

    // 進度追蹤
    let soothedCount = 0;
    let hitCount = 0;
    let vol2Cleared = false;
    const syncSubtitle = () => {
      if (vol2Cleared) {
        this.stageSubtitle = '荒寺風停・可由金色光門返回小酉石穴';
      } else if (hitCount < 3) {
        this.stageSubtitle = `長安宵禁坊牆・護門草 ${soothedCount}/2｜飛丸標的 ${hitCount}/3`;
      } else {
        this.stageSubtitle = '三枚標的皆落！快與荒寺前的小飛對話收卷';
      }
      this.emitHud(true);
    };

    // 2 叢護門草（未安撫時阻路，按 Q 吹笛安撫後伏低讓路）
    const grassCoords = [
      { x: -1.4, z: 1.5 },
      { x: 1.4, z: 1.5 },
    ];
    grassCoords.forEach((gc, idx) => {
      const grass = new THREE.Group();
      grass.position.set(gc.x, 0, gc.z);
      const mat = new THREE.MeshStandardMaterial({ color: 0x76b04d, emissive: 0x1d340d, roughness: 0.65 });
      [-0.25, 0, 0.25].forEach((ox, bi) => {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.35 + (bi === 1 ? 0.35 : 0), 7), mat);
        blade.position.set(ox, 0.72, 0);
        blade.rotation.z = -ox * 0.65;
        grass.add(blade);
      });
      this.stageRoot.add(grass);
      const col = this.addCylinderCollider(gc.x, 0, 1.8, gc.z, 0.78, 'prop');
      let calmed = false;
      this.addObjectiveBeacon(gc.x, 2.2, gc.z, 0x9ef0a2, () => !calmed, 0.19);
      this.dynamicUpdaters.push((t) => {
        if (!calmed) {
          grass.rotation.z = Math.sin(t * 3.1 + idx) * 0.12;
          if (this.playerPos.distanceTo(grass.position) < 1.7) {
            this.showSubtitle('護門草', '「誰人宵禁夜行！」——先按【Q】吹笛安撫，或從側面緩步。', 2600);
            this.playerPos.z += 0.55;
            resolvePlayerCollisions(this.playerPos, this.playerVel, this.currentScale, this.colliders, this.cylinderColliders, this.stageResetPos, this.stageBounds);
          }
        } else {
          grass.scale.y = THREE.MathUtils.lerp(grass.scale.y, 0.28, 0.08);
        }
      });
      this.addInteractable(
        grass,
        `按 Q 吹笛安撫護門草（${idx + 1}/2）`,
        3.0,
        () => {
          if (calmed) return;
          calmed = true;
          col.active = false;
          soothedCount++;
          this.spawnBurst(new THREE.Vector3(gc.x, 0.9, gc.z), 0xa8f5a2, 14, 3.8);
          this.sound.playChime(3 + idx);
          this.exciteParrot('action', `安撫好一叢護門草囉！（${soothedCount}/2）`);
          this.showSubtitle('護門草', '聽見笛音，草葉柔順地低垂讓開了荒寺大門。', 2600);
          syncSubtitle();
        },
        () => !calmed
      );
    });

    // 3 枚百尺斗拱飛丸標的（支援滑鼠左鍵直接點擊、準星 J 射擊）
    const targetCoords = [
      { x: -5.4, y: 3.4, z: -5.2, label: '西翼飛簷鈴' },
      { x: 0.0, y: 4.5, z: -6.4, label: '正脊斗拱鈴' },
      { x: 5.4, y: 3.4, z: -5.2, label: '東翼飛簷鈴' },
    ];
    this.vol1Total = 3;
    this.vol1Remaining = 3;
    targetCoords.forEach((tc, idx) => {
      const grp = new THREE.Group();
      grp.position.set(tc.x, tc.y, tc.z);
      const bell = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68),
        new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xff9f1c, emissiveIntensity: 0.95, metalness: 0.55, roughness: 0.25 })
      );
      grp.add(bell);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.06, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.85 })
      );
      grp.add(halo);
      grp.userData.isTarget = true;
      grp.userData.isReal = true;
      let knocked = false;
      grp.userData.onHit = () => {
        if (knocked) return;
        knocked = true;
        grp.userData.isTarget = false;
        grp.visible = false;
        hitCount++;
        this.vol1Remaining = Math.max(0, 3 - hitCount);
        this.spawnBurst(new THREE.Vector3(tc.x, tc.y, tc.z), 0xffd166, 22, 5.2);
        this.sound.playChime(2 + idx);
        this.exciteParrot('celebrate', hitCount < 3 ? `打中「${tc.label}」囉！（${hitCount}/3）` : '三枚標的都落啦！快去找小飛！');
        this.showSubtitle('小飛', hitCount < 3 ? `好眼力！「${tc.label}」應聲而落（${hitCount}/3）。` : '三枚斗拱鈴皆已擊落！到荒寺階前與我一談吧。', 3400);
        syncSubtitle();
      };
      this.stageRoot.add(grp);
      this.dynamicUpdaters.push((t) => {
        if (!knocked) {
          bell.rotation.y = t * 1.9 + idx;
          halo.rotation.x = t * 1.5 + idx;
          halo.rotation.y = t * 1.2;
          grp.position.y = tc.y + Math.sin(t * 2.4 + idx) * 0.22;
        }
      });
    });

    // 小飛 NPC
    const xiaofei = this.addNpcFigure(0, 0, -2.5, 'warrior', 0x5d72a8, { rotationY: 0 });
    this.addObjectiveBeacon(0, 2.7, -2.5, 0xffd166, () => hitCount >= 3 && !vol2Cleared, 0.26);
    this.addInteractable(
      xiaofei,
      '按 E 與小飛收起飛丸歸卷',
      3.0,
      () => {
        if (vol2Cleared) return;
        vol2Cleared = true;
        this.markCleared('vol2');
        this.showSubtitle('小飛', '「原來被人穩穩接住，比飛得越高越好玩。我這就收好鐵丸，陪你走下去。」', 4600);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol2', 2100);
      },
      () => hitCount >= 3 && !vol2Cleared
    );
    this.addInteractable(
      xiaofei,
      '按 E 聽小飛說規矩',
      2.6,
      () => {
        this.showSubtitle('小飛', `荒寺高處掛著三枚發光斗拱鈴（目前擊落 ${hitCount}/3），用左鍵或 J 飛丸打下來吧。`, 3600);
      },
      () => hitCount < 3
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => vol2Cleared);

    this.stageResetPos.set(0, 0.2, 8.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.22;
    this.showSubtitle('前集 第 2 卷・飛丸僧', '先按【Q】安撫坊門護門草，再用滑鼠左鍵／J 擊落高處 3 枚發光斗拱標的！', 6000);
  }

  // =========================================================
  // 前集 第 3 卷〈行詩圖〉：長安東市針肆・拓取白居易行詩並釋懷
  // =========================================================
  private loadVol3(): void {
    this.clearStage();
    this.currentStage = 'vol3';
    this.sound.setStageMusic('vol3');
    this.stageTitle = '前集 第 3 卷〈行詩圖〉';
    this.stageSubtitle = '長安東市針肆・已拓行詩 0/3';
    this.bugColor = '#f2b880';
    this.catTime = 0.6;
    this.inkInventory = [];
    this.syncInkVisuals();

    this.scene.background = new THREE.Color(0x231a14);
    this.scene.fog = new THREE.FogExp2(0x231a14, 0.018);

    const warm = new THREE.DirectionalLight(0xffcb8a, 1.35);
    warm.position.set(10, 18, 12);
    warm.castShadow = true;
    this.stageRoot.add(warm);
    this.stageRoot.add(new THREE.AmbientLight(0x7d6552, 0.72));
    this.stageBounds = { minX: -12.5, maxX: 12.5, minZ: -12.5, maxZ: 12.0 };

    const floorTex = makeInkTexture('針肆木板', '#4a3525', '#2f2116', 'wood', this.maxAnisotropy);
    floorTex.repeat.set(5, 5);
    this.addBox(28, 0.8, 28, 0, -0.4, 0, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88 }), true, 'floor');
    this.addBox(28, 5.2, 0.6, 0, 2.6, -13.2, new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 }), true, 'wall');
    this.addLantern(-6.2, 0, -6.2, 0xffaa4f, 1.8, 15);
    this.addLantern(6.2, 0, -6.2, 0xffaa4f, 1.8, 15);
    this.addLantern(-5.2, 0, 4.8, 0xffc778, 1.5, 13);
    this.addLantern(5.2, 0, 4.8, 0xffc778, 1.5, 13);

    // 葛清（小葛）
    const xiaoge = this.addNpcFigure(0, 0, -6.4, 'warrior', 0xbfa98a, { rotationY: 0 });
    this.addNpcStoryDialogue(xiaoge, '按 E 與葛清（小葛）對話', '葛清（小葛）', [
      '「我太喜歡白樂天的詩了，一筆一筆拓了三首，如今卻覺得雙肩重得抬不起來……」',
      '「請幫我將左右與北方的三幅詩圖拓走，再放到中央錦繡屏風上，讓它們化蝶透透氣吧。」',
    ]);

    const poems = [
      { name: '〈長恨歌〉', x: -6.5, z: -1.8, col: 0xe6c79c },
      { name: '〈琵琶行〉', x: 6.5, z: -1.8, col: 0xd4e2c2 },
      { name: '〈賦得古原草〉', x: 0.0, z: -9.8, col: 0xcfe2ee },
    ];
    let takenCount = 0;
    let released = false;
    const syncSubtitle = () => {
      if (released) {
        this.stageSubtitle = '詩墨化蝶・可由金色光門返回小酉石穴';
      } else if (takenCount < 3) {
        this.stageSubtitle = `長安東市針肆・已拓行詩 ${takenCount}/3`;
      } else {
        this.stageSubtitle = '三幅詩圖已滿！至中央錦繡屏風按 G 或 E 釋懷化蝶';
      }
      this.emitHud(true);
    };

    poems.forEach((p, idx) => {
      const taken = { v: false };
      const tex = makeInkTexture(p.name, '#efe2c6', '#2b1e16', 'waves', this.maxAnisotropy);
      const panel = this.addBox(2.8, 3.6, 0.25, p.x, 1.9, p.z, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }), true, 'obstacle');
      this.addObjectiveBeacon(p.x, 4.15, p.z, p.col, () => !taken.v, 0.26);
      this.addInteractable(
        panel,
        `按 E 拓取行詩 ${p.name}`,
        3.2,
        () => {
          if (taken.v || released) return;
          if (!this.inkInventory.includes(p.name) && this.inkInventory.length < 3) {
            this.inkInventory.push(p.name);
            this.syncInkVisuals();
          }
          taken.v = true;
          takenCount++;
          panel.material = new THREE.MeshStandardMaterial({ color: 0xf4ecda, roughness: 0.9 });
          this.spawnBurst(new THREE.Vector3(p.x, 2.2, p.z), p.col, 16, 3.8);
          this.sound.playChime(idx + 1);
          this.exciteParrot('action', takenCount < 3 ? `拓下 ${p.name} 囉！（${takenCount}/3）` : '滿三幅囉！快去中央屏風放蝴蝶！');
          this.showSubtitle('阿白', takenCount < 3 ? `拓下 ${p.name}（${takenCount}/3），手臂微微變沉了。` : '三幅行詩拓齊！肩頭沉甸甸的，快到中央金色屏風按【G】或【E】釋懷吧。', 3600);
          syncSubtitle();
        },
        () => !taken.v && !released
      );
    });

    // 中央錦繡屏風釋懷圓環
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.85, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0.2);
    this.stageRoot.add(ring);
    this.addObjectiveBeacon(0, 1.5, 0.2, 0xffd166, () => takenCount >= 3 && !released, 0.32);

    const doRelease = () => {
      if (released) return;
      if (takenCount < 3) {
        this.showSubtitle('小葛', `目前只拓下 ${takenCount}/3 幅行詩，先把三座詩屏都拓過來吧。`, 2800);
        return;
      }
      released = true;
      this.inkInventory = [];
      this.syncInkVisuals();
      this.spawnBurst(new THREE.Vector3(0, 1.4, 0.2), 0xffd166, 32, 5.4);
      this.spawnBurst(new THREE.Vector3(0, 2.0, -6.4), 0xa8f5d8, 22, 4.4);
      this.markCleared('vol3');
      this.showSubtitle('葛清（小葛）', '「墨字化蝶飛開，肩頭好輕……謝謝你教我：好詩留白，人才能往前走。」', 4800);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol3', 2200);
    };

    this.addInteractable(ring, '按 G 或 E 釋放三幅行詩・化蝶歸卷', 3.4, doRelease, () => takenCount >= 3 && !released);
    this.stageFlags.onProject = () => {
      if (this.playerPos.distanceTo(ring.position) < 4.2) doRelease();
    };

    this.addStageReturnPortal(0, 0.02, 5.8, () => released);

    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.28;
    this.showSubtitle('前集 第 3 卷・行詩圖', '拓取東市針肆裡 3 幅白居易行詩圖，再回中央金圈按【G】或【E】釋懷化蝶。', 6000);
  }

  // =========================================================
  // 前集 第 5 卷〈地獄變〉：趙景公寺古塔・無色水墨壁畫與龍腦針墨
  // =========================================================
  private loadVol5(): void {
    this.clearStage();
    this.currentStage = 'vol5';
    this.sound.setStageMusic('vol5');
    this.stageTitle = '前集 第 5 卷〈地獄變〉';
    this.stageSubtitle = '趙景公寺古塔・照破墨煞 0/2 → 貼壁化墨取針墨';
    this.bugColor = '#e06d5e';
    this.catTime = 0.8;

    this.scene.background = new THREE.Color(0x141216);
    this.scene.fog = new THREE.FogExp2(0x141216, 0.02);

    const light = new THREE.DirectionalLight(0xeae6df, 1.3);
    light.position.set(10, 22, 10);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x524c57, 0.72));
    this.stageBounds = { minX: -14.5, maxX: 17.0, minZ: -17.0, maxZ: 12.5 };

    // 西側主平台（素墨地磚）
    const monoTex = makeInkTexture('素墨石台', '#d6d1c8', '#333036', 'tiles', this.maxAnisotropy);
    monoTex.repeat.set(4, 4);
    this.addBox(16, 1.0, 16, -2.0, -0.5, 0.5, new THREE.MeshStandardMaterial({ map: monoTex, roughness: 0.92 }), true, 'floor');
    // 東側古塔祭壇平台（與西側之間為無色斷崖，需靠北牆按 T 化墨橫渡）
    this.addBox(10, 1.4, 10, 12.0, -0.2, -9.5, new THREE.MeshStandardMaterial({ color: 0xdfd8cc, roughness: 0.85 }), true, 'floor');
    this.addBox(12, 0.6, 4.0, 5.0, -0.3, -12.6, new THREE.MeshStandardMaterial({ color: 0xc2bbb0, roughness: 0.9 }), true, 'bridge');

    // 古塔模型
    const vol5TempleCol: BoxCollider = { cx: 12.2, cz: -10.8, hw: 3.2, hd: 2.0, minY: 0.5, maxY: 6.0, active: true, kind: 'building' };
    this.colliders.push(vol5TempleCol);
    this.addModelProp('temple', 12.2, 0.5, -10.8, {
      targetHeight: 6.2,
      noCollider: true,
      onLoaded: (m) => this.fitBoxColliderToModelFootprint(m, vol5TempleCol, 0.5, 12.2, -10.8, 0, 2.0),
    });
    this.addLantern(-6.2, 0, -4.5, 0xe06050, 1.8, 14);
    this.addLantern(2.2, 0, -4.5, 0xe06050, 1.8, 14);

    // 北方 2D 無色壁畫通道（按 T 化墨橫渡至東側古塔）
    const muralTex = makeInkTexture('地獄變墨壁', '#ebe6dc', '#18161a', 'waves', this.maxAnisotropy);
    this.addBox(14.5, 3.8, 0.45, 5.0, 1.9, -14.2, new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.72 }), true, 'wall');
    this.inkWalls.push({ axis: 'x', min: -1.6, max: 11.8, fixedCoord: -13.75, yMin: 0.2, yMax: 3.4 });

    // 緩慢旋轉的無色水墨風暴裝飾環（不傷人，純營造吳道子畫境張力）
    const storm = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.08, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x7c7880, transparent: true, opacity: 0.55 })
    );
    storm.rotation.x = Math.PI / 2;
    storm.position.set(2.0, 2.2, -5.0);
    this.stageRoot.add(storm);
    this.dynamicUpdaters.push((t) => {
      storm.rotation.z = t * 0.65;
      storm.position.y = 2.1 + Math.sin(t * 1.4) * 0.35;
    });

    let dispelled = 0;
    let vol5Cleared = false;
    const syncSubtitle = () => {
      if (vol5Cleared) {
        this.stageSubtitle = '針墨歸手・朱砂回暖，可由金色光門返回小酉石穴';
      } else if (dispelled < 2) {
        this.stageSubtitle = `趙景公寺古塔・照破墨煞 ${dispelled}/2 → 貼北壁按 T 渡往東塔`;
      } else {
        this.stageSubtitle = '虛妄已破！沿北牆按 T 化墨（或過北石徑）至東塔取【龍腦針墨】';
      }
      this.emitHud(true);
    };

    // 2 處紫色虛妄墨煞
    const mirages = [
      { x: -5.2, z: -2.0, label: '西壁墨煞' },
      { x: 1.5, z: -2.0, label: '東壁墨煞' },
    ];
    mirages.forEach((m, idx) => {
      const box = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95),
        new THREE.MeshStandardMaterial({ color: 0x8b6ca8, emissive: 0x523470, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 })
      );
      box.position.set(m.x, 1.35, m.z);
      this.stageRoot.add(box);
      this.mirages.push({ mesh: box, isFake: true });
      const done = { v: false };
      this.addObjectiveBeacon(m.x, 2.8, m.z, 0xc39bff, () => !done.v, 0.24);
      this.dynamicUpdaters.push((t) => {
        if (!done.v) {
          box.rotation.y = t * 1.4 + idx;
          box.position.y = 1.35 + Math.sin(t * 2.2 + idx) * 0.22;
        }
      });
      this.addInteractable(
        box,
        `按 Q 舉鏡崖照破「${m.label}」`,
        3.2,
        () => {
          if (done.v) return;
          done.v = true;
          box.visible = false;
          dispelled++;
          this.spawnBurst(new THREE.Vector3(m.x, 1.4, m.z), 0xc39bff, 20, 4.4);
          this.sound.playChime(3 + idx);
          this.exciteParrot('action', `照破一處虛妄囉！（${dispelled}/2）`);
          this.showSubtitle('鏡崖', dispelled < 2 ? '「只是素壁上的墨影罷了！」還有 1 處墨煞。' : '兩處墨煞盡散！前往北面墨壁按【T】化墨橫越至古塔祭壇吧。', 3400);
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 東側祭壇：【龍腦針墨】
    const altarGroup = new THREE.Group();
    altarGroup.position.set(11.8, 0.5, -7.2);
    const inkstone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.8, 0.45, 16),
      new THREE.MeshStandardMaterial({ color: 0x262124, metalness: 0.4, roughness: 0.4 })
    );
    inkstone.position.y = 0.65;
    altarGroup.add(inkstone);
    const needle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42),
      new THREE.MeshStandardMaterial({ color: 0xff6b57, emissive: 0xd93a2b, emissiveIntensity: 1.0 })
    );
    needle.position.y = 1.45;
    altarGroup.add(needle);
    this.stageRoot.add(altarGroup);
    this.addObjectiveBeacon(11.8, 3.0, -7.2, 0xff806c, () => !vol5Cleared, 0.28);
    this.dynamicUpdaters.push((t) => {
      needle.rotation.y = t * 1.8;
      needle.position.y = 1.45 + Math.sin(t * 2.5) * 0.14;
    });
    this.addInteractable(
      altarGroup,
      '按 E 收回【龍腦針墨】歸卷',
      3.4,
      () => {
        if (vol5Cleared) return;
        vol5Cleared = true;
        this.scene.background = new THREE.Color(0x2a201d);
        this.spawnBurst(new THREE.Vector3(11.8, 1.9, -7.2), 0xff8a65, 32, 5.2);
        this.markCleared('vol5');
        this.showSubtitle('古塔回暖', '收回【龍腦針墨】！素墨壁畫泛起淡淡朱砂晨光。', 4600);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol5', 2200);
      },
      () => !vol5Cleared
    );

    this.addStageReturnPortal(11.8, 0.52, -5.0, () => vol5Cleared);

    this.stageResetPos.set(-2.0, 0.2, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.28;
    this.showSubtitle('前集 第 5 卷・地獄變', '先按【Q】照破 2 處紫色墨煞，再到北面墨壁按【T】化墨渡往東側古塔取【龍腦針墨】。', 6000);
  }

  // =========================================================
  // 前集 第 6 卷〈布施木僧〉：沁州工巧坊・縮小鑽入齒輪庫取銅錢
  // =========================================================
  private loadVol6(): void {
    this.clearStage();
    this.currentStage = 'vol6';
    this.sound.setStageMusic('vol6');
    this.stageTitle = '前集 第 6 卷〈布施木僧〉';
    this.stageSubtitle = '沁州工巧坊・取出卡死銅錢 0/3';
    this.bugColor = '#d9b26f';
    this.catTime = 0.55;

    this.scene.background = new THREE.Color(0x261d15);
    this.scene.fog = new THREE.FogExp2(0x261d15, 0.017);

    const light = new THREE.DirectionalLight(0xffd094, 1.35);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x7c654d, 0.75));
    this.stageBounds = { minX: -14.0, maxX: 14.0, minZ: -14.0, maxZ: 12.0 };

    const woodTex = makeInkTexture('工巧坊木地', '#5c412a', '#382719', 'wood', this.maxAnisotropy);
    woodTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 30, 0, -0.4, 0, new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.88 }), true, 'floor');
    this.addLantern(-7.0, 0, -4.5, 0xffb357, 1.9, 15);
    this.addLantern(7.0, 0, -4.5, 0xffb357, 1.9, 15);

    // 巨型布施木僧腹腔（開放式齒輪庫方便第三人稱視角清楚看見內部銅輪與銅錢）
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e2d, roughness: 0.72 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xc99c4a, metalness: 0.72, roughness: 0.3 });
    // 背壁、左右側壁、頂蓋
    this.addBox(12.0, 4.6, 0.7, 0, 2.3, -9.8, woodMat, true, 'wall');
    this.addBox(0.7, 4.6, 8.6, -5.8, 2.3, -5.8, woodMat, true, 'wall');
    this.addBox(0.7, 4.6, 8.6, 5.8, 2.3, -5.8, woodMat, true, 'wall');
    // 木僧頂部金色佛首與光環裝飾（視覺焦點）
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.4, 16, 16), woodMat);
    head.position.set(0, 5.8, -8.8);
    this.stageRoot.add(head);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 10, 32),
      bronzeMat
    );
    halo.position.set(0, 5.8, -9.5);
    this.stageRoot.add(halo);

    // 腹腔入口縮小提示環
    const hatch = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0x6fd4b5, side: THREE.DoubleSide })
    );
    hatch.rotation.x = -Math.PI / 2;
    hatch.position.set(0, 0.05, -1.2);
    this.stageRoot.add(hatch);

    let clearedCoins = 0;
    let vol6Cleared = false;
    const syncSubtitle = () => {
      if (vol6Cleared) {
        this.stageSubtitle = '磬聲復響・可由金色光門返回小酉石穴';
      } else {
        this.stageSubtitle = `沁州工巧坊・取出卡死銅錢 ${clearedCoins}/3`;
      }
      this.emitHud(true);
    };

    this.addInteractable(
      hatch,
      '按 E 縮小鑽入木僧腹腔齒輪庫',
      3.0,
      () => {
        if (!this.isShrunk) {
          this.isShrunk = true;
          this.targetScale = 0.14;
          this.sound.playFluteShrink(true);
        }
        this.playerPos.set(0, 0.25, -3.4);
        this.exciteParrot('action', '啾！我們進到木僧的齒輪肚子裡面啦！');
        this.showSubtitle('小樂', '快看！三枚發光的卡死銅錢就嵌在齒輪旁，按【E】取出來吧！', 3400);
        this.emitHud(true);
      },
      () => !this.isShrunk && !vol6Cleared
    );

    // 3 具轉動黃銅齒輪
    const gearCoords = [
      { x: -3.1, z: -6.2, r: 1.55, sp: 1.2 },
      { x: 0.0, z: -7.5, r: 1.85, sp: -0.95 },
      { x: 3.1, z: -6.2, r: 1.55, sp: 1.35 },
    ];
    gearCoords.forEach((gc) => {
      const gear = new THREE.Mesh(new THREE.TorusGeometry(gc.r, 0.18, 8, 24), bronzeMat);
      gear.rotation.x = Math.PI / 2;
      gear.position.set(gc.x, 0.85, gc.z);
      this.stageRoot.add(gear);
      this.dynamicUpdaters.push((t) => {
        gear.rotation.z = t * (vol6Cleared ? gc.sp * 1.9 : gc.sp * 0.25);
      });
    });

    // 小樂 NPC
    const xiaole = this.addNpcFigure(-4.2, 0, 2.2, 'girl', 0x6fa8a2, { rotationY: 0.5 });
    this.addNpcStoryDialogue(xiaole, '按 E 與小樂對話', '小樂', [
      '「布施木僧原本會點頭敲磬，一定是腹腔裡卡住了銅錢！」',
      '「走到木僧前方的青色圓環按【E】（或直接按【C】縮小），進去幫他取出三枚銅錢吧。」',
    ]);

    // 3 枚卡死銅錢
    const coinCoords = [
      { x: -3.2, z: -6.0, label: '左輪銅錢' },
      { x: 0.0, z: -7.4, label: '中樞銅錢' },
      { x: 3.2, z: -6.0, label: '右輪銅錢' },
    ];
    coinCoords.forEach((cc, idx) => {
      const taken = { v: false };
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.12, 20),
        new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xe69f24, emissiveIntensity: 0.95, metalness: 0.78, roughness: 0.22 })
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set(cc.x, 0.85, cc.z);
      this.stageRoot.add(coin);
      this.addObjectiveBeacon(cc.x, 2.0, cc.z, 0xffd166, () => !taken.v, 0.24);
      this.dynamicUpdaters.push((t) => {
        if (!taken.v) coin.rotation.z = t * 2.2 + idx;
      });
      this.addInteractable(
        coin,
        `按 E 取出「${cc.label}」`,
        2.6,
        () => {
          if (taken.v || vol6Cleared) return;
          taken.v = true;
          coin.visible = false;
          clearedCoins++;
          this.spawnBurst(new THREE.Vector3(cc.x, 0.95, cc.z), 0xffd166, 20, 4.2);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', `取出「${cc.label}」囉！（${clearedCoins}/3）`);
          if (clearedCoins >= 3) {
            vol6Cleared = true;
            this.isShrunk = false;
            this.targetScale = 1.0;
            this.sound.playFluteShrink(false);
            this.markCleared('vol6');
            this.showSubtitle('布施木僧', '「嗡——」齒輪重新輕快轉動，木僧敲出清越溫柔的慈悲磬聲！', 4800);
            this.openClearedStoryAfterPause('vol6', 2200);
          } else {
            this.showSubtitle('小樂', `清掉一枚了（${clearedCoins}/3）！聽得見齒輪順暢許多呢。`, 2800);
          }
          syncSubtitle();
        },
        () => !taken.v
      );
    });

    this.addStageReturnPortal(0, 0.02, 4.6, () => vol6Cleared);

    this.stageResetPos.set(0, 0.2, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.28;
    this.showSubtitle('前集 第 6 卷・布施木僧', '走到木僧前的青光圓環按【E】縮小鑽入腹腔，取出 3 枚卡死銅錢！', 6000);
  }

  // =========================================================
  // 前集 第 7 卷〈捉魚木獺〉：沁州後山寒潭・敲響奇泉浮出三隻木獺
  // =========================================================
  private loadVol7(): void {
    this.clearStage();
    this.currentStage = 'vol7';
    this.sound.setStageMusic('vol7');
    this.stageTitle = '前集 第 7 卷〈捉魚木獺〉';
    this.stageSubtitle = '沁州後山寒潭・奇泉音石 0/3';
    this.bugColor = '#66d9cc';
    this.catTime = 0.55;

    this.scene.background = new THREE.Color(0x13282b);
    this.scene.fog = new THREE.FogExp2(0x13282b, 0.017);

    const sun = new THREE.DirectionalLight(0xc8f5ee, 1.3);
    sun.position.set(14, 24, 12);
    sun.castShadow = true;
    this.stageRoot.add(sun);
    this.stageRoot.add(new THREE.AmbientLight(0x4b7778, 0.78));
    this.stageBounds = { minX: -15.5, maxX: 15.5, minZ: -15.5, maxZ: 14.0 };

    // 碧玉寒潭水面
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 52),
      new THREE.MeshStandardMaterial({ color: 0x226b6e, roughness: 0.24, metalness: 0.25, transparent: true, opacity: 0.85 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.35;
    this.stageRoot.add(water);
    this.addOutdoorHorizon(0x163134, 0x2d4f4f, 28, 20);

    // 環潭青石步道與中央祭台
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7f9491, roughness: 0.86 });
    this.addBox(16, 0.9, 5.0, 0, -0.45, 7.2, stoneMat, true, 'floor');
    this.addBox(4.5, 0.9, 14.0, -7.8, -0.45, -1.0, stoneMat, true, 'floor');
    this.addBox(4.5, 0.9, 14.0, 7.8, -0.45, -1.0, stoneMat, true, 'floor');
    this.addBox(18, 0.9, 4.5, 0, -0.45, -8.2, stoneMat, true, 'floor');
    // 中央踏石與木簪台
    this.addBox(3.4, 0.8, 3.6, 0, -0.4, 3.0, stoneMat, true, 'bridge');
    this.addBox(4.4, 0.95, 4.4, 0, -0.35, -1.5, new THREE.MeshStandardMaterial({ color: 0x99aba6, roughness: 0.78 }), true, 'floor');
    this.addLantern(-6.8, 0, 5.6, 0x7debe0, 1.8, 14);
    this.addLantern(6.8, 0, 5.6, 0x7debe0, 1.8, 14);

    let resonated = 0;
    let vol7Cleared = false;
    this.vol1Total = 3;
    this.vol1Remaining = 3;
    const syncSubtitle = () => {
      if (vol7Cleared) {
        this.stageSubtitle = '三獺還簪・可由金色光門返回小酉石穴';
      } else if (resonated < 3) {
        this.stageSubtitle = `沁州後山寒潭・奇泉音石 ${resonated}/3（三獺浮水）`;
      } else {
        this.stageSubtitle = '三隻木獺全數浮水！至中央石台按 E 拾回【木簪】';
      }
      this.emitHud(true);
    };

    // 3 處奇泉音石 + 3 隻對應浮水木獺
    const springs = [
      { sx: -7.8, sz: -3.5, ox: -3.6, oz: -0.6, label: '西泉音石' },
      { sx: 0.0, sz: -8.2, ox: 0.0, oz: -5.2, label: '北泉音石' },
      { sx: 7.8, sz: -3.5, ox: 3.6, oz: -0.6, label: '東泉音石' },
    ];
    springs.forEach((sp, idx) => {
      const done = { v: false };
      const stoneGroup = new THREE.Group();
      stoneGroup.position.set(sp.sx, 0, sp.sz);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.48, 0.65, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x5ee0d2, emissive: 0x1b8f82, emissiveIntensity: 0.72, roughness: 0.35 })
      );
      pillar.position.y = 1.1;
      stoneGroup.add(pillar);
      this.stageRoot.add(stoneGroup);
      this.addObjectiveBeacon(sp.sx, 2.9, sp.sz, 0x8ef5e9, () => !done.v, 0.24);

      // 對應外部 CC0 水獺造型（朱砂紅河獺 / 石青藍圓獺 / 琥珀金海獺）
      const variant = OTTER_VARIANT_MODELS[idx % OTTER_VARIANT_MODELS.length];
      const otter = new THREE.Group();
      otter.position.set(sp.ox, -0.46, sp.oz);
      const otterModelHolder = new THREE.Group();
      otter.add(otterModelHolder);
      this.modelManager.mountDirectUrl(
        variant.url,
        otterModelHolder,
        () => buildProceduralOtter(variant.colorHex, variant.accentHex),
        {
          targetHeight: variant.targetHeight,
          lacquerColor: variant.colorHex,
          rotationY: variant.rotY,
        }
      );

      // 水波光環（浮出水面時展開，增添清泉靈動感）
      const ripple = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.92, 28),
        new THREE.MeshBasicMaterial({
          color: variant.accentHex,
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
        })
      );
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(sp.ox, -0.32, sp.oz);
      this.stageRoot.add(ripple);
      this.stageRoot.add(otter);

      this.dynamicUpdaters.push((t) => {
        const targetY = done.v ? -0.02 + Math.sin(t * 2.4 + idx) * 0.08 : -0.58;
        otter.position.y = THREE.MathUtils.lerp(otter.position.y, targetY, 0.06);
        const s = done.v ? 1.0 + Math.sin(t * 2.6 + idx) * 0.16 : 0.72;
        ripple.scale.setScalar(s);
        (ripple.material as THREE.MeshBasicMaterial).opacity = done.v
          ? 0.45 + Math.sin(t * 2.6 + idx) * 0.2
          : 0.18;
        if (done.v) otter.rotation.y = Math.sin(t * 1.4 + idx) * 0.18;
      });

      const triggerSpring = () => {
        if (done.v) return;
        done.v = true;
        stoneGroup.userData.isTarget = false;
        (pillar.material as THREE.MeshStandardMaterial).color.setHex(0xffd166);
        (pillar.material as THREE.MeshStandardMaterial).emissive.setHex(0xe69f24);
        resonated++;
        this.vol1Remaining = Math.max(0, 3 - resonated);
        this.spawnBurst(new THREE.Vector3(sp.sx, 1.5, sp.sz), 0x8ef5e9, 18, 4.4);
        this.spawnBurst(new THREE.Vector3(sp.ox, 0.35, sp.oz), variant.colorHex, 22, 4.4);
        this.sound.playChime(idx + 2);
        this.exciteParrot(
          'celebrate',
          resonated < 3
            ? `${variant.colorName}${variant.label}浮起來囉！（${resonated}/3）`
            : '三隻彩獺都浮水啦！快去中央石台拾木簪！'
        );
        this.showSubtitle(
          '寒潭回音',
          resonated < 3
            ? `「${sp.label}」響起清音，${variant.colorName}「${variant.label}」破水而出（${resonated}/3）！`
            : '三隻不同顏色的機關木獺圍成一圈，中央石台升起了【木簪】！',
          3400
        );
        syncSubtitle();
      };

      stoneGroup.userData.isTarget = true;
      stoneGroup.userData.isReal = true;
      stoneGroup.userData.onHit = triggerSpring;
      this.addInteractable(stoneGroup, `按 E（或飛丸）擊響「${sp.label}」`, 3.2, triggerSpring, () => !done.v);
    });

    // 中央木簪祭品
    const pin = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42),
      new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xffb300, emissiveIntensity: 1.0 })
    );
    pin.position.set(0, 1.25, -1.5);
    pin.visible = false;
    this.stageRoot.add(pin);
    this.addObjectiveBeacon(0, 2.35, -1.5, 0xffe082, () => resonated >= 3 && !vol7Cleared, 0.28);
    this.dynamicUpdaters.push((t) => {
      pin.visible = resonated >= 3 && !vol7Cleared;
      if (pin.visible) {
        pin.rotation.y = t * 2.2;
        pin.position.y = 1.25 + Math.sin(t * 2.8) * 0.15;
      }
    });
    this.addInteractable(
      pin,
      '按 E 拾回【木簪】歸卷',
      3.0,
      () => {
        if (vol7Cleared || resonated < 3) return;
        vol7Cleared = true;
        this.spawnBurst(new THREE.Vector3(0, 1.4, -1.5), 0xffe082, 28, 5.0);
        this.markCleared('vol7');
        this.showSubtitle('三隻機關木獺', '歡喜拍打水面交還【木簪】，奇泉叮咚久久不絕。', 4600);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol7', 2100);
      },
      () => resonated >= 3 && !vol7Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.6, () => vol7Cleared);

    this.stageResetPos.set(0, 0.2, 8.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 7 卷・捉魚木獺', '用飛丸（左鍵／J）或靠近按【E】擊響 3 處奇泉音石，喚出三隻木獺交還【木簪】。', 6000);
  }

  // =========================================================
  // 前集 第 8 卷〈涼州木鳶〉：涼州百丈佛塔・修補木鳶乘雲歸鄉
  // =========================================================
  private loadVol8(): void {
    this.clearStage();
    this.currentStage = 'vol8';
    this.sound.setStageMusic('vol8');
    this.stageTitle = '前集 第 8 卷〈涼州木鳶〉';
    this.stageSubtitle = '涼州百丈佛塔・收集零件 0/3';
    this.bugColor = '#8ecdf5';
    this.catTime = 0.5;

    this.scene.background = new THREE.Color(0x1f3652);
    this.scene.fog = new THREE.FogExp2(0x1f3652, 0.013);

    const sun = new THREE.DirectionalLight(0xffe0b2, 1.45);
    sun.position.set(16, 26, 12);
    sun.castShadow = true;
    this.stageRoot.add(sun);
    this.stageRoot.add(new THREE.AmbientLight(0x7d9bbd, 0.8));
    this.stageBounds = { minX: -17.0, maxX: 17.0, minZ: -17.0, maxZ: 14.0 };

    // 雲海平面
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xecf3f8, roughness: 0.96 });
    const cloudSea = new THREE.Mesh(new THREE.CircleGeometry(140, 48), cloudMat);
    cloudSea.rotation.x = -Math.PI / 2;
    cloudSea.position.y = -2.2;
    this.stageRoot.add(cloudSea);

    // 主佛塔雲台與周圍浮台
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdfd3be, roughness: 0.82 });
    this.addBox(12, 1.2, 12, 0, -0.6, 2.0, stoneMat, true, 'floor');
    // 左浮台（竹翼筋）
    this.addBox(5.5, 1.0, 5.5, -10.8, 0.2, 1.5, stoneMat, true, 'floor');
    this.addBox(4.8, 0.5, 2.4, -7.2, -0.1, 1.5, new THREE.MeshStandardMaterial({ color: 0xc2b296 }), true, 'bridge');
    // 右浮台（桑紙帆）
    this.addBox(5.5, 1.0, 5.5, 10.8, 0.2, 1.5, stoneMat, true, 'floor');
    this.addBox(4.8, 0.5, 2.4, 7.2, -0.1, 1.5, new THREE.MeshStandardMaterial({ color: 0xc2b296 }), true, 'bridge');
    // 北浮台（魯般木楔，中間缺口可按 V 喚出風步雲橋）
    this.addBox(6.0, 1.0, 6.0, 0, 0.4, -10.5, stoneMat, true, 'floor');

    // 金色風步雲橋圓環
    const wishRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
    );
    wishRing.rotation.x = -Math.PI / 2;
    wishRing.position.set(0, 0.05, -3.2);
    this.stageRoot.add(wishRing);
    let cloudBridgeBuilt = false;
    this.addObjectiveBeacon(0, 1.2, -3.2, 0xffd166, () => !cloudBridgeBuilt, 0.22);
    const buildCloudBridge = () => {
      if (cloudBridgeBuilt) return;
      cloudBridgeBuilt = true;
      this.addBox(3.0, 0.4, 4.6, 0, 0.15, -5.8, new THREE.MeshStandardMaterial({ color: 0xe6f2ff, emissive: 0x5da9e9, emissiveIntensity: 0.35 }), true, 'bridge');
      this.spawnBurst(new THREE.Vector3(0, 0.4, -5.8), 0xbadfff, 22, 4.4);
      this.sound.playChime(4);
      this.showSubtitle('風步雲橋', '長風聚雲成橋！快去北台拾取【魯般木楔】吧。', 2800);
      this.emitHud(true);
    };
    this.stageFlags.onWish = () => {
      if (this.playerPos.distanceTo(wishRing.position) < 4.5) buildCloudBridge();
    };
    this.addInteractable(wishRing, '按 V（或 E）喚出風步雲橋', 3.4, buildCloudBridge, () => !cloudBridgeBuilt);

    // 中央大型木鳶
    const kite = new THREE.Group();
    kite.position.set(0, 0.75, 1.2);
    const kiteWood = new THREE.MeshStandardMaterial({ color: 0x8f5b34, roughness: 0.65 });
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd9, roughness: 0.85, side: THREE.DoubleSide });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.4, 3.0), kiteWood);
    kite.add(body);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.15), sailMat);
    wingL.position.set(-1.9, 0.08, 0.1);
    wingL.rotation.z = 0.08;
    kite.add(wingL);
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.15), sailMat);
    wingR.position.set(1.9, 0.08, 0.1);
    wingR.rotation.z = -0.08;
    kite.add(wingR);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.8), kiteWood);
    tail.position.set(0, 0.08, 1.85);
    kite.add(tail);
    this.stageRoot.add(kite);

    let partsCount = 0;
    let flying = false;
    let vol8Cleared = false;
    const syncSubtitle = () => {
      if (vol8Cleared) {
        this.stageSubtitle = '長風破雲・已收回【魯般木楔】，可返回小酉石穴';
      } else if (partsCount < 3) {
        this.stageSubtitle = `涼州百丈佛塔・修補零件 ${partsCount}/3`;
      } else {
        this.stageSubtitle = '木鳶已修補完畢！回到中央按 E 乘雲起飛';
      }
      this.emitHud(true);
    };

    this.dynamicUpdaters.push((t, dt) => {
      if (flying) {
        kite.position.y += dt * 2.2;
        kite.position.z -= dt * 5.0;
        kite.rotation.x = Math.min(0.28, kite.rotation.x + dt * 0.25);
        kite.rotation.z = Math.sin(t * 2.5) * 0.06;
      } else {
        kite.position.y = 0.75 + Math.sin(t * 1.8) * 0.08;
      }
    });

    const parts = [
      { name: '竹翼筋', x: -10.8, y: 1.4, z: 1.5, col: 0x9be58b },
      { name: '桑紙帆', x: 10.8, y: 1.4, z: 1.5, col: 0xf7e7bd },
      { name: '魯般木楔', x: 0.0, y: 1.6, z: -10.5, col: 0xffc857 },
    ];
    parts.forEach((pt, idx) => {
      const taken = { v: false };
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.48),
        new THREE.MeshStandardMaterial({ color: pt.col, emissive: pt.col, emissiveIntensity: 0.65 })
      );
      mesh.position.set(pt.x, pt.y, pt.z);
      this.stageRoot.add(mesh);
      this.addObjectiveBeacon(pt.x, pt.y + 1.15, pt.z, pt.col, () => !taken.v, 0.26);
      this.dynamicUpdaters.push((t) => {
        if (!taken.v) {
          mesh.rotation.y = t * 1.9 + idx;
          mesh.position.y = pt.y + Math.sin(t * 2.6 + idx) * 0.16;
        }
      });
      this.addInteractable(
        mesh,
        `按 E 拾取「${pt.name}」`,
        3.0,
        () => {
          if (taken.v || vol8Cleared) return;
          taken.v = true;
          mesh.visible = false;
          partsCount++;
          this.spawnBurst(new THREE.Vector3(pt.x, pt.y, pt.z), pt.col, 20, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', partsCount < 3 ? `找到「${pt.name}」囉！（${partsCount}/3）` : '三件零件齊全！回中央木鳶起飛吧！');
          this.showSubtitle('木鳶修補', partsCount < 3 ? `已拾得「${pt.name}」（${partsCount}/3）。` : '「竹翼筋」「桑紙帆」「魯般木楔」皆已齊備！回中央木鳶按【E】乘雲歸鄉。', 3400);
          syncSubtitle();
        },
        () => !taken.v
      );
    });

    this.addObjectiveBeacon(0, 2.7, 1.2, 0xffd166, () => partsCount >= 3 && !vol8Cleared, 0.32);
    this.addInteractable(
      kite,
      '按 E 乘木鳶滑翔過雲海，收回【魯般木楔】',
      3.6,
      () => {
        if (vol8Cleared || partsCount < 3) return;
        vol8Cleared = true;
        flying = true;
        this.spawnBurst(new THREE.Vector3(0, 1.5, 1.2), 0xffe49e, 34, 6.2);
        this.markCleared('vol8');
        this.showSubtitle('涼州木鳶', '長風鼓帆，木鳶載著【魯般木楔】破雲歸鄉！', 4800);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol8', 2200);
      },
      () => partsCount >= 3 && !vol8Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => vol8Cleared);

    this.stageResetPos.set(0, 0.2, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 8 卷・涼州木鳶', '收集左、右與北方雲台 3 件零件（斷橋可按 V 喚雲橋），修好木鳶乘雲歸鄉！', 6000);
  }

  // =========================================================
  // 前集 第 9 卷〈屏風踏歌〉：江陵古宅廳堂・轉動六扇屏風送真實秋葉入畫
  // =========================================================
  private loadVol9(): void {
    this.clearStage();
    this.currentStage = 'vol9';
    this.sound.setStageMusic('vol9');
    this.stageTitle = '前集 第 9 卷〈屏風踏歌〉';
    this.stageSubtitle = '江陵古宅廳堂・對齊屏風 0/3 → 拾取真實秋葉';
    this.bugColor = '#f0a66e';
    this.catTime = 0.6;

    this.scene.background = new THREE.Color(0x2b1e16);
    this.scene.fog = new THREE.FogExp2(0x2b1e16, 0.017);

    const sun = new THREE.DirectionalLight(0xffcb8c, 1.4);
    sun.position.set(14, 20, 10);
    sun.castShadow = true;
    this.stageRoot.add(sun);
    this.stageRoot.add(new THREE.AmbientLight(0x7d6552, 0.72));
    this.stageBounds = { minX: -14.0, maxX: 14.0, minZ: -13.0, maxZ: 12.0 };

    const floorTex = makeInkTexture('古宅木廊', '#593e2b', '#362418', 'wood', this.maxAnisotropy);
    floorTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88 }), true, 'floor');
    this.addLantern(-7.2, 0, -6.5, 0xffaa4f, 1.8, 15);
    this.addLantern(7.2, 0, -6.5, 0xffaa4f, 1.8, 15);

    // 踏歌主畫壁
    const songTex = makeInkTexture('屏風踏歌', '#f3e3c3', '#422518', 'mountain', this.maxAnisotropy);
    const mainScreen = this.addBox(7.2, 4.2, 0.35, 0, 2.2, -9.2, new THREE.MeshStandardMaterial({ map: songTex, roughness: 0.65 }), true, 'wall');

    let aligned = 0;
    let hasLeaf = false;
    let vol9Cleared = false;
    const syncSubtitle = () => {
      if (vol9Cleared) {
        this.stageSubtitle = '秋葉入畫・踏歌旋起，可由金色光門返回小酉石穴';
      } else if (aligned < 3) {
        this.stageSubtitle = `江陵古宅廳堂・轉動屏風接光 ${aligned}/3`;
      } else if (!hasLeaf) {
        this.stageSubtitle = '六扇屏風光影已接通！快去東側拾取「真實秋葉」';
      } else {
        this.stageSubtitle = '已拾得真實秋葉！送到北方〈屏風踏歌〉畫前按 E 入畫';
      }
      this.emitHud(true);
    };

    // 3 組雙扇木屏風（共六扇），未對齊時斜歪，按 E 轉正接通金光束
    const screenDefs = [
      { x: -6.2, z: -2.0, initRot: 0.85, label: '西雙扇屏風' },
      { x: 0.0, z: -2.0, initRot: -0.78, label: '中雙扇屏風' },
      { x: 6.2, z: -2.0, initRot: 0.72, label: '東雙扇屏風' },
    ];
    screenDefs.forEach((sd, idx) => {
      const done = { v: false };
      const grp = new THREE.Group();
      grp.position.set(sd.x, 0, sd.z);
      grp.rotation.y = sd.initRot;
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x6b3f24, roughness: 0.72 });
      const leafTex = makeInkTexture(`屏 ${idx + 1}`, '#efe0be', '#3b2416', 'waves', this.maxAnisotropy);
      const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.65 });
      [-1.05, 1.05].forEach((ox) => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.8, 0.16), leafMat);
        panel.position.set(ox, 1.5, 0);
        grp.add(panel);
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.18, 0.22), frameMat);
        topBar.position.set(ox, 2.95, 0);
        grp.add(topBar);
      });
      this.stageRoot.add(grp);

      // 接通後顯現的金色光束
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.12, 7.2),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.72 })
      );
      beam.position.set(sd.x * 0.45, 0.18, -5.6);
      beam.rotation.y = Math.atan2(-sd.x * 0.55, -7.2);
      beam.visible = false;
      this.stageRoot.add(beam);

      this.addObjectiveBeacon(sd.x, 3.65, sd.z, 0xffd166, () => !done.v, 0.24);
      this.dynamicUpdaters.push(() => {
        if (done.v) {
          grp.rotation.y = THREE.MathUtils.lerp(grp.rotation.y, 0, 0.12);
          beam.visible = true;
        }
      });
      this.addInteractable(
        grp,
        `按 E 轉正「${sd.label}」接通光影`,
        3.2,
        () => {
          if (done.v) return;
          done.v = true;
          aligned++;
          this.spawnBurst(new THREE.Vector3(sd.x, 2.0, sd.z), 0xffd166, 18, 4.0);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', aligned < 3 ? `轉正一組屏風囉！（${aligned}/3）` : '六扇屏風都對齊啦！快去東側撿秋葉！');
          this.showSubtitle('屏風踏歌', aligned < 3 ? `「${sd.label}」光影接通（${aligned}/3）！` : '三道夕陽光束匯向主畫，東側庭院落下了一片發光的「真實秋葉」！', 3200);
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 真實紅楓秋葉（三組屏風接通後亮起）
    const leafObj = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.45),
      new THREE.MeshStandardMaterial({ color: 0xe85a3a, emissive: 0xd94326, emissiveIntensity: 0.9 })
    );
    leafObj.position.set(8.5, 0.95, 2.4);
    leafObj.scale.set(1.2, 0.3, 1.2);
    leafObj.visible = false;
    this.stageRoot.add(leafObj);
    this.addObjectiveBeacon(8.5, 1.95, 2.4, 0xff8a65, () => aligned >= 3 && !hasLeaf, 0.26);
    this.dynamicUpdaters.push((t) => {
      leafObj.visible = aligned >= 3 && !hasLeaf;
      if (leafObj.visible) {
        leafObj.rotation.y = t * 2.0;
        leafObj.position.y = 0.95 + Math.sin(t * 2.6) * 0.16;
      }
    });
    this.addInteractable(
      leafObj,
      '按 E 拾取「真實秋葉」',
      3.0,
      () => {
        if (hasLeaf || aligned < 3) return;
        hasLeaf = true;
        this.spawnBurst(new THREE.Vector3(8.5, 1.0, 2.4), 0xff8a65, 20, 4.2);
        this.sound.playChime(4);
        this.exciteParrot('action', '拿到真秋葉囉！快送到中央畫卷裡！');
        this.showSubtitle('阿白', '微涼的真實秋葉落在掌心！快送到北方〈屏風踏歌〉畫前按【E】。', 3200);
        syncSubtitle();
      },
      () => aligned >= 3 && !hasLeaf
    );

    // 送秋葉入畫
    this.addObjectiveBeacon(0, 4.65, -8.5, 0xffd166, () => hasLeaf && !vol9Cleared, 0.3);
    this.addInteractable(
      mainScreen,
      '按 E 送「真實秋葉」入畫歸卷',
      4.2,
      () => {
        if (vol9Cleared || !hasLeaf) return;
        vol9Cleared = true;
        this.spawnBurst(new THREE.Vector3(0, 2.2, -8.2), 0xffb74d, 34, 5.5);
        this.markCleared('vol9');
        this.showSubtitle('屏中舞影', '真實秋葉飄入畫卷，止步的舞袖在夕陽下翩然旋起了踏歌！', 4800);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol9', 2200);
      },
      () => hasLeaf && !vol9Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => vol9Cleared);
    this.stageResetPos.set(0, 0.2, 7.6);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 9 卷・屏風踏歌', '依序走近 3 組木屏風按【E】轉正接通金光，再拾取真實秋葉送入主畫！', 6000);
  }

  // =========================================================
  // 前集 第 10 卷〈鼻中樂神〉：雅樂書齋・撥響三條琴弦破隔音陣安慰小樂
  // =========================================================
  private loadVol10(): void {
    this.clearStage();
    this.currentStage = 'vol10';
    this.sound.setStageMusic('vol10');
    this.stageTitle = '前集 第 10 卷〈鼻中樂神〉';
    this.stageSubtitle = '雅樂書齋・撥響古琴弦 0/3';
    this.bugColor = '#8dd69b';
    this.catTime = 0.52;

    this.scene.background = new THREE.Color(0x1c2824);
    this.scene.fog = new THREE.FogExp2(0x1c2824, 0.017);

    const sun = new THREE.DirectionalLight(0xd9f5df, 1.35);
    sun.position.set(12, 22, 12);
    sun.castShadow = true;
    this.stageRoot.add(sun);
    this.stageRoot.add(new THREE.AmbientLight(0x527366, 0.78));
    this.stageBounds = { minX: -13.5, maxX: 13.5, minZ: -13.0, maxZ: 12.0 };

    const floorTex = makeInkTexture('書齋青磚', '#3c524a', '#253630', 'tiles', this.maxAnisotropy);
    floorTex.repeat.set(5, 5);
    this.addBox(28, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88 }), true, 'floor');
    this.addLantern(-6.2, 0, -5.0, 0x9ef0b0, 1.8, 14);
    this.addLantern(6.2, 0, -5.0, 0x9ef0b0, 1.8, 14);

    // 隔音結界光罩（三條琴弦皆撥響後消散）
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.7, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x7bc2a8, transparent: true, opacity: 0.24, wireframe: true })
    );
    dome.position.set(0, 1.2, -5.2);
    this.stageRoot.add(dome);

    let plucked = 0;
    let vol10Cleared = false;
    this.vol1Total = 3;
    this.vol1Remaining = 3;
    const syncSubtitle = () => {
      if (vol10Cleared) {
        this.stageSubtitle = '笛韻悠揚・可由金色光門返回小酉石穴';
      } else if (plucked < 3) {
        this.stageSubtitle = `雅樂書齋・撥響古琴弦 ${plucked}/3 破除隔音陣`;
      } else {
        this.stageSubtitle = '隔音陣已破！走到中央小樂身旁按 Q 吹笛共鳴舞草';
      }
      this.emitHud(true);
    };

    // 3 條發光古琴弦柱
    const strings = [
      { x: -6.5, z: -1.8, col: 0xffe082, label: '宮音琴弦' },
      { x: 0.0, z: 1.5, col: 0x80deea, label: '商音琴弦' },
      { x: 6.5, z: -1.8, col: 0xa5d6a7, label: '羽音琴弦' },
    ];
    strings.forEach((st, idx) => {
      const done = { v: false };
      const grp = new THREE.Group();
      grp.position.set(st.x, 0, st.z);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 3.6, 12),
        new THREE.MeshStandardMaterial({ color: st.col, emissive: st.col, emissiveIntensity: 0.88 })
      );
      pillar.position.y = 1.8;
      grp.add(pillar);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.7, 0.85, 0.35, 16),
        new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.72 })
      );
      base.position.y = 0.18;
      grp.add(base);
      this.stageRoot.add(grp);
      this.addObjectiveBeacon(st.x, 4.1, st.z, st.col, () => !done.v, 0.24);

      const pluck = () => {
        if (done.v) return;
        done.v = true;
        grp.userData.isTarget = false;
        (pillar.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.28;
        plucked++;
        this.vol1Remaining = Math.max(0, 3 - plucked);
        this.spawnBurst(new THREE.Vector3(st.x, 2.0, st.z), st.col, 20, 4.6);
        this.sound.playChime(idx * 2);
        this.exciteParrot('celebrate', plucked < 3 ? `撥響「${st.label}」囉！（${plucked}/3）` : '結界破開啦！快去陪小樂吹笛子！');
        if (plucked >= 3) {
          dome.visible = false;
          this.showSubtitle('雅樂書齋', '三音齊鳴震散隔音陣！快走到北方舞草台按【Q】與小樂合奏吧。', 3600);
        } else {
          this.showSubtitle('雅樂書齋', `「${st.label}」餘韻盪開（${plucked}/3）。`, 2600);
        }
        syncSubtitle();
      };
      grp.userData.isTarget = true;
      grp.userData.isReal = true;
      grp.userData.onHit = pluck;
      this.addInteractable(grp, `按 E（或飛丸）撥響「${st.label}」`, 3.2, pluck, () => !done.v);
    });

    // 舞草花台與小樂 NPC
    const xiaole = this.addNpcFigure(0, 0, -5.2, 'girl', 0x72b0a4, { rotationY: 0 });
    const danceRing = new THREE.Mesh(
      new THREE.RingGeometry(1.2, 1.55, 32),
      new THREE.MeshBasicMaterial({ color: 0xa5f5b8, side: THREE.DoubleSide })
    );
    danceRing.rotation.x = -Math.PI / 2;
    danceRing.position.set(0, 0.05, -5.2);
    this.stageRoot.add(danceRing);
    this.addObjectiveBeacon(0, 2.75, -5.2, 0xa5f5b8, () => plucked >= 3 && !vol10Cleared, 0.28);
    this.dynamicUpdaters.push((t) => {
      dome.rotation.y = t * 0.6;
      danceRing.scale.setScalar(1.0 + Math.sin(t * 3.0) * 0.06);
    });

    const soothe = () => {
      if (vol10Cleared || plucked < 3) return;
      vol10Cleared = true;
      this.spawnBurst(new THREE.Vector3(0, 1.4, -5.2), 0xa5f5b8, 32, 5.2);
      this.markCleared('vol10');
      this.showSubtitle('小樂', '「你真的有聽見我的陶笛聲呢……謝謝你！往後我們一路合奏下去。」', 4800);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol10', 2200);
    };
    this.addInteractable(xiaole, '按 Q（或 E）吹笛共鳴舞草・安慰小樂', 3.4, soothe, () => plucked >= 3 && !vol10Cleared);
    this.addInteractable(xiaole, '按 E 聽小樂的心聲', 2.8, () => {
      this.showSubtitle('小樂', `隔音陣還鎖著我的笛聲……先撥響三條琴弦吧（${plucked}/3）。`, 3200);
    }, () => plucked < 3);

    this.addStageReturnPortal(0, 0.02, 5.4, () => vol10Cleared);
    this.stageResetPos.set(0, 0.2, 7.6);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 10 卷・鼻中樂神', '撥響 3 條發光古琴弦破除隔音陣（E／左鍵／J），再按【Q】吹笛安慰小樂！', 6000);
  }

  // =========================================================
  // 前集 第 12 卷〈巴蜀盆景〉：洞庭荒祠・葉限鏡崖破除寸山瓦盆
  // =========================================================
  private loadVol12(): void {
    this.clearStage();
    this.currentStage = 'vol12';
    this.sound.setStageMusic('vol12');
    this.stageTitle = '前集 第 12 卷〈巴蜀盆景〉';
    this.stageSubtitle = '洞庭荒祠・照破靜止時影 0/3 → 碎解【寸山瓦盆】';
    this.bugColor = '#c59eff';
    this.catTime = 0.72;

    this.scene.background = new THREE.Color(0x1b1826);
    this.scene.fog = new THREE.FogExp2(0x1b1826, 0.017);

    const light = new THREE.DirectionalLight(0xdad4ff, 1.35);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x564e70, 0.78));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -14.5, maxZ: 12.5 };

    const floorTex = makeInkTexture('荒祠青石', '#4a4659', '#2b2836', 'tiles', this.maxAnisotropy);
    floorTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 30, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), true, 'floor');
    this.addOutdoorHorizon(0x211e30, 0x38324a, 28, 20);
    this.addLantern(-6.2, 0, -4.5, 0xb88cff, 1.9, 15);
    this.addLantern(6.2, 0, -4.5, 0xb88cff, 1.9, 15);

    // 葉限 NPC
    const yexian = this.addNpcFigure(-4.2, 0, 2.2, 'girl', 0xd8a8b5, { rotationY: 0.5 });
    this.addNpcStoryDialogue(yexian, '按 E 與葉限對話', '葉限', [
      '「這尊【寸山瓦盆】把整片洞庭的風都凍住了。拿著鏡崖去照破三處紫色時影吧！」',
      '「唯有敢敲開永遠不變的瓦盆，時間才會重新長出新花。」',
    ]);

    let brokenMirages = 0;
    let vol12Cleared = false;
    const syncSubtitle = () => {
      if (vol12Cleared) {
        this.stageSubtitle = '時間重啟・可由金色光門返回小酉石穴';
      } else if (brokenMirages < 3) {
        this.stageSubtitle = `洞庭荒祠・照破靜止時影 ${brokenMirages}/3`;
      } else {
        this.stageSubtitle = '三處時影已破！至中央按 E 碎解【寸山瓦盆】';
      }
      this.emitHud(true);
    };

    // 3 處紫色凍結時影
    const shards = [
      { x: -7.2, z: -2.6, label: '西側時影' },
      { x: 0.0, z: -9.2, label: '北側時影' },
      { x: 7.2, z: -2.6, label: '東側時影' },
    ];
    shards.forEach((sh, idx) => {
      const done = { v: false };
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.92),
        new THREE.MeshStandardMaterial({ color: 0xa06cd5, emissive: 0x5c348a, emissiveIntensity: 0.85, transparent: true, opacity: 0.86 })
      );
      crystal.position.set(sh.x, 1.5, sh.z);
      this.stageRoot.add(crystal);
      this.mirages.push({ mesh: crystal, isFake: true });
      this.addObjectiveBeacon(sh.x, 3.0, sh.z, 0xd4b3ff, () => !done.v, 0.25);
      this.dynamicUpdaters.push((t) => {
        if (!done.v) {
          crystal.rotation.y = t * 1.1 + idx;
          crystal.position.y = 1.5 + Math.sin(t * 1.8 + idx) * 0.18;
        }
      });
      this.addInteractable(
        crystal,
        `按 Q 舉鏡崖照破「${sh.label}」`,
        3.4,
        () => {
          if (done.v) return;
          done.v = true;
          crystal.visible = false;
          brokenMirages++;
          this.spawnBurst(new THREE.Vector3(sh.x, 1.5, sh.z), 0xd4b3ff, 22, 4.6);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', brokenMirages < 3 ? `照破「${sh.label}」囉！（${brokenMirages}/3）` : '時影全破啦！快去碎解中央瓦盆！');
          this.showSubtitle('鏡崖', brokenMirages < 3 ? `凍結的空氣鬆動了（${brokenMirages}/3）。` : '三處時影盡碎！中央【寸山瓦盆】亮起了暖金微光，快按【E】解開它吧。', 3200);
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 中央【寸山瓦盆】
    const basin = new THREE.Group();
    basin.position.set(0, 0, -2.6);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 0.95, 1.1, 18),
      new THREE.MeshStandardMaterial({ color: 0x6e5446, roughness: 0.72 })
    );
    pot.position.y = 0.55;
    basin.add(pot);
    const miniPeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.8, 1.7, 7),
      new THREE.MeshStandardMaterial({ color: 0x4ca696, emissive: 0x1b4f45, emissiveIntensity: 0.35 })
    );
    miniPeak.position.y = 1.65;
    basin.add(miniPeak);
    this.stageRoot.add(basin);
    this.addObjectiveBeacon(0, 3.25, -2.6, 0xffd166, () => brokenMirages >= 3 && !vol12Cleared, 0.3);
    this.addInteractable(
      basin,
      '按 E 碎解【寸山瓦盆】，讓時間重新流動',
      3.4,
      () => {
        if (vol12Cleared || brokenMirages < 3) return;
        vol12Cleared = true;
        miniPeak.visible = false;
        this.scene.background = new THREE.Color(0x283645);
        this.spawnBurst(new THREE.Vector3(0, 1.6, -2.6), 0xffdf7e, 36, 5.8);
        this.markCleared('vol12');
        this.showSubtitle('葉限', '「風又吹起來了。敢讓時間往前走，才是鏡崖真正的力量。」', 4800);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol12', 2200);
      },
      () => brokenMirages >= 3 && !vol12Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => vol12Cleared);
    this.stageResetPos.set(0, 0.2, 7.6);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 12 卷・巴蜀盆景', '先按【Q】照破 3 處紫色「靜止時影」，再到中央按【E】碎解【寸山瓦盆】！', 6000);
  }

  // =========================================================
  // 前集 第 13 卷〈買夢錢〉：淮南地下鬼市・許願造橋與退願還夢
  // =========================================================
  private loadVol13(): void {
    this.clearStage();
    this.currentStage = 'vol13';
    this.sound.setStageMusic('vol13');
    this.stageTitle = '前集 第 13 卷〈買夢錢〉';
    this.stageSubtitle = '淮南地下鬼市・尋回買夢錢 0/2 → 退願歸還原夢';
    this.bugColor = '#5cc4a8';
    this.catTime = 0.65;

    this.scene.background = new THREE.Color(0x101c1a);
    this.scene.fog = new THREE.FogExp2(0x101c1a, 0.017);

    const light = new THREE.DirectionalLight(0xa8e8d8, 1.3);
    light.position.set(10, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x3a6158, 0.78));
    this.stageBounds = { minX: -15.5, maxX: 15.5, minZ: -15.0, maxZ: 12.5 };

    const tileTex = makeInkTexture('鬼市暗石', '#2a4540', '#182825', 'tiles', this.maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.86 });
    // 中央主台與左右懸空閣樓
    this.addBox(10.5, 1.0, 10.5, 0, -0.5, 2.0, floorMat, true, 'floor');
    this.addBox(5.5, 1.0, 5.5, -10.2, 0.1, -3.2, floorMat, true, 'floor');
    this.addBox(5.5, 1.0, 5.5, 10.2, 0.1, -3.2, floorMat, true, 'floor');
    this.addLantern(-4.2, 0, 0.0, 0x5ce0b8, 1.9, 15);
    this.addLantern(4.2, 0, 0.0, 0x5ce0b8, 1.9, 15);

    const builtBridges = [false, false];
    const coins = [false, false];
    let vol13Cleared = false;
    const syncSubtitle = () => {
      const cCount = coins.filter(Boolean).length;
      if (vol13Cleared) {
        this.stageSubtitle = '退願還夢・樓閣歸穩，可由金色光門返回小酉石穴';
      } else if (cCount < 2) {
        this.stageSubtitle = `淮南地下鬼市・尋回買夢錢 ${cCount}/2`;
      } else {
        this.stageSubtitle = '買夢錢已齊！回中央祭台按 X（或 E）退願還夢';
      }
      this.emitHud(true);
    };

    // 兩處許願光橋圓環
    const wishDefs = [
      { rx: -4.2, rz: -1.8, bx: -6.8, bz: -2.4, rot: 0.25 },
      { rx: 4.2, rz: -1.8, bx: 6.8, bz: -2.4, rot: -0.25 },
    ];
    const buildWishBridge = (i: number) => {
      if (builtBridges[i]) return;
      builtBridges[i] = true;
      const d = wishDefs[i];
      const bridge = this.addBox(4.6, 0.4, 2.8, d.bx, 0.1, d.bz, new THREE.MeshStandardMaterial({ color: 0x79f2cf, emissive: 0x269978, emissiveIntensity: 0.42 }), true, 'bridge');
      bridge.rotation.y = d.rot;
      this.spawnBurst(new THREE.Vector3(d.bx, 0.4, d.bz), 0x79f2cf, 20, 4.2);
      this.sound.playChime(3 + i);
      this.showSubtitle('鬼市許願', '借【願】喚出光橋！取完買夢錢後記得回中央退願喔。', 2800);
      this.emitHud(true);
    };
    wishDefs.forEach((d, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.0, 1.38, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(d.rx, 0.05, d.rz);
      this.stageRoot.add(ring);
      this.addObjectiveBeacon(d.rx, 1.25, d.rz, 0xffd166, () => !builtBridges[idx], 0.22);
      this.addInteractable(ring, '按 V（或 E）許願搭出光橋', 3.2, () => buildWishBridge(idx), () => !builtBridges[idx]);
    });
    this.stageFlags.onWish = () => {
      wishDefs.forEach((d, idx) => {
        if (Math.hypot(this.playerPos.x - d.rx, this.playerPos.z - d.rz) < 4.4) buildWishBridge(idx);
      });
    };

    // 兩枚買夢錢
    const coinDefs = [
      { x: -10.2, z: -3.2, label: '春風買夢錢' },
      { x: 10.2, z: -3.2, label: '歸鄉買夢錢' },
    ];
    coinDefs.forEach((cd, idx) => {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 0.14, 20),
        new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xe69f24, emissiveIntensity: 0.9, metalness: 0.72, roughness: 0.25 })
      );
      mesh.rotation.x = Math.PI / 2;
      mesh.position.set(cd.x, 1.45, cd.z);
      this.stageRoot.add(mesh);
      this.addObjectiveBeacon(cd.x, 2.55, cd.z, 0xffd166, () => !coins[idx], 0.26);
      this.dynamicUpdaters.push((t) => {
        if (!coins[idx]) mesh.rotation.z = t * 2.0 + idx;
      });
      this.addInteractable(
        mesh,
        `按 E 拾回「${cd.label}」`,
        3.2,
        () => {
          if (coins[idx]) return;
          coins[idx] = true;
          mesh.visible = false;
          this.spawnBurst(new THREE.Vector3(cd.x, 1.5, cd.z), 0xffd166, 22, 4.4);
          this.sound.playChime(2 + idx);
          const count = coins.filter(Boolean).length;
          this.exciteParrot('action', count < 2 ? `拿到「${cd.label}」囉！（1/2）` : '兩枚齊全！回中央退願還夢！');
          syncSubtitle();
        },
        () => !coins[idx]
      );
    });

    // 老腳夫與中央退願祭台
    const altar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 0.75, 16),
      new THREE.MeshStandardMaterial({ color: 0x3b635b, emissive: 0x1a3832, emissiveIntensity: 0.4 })
    );
    altar.position.set(0, 0.38, -0.8);
    this.stageRoot.add(altar);
    this.addNpcFigure(0, 0, -2.1, 'monk', 0x7c8a85, { rotationY: 0 });
    this.addObjectiveBeacon(0, 2.35, -0.8, 0xffe082, () => coins.every(Boolean) && !vol13Cleared, 0.3);

    const doReturnDreams = () => {
      if (vol13Cleared || !coins.every(Boolean)) return;
      vol13Cleared = true;
      this.scene.background = new THREE.Color(0x233338);
      this.spawnBurst(new THREE.Vector3(0, 1.4, -0.8), 0xffe082, 34, 5.4);
      this.markCleared('vol13');
      this.showSubtitle('老腳夫', '「還掉借來的夢，心裡反而踏實得很……謝啦小恩人！」', 4800);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol13', 2200);
    };
    this.addInteractable(altar, '按 X（或 E）退願歸還兩枚買夢錢', 3.4, doReturnDreams, () => coins.every(Boolean) && !vol13Cleared);
    this.stageFlags.onUnwish = () => {
      if (coins.every(Boolean) && !vol13Cleared && this.playerPos.distanceTo(altar.position) < 4.5) doReturnDreams();
    };

    this.addStageReturnPortal(0, 0.02, 5.0, () => vol13Cleared);
    this.stageResetPos.set(0, 0.2, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 13 卷・買夢錢', '在金色圓環按【V】許願搭光橋取得兩枚買夢錢，再回中央祭台按【X】退願歸還！', 6000);
  }

  // =========================================================
  // 前集 第 14 卷〈夢中折花〉：城南古宅雙時空・帶露海棠開啟現實暗格
  // =========================================================
  private loadVol14(): void {
    this.clearStage();
    this.currentStage = 'vol14';
    this.sound.setStageMusic('vol14');
    this.stageTitle = '前集 第 14 卷〈夢中折花〉';
    this.stageSubtitle = '城南古宅雙時空・穿鏡門赴三十年前折「帶露海棠」';
    this.bugColor = '#f2a7b8';
    this.catTime = 0.55;

    this.scene.background = new THREE.Color(0x211b24);
    this.scene.fog = new THREE.FogExp2(0x211b24, 0.016);

    const light = new THREE.DirectionalLight(0xffd8df, 1.35);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x6e5966, 0.78));
    this.stageBounds = { minX: -15.0, maxX: 15.0, minZ: -12.0, maxZ: 12.0 };

    // 左半：今夜冷清古宅｜右半：三十年前暖光海棠庭院
    this.addBox(12.5, 0.8, 18.0, -7.2, -0.4, -0.5, new THREE.MeshStandardMaterial({ color: 0x3b404d, roughness: 0.9 }), true, 'floor');
    this.addBox(12.5, 0.8, 18.0, 7.2, -0.4, -0.5, new THREE.MeshStandardMaterial({ color: 0x6e4f42, roughness: 0.84 }), true, 'floor');
    this.addLantern(-9.5, 0, -5.0, 0x99b8e6, 1.6, 14);
    this.addLantern(9.5, 0, -5.0, 0xffb3c1, 2.1, 16);

    // 中央雙時空分界鏡門
    this.addBox(0.35, 3.8, 10.0, 0, 1.9, -5.8, new THREE.MeshStandardMaterial({ color: 0x82d4e8, transparent: true, opacity: 0.28 }), true, 'wall');
    const portalGate = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.14, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x9be7ff, emissive: 0x4fb3d9, emissiveIntensity: 0.85 })
    );
    portalGate.rotation.y = Math.PI / 2;
    portalGate.position.set(0, 1.55, 2.2);
    this.stageRoot.add(portalGate);

    let inPast = false;
    let hasFlower = false;
    let vol14Cleared = false;
    const syncSubtitle = () => {
      if (vol14Cleared) {
        this.stageSubtitle = '暗格終啟・海棠含香，可由金色光門返回小酉石穴';
      } else if (!hasFlower) {
        this.stageSubtitle = inPast ? '三十年前暖光庭院・折取「帶露海棠」' : '今夜冷清古宅・穿中央鏡門赴三十年前折花';
      } else {
        this.stageSubtitle = '已折得帶露海棠！返今夜古宅北方暗格按 E 開啟';
      }
      this.emitHud(true);
    };

    const toggleGate = () => {
      inPast = !inPast;
      this.playerPos.set(inPast ? 3.2 : -3.2, 0.2, 2.2);
      this.spawnBurst(new THREE.Vector3(0, 1.5, 2.2), inPast ? 0xffb3c1 : 0x9be7ff, 22, 4.4);
      this.sound.playChime(inPast ? 4 : 2);
      this.exciteParrot('action', inPast ? '回到三十年前的海棠院囉！' : '回到今夜的古宅啦！');
      syncSubtitle();
    };
    this.addInteractable(portalGate, '按 E 穿越鏡門・往返今夜與三十年前', 3.4, toggleGate, () => !vol14Cleared);

    // 三十年前：海棠樹與帶露海棠花枝
    this.addModelProp('tree', 9.2, 0, -4.2, { targetHeight: 5.0, tintColor: 0xffd0d8, colliderRadius: 1.4 });
    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48),
      new THREE.MeshStandardMaterial({ color: 0xff7597, emissive: 0xff4070, emissiveIntensity: 0.95 })
    );
    flower.position.set(7.0, 1.15, -1.8);
    this.stageRoot.add(flower);
    this.addObjectiveBeacon(7.0, 2.35, -1.8, 0xff9bb3, () => !hasFlower, 0.26);
    this.dynamicUpdaters.push((t) => {
      if (!hasFlower) {
        flower.rotation.y = t * 1.9;
        flower.position.y = 1.15 + Math.sin(t * 2.5) * 0.16;
      }
    });
    this.addInteractable(
      flower,
      '按 E 折取「帶露海棠」',
      3.0,
      () => {
        if (hasFlower) return;
        hasFlower = true;
        flower.visible = false;
        this.spawnBurst(new THREE.Vector3(7.0, 1.2, -1.8), 0xff9bb3, 24, 4.6);
        this.sound.playChime(5);
        this.exciteParrot('celebrate', '折到帶露海棠啦！回左邊今夜古宅開暗格！');
        this.showSubtitle('夢中折花', '露珠微涼、花香清甜！快穿鏡門返回左半邊開啟北方現實暗格。', 3400);
        syncSubtitle();
      },
      () => !hasFlower
    );

    // 今夜：北方現實暗格
    const cabinet = this.addBox(2.4, 2.0, 0.9, -7.2, 1.0, -7.2, new THREE.MeshStandardMaterial({ color: 0x5c4234, roughness: 0.72 }), true, 'obstacle');
    this.addObjectiveBeacon(-7.2, 2.65, -7.2, 0xffd166, () => hasFlower && !vol14Cleared, 0.28);
    this.addInteractable(
      cabinet,
      '按 E 安放海棠・開啟現實暗格歸卷',
      3.4,
      () => {
        if (vol14Cleared || !hasFlower) return;
        vol14Cleared = true;
        this.spawnBurst(new THREE.Vector3(-7.2, 1.5, -6.6), 0xffd166, 32, 5.2);
        this.markCleared('vol14');
        this.showSubtitle('暗格信函', '「我們沒能看完的花，就替我們繼續看下去吧。」三十年前的溫柔照亮了今夜！', 4800);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol14', 2200);
      },
      () => hasFlower && !vol14Cleared
    );

    this.addStageReturnPortal(-7.2, 0.02, 4.6, () => vol14Cleared);
    this.stageResetPos.set(-5.8, 0.2, 5.8);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 14 卷・夢中折花', '穿過中央鏡門按【E】前往三十年前折取「帶露海棠」，再返回今夜開啟北方暗格！', 6000);
  }

  // =========================================================
  // 前集 第 15 卷〈兩處同夢〉：永不天亮元宵城・四人共鳴迎破曉
  // =========================================================
  private loadVol15(): void {
    this.clearStage();
    this.currentStage = 'vol15';
    this.sound.setStageMusic('vol15');
    this.stageTitle = '前集 第 15 卷〈兩處同夢〉';
    this.stageSubtitle = '永不天亮元宵城・喚醒同伴 0/4';
    this.bugColor = '#ffd166';
    this.catTime = 0.5;

    this.scene.background = new THREE.Color(0x16192c);
    this.scene.fog = new THREE.FogExp2(0x16192c, 0.015);

    const moon = new THREE.DirectionalLight(0xffcf87, 1.35);
    moon.position.set(14, 24, 12);
    moon.castShadow = true;
    this.stageRoot.add(moon);
    this.stageRoot.add(new THREE.AmbientLight(0x525575, 0.78));
    this.stageBounds = { minX: -15.5, maxX: 15.5, minZ: -15.5, maxZ: 14.0 };

    const floorTex = makeInkTexture('元宵長街', '#3d3c4d', '#242330', 'tiles', this.maxAnisotropy);
    floorTex.repeat.set(6, 6);
    this.addBox(34, 0.8, 32, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), true, 'floor');

    // 中央破曉高台與【交夢玉枕】
    this.addBox(5.2, 0.7, 5.2, 0, 0.35, -1.5, new THREE.MeshStandardMaterial({ color: 0xdfd3be, roughness: 0.75 }), true, 'floor');
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.45, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x9ef0df, emissive: 0x3fa896, emissiveIntensity: 0.65, roughness: 0.25 })
    );
    pillow.position.set(0, 1.4, -1.5);
    this.stageRoot.add(pillow);

    let awakened = 0;
    let vol15Cleared = false;
    const syncSubtitle = () => {
      if (vol15Cleared) {
        this.stageSubtitle = '破曉已至・已收回【交夢玉枕】，可返回小酉石穴';
      } else if (awakened < 4) {
        this.stageSubtitle = `永不天亮元宵城・喚醒同伴 ${awakened}/4`;
      } else {
        this.stageSubtitle = '四人同夢共鳴！登中央高台按 Q 引進晨光收回【交夢玉枕】';
      }
      this.emitHud(true);
    };

    const friends: Array<{ x: number; z: number; name: string; slot: 'warrior' | 'girl'; col: number; line: string }> = [
      { x: -8.5, z: -6.5, name: '小飛', slot: 'warrior', col: 0x7986cb, line: '「看這滿城花燈……好吧，迎著天亮也一樣好看！」' },
      { x: 8.5, z: -6.5, name: '小葛', slot: 'warrior', col: 0xe5a86b, line: '「散場之後，詩還是會陪我們去下一條街！」' },
      { x: -8.5, z: 4.5, name: '小樂', slot: 'girl', col: 0x72d19b, line: '「等太陽出來，我們吹一首早安調子吧！」' },
      { x: 8.5, z: 4.5, name: '葉限', slot: 'girl', col: 0xf2a7c0, line: '「四人齊心了，到中央舉起鏡崖引進晨光吧。」' },
    ];
    friends.forEach((f, idx) => {
      const done = { v: false };
      const npc = this.addNpcFigure(f.x, 0, f.z, f.slot, f.col, { rotationY: Math.atan2(-f.x, -f.z) });
      this.addLantern(f.x * 0.84, 0, f.z * 0.84, f.col, 1.9, 14);
      this.addObjectiveBeacon(f.x, 2.75, f.z, f.col, () => !done.v, 0.25);
      this.addInteractable(
        npc,
        `按 E 喚醒「${f.name}」同夢共鳴`,
        3.2,
        () => {
          if (done.v) return;
          done.v = true;
          awakened++;
          this.spawnBurst(new THREE.Vector3(f.x, 1.4, f.z), f.col, 22, 4.6);
          this.sound.playChime(idx + 1);
          this.exciteParrot('celebrate', awakened < 4 ? `喚醒${f.name}囉！（${awakened}/4）` : '四個人都醒啦！回中央按 Q 引進晨光！');
          this.showSubtitle(f.name, f.line, 3600);
          syncSubtitle();
        },
        () => !done.v
      );
    });

    this.addObjectiveBeacon(0, 2.75, -1.5, 0xffe082, () => awakened >= 4 && !vol15Cleared, 0.34);
    this.dynamicUpdaters.push((t) => {
      pillow.rotation.y = t * 1.4;
      pillow.position.y = 1.4 + Math.sin(t * 2.2) * 0.14;
    });
    this.addInteractable(
      pillow,
      '按 Q（或 E）舉鏡崖引進晨光・收回【交夢玉枕】',
      3.8,
      () => {
        if (vol15Cleared || awakened < 4) return;
        vol15Cleared = true;
        this.scene.background = new THREE.Color(0x5c4b59);
        this.spawnBurst(new THREE.Vector3(0, 1.8, -1.5), 0xffe082, 40, 6.0);
        this.markCleared('vol15');
        this.showSubtitle('永不天亮元宵城', '第一道金色晨光灑落長街！收回【交夢玉枕】，五人微笑迎向早市朝陽。', 5000);
        syncSubtitle();
        this.openClearedStoryAfterPause('vol15', 2300);
      },
      () => awakened >= 4 && !vol15Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => vol15Cleared);
    this.stageResetPos.set(0, 0.2, 8.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 15 卷・兩處同夢', '依序喚醒元宵城四角的 4 位同伴（E），再登中央高台按【Q】引進晨光收回【交夢玉枕】！', 6000);
  }

  // =========================================================
  // 前集 第 16 卷〈金眼紅鰭〉：嶺南吳洞溶洞水寨・羽衣渡水與退願降潮
  // =========================================================
  private loadVol16(): void {
    this.clearStage();
    this.currentStage = 'vol16';
    this.sound.setStageMusic('vol16');
    this.stageTitle = '前集 第 16 卷〈金眼紅鰭〉';
    this.stageSubtitle = '嶺南吳洞溶洞・救回受困族人 0/2 → 退願降潮';
    this.bugColor = '#4dd0e1';
    this.catTime = 0.65;

    this.scene.background = new THREE.Color(0x0f252c);
    this.scene.fog = new THREE.FogExp2(0x0f252c, 0.017);

    const light = new THREE.DirectionalLight(0xaeeef2, 1.35);
    light.position.set(12, 24, 10);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x3a6470, 0.8));
    this.stageBounds = { minX: -16.0, maxX: 16.0, minZ: -14.5, maxZ: 12.5 };

    // 溶洞水面（救人時略漲，退願後降回）
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1a7f8c,
      emissive: 0x0b3f4a,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      transparent: true,
      opacity: 0.8,
    });
    const waterPlane = new THREE.Mesh(new THREE.PlaneGeometry(56, 56), waterMat);
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = -0.35;
    this.stageRoot.add(waterPlane);

    const stoneTex = makeInkTexture('吳洞岩台', '#4a6b70', '#2b4044', 'stone', this.maxAnisotropy);
    const rockMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.86 });
    this.addBox(11.0, 1.2, 10.5, 0, -0.5, 2.2, rockMat, true, 'floor');
    this.addBox(5.6, 1.2, 6.0, -10.4, -0.1, -2.5, rockMat, true, 'floor');
    this.addBox(5.6, 1.2, 6.0, 10.4, -0.1, -2.5, rockMat, true, 'floor');

    // 溶洞石柱點綴與暖燈
    this.addLantern(-4.2, 0.1, 0.4, 0xffb357, 1.9, 15);
    this.addLantern(4.2, 0.1, 0.4, 0xffb357, 1.9, 15);
    this.addLantern(-10.4, 0.5, -4.6, 0x7ef2e2, 1.6, 12);
    this.addLantern(10.4, 0.5, -4.6, 0x7ef2e2, 1.6, 12);

    // 金眼紅鰭神魚繞池游弋
    const divineFish = this.addModelProp('fish', 0, 0.35, -6.2, {
      targetHeight: 1.35,
      tintColor: 0xff6b57,
      noCollider: true,
    });
    let targetWaterY = -0.35;
    this.dynamicUpdaters.push((t) => {
      const ang = t * 0.48;
      divineFish.position.set(Math.sin(ang) * 4.4, targetWaterY + 0.55 + Math.sin(t * 2.1) * 0.12, -7.2 + Math.cos(ang) * 1.9);
      divineFish.rotation.y = Math.cos(ang) * 0.8 + Math.PI * 0.5;
      waterPlane.position.y = THREE.MathUtils.lerp(waterPlane.position.y, targetWaterY, 0.04);
    });

    const bridgesBuilt = [false, false];
    const rescued = [false, false];
    let vol16Cleared = false;
    const syncSubtitle = () => {
      const rCount = rescued.filter(Boolean).length;
      if (vol16Cleared) {
        this.stageSubtitle = '退願降潮・神魚安瀾，可由金色光門返回小酉石穴';
      } else if (rCount < 2) {
        this.stageSubtitle = `嶺南吳洞溶洞・救回受困族人 ${rCount}/2（每救一人水位略漲）`;
      } else {
        this.stageSubtitle = '族人已全數平安！回中央神魚祭台按 X（或 E）退願降潮';
      }
      this.emitHud(true);
    };

    // 兩處翠紡羽衣浮橋圓環
    const bridgeDefs = [
      { rx: -4.2, rz: -1.4, bx: -6.8, bz: -2.0, rot: 0.18 },
      { rx: 4.2, rz: -1.4, bx: 6.8, bz: -2.0, rot: -0.18 },
    ];
    const buildFeatherBridge = (i: number) => {
      if (bridgesBuilt[i]) return;
      bridgesBuilt[i] = true;
      const d = bridgeDefs[i];
      const bridge = this.addBox(
        4.6,
        0.34,
        2.8,
        d.bx,
        0.15,
        d.bz,
        new THREE.MeshStandardMaterial({ color: 0x62f2d2, emissive: 0x1d8a74, emissiveIntensity: 0.48, roughness: 0.35 }),
        true,
        'bridge'
      );
      bridge.rotation.y = d.rot;
      targetWaterY = Math.min(0.08, targetWaterY + 0.12);
      this.spawnBurst(new THREE.Vector3(d.bx, 0.45, d.bz), 0x62f2d2, 22, 4.4);
      this.sound.playChime(2 + i);
      this.exciteParrot('action', '翠紡羽衣變成浮橋囉！快去救人！');
      this.emitHud(true);
    };
    bridgeDefs.forEach((d, idx) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.0, 1.38, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(d.rx, 0.14, d.rz);
      this.stageRoot.add(ring);
      this.addObjectiveBeacon(d.rx, 1.35, d.rz, 0xffd166, () => !bridgesBuilt[idx], 0.22);
      this.addInteractable(ring, '按 V（或 E）喚出「翠紡羽衣」浮橋', 3.4, () => buildFeatherBridge(idx), () => !bridgesBuilt[idx]);
    });
    this.stageFlags.onWish = () => {
      bridgeDefs.forEach((d, idx) => {
        if (Math.hypot(this.playerPos.x - d.rx, this.playerPos.z - d.rz) < 4.4) buildFeatherBridge(idx);
      });
    };

    // 東西兩側受困族人
    const villagers = [
      { x: -10.4, z: -2.2, name: '西台阿姑', col: 0x80deea },
      { x: 10.4, z: -2.2, name: '東台阿伯', col: 0xffb74d },
    ];
    villagers.forEach((v, idx) => {
      const npc = this.addNpcFigure(v.x, 0.5, v.z, idx === 0 ? 'girl' : 'warrior', v.col, { rotationY: idx === 0 ? 1.2 : -1.2 });
      this.addObjectiveBeacon(v.x, 3.0, v.z, v.col, () => !rescued[idx], 0.26);
      this.addInteractable(
        npc,
        `按 E 護送「${v.name}」脫險`,
        3.2,
        () => {
          if (rescued[idx]) return;
          rescued[idx] = true;
          npc.position.set(idx === 0 ? -2.2 : 2.2, 0.1, -1.6);
          targetWaterY = Math.min(0.24, targetWaterY + 0.16);
          this.spawnBurst(new THREE.Vector3(v.x, 1.6, v.z), v.col, 24, 4.6);
          this.sound.playChime(3 + idx);
          const count = rescued.filter(Boolean).length;
          this.exciteParrot('celebrate', count < 2 ? `${v.name}平安囉！（1/2）水位略漲囉！` : '族人都在中央啦！快按 X 退願降潮！');
          this.showSubtitle(v.name, count < 2 ? '「多謝恩人搭橋！水又漲了點，快去救另一位！」' : '「我們都回來了！請替溶洞退還羽衣願力吧！」', 3800);
          syncSubtitle();
        },
        () => !rescued[idx]
      );
    });

    // 中央神魚退願祭台
    const altar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.4, 0.78, 16),
      new THREE.MeshStandardMaterial({ color: 0x357e8a, emissive: 0x164652, emissiveIntensity: 0.45 })
    );
    altar.position.set(0, 0.45, -1.0);
    this.stageRoot.add(altar);
    this.addObjectiveBeacon(0, 2.4, -1.0, 0xffe082, () => rescued.every(Boolean) && !vol16Cleared, 0.3);

    const doLowerTide = () => {
      if (vol16Cleared || !rescued.every(Boolean)) return;
      vol16Cleared = true;
      targetWaterY = -0.82;
      this.scene.background = new THREE.Color(0x1f3d47);
      this.spawnBurst(new THREE.Vector3(0, 1.5, -1.0), 0x80ffea, 36, 5.6);
      this.markCleared('vol16');
      this.showSubtitle('金眼紅鰭', '潮水溫柔退去！借得一分水勢救人，還回溶洞一分平靜。', 4800);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol16', 2200);
    };
    this.addInteractable(altar, '按 X（或 E）退願降潮・安撫金眼紅鰭', 3.4, doLowerTide, () => rescued.every(Boolean) && !vol16Cleared);
    this.stageFlags.onUnwish = () => {
      if (rescued.every(Boolean) && !vol16Cleared && this.playerPos.distanceTo(altar.position) < 4.5) doLowerTide();
    };

    this.addStageReturnPortal(0, 0.12, 5.2, () => vol16Cleared);
    this.stageResetPos.set(0, 0.25, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 16 卷・金眼紅鰭', '先在金色圓環按【V】喚出翠紡羽衣浮橋救回 2 位族人，再回中央祭台按【X】退願降潮！', 6000);
  }

  // =========================================================
  // 前集 第 17 卷〈鏡崖胡船〉：南海波斯寶船・鏡崖鑑寶與擊鼓借雷
  // =========================================================
  private loadVol17(): void {
    this.clearStage();
    this.currentStage = 'vol17';
    this.sound.setStageMusic('vol17');
    this.stageTitle = '前集 第 17 卷〈鏡崖胡船〉';
    this.stageSubtitle = '南海波斯寶船・照破紫光贗寶 0/3 → 擊響借雷胡鼓';
    this.bugColor = '#ffa759';
    this.catTime = 0.58;

    this.scene.background = new THREE.Color(0x131d33);
    this.scene.fog = new THREE.FogExp2(0x131d33, 0.015);

    const light = new THREE.DirectionalLight(0xffdfb0, 1.4);
    light.position.set(12, 24, 14);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x465278, 0.8));
    this.stageBounds = { minX: -12.5, maxX: 12.5, minZ: -13.5, maxZ: 10.5 };

    // 南海夜浪
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0x163852, emissive: 0x091d30, emissiveIntensity: 0.4, roughness: 0.28 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.85;
    this.stageRoot.add(sea);

    // 寶船柚木甲板與桅桿視覺晃動群組
    const deckTex = makeInkTexture('胡船柚木', '#785036', '#4a2f1d', 'wood', this.maxAnisotropy);
    deckTex.repeat.set(4, 5);
    this.addBox(16.0, 1.0, 22.0, 0, -0.5, -1.5, new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.82 }), true, 'floor');
    const railMat = new THREE.MeshStandardMaterial({ color: 0x523421, roughness: 0.84 });
    this.addBox(0.55, 1.2, 22.0, -7.8, 0.6, -1.5, railMat, true, 'wall');
    this.addBox(0.55, 1.2, 22.0, 7.8, 0.6, -1.5, railMat, true, 'wall');

    const mastGroup = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 11.5, 12), railMat);
    mast.position.set(0, 5.75, -1.2);
    mastGroup.add(mast);
    const sail = new THREE.Mesh(
      new THREE.BoxGeometry(8.8, 4.6, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xd9a773, roughness: 0.85 })
    );
    sail.position.set(0, 7.4, -1.0);
    mastGroup.add(sail);
    this.stageRoot.add(mastGroup);
    this.dynamicUpdaters.push((t) => {
      mastGroup.rotation.z = Math.sin(t * 1.1) * 0.045;
      sea.position.y = -0.85 + Math.sin(t * 1.4) * 0.12;
    });

    this.addLantern(-6.2, 0, 2.5, 0xff9e5e, 2.0, 15);
    this.addLantern(6.2, 0, 2.5, 0xff9e5e, 2.0, 15);
    this.addLantern(-6.2, 0, -6.5, 0xffcc70, 2.0, 15);
    this.addLantern(6.2, 0, -6.5, 0xffcc70, 2.0, 15);

    // 波斯老胡商
    const merchant = this.addNpcFigure(-4.2, 0, 4.8, 'warrior', 0xc97b3b, { rotationY: 0.55 });
    this.addNpcStoryDialogue(merchant, '按 E 與波斯老胡商對話', '老胡商', [
      '「大海夜霧起了，三十箱奇珍裡混進了三件紫光贗品！請舉鏡崖（Q）照破它們。」',
      '「識別完畢後，去船頭敲響【借雷胡鼓】就能劈開迷霧開航！」',
    ]);

    let brokenFakes = 0;
    let vol17Cleared = false;
    const syncSubtitle = () => {
      if (vol17Cleared) {
        this.stageSubtitle = '雷開海霧・寶船安航，可由金色光門返回小酉石穴';
      } else if (brokenFakes < 3) {
        this.stageSubtitle = `南海波斯寶船・照破紫光贗寶 ${brokenFakes}/3`;
      } else {
        this.stageSubtitle = '贗寶盡散！赴船頭擊響【借雷胡鼓】（E 或飛丸）破浪';
      }
      this.emitHud(true);
    };

    // 3 處紫光贗寶
    const fakes = [
      { x: -4.8, z: -3.2, label: '左舷紫玉琉璃' },
      { x: 0.0, z: -5.4, label: '中桅幻影金盞' },
      { x: 4.8, z: -3.2, label: '右舷假瑪瑙箱' },
    ];
    fakes.forEach((f, idx) => {
      const done = { v: false };
      const chest = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.95, 0.95),
        new THREE.MeshStandardMaterial({ color: 0xa46de0, emissive: 0x5d2e91, emissiveIntensity: 0.85, transparent: true, opacity: 0.88 })
      );
      chest.position.set(f.x, 0.9, f.z);
      this.stageRoot.add(chest);
      this.mirages.push({ mesh: chest, isFake: true });
      this.addObjectiveBeacon(f.x, 2.35, f.z, 0xd8b4fe, () => !done.v, 0.25);
      this.dynamicUpdaters.push((t) => {
        if (!done.v) chest.rotation.y = Math.sin(t * 1.4 + idx) * 0.2;
      });
      this.addInteractable(
        chest,
        `按 Q（或 E）舉鏡崖照破「${f.label}」`,
        3.4,
        () => {
          if (done.v) return;
          done.v = true;
          chest.visible = false;
          brokenFakes++;
          this.spawnBurst(new THREE.Vector3(f.x, 1.1, f.z), 0xd8b4fe, 22, 4.6);
          this.sound.playChime(idx + 1);
          this.exciteParrot('action', brokenFakes < 3 ? `抓到假寶貝啦！（${brokenFakes}/3）` : '三個贗品都清掉囉！快去船頭擊雷鼓！');
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 船頭借雷胡鼓（支援 E 與飛丸射擊）
    const drumGroup = new THREE.Group();
    drumGroup.position.set(0, 0, -9.8);
    const drumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 1.05, 22),
      new THREE.MeshStandardMaterial({ color: 0xb83b32, emissive: 0x6b1d17, emissiveIntensity: 0.35, roughness: 0.45 })
    );
    drumMesh.rotation.x = Math.PI / 2;
    drumMesh.position.y = 1.45;
    drumGroup.add(drumMesh);
    const drumRim = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.14, 10, 28),
      new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.65, roughness: 0.3 })
    );
    drumRim.position.set(0, 1.45, 0.54);
    drumGroup.add(drumRim);
    this.stageRoot.add(drumGroup);
    this.addObjectiveBeacon(0, 3.6, -9.8, 0xffd166, () => brokenFakes >= 3 && !vol17Cleared, 0.32);

    const strikeDrum = () => {
      if (vol17Cleared || brokenFakes < 3) {
        if (brokenFakes < 3) this.showSubtitle('借雷胡鼓', '船上還有紫光贗寶未清，先用鏡崖（Q）辨明真偽再擊鼓！', 2800);
        return;
      }
      vol17Cleared = true;
      drumGroup.userData.isTarget = false;
      this.scene.background = new THREE.Color(0x526a8f);
      window.setTimeout(() => {
        if (this.currentStage === 'vol17') this.scene.background = new THREE.Color(0x283e5c);
      }, 280);
      this.spawnBurst(new THREE.Vector3(0, 2.0, -9.8), 0xffe082, 42, 6.2);
      this.sound.playSealStamp();
      this.markCleared('vol17');
      this.showSubtitle('借雷胡鼓', '咚——！一道清亮金雷劈開迷霧，波斯寶船昂然迎風駛出暗夜。', 5000);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol17', 2200);
    };
    drumGroup.userData.isTarget = true;
    drumGroup.userData.isReal = true;
    drumGroup.userData.onHit = strikeDrum;
    this.addInteractable(drumGroup, '按 E（或飛丸）擊響【借雷胡鼓】破浪', 3.6, strikeDrum, () => brokenFakes >= 3 && !vol17Cleared);

    this.addStageReturnPortal(0, 0.02, 5.4, () => vol17Cleared);
    this.stageResetPos.set(0, 0.2, 7.6);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.25;
    this.showSubtitle('前集 第 17 卷・鏡崖胡船', '先按【Q】照破甲板上 3 處紫光贗寶，再到船頭擊響【借雷胡鼓】破開迷霧！', 6000);
  }

  // =========================================================
  // 前集 第 19 卷〈葬骨還海〉：海濱怒潮巨礁・白瓷盧先生與還骨於海
  // =========================================================
  private loadVol19(): void {
    this.clearStage();
    this.currentStage = 'vol19';
    this.sound.setStageMusic('vol19');
    this.stageTitle = '前集 第 19 卷〈葬骨還海〉';
    this.stageSubtitle = '海濱怒潮巨礁・拾回神魚骨 0/2 → 北岸祭壇鬆手還海';
    this.bugColor = '#9fc4de';
    this.catTime = 0.72;

    this.scene.background = new THREE.Color(0x192a36);
    this.scene.fog = new THREE.FogExp2(0x192a36, 0.015);

    const light = new THREE.DirectionalLight(0xd8eaf5, 1.35);
    light.position.set(14, 24, 10);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x50697a, 0.78));
    this.stageBounds = { minX: -15.5, maxX: 15.5, minZ: -15.0, maxZ: 12.5 };

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0x1e4a63, emissive: 0x0b2230, emissiveIntensity: 0.4, roughness: 0.24 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.55;
    this.stageRoot.add(ocean);
    this.dynamicUpdaters.push((t) => {
      ocean.position.y = -0.55 + Math.sin(t * 1.9) * 0.14;
    });

    const reefMat = new THREE.MeshStandardMaterial({ color: 0xd9e4e8, roughness: 0.78 });
    this.addBox(9.8, 1.1, 8.6, 0, -0.5, 4.0, reefMat, true, 'floor');
    this.addBox(6.2, 1.2, 5.8, -8.8, -0.2, -2.5, reefMat, true, 'floor');
    this.addBox(6.2, 1.2, 5.8, 8.8, -0.2, -2.5, reefMat, true, 'floor');
    this.addBox(8.0, 1.3, 6.2, 0, -0.1, -9.2, reefMat, true, 'floor');
    // 礁橋踏石
    this.addBox(4.0, 0.45, 2.4, -4.6, -0.05, 0.8, reefMat, true, 'bridge');
    this.addBox(4.0, 0.45, 2.4, 4.6, -0.05, 0.8, reefMat, true, 'bridge');
    this.addBox(3.4, 0.45, 5.0, 0, -0.05, -3.4, reefMat, true, 'bridge');

    this.addLantern(-3.4, 0, 2.2, 0xffe299, 2.0, 16);
    this.addLantern(3.4, 0, 2.2, 0xffe299, 2.0, 16);

    // 白瓷化盧先生
    const lu = this.addNpcFigure(-2.4, 0, 4.2, 'monk', 0xe8f0f2, { rotationY: 0.4 });
    this.addNpcStoryDialogue(lu, '按 E 與白瓷化盧先生對話', '盧先生', [
      '「……海風好冷。我緊握神魚骨不肯放手，竟連自己都凍成冰冷白瓷了。」',
      '「去東西巨礁拾回兩段神魚骨，送到北岸祭壇替我鬆手還給大海吧。」',
    ]);

    const bones = [false, false];
    let vol19Cleared = false;
    const syncSubtitle = () => {
      const bCount = bones.filter(Boolean).length;
      if (vol19Cleared) {
        this.stageSubtitle = '葬骨還海・天光破曉，可由金色光門返回小酉石穴';
      } else if (bCount < 2) {
        this.stageSubtitle = `海濱怒潮巨礁・拾回神魚骨 ${bCount}/2`;
      } else {
        this.stageSubtitle = '神魚骨已齊！赴北岸怒潮祭壇按 X（或 E）鬆手還海';
      }
      this.emitHud(true);
    };

    const boneDefs = [
      { x: -8.8, z: -2.5, label: '西礁左翼魚骨' },
      { x: 8.8, z: -2.5, label: '東礁右翼魚骨' },
    ];
    boneDefs.forEach((b, idx) => {
      const boneMesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.62),
        new THREE.MeshStandardMaterial({ color: 0xf4f9fc, emissive: 0x8cc9e8, emissiveIntensity: 0.72, roughness: 0.2 })
      );
      boneMesh.position.set(b.x, 1.55, b.z);
      this.stageRoot.add(boneMesh);
      this.addObjectiveBeacon(b.x, 2.8, b.z, 0xbfe7ff, () => !bones[idx], 0.25);
      this.dynamicUpdaters.push((t) => {
        if (!bones[idx]) {
          boneMesh.rotation.y = t * 1.4 + idx;
          boneMesh.position.y = 1.55 + Math.sin(t * 2.0 + idx) * 0.14;
        }
      });
      this.addInteractable(
        boneMesh,
        `按 E 拾回「${b.label}」`,
        3.2,
        () => {
          if (bones[idx]) return;
          bones[idx] = true;
          boneMesh.visible = false;
          this.spawnBurst(new THREE.Vector3(b.x, 1.6, b.z), 0xdff3ff, 22, 4.4);
          this.sound.playChime(2 + idx);
          const count = bones.filter(Boolean).length;
          this.exciteParrot('action', count < 2 ? `拿到一段魚骨囉！（1/2）` : '兩段都拿到啦！赴北岸鬆手還給大海吧！');
          syncSubtitle();
        },
        () => !bones[idx]
      );
    });

    // 北岸怒潮祭壇
    const altar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.3, 1.65, 0.85, 16),
      new THREE.MeshStandardMaterial({ color: 0x8fb0c4, emissive: 0x305870, emissiveIntensity: 0.45 })
    );
    altar.position.set(0, 0.92, -9.2);
    this.stageRoot.add(altar);
    this.addObjectiveBeacon(0, 3.0, -9.2, 0xffe082, () => bones.every(Boolean) && !vol19Cleared, 0.32);

    const doReturnBones = () => {
      if (vol19Cleared || !bones.every(Boolean)) return;
      vol19Cleared = true;
      this.scene.background = new THREE.Color(0x3a607a);
      this.spawnBurst(new THREE.Vector3(0, 1.8, -9.2), 0xffe299, 40, 6.0);
      this.sound.playSealStamp();
      this.markCleared('vol19');
      this.showSubtitle('盧先生', '「呼……浪靜了，手也暖回來了。鬆開之後，原來整片海都還在眼前。」', 5000);
      syncSubtitle();
      this.openClearedStoryAfterPause('vol19', 2300);
    };
    this.addInteractable(altar, '按 X（或 E）親手鬆手葬骨還海', 3.6, doReturnBones, () => bones.every(Boolean) && !vol19Cleared);
    this.stageFlags.onUnwish = () => {
      if (bones.every(Boolean) && !vol19Cleared && this.playerPos.distanceTo(altar.position) < 4.6) doReturnBones();
    };

    this.addStageReturnPortal(0, 0.06, 5.2, () => vol19Cleared);
    this.stageResetPos.set(0, 0.25, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('前集 第 19 卷・葬骨還海', '踏過巨礁拾回 2 段「神魚骨」，再到北岸怒潮祭壇按【X】親手鬆手還海！', 6000);
  }

  // =========================================================
  // 續集 第 1 卷〈籠上牢丸〉：長安西市・現蒸羊肉牢丸解書吏心結
  // =========================================================
  private loadSeq1(): void {
    this.clearStage();
    this.currentStage = 'seq1';
    this.sound.setStageMusic('seq1');
    this.stageTitle = '續集 第 1 卷〈籠上牢丸〉';
    this.stageSubtitle = '長安西市・蒐集食材 0/3 → 中央竹蒸籠蒸熟';
    this.bugColor = '#f29f6d';
    this.catTime = 0.5;

    this.scene.background = new THREE.Color(0x241913);
    this.scene.fog = new THREE.FogExp2(0x241913, 0.016);

    const light = new THREE.DirectionalLight(0xffd6a3, 1.35);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x705140, 0.8));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const streetTex = makeInkTexture('西市磚街', '#5c4637', '#382920', 'tiles', this.maxAnisotropy);
    streetTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: streetTex, roughness: 0.9 }), true, 'floor');
    this.addLantern(-7.2, 0, -5.0, 0xff944d, 2.1, 16);
    this.addLantern(7.2, 0, -5.0, 0xff944d, 2.1, 16);
    this.addLantern(-6.2, 0, 4.0, 0xffbe6b, 1.9, 14);
    this.addLantern(6.2, 0, 4.0, 0xffbe6b, 1.9, 14);

    let items = 0;
    let steamed = false;
    let seq1Cleared = false;
    const syncSubtitle = () => {
      if (seq1Cleared) {
        this.stageSubtitle = '心結化開・熱氣常留，可由金色光門返回小酉石穴';
      } else if (items < 3) {
        this.stageSubtitle = `長安西市・蒐集食材 ${items}/3`;
      } else if (!steamed) {
        this.stageSubtitle = '三味齊全！回中央竹蒸籠按 E 蒸熟「籠上牢丸」';
      } else {
        this.stageSubtitle = '牢丸蒸好啦！快送入北方潔癖書吏的舊食盒（E）';
      }
      this.emitHud(true);
    };

    const mats = [
      { x: -8.2, z: -2.0, label: '鮮羊肉餡', col: 0xe57373 },
      { x: 0.0, z: -7.8, label: '清麥麵皮', col: 0xf4e3b2 },
      { x: 8.2, z: -2.0, label: '陳年椒桂', col: 0xa5d6a7 },
    ];
    mats.forEach((m, idx) => {
      const done = { v: false };
      this.addBox(2.4, 0.9, 1.6, m.x, 0.45, m.z - 0.5, new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }), true, 'obstacle');
      const token = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 12),
        new THREE.MeshStandardMaterial({ color: m.col, emissive: m.col, emissiveIntensity: 0.5 })
      );
      token.position.set(m.x, 1.45, m.z - 0.5);
      this.stageRoot.add(token);
      this.addObjectiveBeacon(m.x, 2.55, m.z - 0.5, m.col, () => !done.v, 0.24);
      this.addInteractable(
        token,
        `按 E 取得「${m.label}」`,
        3.2,
        () => {
          if (done.v) return;
          done.v = true;
          token.visible = false;
          items++;
          this.spawnBurst(new THREE.Vector3(m.x, 1.5, m.z - 0.5), m.col, 18, 4.2);
          this.sound.playChime(idx + 1);
          this.exciteParrot('action', items < 3 ? `拿到「${m.label}」囉！（${items}/3）` : '食材齊全啦！回中央竹蒸籠蒸牢丸！');
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 中央竹蒸籠
    const steamer = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 1.25, 18),
      new THREE.MeshStandardMaterial({ color: 0xc99c62, roughness: 0.72 })
    );
    steamer.position.set(0, 0.62, -1.2);
    this.stageRoot.add(steamer);
    this.addObjectiveBeacon(0, 2.5, -1.2, 0xffd166, () => items >= 3 && !steamed, 0.28);
    this.addInteractable(
      steamer,
      '按 E 蒸熟一籠熱氣騰騰的「籠上牢丸」',
      3.3,
      () => {
        if (steamed || items < 3) return;
        steamed = true;
        this.spawnBurst(new THREE.Vector3(0, 1.8, -1.2), 0xfff5e0, 30, 4.8);
        this.sound.playChime(4);
        this.exciteParrot('celebrate', '好香喔！快拿去給潔癖書吏吧！');
        this.showSubtitle('竹蒸籠', '白霧嫋嫋！一籠椒桂飄香的羊肉牢丸出鍋了，快送去給角落的書吏吧。', 3600);
        syncSubtitle();
      },
      () => items >= 3 && !steamed
    );

    // 潔癖書吏
    const clerk = this.addNpcFigure(4.2, 0, -6.2, 'monk', 0x6e8596, { rotationY: -0.4 });
    this.addObjectiveBeacon(4.2, 2.8, -6.2, 0xffdf7e, () => steamed && !seq1Cleared, 0.3);
    this.addInteractable(
      clerk,
      '按 E 將熱牢丸裝入舊食盒交予書吏',
      3.2,
      () => {
        if (seq1Cleared) return;
        if (!steamed) {
          this.showSubtitle('潔癖書吏', '「……街口那籠太久沒換水。若你肯親手乾乾淨淨蒸一籠，我或許敢嚐一口。」', 3600);
          return;
        }
        seq1Cleared = true;
        this.spawnBurst(new THREE.Vector3(4.2, 1.5, -6.2), 0xffe082, 34, 5.2);
        this.markCleared('seq1');
        this.showSubtitle('潔癖書吏', '「……這味道和我娘當年蒸的一樣。多謝你替我裝進這只舊食盒裡。」', 5000);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq1', 2200);
      },
      () => !seq1Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.0, () => seq1Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 1 卷・籠上牢丸', '備齊西市 3 味食材，回中央竹蒸籠按【E】蒸熟後，送入潔癖書吏的舊食盒！', 6000);
  }

  // =========================================================
  // 續集 第 2 卷〈櫻桃饎與胡餅〉：沁州櫻花巷・熬酪蜜化解十年賭氣
  // =========================================================
  private loadSeq2(): void {
    this.clearStage();
    this.currentStage = 'seq2';
    this.sound.setStageMusic('seq2');
    this.stageTitle = '續集 第 2 卷〈櫻桃饎與胡餅〉';
    this.stageSubtitle = '沁州巷・採摘櫻桃與花蜜 0/2 → 銅鍋熬煮';
    this.bugColor = '#f59bb5';
    this.catTime = 0.48;

    this.scene.background = new THREE.Color(0x2b1b1d);
    this.scene.fog = new THREE.FogExp2(0x2b1b1d, 0.015);

    const light = new THREE.DirectionalLight(0xffd0da, 1.38);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x78565d, 0.8));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const groundTex = makeInkTexture('沁州巷石', '#69514d', '#42302d', 'tiles', this.maxAnisotropy);
    groundTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9 }), true, 'floor');
    this.addModelProp('tree', -8.6, 0, -5.2, { targetHeight: 5.4, tintColor: 0xffb7c5, colliderRadius: 1.4 });
    this.addLantern(-4.2, 0, 1.2, 0xffb3c1, 1.9, 15);
    this.addLantern(4.2, 0, 1.2, 0xffd180, 1.9, 15);

    const got = [false, false];
    let cooked = false;
    let seq2Cleared = false;
    const syncSubtitle = () => {
      const gCount = got.filter(Boolean).length;
      if (seq2Cleared) {
        this.stageSubtitle = '十載冰融・櫻桃甘甜，可由金色光門返回小酉石穴';
      } else if (gCount < 2) {
        this.stageSubtitle = `沁州巷・採摘櫻桃與花蜜 ${gCount}/2`;
      } else if (!cooked) {
        this.stageSubtitle = '材料齊全！回中央銅鍋按 E 熬煮「櫻桃饎酪蜜」';
      } else {
        this.stageSubtitle = '酪蜜熬好啦！赴北方石桌偷換食盤（E）化解師兄弟賭氣';
      }
      this.emitHud(true);
    };

    const mats = [
      { x: -6.8, z: -2.4, label: '熟櫻桃果', col: 0xff5a79 },
      { x: 7.4, z: -2.4, label: '山野花蜜', col: 0xffd166 },
    ];
    mats.forEach((m, idx) => {
      const orb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.48),
        new THREE.MeshStandardMaterial({ color: m.col, emissive: m.col, emissiveIntensity: 0.6 })
      );
      orb.position.set(m.x, 1.35, m.z);
      this.stageRoot.add(orb);
      this.addObjectiveBeacon(m.x, 2.45, m.z, m.col, () => !got[idx], 0.24);
      this.addInteractable(
        orb,
        `按 E 採得「${m.label}」`,
        3.2,
        () => {
          if (got[idx]) return;
          got[idx] = true;
          orb.visible = false;
          this.spawnBurst(new THREE.Vector3(m.x, 1.4, m.z), m.col, 20, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', got.every(Boolean) ? '齊全啦！回中央銅鍋熬櫻桃酪！' : `採到「${m.label}」囉！（1/2）`);
          syncSubtitle();
        },
        () => !got[idx]
      );
    });

    // 中央銅鍋
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 0.85, 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.55, roughness: 0.35 })
    );
    pot.position.set(0, 0.48, -0.5);
    this.stageRoot.add(pot);
    this.addObjectiveBeacon(0, 2.25, -0.5, 0xff9eb5, () => got.every(Boolean) && !cooked, 0.28);
    this.addInteractable(
      pot,
      '按 E 熬煮溫熱「櫻桃饎酪蜜」',
      3.2,
      () => {
        if (cooked || !got.every(Boolean)) return;
        cooked = true;
        this.spawnBurst(new THREE.Vector3(0, 1.4, -0.5), 0xff8da1, 28, 4.8);
        this.sound.playChime(4);
        this.exciteParrot('celebrate', '好甜好香喔！快拿去石桌偷換食盤！');
        syncSubtitle();
      },
      () => got.every(Boolean) && !cooked
    );

    // 北方石桌與背對背賭氣的老木匠師兄弟
    const table = this.addBox(3.4, 0.85, 2.0, 0, 0.42, -6.2, new THREE.MeshStandardMaterial({ color: 0xbfb4a8, roughness: 0.82 }), true, 'obstacle');
    const bro1 = this.addNpcFigure(-2.7, 0, -6.2, 'monk', 0x8d6e63, { rotationY: -Math.PI * 0.5 });
    const bro2 = this.addNpcFigure(2.7, 0, -6.2, 'warrior', 0x6d7f8f, { rotationY: Math.PI * 0.5 });
    this.addObjectiveBeacon(0, 2.4, -6.2, 0xffe082, () => cooked && !seq2Cleared, 0.3);
    this.addInteractable(
      table,
      '按 E 偷換熱騰騰的「櫻桃饎與胡餅」食盤',
      3.5,
      () => {
        if (seq2Cleared) return;
        if (!cooked) {
          this.showSubtitle('老木匠師兄弟', '兩位老師傅背對背哼了一聲：「哼，十年前的帳還沒算完呢！」（先去熬櫻桃酪蜜吧）', 3600);
          return;
        }
        seq2Cleared = true;
        bro1.rotation.y = Math.PI * 0.5;
        bro2.rotation.y = -Math.PI * 0.5;
        this.spawnBurst(new THREE.Vector3(0, 1.5, -6.2), 0xffb7c5, 38, 5.4);
        this.markCleared('seq2');
        this.showSubtitle('老木匠師兄弟', '「……這櫻桃酪蜜，還是當年師父偏心塞給咱倆的那口甜！罷了罷了，來分胡餅吧！」', 5200);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq2', 2200);
      },
      () => !seq2Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq2Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 2 卷・櫻桃饎與胡餅', '採摘櫻桃與花蜜，回中央銅鍋熬煮酪蜜後，偷換北方石桌上的食盤化解十年冷戰！', 6000);
  }

  // =========================================================
  // 續集 第 3 卷〈荷葉碧筩酒〉：江陵月夜荷亭・敬酒笑散三十年執念
  // =========================================================
  private loadSeq3(): void {
    this.clearStage();
    this.currentStage = 'seq3';
    this.sound.setStageMusic('seq3');
    this.stageTitle = '續集 第 3 卷〈荷葉碧筩酒〉';
    this.stageSubtitle = '江陵荷亭・採荷葉與清酒 0/2 → 中央荷亭斟酒';
    this.bugColor = '#67d4b3';
    this.catTime = 0.6;

    this.scene.background = new THREE.Color(0x112420);
    this.scene.fog = new THREE.FogExp2(0x112420, 0.015);

    const moon = new THREE.DirectionalLight(0xc2ffe8, 1.32);
    moon.position.set(12, 24, 12);
    moon.castShadow = true;
    this.stageRoot.add(moon);
    this.stageRoot.add(new THREE.AmbientLight(0x3a6157, 0.8));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.5 };

    // 月夜荷池水面
    const pond = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 76),
      new THREE.MeshStandardMaterial({ color: 0x164a3f, emissive: 0x0a2620, emissiveIntensity: 0.42, roughness: 0.2 })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = -0.35;
    this.stageRoot.add(pond);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8ea89c, roughness: 0.82 });
    this.addBox(9.2, 0.8, 7.6, 0, -0.38, 4.4, stoneMat, true, 'floor');
    this.addBox(7.2, 0.8, 7.2, 0, -0.35, -3.6, stoneMat, true, 'floor');
    this.addBox(3.4, 0.5, 4.2, 0, -0.22, 0.2, stoneMat, true, 'bridge');
    this.addBox(5.2, 0.7, 5.0, -8.2, -0.3, -3.6, stoneMat, true, 'floor');
    this.addBox(5.2, 0.7, 5.0, 8.2, -0.3, -3.6, stoneMat, true, 'floor');
    this.addBox(3.8, 0.45, 2.2, -4.4, -0.2, -3.6, stoneMat, true, 'bridge');
    this.addBox(3.8, 0.45, 2.2, 4.4, -0.2, -3.6, stoneMat, true, 'bridge');

    this.addModelProp('pavilion', 0, 0.05, -5.6, { targetHeight: 5.2, noCollider: true });
    this.addLantern(-3.2, 0, 2.4, 0x9ef0d2, 1.8, 14);
    this.addLantern(3.2, 0, 2.4, 0x9ef0d2, 1.8, 14);

    // 荷葉裝飾點綴池面
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.1, 0.08, 14),
        new THREE.MeshStandardMaterial({ color: 0x2f8a68, roughness: 0.7 })
      );
      pad.position.set(Math.cos(ang) * 11.5, -0.3, Math.sin(ang) * 8.0 - 2.0);
      this.stageRoot.add(pad);
    }

    const got = [false, false];
    let poured = false;
    let seq3Cleared = false;
    const syncSubtitle = () => {
      const gCount = got.filter(Boolean).length;
      if (seq3Cleared) {
        this.stageSubtitle = '翠螢升月・執念笑散，可由金色光門返回小酉石穴';
      } else if (gCount < 2) {
        this.stageSubtitle = `江陵荷亭・採荷葉與清酒 ${gCount}/2`;
      } else if (!poured) {
        this.stageSubtitle = '備齊啦！回中央荷亭斟製「荷葉碧筩酒」（E）';
      } else {
        this.stageSubtitle = '碧筩酒清芬透心！敬予荷亭書生（E 或 Q）笑散執念';
      }
      this.emitHud(true);
    };

    const items = [
      { x: -8.2, z: -3.6, label: '碧翠荷葉連莖', col: 0x52e0a5 },
      { x: 8.2, z: -3.6, label: '洞庭清酒壺', col: 0xb2e3ff },
    ];
    items.forEach((it, idx) => {
      const mesh = new THREE.Mesh(
        idx === 0 ? new THREE.ConeGeometry(0.68, 0.45, 12) : new THREE.CylinderGeometry(0.32, 0.45, 0.9, 14),
        new THREE.MeshStandardMaterial({ color: it.col, emissive: it.col, emissiveIntensity: 0.5 })
      );
      mesh.position.set(it.x, 1.3, it.z);
      this.stageRoot.add(mesh);
      this.addObjectiveBeacon(it.x, 2.45, it.z, it.col, () => !got[idx], 0.24);
      this.addInteractable(
        mesh,
        `按 E 拾取「${it.label}」`,
        3.2,
        () => {
          if (got[idx]) return;
          got[idx] = true;
          mesh.visible = false;
          this.spawnBurst(new THREE.Vector3(it.x, 1.4, it.z), it.col, 20, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', got.every(Boolean) ? '齊全啦！回荷亭斟碧筩酒！' : `拿到「${it.label}」囉！（1/2）`);
          syncSubtitle();
        },
        () => !got[idx]
      );
    });

    // 中央斟酒石案
    const desk = this.addBox(2.2, 0.85, 1.4, 0, 0.48, -2.6, stoneMat, true, 'obstacle');
    this.addObjectiveBeacon(0, 2.25, -2.6, 0xffe082, () => got.every(Boolean) && !poured, 0.28);
    this.addInteractable(
      desk,
      '按 E 斟酒製成「荷葉碧筩杯」',
      3.2,
      () => {
        if (poured || !got.every(Boolean)) return;
        poured = true;
        this.spawnBurst(new THREE.Vector3(0, 1.4, -2.6), 0x8ef5cf, 26, 4.6);
        this.sound.playChime(4);
        this.exciteParrot('celebrate', '好涼快好香喔！快拿去敬書生！');
        syncSubtitle();
      },
      () => got.every(Boolean) && !poured
    );

    // 書生幽魂
    const scholar = this.addNpcFigure(0, 0.06, -5.0, 'warrior', 0xa8d8c8, { rotationY: 0 });
    this.addObjectiveBeacon(0, 2.8, -5.0, 0x9ef0d2, () => poured && !seq3Cleared, 0.3);
    this.addInteractable(
      scholar,
      '按 E（或 Q）向書生敬上碧筩酒',
      3.4,
      () => {
        if (seq3Cleared) return;
        if (!poured) {
          this.showSubtitle('江陵書生', '「三十年了，總覺得差了一句絕妙好詩……若有一杯荷風清酒，或許能想通吧。」', 3800);
          return;
        }
        seq3Cleared = true;
        scholar.visible = false;
        this.spawnBurst(new THREE.Vector3(0, 1.6, -5.0), 0x9effdb, 42, 6.0);
        this.sound.playChime(5);
        this.markCleared('seq3');
        this.showSubtitle('江陵書生', '「哈哈！捧片荷葉喝口涼風，原來這整片月夜荷塘就是我寫不出的好詩！」', 5200);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq3', 2200);
      },
      () => !seq3Cleared
    );

    this.addStageReturnPortal(0, 0.06, 5.2, () => seq3Cleared);
    this.stageResetPos.set(0, 0.25, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 3 卷・荷葉碧筩酒', '踏荷石採得荷葉與清酒，於中央荷亭斟酒後敬予書生（E 或 Q）！', 6000);
  }

  // =========================================================
  // 續集 第 4 卷〈龍膏酒暖寒〉：淮南寒夜渡口・調暖酒喚醒老腳夫
  // =========================================================
  private loadSeq4(): void {
    this.clearStage();
    this.currentStage = 'seq4';
    this.sound.setStageMusic('seq4');
    this.stageTitle = '續集 第 4 卷〈龍膏酒暖寒〉';
    this.stageSubtitle = '淮南寒夜渡口・蒐集龍膏與米酒 0/2 → 銅爐溫酒';
    this.bugColor = '#8eaac4';
    this.catTime = 0.7;

    this.scene.background = new THREE.Color(0x111d29);
    this.scene.fog = new THREE.FogExp2(0x111d29, 0.017);

    const light = new THREE.DirectionalLight(0xc2dcf2, 1.3);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x3a5166, 0.78));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    // 寒江水面與渡口木棧
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 76),
      new THREE.MeshStandardMaterial({ color: 0x162f45, emissive: 0x091624, emissiveIntensity: 0.4, roughness: 0.24 })
    );
    river.rotation.x = -Math.PI / 2;
    river.position.y = -0.5;
    this.stageRoot.add(river);

    const pierTex = makeInkTexture('寒渡木棧', '#5a4a3f', '#362c25', 'wood', this.maxAnisotropy);
    this.addBox(22, 0.9, 14, 0, -0.45, 2.0, new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.88 }), true, 'floor');
    this.addBox(6.8, 0.9, 8.2, 0, -0.45, -7.2, new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.88 }), true, 'bridge');
    this.addLantern(-3.6, 0, 1.0, 0xff9d47, 2.0, 16);
    this.addLantern(3.6, 0, 1.0, 0xff9d47, 2.0, 16);
    this.addLantern(-2.6, 0, -8.5, 0xffc470, 1.9, 15);

    const got = [false, false];
    let warmed = false;
    let seq4Cleared = false;
    const syncSubtitle = () => {
      const c = got.filter(Boolean).length;
      if (seq4Cleared) {
        this.stageSubtitle = '暖酒回春・踏實天明，可由金色光門返回小酉石穴';
      } else if (c < 2) {
        this.stageSubtitle = `淮南寒夜渡口・蒐集龍膏與米酒 ${c}/2`;
      } else if (!warmed) {
        this.stageSubtitle = '材料齊全！至中央銅爐按 E 溫成「龍膏暖酒」';
      } else {
        this.stageSubtitle = '酒暖生香！赴北岸渡頭送予老腳夫（E）';
      }
      this.emitHud(true);
    };

    const mats = [
      { x: -7.6, z: 0.5, label: '黑亮龍膏', col: 0x5c476e },
      { x: 7.6, z: 0.5, label: '陳釀米酒', col: 0xffe4a1 },
    ];
    mats.forEach((m, idx) => {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.56, 0.98, 16),
        new THREE.MeshStandardMaterial({ color: m.col, emissive: m.col, emissiveIntensity: 0.45, roughness: 0.3 })
      );
      jar.position.set(m.x, 0.95, m.z);
      this.stageRoot.add(jar);
      this.addObjectiveBeacon(m.x, 2.35, m.z, m.col, () => !got[idx], 0.24);
      this.addInteractable(
        jar,
        `按 E 取得「${m.label}」`,
        3.2,
        () => {
          if (got[idx]) return;
          got[idx] = true;
          jar.visible = false;
          this.spawnBurst(new THREE.Vector3(m.x, 1.2, m.z), m.col, 20, 4.4);
          this.sound.playChime(idx + 1);
          this.exciteParrot('action', got.every(Boolean) ? '齊全啦！回中央銅爐溫酒！' : `拿到「${m.label}」囉！（1/2）`);
          syncSubtitle();
        },
        () => !got[idx]
      );
    });

    // 中央暖酒銅爐
    const brazier = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 0.8, 0.88, 16),
      new THREE.MeshStandardMaterial({ color: 0xaa6633, emissive: 0x55220a, emissiveIntensity: 0.5, metalness: 0.5, roughness: 0.38 })
    );
    brazier.position.set(0, 0.44, 0.6);
    this.stageRoot.add(brazier);
    this.addObjectiveBeacon(0, 2.25, 0.6, 0xffaa44, () => got.every(Boolean) && !warmed, 0.28);
    this.addInteractable(
      brazier,
      '按 E 調溫醇香「龍膏暖酒」',
      3.2,
      () => {
        if (warmed || !got.every(Boolean)) return;
        warmed = true;
        this.spawnBurst(new THREE.Vector3(0, 1.4, 0.6), 0xffb357, 28, 4.8);
        this.sound.playChime(4);
        this.exciteParrot('celebrate', '熱騰騰的龍膏酒好囉！快送給老腳夫！');
        syncSubtitle();
      },
      () => got.every(Boolean) && !warmed
    );

    // 老腳夫
    const porter = this.addNpcFigure(0, 0, -8.4, 'monk', 0x7b8a99, { rotationY: 0 });
    this.addObjectiveBeacon(0, 2.8, -8.4, 0xffe082, () => warmed && !seq4Cleared, 0.3);
    this.addInteractable(
      porter,
      '按 E 送上熱騰騰的「龍膏暖酒」',
      3.4,
      () => {
        if (seq4Cleared) return;
        if (!warmed) {
          this.showSubtitle('老腳夫', '「嘶……賣了棉衣買的夢早就醒了，手腳冷得發僵。能有一碗熱酒就好了……」', 3800);
          return;
        }
        seq4Cleared = true;
        this.scene.background = new THREE.Color(0x2d3f52);
        this.spawnBurst(new THREE.Vector3(0, 1.5, -8.4), 0xffcb66, 38, 5.4);
        this.markCleared('seq4');
        this.showSubtitle('老腳夫', '「哈哈！這口黑亮龍膏暖透骨子啦！明天一早我照樣精神滿滿渡江去！」', 5200);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq4', 2200);
      },
      () => !seq4Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq4Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 4 卷・龍膏酒暖寒', '蒐集黑亮龍膏與陳釀米酒，至中央銅爐溫成暖酒後送予北岸老腳夫！', 6000);
  }

  // =========================================================
  // 續集 第 5 卷〈波斯三勒漿〉：南海胡商酒館・三果釀漿替老胡商醒酒
  // =========================================================
  private loadSeq5(): void {
    this.clearStage();
    this.currentStage = 'seq5';
    this.sound.setStageMusic('seq5');
    this.stageTitle = '續集 第 5 卷〈波斯三勒漿〉';
    this.stageSubtitle = '南海商館・收集三勒果 0/3 → 中央石臼釀漿';
    this.bugColor = '#f2b56b';
    this.catTime = 0.52;

    this.scene.background = new THREE.Color(0x261a14);
    this.scene.fog = new THREE.FogExp2(0x261a14, 0.015);

    const light = new THREE.DirectionalLight(0xffdca8, 1.38);
    light.position.set(12, 22, 12);
    light.castShadow = true;
    this.stageRoot.add(light);
    this.stageRoot.add(new THREE.AmbientLight(0x705344, 0.8));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const tileTex = makeInkTexture('波斯商館', '#6e4e3d', '#422c21', 'tiles', this.maxAnisotropy);
    tileTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.88 }), true, 'floor');
    this.addLantern(-7.4, 0, -4.5, 0xff9e54, 2.0, 16);
    this.addLantern(7.4, 0, -4.5, 0xff9e54, 2.0, 16);
    this.addLantern(-5.6, 0, 4.2, 0xffc86b, 1.8, 14);
    this.addLantern(5.6, 0, 4.2, 0xffc86b, 1.8, 14);

    let fruits = 0;
    let brewed = false;
    let seq5Cleared = false;
    const syncSubtitle = () => {
      if (seq5Cleared) {
        this.stageSubtitle = '三勒醒神・海途再啟，可由金色光門返回小酉石穴';
      } else if (fruits < 3) {
        this.stageSubtitle = `南海商館・收集三勒果 ${fruits}/3`;
      } else if (!brewed) {
        this.stageSubtitle = '三果齊全！回中央石臼按 E 釀製「波斯三勒漿」';
      } else {
        this.stageSubtitle = '三勒漿甘香醒神！端予北方老胡商（E）醒酒開智';
      }
      this.emitHud(true);
    };

    const fruitDefs = [
      { x: -8.2, z: -2.0, label: '訶黎勒果', col: 0x99d98c },
      { x: 0.0, z: -8.4, label: '毗黎勒果', col: 0xffd166 },
      { x: 8.2, z: -2.0, label: '庵摩勒果', col: 0xff9973 },
    ];
    fruitDefs.forEach((f, idx) => {
      const done = { v: false };
      this.addBox(2.2, 0.85, 1.6, f.x, 0.42, f.z, new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }), true, 'obstacle');
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 16, 12),
        new THREE.MeshStandardMaterial({ color: f.col, emissive: f.col, emissiveIntensity: 0.55 })
      );
      orb.position.set(f.x, 1.38, f.z);
      this.stageRoot.add(orb);
      this.addObjectiveBeacon(f.x, 2.5, f.z, f.col, () => !done.v, 0.24);
      this.addInteractable(
        orb,
        `按 E 採得「${f.label}」`,
        3.2,
        () => {
          if (done.v) return;
          done.v = true;
          orb.visible = false;
          fruits++;
          this.spawnBurst(new THREE.Vector3(f.x, 1.4, f.z), f.col, 18, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', fruits < 3 ? `找到「${f.label}」囉！（${fruits}/3）` : '三果齊啦！回中央石臼釀三勒漿！');
          syncSubtitle();
        },
        () => !done.v
      );
    });

    // 中央石臼
    const mortar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 0.9, 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0x9fa3a8, roughness: 0.7 })
    );
    mortar.position.set(0, 0.48, -1.0);
    this.stageRoot.add(mortar);
    this.addObjectiveBeacon(0, 2.35, -1.0, 0xffd166, () => fruits >= 3 && !brewed, 0.28);
    this.addInteractable(
      mortar,
      '按 E 釀製甘涼醒神的「波斯三勒漿」',
      3.2,
      () => {
        if (brewed || fruits < 3) return;
        brewed = true;
        this.spawnBurst(new THREE.Vector3(0, 1.45, -1.0), 0xffe082, 28, 4.8);
        this.sound.playChime(4);
        this.exciteParrot('celebrate', '清涼好喝的三勒漿釀好囉！快端給老胡商！');
        syncSubtitle();
      },
      () => fruits >= 3 && !brewed
    );

    // 沉船老胡商
    const merchant = this.addNpcFigure(4.2, 0, -6.2, 'warrior', 0xc27b3a, { rotationY: -0.45 });
    this.addObjectiveBeacon(4.2, 2.8, -6.2, 0xffe082, () => brewed && !seq5Cleared, 0.3);
    this.addInteractable(
      merchant,
      '按 E 敬上「波斯三勒漿」替老胡商醒酒',
      3.4,
      () => {
        if (seq5Cleared) return;
        if (!brewed) {
          this.showSubtitle('老胡商', '「嗝……船沉了，整倉香料全沒了……只有家鄉的三勒漿能讓我清醒過來吧。」', 3800);
          return;
        }
        seq5Cleared = true;
        this.spawnBurst(new THREE.Vector3(4.2, 1.5, -6.2), 0xffe082, 36, 5.4);
        this.markCleared('seq5');
        this.showSubtitle('老胡商', '「哇！一口甘涼透頂，腦袋全清亮了！走，咱們挑好木頭重新造一條新大船！」', 5200);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq5', 2200);
      },
      () => !seq5Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.0, () => seq5Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 5 卷・波斯三勒漿', '收齊商館 3 種異果，回中央石臼釀成「波斯三勒漿」後端予老胡商醒酒！', 6000);
  }

  // =========================================================
  // 續集 第 6 卷〈假仙夜飛〉：長安廢園古槐・飛丸打落蠶絲滑輪
  // =========================================================
  private loadSeq6(): void {
    this.clearStage();
    this.currentStage = 'seq6';
    this.sound.setStageMusic('seq6');
    this.stageTitle = '續集 第 6 卷〈假仙夜飛〉';
    this.stageSubtitle = '長安廢園・舉鏡崖辨明無靈光，擊落古槐滑輪 0/2';
    this.bugColor = '#b9b0f2';
    this.catTime = 0.6;

    this.scene.background = new THREE.Color(0x161b26);
    this.scene.fog = new THREE.FogExp2(0x161b26, 0.016);

    const moon = new THREE.DirectionalLight(0xd1dcff, 1.32);
    moon.position.set(12, 24, 12);
    moon.castShadow = true;
    this.stageRoot.add(moon);
    this.stageRoot.add(new THREE.AmbientLight(0x4a526e, 0.78));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const groundTex = makeInkTexture('廢園青磚', '#464d59', '#2b3038', 'tiles', this.maxAnisotropy);
    groundTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.9 }), true, 'floor');
    this.addModelProp('tree', -8.0, 0, -4.8, { targetHeight: 6.2, tintColor: 0x7c8e78, colliderRadius: 1.4 });
    this.addModelProp('tree', 8.0, 0, -4.8, { targetHeight: 6.2, tintColor: 0x7c8e78, colliderRadius: 1.4 });
    this.addLantern(-4.2, 0, 2.0, 0xffd180, 1.8, 14);
    this.addLantern(4.2, 0, 2.0, 0xffd180, 1.8, 14);

    // 軟草堆與半空吊著的「假仙」
    const hay = this.addBox(3.4, 0.65, 2.4, 0, 0.32, -4.8, new THREE.MeshStandardMaterial({ color: 0xc9a857, roughness: 0.95 }), false, 'obstacle');
    const fakeImmortal = this.addNpcFigure(0, 3.2, -4.8, 'monk', 0xebe6d8, { rotationY: 0 });
    this.addInteractable(
      hay,
      '按 Q 舉鏡崖檢驗「夜飛仙人」有無靈光',
      4.8,
      () => {
        this.showSubtitle('鏡崖鑑定', '鏡中乾乾淨淨、半點靈光也沒有！快抬頭敲掉兩側古槐樹梢上的「蠶絲滑輪」！', 4000);
        this.sound.playChime(2);
      },
      () => !seq6Cleared
    );

    let broken = 0;
    let seq6Cleared = false;
    this.dynamicUpdaters.push((t) => {
      if (!seq6Cleared) {
        fakeImmortal.position.y = 3.2 + Math.sin(t * 1.8) * 0.4;
        fakeImmortal.position.x = Math.sin(t * 1.1) * 1.6;
      } else {
        fakeImmortal.position.y = THREE.MathUtils.lerp(fakeImmortal.position.y, 0.42, 0.08);
        fakeImmortal.position.x = THREE.MathUtils.lerp(fakeImmortal.position.x, 0, 0.08);
      }
    });

    const syncSubtitle = () => {
      if (seq6Cleared) {
        this.stageSubtitle = '假仙跌進草堆！真相大白，可由金色光門返回小酉石穴';
      } else {
        this.stageSubtitle = `長安廢園・擊落兩側古槐蠶絲滑輪 ${broken}/2`;
      }
      this.emitHud(true);
    };

    const pulleys = [
      { x: -6.4, y: 3.1, z: -4.2, label: '西槐蠶絲滑輪' },
      { x: 6.4, y: 3.1, z: -4.2, label: '東槐蠶絲滑輪' },
    ];
    pulleys.forEach((p, idx) => {
      const done = { v: false };
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.16, 10, 20),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x9aa8ff, emissiveIntensity: 0.72 })
      );
      wheel.position.set(p.x, p.y, p.z);
      this.stageRoot.add(wheel);
      this.addObjectiveBeacon(p.x, p.y + 1.25, p.z, 0xc7d2fe, () => !done.v, 0.25);
      this.dynamicUpdaters.push((t) => {
        if (!done.v) wheel.rotation.z = t * 2.2;
      });

      const breakPulley = () => {
        if (done.v) return;
        done.v = true;
        wheel.visible = false;
        wheel.userData.isTarget = false;
        broken++;
        this.spawnBurst(new THREE.Vector3(p.x, p.y, p.z), 0xe2e8f0, 22, 4.8);
        this.sound.playChime(idx + 3);
        if (broken >= 2) {
          seq6Cleared = true;
          this.scene.background = new THREE.Color(0x283347);
          this.spawnBurst(new THREE.Vector3(0, 1.2, -4.8), 0xffe082, 36, 5.6);
          this.markCleared('seq6');
          this.exciteParrot('celebrate', '嘎嘎！假仙摔進軟草堆囉！');
          this.showSubtitle('假仙', '「哎喲我的屁股！別打別打，這只是兩顆蠶絲滑輪……我這就老實去木匠坊打工！」', 5200);
          this.openClearedStoryAfterPause('seq6', 2300);
        } else {
          this.exciteParrot('action', '打掉一顆滑輪囉！再去敲另外一側！');
        }
        syncSubtitle();
      };
      wheel.userData.isTarget = true;
      wheel.userData.isReal = true;
      wheel.userData.onHit = breakPulley;
      this.addInteractable(wheel, `按 E（或飛丸）擊落「${p.label}」`, 4.2, breakPulley, () => !done.v);
    });

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq6Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 6 卷・假仙夜飛', '按【Q】鏡崖確認假仙毫無靈光，再以飛丸（左鍵 / J）或【E】擊落古槐兩處蠶絲滑輪！', 6000);
  }

  // =========================================================
  // 續集 第 7 卷〈石佛流血淚〉：沁州山廟・貓瞳辨日光與紫草蜂蠟槽
  // =========================================================
  private loadSeq7(): void {
    this.clearStage();
    this.currentStage = 'seq7';
    this.sound.setStageMusic('seq7');
    this.stageTitle = '續集 第 7 卷〈石佛流血淚〉';
    this.stageSubtitle = '沁州山廟・查驗紫草蜂蠟槽 0/2 → 公布真相';
    this.bugColor = '#e58787';
    this.catTime = 0.22;

    this.scene.background = new THREE.Color(0x3a3236);
    this.scene.fog = new THREE.FogExp2(0x3a3236, 0.014);

    const noonSun = new THREE.DirectionalLight(0xfff1cc, 1.65);
    noonSun.position.set(6, 28, 12);
    noonSun.castShadow = true;
    this.stageRoot.add(noonSun);
    this.stageRoot.add(new THREE.AmbientLight(0x7a6a66, 0.85));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const stoneTex = makeInkTexture('山廟青石', '#786e67', '#4f4640', 'tiles', this.maxAnisotropy);
    stoneTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');
    this.addModelProp('temple', 0, 0, -8.8, { targetHeight: 6.2, noCollider: true });

    // 階前竹簍黑貓（提示正午烈陽）
    const cat = this.addModelProp('cat', -3.6, 0, 0.8, { targetHeight: 0.72, noCollider: true });
    this.addInteractable(cat, '按 E 觀察黑貓縮成細線的瞳孔', 2.8, () => {
      this.showSubtitle('竹簍黑貓', '喵～太陽正烈，我的瞳孔都縮成一條細線了！快縮小去看看石佛左右兩側的眼槽吧。', 4000);
      this.sound.playChime(1);
    });

    const checked = [false, false];
    let seq7Cleared = false;
    const syncSubtitle = () => {
      const c = checked.filter(Boolean).length;
      if (seq7Cleared) {
        this.stageSubtitle = '真相大白・虛驚盡散，可由金色光門返回小酉石穴';
      } else if (c < 2) {
        this.stageSubtitle = `沁州山廟・查驗紫草蜂蠟槽 ${c}/2`;
      } else {
        this.stageSubtitle = '兩處紅蠟破綻齊全！至中央告示碑按 E 公布真相';
      }
      this.emitHud(true);
    };

    const waxDefs = [
      { x: -3.2, z: -4.2, label: '左眼紫草蜂蠟槽' },
      { x: 3.2, z: -4.2, label: '右眼紫草蜂蠟槽' },
    ];
    waxDefs.forEach((w, idx) => {
      const drop = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.45),
        new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0x9c1b26, emissiveIntensity: 0.75 })
      );
      drop.position.set(w.x, 1.35, w.z);
      this.stageRoot.add(drop);
      this.addObjectiveBeacon(w.x, 2.45, w.z, 0xff8a8a, () => !checked[idx], 0.24);
      this.addInteractable(
        drop,
        `按 E（建議按 C 縮小細看）查驗「${w.label}」`,
        3.2,
        () => {
          if (checked[idx]) return;
          checked[idx] = true;
          drop.visible = false;
          this.spawnBurst(new THREE.Vector3(w.x, 1.4, w.z), 0xff8a8a, 20, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', checked.every(Boolean) ? '都是融化的紅蠟！快去中央告示碑說真相！' : '查出一滴紫草蜂蠟囉！（1/2）');
          syncSubtitle();
        },
        () => !checked[idx]
      );
    });

    // 中央告示碑
    const stele = this.addModelProp('tablet', 0, 0, -1.2, { targetHeight: 2.2, tintColor: 0xc2b8ae, colliderRadius: 0.68 });
    this.addObjectiveBeacon(0, 3.0, -1.2, 0xffe082, () => checked.every(Boolean) && !seq7Cleared, 0.3);
    this.addInteractable(
      stele,
      '按 E 公布真相：「血淚」只是烈陽融化的紫草蜂蠟',
      3.2,
      () => {
        if (seq7Cleared || !checked.every(Boolean)) return;
        seq7Cleared = true;
        this.scene.background = new THREE.Color(0x4b5c6e);
        this.spawnBurst(new THREE.Vector3(0, 1.8, -1.2), 0xffe082, 36, 5.4);
        this.markCleared('seq7');
        this.showSubtitle('沁州山廟', '「原來只是太陽太毒曬融了紅蠟！」香客們笑成一片，山廟重歸朗朗清寧。', 5000);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq7', 2200);
      },
      () => checked.every(Boolean) && !seq7Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq7Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 7 卷・石佛流血淚', '觀察階前黑貓後查驗兩處紅色「紫草蜂蠟槽」，再於中央告示碑公布真相！', 6000);
  }

  // =========================================================
  // 續集 第 9 卷〈鬼火引路樹〉：淮南古槐義莊・敲落夜光木見小貓頭鷹
  // =========================================================
  private loadSeq9(): void {
    this.clearStage();
    this.currentStage = 'seq9';
    this.sound.setStageMusic('seq9');
    this.stageTitle = '續集 第 9 卷〈鬼火引路樹〉';
    this.stageSubtitle = '淮南古槐林・敲落發光腐朽夜光木 0/3';
    this.bugColor = '#82e0aa';
    this.catTime = 0.65;

    this.scene.background = new THREE.Color(0x121f1c);
    this.scene.fog = new THREE.FogExp2(0x121f1c, 0.017);

    const moon = new THREE.DirectionalLight(0xc2f2d8, 1.3);
    moon.position.set(12, 22, 12);
    moon.castShadow = true;
    this.stageRoot.add(moon);
    this.stageRoot.add(new THREE.AmbientLight(0x3a544c, 0.78));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const groundTex = makeInkTexture('夜林苔石', '#3c4f46', '#222e28', 'stone', this.maxAnisotropy);
    groundTex.repeat.set(5, 5);
    this.addBox(30, 0.8, 28, 0, -0.4, -0.5, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92 }), true, 'floor');
    const centerTree = this.addModelProp('tree', 0, 0, -5.8, { targetHeight: 6.4, tintColor: 0x5f7d6e, colliderRadius: 1.5 });
    this.addModelProp('tree', -8.4, 0, -2.8, { targetHeight: 5.5, tintColor: 0x536e61, colliderRadius: 1.3 });
    this.addModelProp('tree', 8.4, 0, -2.8, { targetHeight: 5.5, tintColor: 0x536e61, colliderRadius: 1.3 });

    let knocked = 0;
    let seq9Cleared = false;
    const syncSubtitle = () => {
      if (seq9Cleared) {
        this.stageSubtitle = '雛梟安眠・夜路清寧，可由金色光門返回小酉石穴';
      } else if (knocked < 3) {
        this.stageSubtitle = `淮南古槐林・敲落發光腐朽夜光木 ${knocked}/3`;
      } else {
        this.stageSubtitle = '幽綠磷光已退！走近中央古槐樹洞按 E 看見驚喜';
      }
      this.emitHud(true);
    };

    const woodDefs = [
      { x: -6.8, y: 2.2, z: -2.2, label: '西槐夜光木' },
      { x: 0.0, y: 2.6, z: -3.2, label: '中槐夜光木' },
      { x: 6.8, y: 2.2, z: -2.2, label: '東槐夜光木' },
    ];
    woodDefs.forEach((w, idx) => {
      const done = { v: false };
      const log = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.42, 0.42),
        new THREE.MeshStandardMaterial({ color: 0x6bffa8, emissive: 0x26b368, emissiveIntensity: 0.9 })
      );
      log.position.set(w.x, w.y, w.z);
      this.stageRoot.add(log);
      this.addObjectiveBeacon(w.x, w.y + 1.15, w.z, 0x82e0aa, () => !done.v, 0.24);
      this.dynamicUpdaters.push((t) => {
        if (!done.v) log.rotation.y = Math.sin(t * 1.4 + idx) * 0.35;
      });
      const knock = () => {
        if (done.v) return;
        done.v = true;
        log.visible = false;
        log.userData.isTarget = false;
        knocked++;
        this.spawnBurst(new THREE.Vector3(w.x, w.y, w.z), 0x82e0aa, 20, 4.4);
        this.sound.playChime(idx + 2);
        this.exciteParrot('action', knocked < 3 ? `敲掉一塊腐木啦！（${knocked}/3）` : '綠光消散啦！快去看看中央樹洞！');
        syncSubtitle();
      };
      log.userData.isTarget = true;
      log.userData.isReal = true;
      log.userData.onHit = knock;
      this.addInteractable(log, `按 E（或飛丸）敲落「${w.label}」`, 3.6, knock, () => !done.v);
    });

    // 樹洞裡一窩圓滾滾的小貓頭鷹（三雙暖黃眼睛）
    const owlGroup = new THREE.Group();
    owlGroup.position.set(0, 1.3, -4.1);
    for (let i = -1; i <= 1; i++) {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xa68966, roughness: 0.85 })
      );
      body.position.set(i * 0.62, 0, 0);
      owlGroup.add(body);
      [-0.09, 0.09].forEach((ex) => {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.06, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe066 })
        );
        eye.position.set(i * 0.62 + ex, 0.06, 0.24);
        owlGroup.add(eye);
      });
    }
    this.stageRoot.add(owlGroup);
    this.addObjectiveBeacon(0, 2.7, -4.1, 0xffe082, () => knocked >= 3 && !seq9Cleared, 0.3);
    this.addInteractable(
      centerTree,
      '按 E 輕聲查看古槐樹洞裡的小貓頭鷹',
      3.8,
      () => {
        if (seq9Cleared || knocked < 3) return;
        seq9Cleared = true;
        this.scene.background = new THREE.Color(0x1f3638);
        this.spawnBurst(new THREE.Vector3(0, 1.6, -4.1), 0xffe082, 36, 5.4);
        this.markCleared('seq9');
        this.showSubtitle('一窩小貓頭鷹', '「咕咕～！」原來哪裡有什麼鬼火，只是三隻圓滾滾的小貓頭鷹在樹洞裡眨巴眼睛呢！', 5200);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq9', 2200);
      },
      () => knocked >= 3 && !seq9Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq9Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 9 卷・鬼火引路樹', '用飛丸（左鍵 / J）或按【E】敲落 3 塊發綠光的夜光木，再去看看中央古槐樹洞！', 6000);
  }

  // =========================================================
  // 續集 第 10 卷〈不死千年龜〉：南海朝暉碼頭・鑑定偽刻放生海龜
  // =========================================================
  private loadSeq10(): void {
    this.clearStage();
    this.currentStage = 'seq10';
    this.sound.setStageMusic('seq10');
    this.stageTitle = '續集 第 10 卷〈不死千年龜〉';
    this.stageSubtitle = '南海碼頭・鑑定海龜偽跡 0/2 → 放歸碧海';
    this.bugColor = '#5dade2';
    this.catTime = 0.28;

    this.scene.background = new THREE.Color(0x284d66);
    this.scene.fog = new THREE.FogExp2(0x284d66, 0.013);

    const sun = new THREE.DirectionalLight(0xffeec2, 1.55);
    sun.position.set(14, 24, 12);
    sun.castShadow = true;
    this.stageRoot.add(sun);
    this.stageRoot.add(new THREE.AmbientLight(0x6389a1, 0.85));
    this.stageBounds = { minX: -14.5, maxX: 14.5, minZ: -13.5, maxZ: 12.0 };

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0x1c759e, emissive: 0x0b3a54, emissiveIntensity: 0.38, roughness: 0.2 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.5;
    this.stageRoot.add(sea);
    this.dynamicUpdaters.push((t) => {
      sea.position.y = -0.5 + Math.sin(t * 1.4) * 0.1;
    });

    const dockTex = makeInkTexture('南海木棧', '#785a40', '#4a3524', 'wood', this.maxAnisotropy);
    this.addBox(16, 1.0, 16, 0, -0.5, 1.2, new THREE.MeshStandardMaterial({ map: dockTex, roughness: 0.85 }), true, 'floor');
    this.addLantern(-5.6, 0, -4.5, 0xffd180, 2.0, 16);
    this.addLantern(5.6, 0, -4.5, 0xffd180, 2.0, 16);

    // 大海龜造型
    const turtle = new THREE.Group();
    turtle.position.set(0, 0.15, -2.8);
    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0x2f6b58, roughness: 0.6 })
    );
    shell.scale.set(1.05, 0.55, 1.25);
    shell.position.y = 0.62;
    turtle.add(shell);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x4b8a6b, roughness: 0.7 })
    );
    head.position.set(0, 0.5, -1.9);
    turtle.add(head);
    [[-1.3, -0.8], [1.3, -0.8], [-1.2, 0.9], [1.2, 0.9]].forEach(([fx, fz]) => {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.18, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x3b7a62, roughness: 0.75 })
      );
      fin.position.set(fx, 0.28, fz);
      turtle.add(fin);
    });
    this.stageRoot.add(turtle);

    const clues = [false, false];
    let seq10Cleared = false;
    this.dynamicUpdaters.push((t) => {
      if (seq10Cleared) {
        turtle.position.z = THREE.MathUtils.lerp(turtle.position.z, -14.0, 0.015);
        turtle.position.y = -0.35 + Math.sin(t * 2.2) * 0.12;
      }
    });

    const syncSubtitle = () => {
      const c = clues.filter(Boolean).length;
      if (seq10Cleared) {
        this.stageSubtitle = '海龜歸海・三十卷全圓滿！可由金色光門返回小酉石穴';
      } else if (c < 2) {
        this.stageSubtitle = `南海碼頭・鑑定海龜偽跡 ${c}/2`;
      } else {
        this.stageSubtitle = '偽跡盡露！按 E 解開草繩，親手放生大海龜！';
      }
      this.emitHud(true);
    };

    const clueDefs = [
      { x: -1.9, z: -2.8, label: '偽刻「貞觀」年號', col: 0xffd166 },
      { x: 1.9, z: -2.8, label: '核桃青皮塗舊痕', col: 0x99d98c },
    ];
    clueDefs.forEach((cl, idx) => {
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42),
        new THREE.MeshStandardMaterial({ color: cl.col, emissive: cl.col, emissiveIntensity: 0.75 })
      );
      marker.position.set(cl.x, 1.45, cl.z);
      this.stageRoot.add(marker);
      this.addObjectiveBeacon(cl.x, 2.45, cl.z, cl.col, () => !clues[idx], 0.24);
      this.addInteractable(
        marker,
        `按 Q（或 E）鑑定「${cl.label}」`,
        3.2,
        () => {
          if (clues[idx]) return;
          clues[idx] = true;
          marker.visible = false;
          this.spawnBurst(new THREE.Vector3(cl.x, 1.45, cl.z), cl.col, 20, 4.4);
          this.sound.playChime(idx + 2);
          this.exciteParrot('action', clues.every(Boolean) ? '抓包啦！快放海龜回大海游！' : `發現「${cl.label}」囉！（1/2）`);
          syncSubtitle();
        },
        () => !clues[idx]
      );
    });

    this.addObjectiveBeacon(0, 2.45, -2.8, 0x80e5ff, () => clues.every(Boolean) && !seq10Cleared, 0.34);
    this.addInteractable(
      turtle,
      '按 E 解開草繩・將大海龜放歸碧海！',
      3.8,
      () => {
        if (seq10Cleared || !clues.every(Boolean)) return;
        seq10Cleared = true;
        this.spawnBurst(new THREE.Vector3(0, 1.2, -5.2), 0x80e5ff, 44, 6.2);
        this.sound.playSealStamp();
        this.markCleared('seq10');
        this.exciteParrot('celebrate', '嘎——！三十卷全都做完通關啦！');
        this.showSubtitle('南海碼頭', '偽跡盡散，海龜自在滑入碧波萬頃之中！《小酉千卷禪意》前集二十卷、續集十卷全數圓滿！', 5600);
        syncSubtitle();
        this.openClearedStoryAfterPause('seq10', 2400);
      },
      () => clues.every(Boolean) && !seq10Cleared
    );

    this.addStageReturnPortal(0, 0.02, 5.2, () => seq10Cleared);
    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.showSubtitle('續集 第 10 卷・不死千年龜', '先按【Q】或【E】鑑定龜殼兩處破綻，再親手將海龜放生回碧藍大海！', 6000);
  }

  // =========================================================
  // 關卡 2：第 4 卷〈胸中亭榭〉
  // =========================================================
  private loadVol4(): void {
    this.clearStage();
    this.currentStage = 'vol4';
    this.sound.setStageMusic('vol4');
    this.stageTitle = '第一部・第 4 卷〈胸中亭榭〉';
    this.stageSubtitle = '曲江廢園・【拓】三格上限與 2D 貼牆';
    this.bugColor = '#5bd1b0';
    this.catTime = 0.55;

    this.scene.background = new THREE.Color(0x28201b);
    this.scene.fog = new THREE.FogExp2(0x28201b, 0.017);

    const dusk = new THREE.DirectionalLight(0xffbd7d, 1.3);
    dusk.position.set(14, 22, -10);
    dusk.castShadow = true;
    this.stageRoot.add(dusk);

    this.stageBounds = { minX: -6.2, maxX: 22.8, minZ: -14.6, maxZ: 9.2 };
    this.miniMapRadius = 24.5;

    const stoneTex = makeInkTexture('', '#594e43', '#2f271f', 'stone', this.maxAnisotropy);
    this.addBox(12, 1, 10, 0, -0.5, 4, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x1a373c, roughness: 0.22, metalness: 0.15 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -0.32;
    this.stageRoot.add(water);
    this.addBox(8, 1, 8, 0, -0.5, -10, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');
    this.addBox(9, 1, 9, 12, 1.2, -10, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');

    // 亭榭置於望月平台旁石座
    this.addBox(6, 2.2, 6, 19.5, 0.6, -10, 0x52493e, true, 'floor');
    this.addModelProp('pavilion', 19.5, 1.7, -10, { targetHeight: 5.0, colliderRadius: 2.3 });
    this.addModelProp('tree', -4.5, 0, -10, { targetHeight: 4.8, colliderRadius: 1.3 });
    const wangLinu = this.addNpcFigure(-3.6, 0, 2.5, 'warrior', 0x3b4d47, { rotationY: 0.5 });
    this.addNpcStoryDialogue(wangLinu, '按 E 聆聽王力奴的心聲', '王力奴', [
      '「我從前最愛在曲江邊掃落葉曬太陽。可園子塌的那年，韋郎捨不得它沒了，就把水榭、假山、飛簷全拓在了我背上。」',
      '「下雨天背上發沉，像整池曲江水都壓在骨頭裡……阿白，你若要拓去搭橋，千萬別把整座園子都留在自己皮膚上。」',
      '「等上了望月樓挖出那塊殘碑，或許韋郎就肯放過這座廢園，也肯放過我了吧。」',
    ]);

    const motifs = [
      { name: '水榭曲橋', x: -3.2, z: 5.5 },
      { name: '假山石階', x: 3.2, z: 5.5 },
      { name: '青綠飛簷', x: 3.5, z: 2.0 },
    ];
    motifs.forEach((m) => {
      const tex = makeInkTexture(m.name, '#dfd5bc', '#175e5a', 'mountain', this.maxAnisotropy);
      const stele = this.addBox(1.2, 2.0, 0.25, m.x, 1.0, m.z, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
      this.addInteractable(stele, `按 E 拓取「${m.name}」（上限 3 幅）`, 2.5, () => {
        if (this.inkInventory.includes(m.name)) {
          this.showSubtitle('阿白', `手臂上已經拓有「${m.name}」了。`, 2400);
          return;
        }
        if (this.inkInventory.length >= 3) {
          this.showSubtitle('鏡崖提醒', '雙臂已滿三幅墨跡！請先按 G 投射或按 X 銷墨。', 3200);
          return;
        }
        this.inkInventory.push(m.name);
        this.sound.playChime(1);
        this.syncInkVisuals();
        this.showSubtitle('小葛', `已將「${m.name}」拓上阿白手臂（${this.inkInventory.length}/3）。試試按 Q 照鏡看看。`, 3500);
        this.emitHud(true);
      });
    });

    const marker1 = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x62d9c9, side: THREE.DoubleSide })
    );
    marker1.rotation.x = -Math.PI / 2;
    marker1.position.set(0, 0.05, -0.5);
    this.stageRoot.add(marker1);
    this.stageFlags.bridge1 = false;

    // 2D 畫壁（實體碰撞，按 T 化墨橫越）
    const inkWallTex = makeInkTexture('墨壁通道', '#e6dcc2', '#143d3b', 'waves', this.maxAnisotropy);
    this.addBox(12, 3.6, 0.4, 6, 1.8, -14.2, new THREE.MeshStandardMaterial({ map: inkWallTex, roughness: 0.7 }), true, 'wall');
    this.inkWalls.push({ axis: 'x', min: 0.4, max: 11.6, fixedCoord: -13.85, yMin: 0.2, yMax: 3.4 });

    // 護門草（未安撫時具實體碰撞並溫和徑向推回，避免穿模或推落橋）
    const grassGroup = new THREE.Group();
    grassGroup.position.set(0, 0, -6.5);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x7da844, emissive: 0x203208, roughness: 0.68 });
    [-0.25, 0, 0.25].forEach((ox, idx) => {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25 + (idx === 1 ? 0.35 : 0), 7), grassMat);
      blade.position.set(ox, 0.68, 0);
      blade.rotation.z = -ox * 0.6;
      grassGroup.add(blade);
    });
    this.stageRoot.add(grassGroup);
    const grassCollider = this.addCylinderCollider(0, 0, 1.8, -6.5, 0.72, 'prop');
    this.dynamicUpdaters.push((t) => {
      grassGroup.rotation.z = Math.sin(t * 3) * 0.1;
      if (this.playerPos.distanceTo(grassGroup.position) < 1.65 && !this.stageFlags.soothedGrass) {
        this.showSubtitle('護門草', '「誰！」——護門草大喝一聲！請按【Q】吹笛安撫，或從側面繞過。', 3000);
        const dx = this.playerPos.x - grassGroup.position.x;
        const dz = this.playerPos.z - grassGroup.position.z;
        const len = Math.hypot(dx, dz);
        if (len > 0.001) {
          this.playerPos.x += (dx / len) * 0.65;
          this.playerPos.z += (dz / len) * 0.65;
        } else {
          this.playerPos.z += 0.65;
        }
        resolvePlayerCollisions(
          this.playerPos,
          this.playerVel,
          this.currentScale,
          this.colliders,
          this.cylinderColliders,
          this.stageResetPos,
          this.stageBounds
        );
      }
    });
    this.addInteractable(
      grassGroup,
      '按 Q 吹笛安撫護門草',
      2.6,
      () => {
        this.stageFlags.soothedGrass = true;
        grassCollider.active = false;
        this.sound.playChime(3);
        this.showSubtitle('小樂', '護門草聽見笛聲安靜垂下了葉片。', 2500);
      },
      () => !this.stageFlags.soothedGrass
    );

    let vol4Cleared = false;
    const tablet = this.addModelProp('tablet', 13.5, 1.7, -10, { targetHeight: 2.0, colliderRadius: 0.62 });
    this.addInteractable(tablet, '按 E 挖出殘碑並為王力奴銷去幻墨', 2.8, () => {
      if (vol4Cleared) return;
      vol4Cleared = true;
      this.inkInventory = [];
      this.syncInkVisuals();
      this.markCleared('vol4');
      this.showSubtitle('韋郎', '『園毀人安，去見真山真水』……謝謝你們還回王力奴的乾淨皮膚。', 4200);
      this.openClearedStoryAfterPause('vol4', 2000);
    });

    this.stageFlags.onProject = () => {
      if (!this.stageFlags.bridge1 && this.playerPos.distanceTo(marker1.position) < 3.4) {
        const idx = this.inkInventory.indexOf('水榭曲橋');
        if (idx === -1) {
          this.showSubtitle('小葛', '身上還沒有拓下「水榭曲橋」，先去王力奴旁拓下來吧。', 3000);
          return;
        }
        this.inkInventory.splice(idx, 1);
        this.stageFlags.bridge1 = true;
        this.addBox(
          2.8,
          0.4,
          5.6,
          0,
          -0.2,
          -3.5,
          new THREE.MeshStandardMaterial({ color: 0x3b8f88, emissive: 0x103834, roughness: 0.45 }),
          true,
          'bridge'
        );
        this.sound.playChime(4);
        this.syncInkVisuals();
        this.showSubtitle('阿白', '青綠曲橋化實！過橋安撫護門草後，貼著北方墨壁按【T】化墨走上望月樓。', 4500);
        this.emitHud(true);
      } else {
        this.showSubtitle('提示', '站到水邊青色光圈旁按【G】投射墨橋；到高牆旁請按【T】貼牆化墨。', 2800);
      }
    };

    this.stageResetPos.set(0, 0.2, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.showSubtitle('第 4 卷・胸中亭榭', '先在王力奴旁按【E】拓墨（拓滿 3 幅再用 Q 照鏡），再站到水邊光圈按【G】搭出曲橋。', 5800);
  }

  // =========================================================
  // 關卡 3：第 11 卷〈長須國〉
  // =========================================================
  private loadVol11(): void {
    this.clearStage();
    this.currentStage = 'vol11';
    this.sound.setStageMusic('vol11');
    this.stageTitle = '第三部・第 11 卷〈長須國〉';
    this.stageSubtitle = '洞庭湖客棧・① 先倒左方青瓷壺活水（1/4）';
    this.bugColor = '#69b8e6';
    this.catTime = 0.78;

    this.scene.background = new THREE.Color(0x13222e);
    this.scene.fog = new THREE.FogExp2(0x13222e, 0.015);

    const moon = new THREE.DirectionalLight(0xc8e4ff, 1.25);
    moon.position.set(-10, 22, -14);
    moon.castShadow = true;
    this.stageRoot.add(moon);

    this.stageBounds = { minX: -11.5, maxX: 11.5, minZ: -8.6, maxZ: 8.6 };
    this.miniMapRadius = 13.5;

    const tableTex = makeInkTexture('', '#61442a', '#321f10', 'wood', this.maxAnisotropy);
    tableTex.repeat.set(3, 2);
    this.addBox(24, 1, 18, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.85 }), true, 'floor');

    const lake = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: 0x163d4f, roughness: 0.2, metalness: 0.15 })
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.y = -4.5;
    this.stageRoot.add(lake);

    const koi = this.addModelProp('fish', -8, -3.5, -14, { targetHeight: 1.8, noCollider: true });
    this.dynamicUpdaters.push((t) => {
      koi.position.x = Math.sin(t * 0.6) * 10;
      koi.position.z = -14 + Math.cos(t * 0.6) * 3;
      koi.rotation.y = Math.cos(t * 0.6) > 0 ? Math.PI / 2 : -Math.PI / 2;
    });

    // 青瓷酒盞旋轉弧壁（南方正對主角的入口 i = 0 敞開，方便一眼看清「酒盞」而不是誤闖茶壺）
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: 0x7cb9b0,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 0.85,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 16; i++) {
      if (i === 0) continue;
      const a = (i / 16) * Math.PI * 2;
      const wall = this.addBox(1.85, 2.4, 0.35, Math.sin(a) * 4.4, 1.2, -2 + Math.cos(a) * 4.4, cupMat, true, 'wall');
      wall.rotation.y = a;
    }
    // 平整青瓷門檻（貼合桌面 y=0，縮小身形可以直接輕鬆走入酒盞）
    this.addBox(2.2, 0.08, 2.6, 0, 0.04, 2.4, 0x8cc7be, true, 'bridge');

    this.addBox(2.2, 0.6, 2.2, -1.8, 0.3, -2.5, 0xd4766c, true, 'obstacle');
    const danceLeaf = this.addBox(1.8, 0.16, 1.8, 0.5, 0.22, -2.0, 0x57b872, true, 'bridge');
    danceLeaf.scale.set(0.35, 1, 0.35);
    const gate = this.addBox(0.55, 1.8, 2.2, 2.2, 0.9, -2.0, 0xddebf0, true, 'wall');

    const princess = this.addNpcFigure(-1.8, 0.6, -2.5, 'girl', 0xe8998d, { targetHeight: 0.42, colliderRadius: 0.16 });
    this.addNpcStoryDialogue(
      princess,
      '按 E 聆聽長須公主的心聲',
      '長須公主',
      [
        '「酒盞裡很安靜，風浪永遠打不進來。可水久了不流，連我們金色的長鬚都忘了浪花是什麼滋味。」',
        '「若肯為我們從外頭倒進一壺洞庭活水，再開那道鹽晶水門——我寧願在真海裡游一程，也不願在死水裡活千年。」',
      ],
      1.8
    );

    // 步驟 ①：左方青瓷茶壺（只用來倒水進酒盞，不是進去茶壺）
    const kettle = this.addModelProp('teapot', -7.5, 0, 2.5, { targetHeight: 1.8, tintColor: 0xaadbd2, colliderRadius: 0.72 });
    const kettleBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28),
      new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xe6a62e, emissiveIntensity: 0.9, roughness: 0.2 })
    );
    kettleBeacon.position.set(-7.5, 2.4, 2.5);
    this.stageRoot.add(kettleBeacon);
    this.dynamicUpdaters.push((t) => {
      kettleBeacon.visible = !this.stageFlags.pouredWater;
      kettleBeacon.rotation.y = t * 1.8;
      kettleBeacon.position.y = 2.4 + Math.sin(t * 2.5) * 0.12;
    });

    this.addInteractable(
      kettle,
      '按 E 傾倒洞庭活水入「青瓷酒盞」（常人尺寸）',
      2.9,
      () => {
        if (this.stageFlags.pouredWater) return;
        if (this.isShrunk) {
          this.showSubtitle('阿白', '縮小後搬不動水壺！按【C】恢復常人大小再倒水。', 3000);
          return;
        }
        this.stageFlags.pouredWater = true;
        this.stageSubtitle = '洞庭湖客棧・② 請前往中央「青瓷酒盞」發光入口按 C/E 縮小進入（2/4）';
        this.spawnBurst(new THREE.Vector3(0, 0.9, -2), 0x7fd4e6, 22, 4.4);
        this.sound.playChime(2);
        this.exciteParrot('action', '倒好活水囉！快去中央的青瓷酒盞！');
        this.showSubtitle('阿白', '清冽活水注入中央的「青瓷酒盞」（不是茶壺喔）！請往桌中央發光入口按【C】或【E】縮小進入。', 5200);
        this.emitHud(true);
      },
      () => !this.stageFlags.pouredWater
    );

    // 步驟 ②：青瓷酒盞南方發光入口（方便辨識目標位置，也能一鍵縮小進入）
    const cupEntry = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.06, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0x6fd4b5,
        emissive: 0x3ca88a,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    cupEntry.rotation.x = Math.PI / 2;
    cupEntry.position.set(0, 0.18, 2.55);
    this.stageRoot.add(cupEntry);
    const cupBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32),
      new THREE.MeshStandardMaterial({ color: 0x7ff5dc, emissive: 0x2fb89a, emissiveIntensity: 0.9, roughness: 0.2 })
    );
    cupBeacon.position.set(0, 1.5, 2.55);
    this.stageRoot.add(cupBeacon);
    this.dynamicUpdaters.push((t) => {
      const show = Boolean(this.stageFlags.pouredWater) && !this.stageFlags.gateOpened;
      cupEntry.visible = Boolean(!this.stageFlags.gateOpened);
      cupBeacon.visible = show;
      cupEntry.position.y = 0.18 + Math.sin(t * 2.5) * 0.05;
      cupBeacon.rotation.y = t * 1.9;
      cupBeacon.position.y = 1.5 + Math.sin(t * 2.5) * 0.12;
    });
    this.addInteractable(
      cupEntry,
      '按 E 縮小並進入「青瓷酒盞」（長須國）',
      3.0,
      () => {
        if (!this.stageFlags.pouredWater) {
          this.showSubtitle('長須公主', '外頭還沒倒進活水呢！先去左方茶壺按【E】倒水吧。', 3200);
          return;
        }
        this.isShrunk = true;
        this.currentScale = 0.14;
        this.targetScale = 0.14;
        this.playerGroup.scale.set(0.14, 0.14, 0.14);
        this.playerPos.set(0, 0.18, 0.4);
        this.playerVel.set(0, 0, 0);
        this.sound.playFluteShrink(true);
        this.stageSubtitle = '長須國酒盞內・③ 吹【Q】展開舞草，再對鹽晶水門按【E】（3/4）';
        this.showSubtitle('小樂吹笛', '已進入「青瓷酒盞」海底城！往內走對「舞草」按【Q】，再解開鹽晶水門。', 4400);
        this.exciteParrot('action', '啾！我們進到青瓷酒盞裡面啦！');
        this.emitHud(true);
      },
      () => Boolean(this.stageFlags.pouredWater) && !this.stageFlags.gateOpened && !this.isShrunk
    );

    this.addLantern(-7.2, 0, -3.5, 0xffc66d, 2.2, 20);

    this.addInteractable(
      danceLeaf,
      '按 Q 吹笛舞動「舞草」展開踏板',
      2.2,
      () => {
        if (this.stageFlags.danceOpen) return;
        if (!this.isShrunk) {
          this.showSubtitle('小樂', '太大隻啦！按【C】縮小進酒盞才能踩舞草。', 2500);
          return;
        }
        danceLeaf.scale.set(1.2, 1, 1.2);
        this.stageFlags.danceOpen = true;
        this.sound.playChime(5);
        this.showSubtitle('小樂', '三葉舞草隨笛聲展開了！去右側打開鹽晶水門。', 3500);
        this.emitHud(true);
      },
      () => !this.stageFlags.danceOpen
    );

    this.addInteractable(
      gate,
      '按 E 解開鹽晶水門放長須國出海',
      2.3,
      () => {
        if (this.stageFlags.gateOpened) return;
        if (!this.isShrunk) {
          this.showSubtitle('小樂', '按【C】縮小鑽進酒盞裡才能碰到水門鎖扣。', 2500);
          return;
        }
        if (!this.stageFlags.pouredWater) {
          this.showSubtitle('長須公主', '外頭還沒倒進活水呢！先切回常人去傾倒水壺吧。', 3000);
          return;
        }
        gate.visible = false;
        if (gate.userData.collider) (gate.userData.collider as BoxCollider).active = false;
        this.stageFlags.gateOpened = true;
        this.stageSubtitle = '洞庭湖客棧・④ 按【C】恢復常人，前往酒盞北緣光標按【E】放歸真海（4/4）';
        this.spawnBurst(gate.position, 0x99e8f5, 18, 4.0);
        this.sound.playChime(6);
        this.exciteParrot('celebrate', '水門打開啦！變回大人端酒盞吧！');
        this.showSubtitle('長須國王', '水門開了！請按【C】恢復常人尺寸，前往北緣發光處把我們放歸洞庭真海吧。', 5200);
        this.emitHud(true);
      },
      () => !this.stageFlags.gateOpened
    );

    const rimMark = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.9, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x76e5d5, emissive: 0x16554d, emissiveIntensity: 0.75, roughness: 0.3 })
    );
    rimMark.position.set(0, 0.6, -7.8);
    this.stageRoot.add(rimMark);
    const rimBeacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32),
      new THREE.MeshStandardMaterial({ color: 0xffe49e, emissive: 0xe6a62e, emissiveIntensity: 0.9, roughness: 0.2 })
    );
    rimBeacon.position.set(0, 1.9, -7.8);
    this.stageRoot.add(rimBeacon);
    let vol11Cleared = false;
    this.dynamicUpdaters.push((t) => {
      rimBeacon.visible = Boolean(this.stageFlags.gateOpened) && !vol11Cleared;
      rimBeacon.rotation.y = t * 1.9;
      rimBeacon.position.y = 1.9 + Math.sin(t * 2.5) * 0.12;
    });
    this.addInteractable(
      rimMark,
      '按 E 端起酒盞，將長須國放歸洞庭湖',
      3.6,
      () => {
        if (vol11Cleared) return;
        if (!this.stageFlags.gateOpened) {
          this.showSubtitle('阿白', '還沒打開酒盞裡的水門呢（先倒水壺，再縮小進酒盞開門）。', 3200);
          return;
        }
        if (this.isShrunk) {
          this.showSubtitle('阿白', '按【C】變回常人才能端起酒盞。', 2500);
          return;
        }
        vol11Cleared = true;
        this.markCleared('vol11');
        this.showSubtitle('長須公主', '『寧在真海裡游一程，不在死水裡活千年！』萬千金鬚小蝦躍入浩瀚洞庭。', 4200);
        this.openClearedStoryAfterPause('vol11', 2000);
      },
      () => !vol11Cleared && Boolean(this.stageFlags.gateOpened)
    );

    this.stageResetPos.set(0, 0.2, 6.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.showSubtitle('第 11 卷・長須國', '① 先去左方青瓷茶壺按【E】倒出活水，② 再走進中央圓形「青瓷酒盞」（不是茶壺）按【E/C】縮小進入。', 6200);
  }

  // =========================================================
  // 關卡 4：第 18 卷〈金鞋與海潮〉
  // =========================================================
  private loadVol18(): void {
    this.clearStage();
    this.currentStage = 'vol18';
    this.sound.setStageMusic('vol18');
    this.stageTitle = '第五部・第 18 卷〈金鞋與海潮〉';
    this.stageSubtitle = '南海陀汗王城・【V】許願搭藤橋・【X】退願退潮（0/3）';
    this.bugColor = '#f5c55d';
    this.catTime = 0.25;
    this.tideLevel = 1.6;
    this.targetTideLevel = 1.6;

    this.scene.background = new THREE.Color(0x214c61);
    this.scene.fog = new THREE.FogExp2(0x214c61, 0.015);

    const sun = new THREE.DirectionalLight(0xffe6ba, 1.4);
    sun.position.set(16, 26, 12);
    sun.castShadow = true;
    this.stageRoot.add(sun);

    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 180),
      new THREE.MeshStandardMaterial({ color: 0x1a8094, transparent: true, opacity: 0.78, roughness: 0.16, metalness: 0.1 })
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = this.tideLevel;
    this.stageRoot.add(sea);

    this.stageBounds = { minX: -17.2, maxX: 17.2, minZ: -17.2, maxZ: 17.2 };
    this.miniMapRadius = 19;

    this.addBox(36, 0.6, 36, 0, -0.5, 0, 0x4d7341, true, 'floor');
    const roofTex = makeInkTexture('', '#d8ba76', '#8d6f32', 'tiles', this.maxAnisotropy);
    const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.65 });
    this.addBox(6, 2.8, 6, 0, 1.0, 9, roofMat, true, 'floor');
    this.addBox(6, 2.8, 6, 0, 1.0, -1, roofMat, true, 'floor');
    this.addBox(8, 3.2, 8, 0, 1.2, -11, roofMat, true, 'floor');

    const vol18TempleCol = this.addBoxColliderOnly(6.2, 5.5, 4.4, 0, 5.55, -14.2, 0, 'building');
    this.addModelProp('temple', 0, 2.8, -14.2, {
      targetHeight: 5.5,
      tintColor: 0xffdf91,
      noCollider: true,
      onLoaded: (m) => this.fitBoxColliderToModelFootprint(m, vol18TempleCol, 2.8, 0, -14.2, 0, 2.0),
    });
    this.addContactShadow(0, 2.82, -14.2, 3.4);
    const yeXian = this.addNpcFigure(-2.4, 2.4, 9.2, 'girl', 0xd49b72);
    this.addNpcStoryDialogue(yeXian, '按 E 聆聽葉限的心聲', '葉限', [
      '「當年我天天省下一口飯餵井裡的小紅魚，從沒想過它長大後會變成能許願的骨頭。願望越重，南海的潮就漲得越高。」',
      '「國王搶走了金鞋與珠寶，卻走不動半步路。過橋之後記得退還三件奢願、舉起鏡崖照穿虛妄，海潮才會回家。」',
    ]);

    const koiSpirit = this.addModelProp('fish', 6, 2.2, 2, { targetHeight: 1.8, noCollider: true });
    this.dynamicUpdaters.push((t, dt) => {
      koiSpirit.position.y = this.tideLevel + 0.5 + Math.sin(t * 2.5) * 0.45;
      koiSpirit.rotation.y = t * 0.8;
      this.tideLevel += (this.targetTideLevel - this.tideLevel) * dt * 2.5;
      sea.position.y = this.tideLevel + Math.sin(t * 2.2) * 0.08;
    });

    // 第一座斷口：起點平台 → 中島平台
    const wishGap = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.95, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
    );
    wishGap.rotation.x = -Math.PI / 2;
    wishGap.position.set(0, 2.44, 6.2);
    this.stageRoot.add(wishGap);
    let vineBridge: THREE.Mesh | null = null;

    // 第二座斷口：中島平台 → 王城平台
    const wishGap2 = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.95, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide })
    );
    wishGap2.rotation.x = -Math.PI / 2;
    wishGap2.position.set(0, 2.44, -3.5);
    this.stageRoot.add(wishGap2);
    let vineBridge2: THREE.Mesh[] = [];

    this.addInteractable(
      wishGap,
      '按 V 許願生藤，搭橋前往中島平台',
      2.6,
      () => this.stageFlags.onWish?.(),
      () => !vineBridge
    );
    this.addInteractable(
      wishGap2,
      '按 V 許願生藤，搭橋前往王城大殿',
      2.8,
      () => this.stageFlags.onWish?.(),
      () => vineBridge2.length === 0
    );

    this.stageFlags.onWish = () => {
      if (!vineBridge && this.playerPos.distanceTo(wishGap.position) < 3.6) {
        vineBridge = this.addBox(2.6, 0.4, 4.6, 0, 2.25, 4.0, 0x45a366, true, 'bridge');
        this.wishCount++;
        this.targetTideLevel += 0.65;
        this.sound.playChime(3);
        this.showSubtitle('葉限', '第一道巨藤橋搭好了——「一願漲一潮」，快過橋前往王城！', 4000);
        this.emitHud(true);
        return;
      }
      if (vineBridge2.length === 0 && this.playerPos.distanceTo(wishGap2.position) < 3.8) {
        // 兩階緩升藤橋：從中島 y=2.4 順暢踏上王城平台 y=2.8
        const slatA = this.addBox(2.8, 0.35, 2.2, 0, 2.4, -4.7, 0x45a366, true, 'bridge');
        const slatB = this.addBox(2.8, 0.35, 2.2, 0, 2.6, -6.4, 0x4eb873, true, 'bridge');
        vineBridge2 = [slatA, slatB];
        this.wishCount++;
        this.targetTideLevel += 0.65;
        this.sound.playChime(4);
        this.showSubtitle('葉限', '通往陀汗王城的藤橋搭好了！上前退還「百斛珠箱」與「純金鞋」吧。', 4200);
        this.emitHud(true);
        return;
      }
      this.showSubtitle('葉限', '走近斷裂屋頂上的金色圓環，按【V】即可借魚骨生藤搭橋。', 2600);
    };

    let returnedCount = 0;
    const offerings = [
      { label: '純金重甲', x: -1.8, z: -1.0, y: 2.95, fake: false },
      { label: '幻影寶塔（妄）', x: 1.8, z: -1.0, y: 2.95, fake: true },
      { label: '百斛珠箱', x: -2.4, z: -8.6, y: 3.35, fake: false },
      { label: '純金鞋（國王奢願）', x: 2.4, z: -8.6, y: 3.35, fake: false },
    ];
    offerings.forEach((o) => {
      const mat = new THREE.MeshStandardMaterial({
        color: o.fake ? 0x675b8c : 0xffd75e,
        roughness: o.fake ? 0.6 : 0.28,
        metalness: o.fake ? 0.1 : 0.85,
        transparent: o.fake,
        opacity: 1.0,
      });
      const box = this.addBox(1.1, 1.1, 1.1, o.x, o.y, o.z, mat);
      if (o.fake) this.mirages.push({ mesh: box, isFake: true });
      box.userData.offering = o;

      if (o.fake) {
        this.addInteractable(
          box,
          '按 Q 舉鏡崖照穿虛妄（破除幻影）',
          2.8,
          () => {
            if (!box.visible) return;
            box.visible = false;
            if (box.userData.collider) (box.userData.collider as BoxCollider).active = false;
            this.spawnBurst(box.position, 0x99d9ea, 16, 4.0);
            this.sound.playChime(5);
            this.showSubtitle('葉限', '鏡崖照破「幻影寶塔」——原來只是海氣幻影，不用管它！請往北面金圈按【V】搭橋進王城。', 4600);
            this.exciteParrot('action', '嘎！是假的海氣幻影，照破囉！');
            this.emitHud(true);
          },
          () => box.visible
        );
      } else {
        this.addInteractable(
          box,
          `按 X 退願歸還「${o.label}」`,
          2.8,
          () => {},
          () => box.visible
        );
      }
    });

    this.stageFlags.onUnwish = () => {
      // 優先檢查身邊是否有尚未退還的真實奢願寶箱（避免想退寶箱時誤拆腳後藤橋）
      for (const it of this.interactables) {
        if (it.mesh.visible && it.mesh.userData.offering && this.playerPos.distanceTo(it.mesh.position) < 3.0) {
          const o = it.mesh.userData.offering as { label: string; fake: boolean };
          if (o.fake) {
            this.showSubtitle('葉限', '這是海氣幻影！靠近按【Q】舉鏡崖即可照破消散。', 3000);
            return;
          }
          it.mesh.visible = false;
          if (it.mesh.userData.collider) (it.mesh.userData.collider as BoxCollider).active = false;
          this.spawnBurst(it.mesh.position, 0xffd75e, 14, 3.6);
          returnedCount++;
          this.stageSubtitle = `南海陀汗王城・已退還奢願（${returnedCount}/3）`;
          this.targetTideLevel -= 0.9;
          this.sound.playChime(4);
          this.exciteParrot('celebrate', `退還「${o.label}」囉！（${returnedCount}/3）`);
          this.showSubtitle('陀汗國王', `退還了「${o.label}」，海水轟然退下一丈！（已退 ${returnedCount}/3）`, 3500);
          this.emitHud(true);
          if (returnedCount >= 3) {
            this.markCleared('vol18');
            this.showSubtitle('葉限', '『原來金子重到走不動路，草鞋才踏得到泥土。』海水退回海岸線。', 4200);
            this.openClearedStoryAfterPause('vol18', 2100);
          }
          return;
        }
      }

      // 不在寶箱旁時，才收回最近的巨藤橋（仍可在金圈重新按 V 搭起）
      if (vineBridge2.length > 0 && this.playerPos.distanceTo(wishGap2.position) < 4.5) {
        for (const s of vineBridge2) {
          this.stageRoot.remove(s);
          if (s.userData.collider) (s.userData.collider as BoxCollider).active = false;
        }
        vineBridge2 = [];
        this.wishCount = Math.max(0, this.wishCount - 1);
        this.targetTideLevel -= 0.65;
        this.showSubtitle('阿白', '收回通往王城的巨藤橋，海面下降了一截。', 2600);
        this.emitHud(true);
        return;
      }
      if (vineBridge && this.playerPos.distanceTo(wishGap.position) < 4.5) {
        this.stageRoot.remove(vineBridge);
        if (vineBridge.userData.collider) (vineBridge.userData.collider as BoxCollider).active = false;
        vineBridge = null;
        this.wishCount = Math.max(0, this.wishCount - 1);
        this.targetTideLevel -= 0.65;
        this.showSubtitle('阿白', '收回第一座巨藤橋的重量，海面下降了一截。', 2600);
        this.emitHud(true);
      }
    };

    this.stageResetPos.set(0, 2.5, 9.5);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.showSubtitle('第 18 卷・金鞋與海潮', '在屋頂金色圓環按【V】許願搭藤橋（共有兩段），靠近幻影方塊按【Q】照破，再按【X】退還三件奢願。', 6000);
  }

  // =========================================================
  // 關卡 5：續 8 卷〈自動鬼棋盤〉
  // =========================================================
  private loadSeq8(): void {
    this.clearStage();
    this.currentStage = 'seq8';
    this.sound.setStageMusic('seq8');
    this.stageTitle = '續集第 8 卷〈自動鬼棋盤〉';
    this.stageSubtitle = '江陵茶樓・【貶誤】無神鬼，按 C 縮小查桌底';
    this.bugColor = '#e69b5c';
    this.catTime = 0.38;

    this.scene.background = new THREE.Color(0x2b2219);
    this.scene.fog = new THREE.FogExp2(0x2b2219, 0.018);

    const warmKey = new THREE.DirectionalLight(0xffdfb3, 1.0);
    warmKey.position.set(6, 16, 8);
    warmKey.castShadow = true;
    this.stageRoot.add(warmKey);

    this.addLantern(-4, 0, -3, 0xffbe6b, 2.2, 18);
    this.addLantern(4.5, 0, -3, 0xffb357, 1.7, 16);

    this.stageBounds = { minX: -11.4, maxX: 11.4, minZ: -11.4, maxZ: 11.4 };
    this.miniMapRadius = 13;

    const woodTex = makeInkTexture('', '#543e29', '#2b1c10', 'wood', this.maxAnisotropy);
    woodTex.repeat.set(4, 4);
    this.addBox(24, 1, 24, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 }), true, 'floor');

    // 空心棋桌
    const boardTex = makeInkTexture('', '#dcb97a', '#1c150e', 'grid', this.maxAnisotropy);
    this.addBox(6.4, 0.35, 6.4, 0, 2.0, 0, new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.55 }), true, 'obstacle');
    this.addBox(0.4, 2.0, 0.4, -2.8, 1.0, -2.8, 0x3b2615, true, 'obstacle');
    this.addBox(0.4, 2.0, 0.4, 2.8, 1.0, -2.8, 0x3b2615, true, 'obstacle');
    this.addBox(0.4, 2.0, 0.4, -2.8, 1.0, 2.8, 0x3b2615, true, 'obstacle');
    this.addBox(0.4, 2.0, 0.4, 2.8, 1.0, 2.8, 0x3b2615, true, 'obstacle');
    this.addBox(5.6, 0.2, 5.6, 0, 1.25, 0, 0x332112, true, 'obstacle');

    // 平緩六級木梯（每階高約 0.22，縮小身形與常人都能輕鬆踏上桌底夾層）
    const stepDefs = [
      { y: 0.11, h: 0.22, z: 5.5, d: 0.85, w: 1.9 },
      { y: 0.33, h: 0.22, z: 4.85, d: 0.85, w: 1.8 },
      { y: 0.55, h: 0.22, z: 4.2, d: 0.85, w: 1.7 },
      { y: 0.77, h: 0.22, z: 3.55, d: 0.85, w: 1.6 },
      { y: 0.99, h: 0.22, z: 2.9, d: 0.85, w: 1.5 },
      { y: 1.21, h: 0.22, z: 2.3, d: 0.95, w: 1.45 },
    ];
    for (const s of stepDefs) {
      this.addBox(s.w, s.h, s.d, 0, s.y, s.z, 0x5c3e24, true, 'bridge');
    }

    this.addModelProp('teapot', 2.4, 2.18, 2.2, { targetHeight: 0.75, colliderRadius: 0.35 });

    const whitePiece = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.25 })
    );
    whitePiece.position.set(0, 2.26, 0);
    this.stageRoot.add(whitePiece);
    this.dynamicUpdaters.push((t) => {
      whitePiece.position.x = Math.sin(t * 1.4) * 1.6;
      whitePiece.position.z = Math.cos(t * 1.1) * 1.6;
    });

    const oldPlayer = this.addNpcFigure(-4.8, 0, 1.5, 'monk', 0x596275, { rotationY: 1.2 });
    this.addNpcStoryDialogue(oldPlayer, '按 E 與茶樓老棋呆對話', '老棋呆', [
      '「茶客都說這張棋盤鬧鬼，黃昏一到白子就自己走。呵呵，鏡崖乾乾淨淨，哪有什麼鬼啊。」',
      '「我耳朵不好使，卻總聽見桌底下有兩聲小小的咳嗽……走吧，要是你好奇，不妨縮個身子進去瞧瞧那孩子的苦衷。」',
    ]);
    const grandson = this.addNpcFigure(0, 1.35, -0.5, 'player', 0x728a74, { targetHeight: 0.42, colliderRadius: 0.14 });
    const magnet = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.05, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x992e2e, roughness: 0.35, metalness: 0.75 })
    );
    magnet.position.set(0.2, 1.55, -0.5);
    this.stageRoot.add(magnet);

    let seq8Cleared = false;

    // 桌底夾層入口引導光環：站在桌面上或木梯口都能按 E 縮小鑽入桌底，避免隔著棋盤誤觸孫子
    const entryRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.05, 10, 24),
      new THREE.MeshStandardMaterial({
        color: 0x6fd4b5,
        emissive: 0x3ca88a,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      })
    );
    entryRing.rotation.x = Math.PI / 2;
    entryRing.position.set(0, 1.44, 2.5);
    this.stageRoot.add(entryRing);
    this.dynamicUpdaters.push((t) => {
      entryRing.visible = !seq8Cleared;
      entryRing.position.y = 1.44 + Math.sin(t * 2.8) * 0.06;
    });
    this.addInteractable(
      entryRing,
      '按 E 縮小身形，進入桌底夾層查探真相',
      3.8,
      () => {
        if (seq8Cleared) return;
        this.isShrunk = true;
        this.currentScale = 0.14;
        this.targetScale = 0.14;
        this.playerGroup.scale.set(0.14, 0.14, 0.14);
        this.playerPos.set(0, 1.38, 1.4);
        this.playerVel.set(0, 0, 0);
        this.sound.playFluteShrink(true);
        this.showSubtitle('小樂吹笛', '身形縮為一寸，鑽進了空心棋盤夾層！往前走就能看見小孫子。', 3600);
        this.exciteParrot('action', '啾！桌底下真的躲著人耶！');
        this.emitHud(true);
      },
      () => !seq8Cleared && (this.playerPos.y >= 1.82 || !this.isShrunk)
    );

    // 過關後出現的歸卷光門（方便玩家隨時按 E 返回小酉山石穴）
    const exitGroup = new THREE.Group();
    exitGroup.position.set(0, 0.02, 7.2);
    const exitOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42),
      new THREE.MeshStandardMaterial({
        color: 0xf4e3b2,
        emissive: 0xdcb463,
        emissiveIntensity: 0.9,
        roughness: 0.18,
      })
    );
    exitOrb.position.y = 1.3;
    exitGroup.add(exitOrb);
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 0.92, 28),
      new THREE.MeshStandardMaterial({
        color: 0xe6c373,
        emissive: 0xc29336,
        emissiveIntensity: 0.7,
        side: THREE.DoubleSide,
      })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.y = 0.04;
    exitGroup.add(exitRing);
    exitGroup.visible = false;
    this.stageRoot.add(exitGroup);
    this.dynamicUpdaters.push((t) => {
      exitGroup.visible = seq8Cleared;
      exitOrb.rotation.y = t * 1.6;
      exitOrb.position.y = 1.3 + Math.sin(t * 2.4) * 0.12;
    });
    this.addInteractable(
      exitGroup,
      '按 E 離開此卷，返回小酉石穴',
      3.2,
      () => this.loadStage('hub'),
      () => seq8Cleared,
      true
    );

    this.addInteractable(
      grandson,
      '按 E 拆穿吸鐵石機關，帶孫子與爺爺相認',
      2.2,
      () => {
        if (seq8Cleared) return;
        if (!this.isShrunk) {
          this.showSubtitle('大師兄', '夾層太矮了！按【C】縮小身形爬進棋桌底下瞧瞧。', 3000);
          return;
        }
        seq8Cleared = true;
        this.markCleared('seq8');
        this.isShrunk = false;
        this.targetScale = 1.0;
        this.playerPos.set(-1.6, 0.1, 7.0);
        this.playerVel.set(0, 0, 0);
        this.showSubtitle('老棋呆', '「傻孩子！爺爺早聽出你在桌底咳嗽，故意天天來輸錢給你買飯吃啊！」（已可返回小酉石穴）', 5200);
        this.openClearedStoryAfterPause('seq8', 2100);
      },
      () => !seq8Cleared && this.isShrunk && this.playerPos.y < 1.82
    );

    this.stageResetPos.set(0, 0.1, 7.2);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.showSubtitle('續集・自動鬼棋盤', '按【Q】舉鏡崖照照棋盤（毫無靈光），再按【C】縮小順著木梯（或在桌前按 E）鑽進桌底夾層。', 5800);
  }

  // =========================================================
  // 關卡 6：終卷・第 20 卷〈歸千卷〉
  // =========================================================
  private loadVol20(): void {
    this.clearStage();
    this.currentStage = 'vol20';
    this.sound.setStageMusic('vol20');
    this.stageTitle = '終卷・第 20 卷〈歸千卷〉';
    this.stageSubtitle = '太白山駐世爐・縮身映雪解凍三燈（0/3）';
    this.bugColor = '#f7dfa0';
    this.catTime = 0.88;

    this.scene.background = new THREE.Color(0x161219);
    this.scene.fog = new THREE.FogExp2(0x161219, 0.017);

    const rim = new THREE.DirectionalLight(0x9caed4, 0.7);
    rim.position.set(-10, 18, -14);
    this.stageRoot.add(rim);

    const furnaceLight = new THREE.PointLight(0xffb86b, 3.0, 32, 1.4);
    furnaceLight.position.set(0, 4.2, -1);
    this.stageRoot.add(furnaceLight);

    this.stageBounds = { minX: -16.8, maxX: 16.8, minZ: -16.8, maxZ: 16.8 };
    this.miniMapRadius = 18.5;

    const stoneTex = makeInkTexture('', '#322e36', '#1c1820', 'stone', this.maxAnisotropy);
    stoneTex.repeat.set(5, 5);
    this.addBox(36, 1, 36, 0, -0.5, 0, new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 }), true, 'floor');
    this.addOutdoorHorizon(0x1a1620, 0x2f2836, 20, 22);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.48, 48),
      new THREE.MeshBasicMaterial({ color: 0xffb35c, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.03, 0);
    this.stageRoot.add(ring);

    // 白瓷化的盧先生
    const mrLu = this.addNpcFigure(-3.4, 0, -2.5, 'warrior', 0xf2f4f7, {
      onLoaded: (m) => {
        m.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            (c as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({
              color: 0xf0f4f7,
              roughness: 0.16,
              metalness: 0.08,
              clearcoat: 1.0,
            });
          }
        });
      },
    });
    this.addNpcStoryDialogue(mrLu, '按 E 聆聽盧先生的心聲', '盧先生', [
      '「我把長安最亮的那一夜收進盆景，從此燈不滅、花不謝。可住久了才發覺，連我自己的皮膚也冷成了不會流汗的白瓷。」',
      '「縮身進去替三座花燈映入真雪吧……會融化的春天，總比永遠不變的假城溫熱得多。」',
    ]);

    // 永恆長安盆景
    this.addBox(7.2, 0.6, 7.2, 0, 0.3, -8.5, 0x4b3828, true, 'floor');
    this.addModelProp('pavilion', 0, 0.6, -9.8, { targetHeight: 1.65, colliderRadius: 0.72 });

    const arches = [
      { x: -1.8, z: -8.5, name: '朱雀花燈門' },
      { x: 1.8, z: -8.5, name: '曲江煙火樓' },
      { x: 0.0, z: -10.5, name: '太極萬家燈' },
    ];
    let melted = 0;

    const startFifthWatchFinale = () => {
      this.catTime = 0.14;
      this.stageSubtitle = '五更將曉・長按【R】放下執念';
      this.showSubtitle('盧先生', '「我聽見春水融化了……」——五更將曉，快按【C】恢復常人站回火光圈。', 5500);

      const phantomSpecs: Array<{ x: number; z: number; slot: 'monk' | 'warrior' | 'girl' | 'player' }> = [
        { x: -2.4, z: -5.2, slot: 'monk' },
        { x: -0.8, z: -5.6, slot: 'warrior' },
        { x: 0.8, z: -5.6, slot: 'girl' },
        { x: 2.4, z: -5.2, slot: 'player' },
      ];
      const phantoms = phantomSpecs.map((p) =>
        this.addNpcFigure(p.x, 0, p.z, p.slot, 0xffe4b3, {
          noCollider: true,
          onLoaded: (m) => {
            m.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                c.castShadow = false;
                (c as THREE.Mesh).material = new THREE.MeshBasicMaterial({
                  color: 0xffe4b3,
                  transparent: true,
                  opacity: 0.72,
                });
              }
            });
          },
        })
      );

      this.awaitingLetGo = true;
      this.holdRTitle = '同伴挽留幻影・長按【R】收手放開';
      this.holdRProgress = 0;

      this.finaleTimer = window.setTimeout(() => {
        if (this.awaitingLetGo) {
          this.showSubtitle('四位同伴（心魔幻影）', '「阿白，別讓爐子散了！關上爐門，我們永遠留在這一夜不散，好不好？」', 8000);
        }
      }, 2200);

      this.dynamicUpdaters.push((_t, dt) => {
        if (!this.awaitingLetGo) return;
        phantoms.forEach((p) => {
          if (p.position.z < -2.6) p.position.z += dt * 0.35;
        });
        if (this.holdRProgress >= 1.0) {
          this.awaitingLetGo = false;
          phantoms.forEach((p) => this.stageRoot.remove(p));
          this.inkInventory = [];
          this.syncInkVisuals();
          this.markCleared('vol20');

          for (let i = 0; i < 48; i++) {
            const b = new THREE.Mesh(
              new THREE.PlaneGeometry(0.28, 0.18),
              new THREE.MeshBasicMaterial({ color: 0xf4e3b8, side: THREE.DoubleSide })
            );
            b.position.set((Math.random() - 0.5) * 4, 1 + Math.random() * 2, (Math.random() - 0.5) * 4);
            this.stageRoot.add(b);
            const idx = i;
            this.dynamicUpdaters.push((tt, dtt) => {
              b.position.y += dtt * 1.4;
              b.rotation.y = tt * 8 + idx;
            });
          }
          this.showSubtitle('三十卷齊聚', '背負的詩句、亭榭、海潮與神魚化作漫天水墨蝴蝶，飛回小酉三十格木架……', 4200);
          this.openClearedStoryAfterPause('vol20', 2200);
        }
      });
      this.emitHud(true);
    };

    arches.forEach((a) => {
      const lan = this.addBox(
        0.9,
        1.4,
        0.9,
        a.x,
        1.3,
        a.z,
        new THREE.MeshStandardMaterial({
          color: 0xffd27d,
          emissive: 0xc26e00,
          emissiveIntensity: 0.85,
          roughness: 0.38,
        })
      );

      // 未解凍花燈上方旋轉金標，方便一眼辨識還剩哪些花燈未映入真雪
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.22),
        new THREE.MeshStandardMaterial({
          color: 0xffe49e,
          emissive: 0xe6a62e,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        })
      );
      beacon.position.set(a.x, 2.38, a.z);
      this.stageRoot.add(beacon);
      this.dynamicUpdaters.push((t) => {
        beacon.visible = !lan.userData.done;
        beacon.rotation.y = t * 1.8;
        beacon.position.y = 2.38 + Math.sin(t * 2.6 + a.x) * 0.1;
      });

      this.addInteractable(
        lan,
        `縮小時按 Q 用鏡崖將真雪映入「${a.name}」`,
        2.0,
        () => {
          if (lan.userData.done) return;
          if (!this.isShrunk) {
            this.showSubtitle('阿白', '必須先按【C】縮小身形，才能對盆景花燈映入真雪。', 3000);
            return;
          }
          lan.userData.done = true;
          lan.material = new THREE.MeshStandardMaterial({
            color: 0x99d9ea,
            emissive: 0x204d5c,
            emissiveIntensity: 0.22,
            roughness: 0.3,
          });
          melted++;
          this.stageSubtitle =
            melted < 3
              ? `太白山駐世爐・縮身映雪解凍三燈（${melted}/3）`
              : '五更將曉・長按【R】放下執念';
          this.spawnBurst(lan.position, 0x99d9ea, 18, 4.2);
          this.sound.playChime(melted + 1);
          this.exciteParrot('celebrate', melted < 3 ? `太好了！「${a.name}」融化囉（${melted}/3）` : '三座花燈都融化啦！');
          this.showSubtitle('盧先生（瓷殼裂開）', `「${a.name}」的雪花融成了春水……(${melted}/3)`, 3200);
          this.emitHud(true);
          if (melted >= 3) startFifthWatchFinale();
        },
        () => !lan.userData.done
      );
    });

    this.stageResetPos.set(0, 0.2, 4.5);
    this.playerPos.copy(this.stageResetPos);
    this.playerVel.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.showSubtitle('第 20 卷・歸千卷', '先按【C】縮小走入北方「永恆長安盆景」，對三座凍結花燈按【Q】以鏡崖映入真雪。', 5800);
  }

  // =========================================================
  // 輸入與互動
  // =========================================================
  private triggerContextInteract(keyType: 'E' | 'Q'): void {
    let best: InteractableItem | null = null;
    let bestD = 999;
    for (const it of this.interactables) {
      if (!it.condition()) continue;
      if (keyType === 'Q' && !it.label.includes('Q')) continue;
      if (keyType === 'E' && it.label.includes('Q') && !it.label.includes('E')) continue;
      const d = this.playerPos.distanceTo(it.mesh.position);
      if (d <= it.radius && d < bestD) {
        best = it;
        bestD = d;
      }
    }
    if (best) {
      best.action();
      this.exciteParrot('action');
    }
  }

  private getTargetCenter(obj: THREE.Object3D, out: THREE.Vector3): THREE.Vector3 {
    out.copy(obj.position);
    if (out.y < 0.5) out.y += 1.05;
    return out;
  }

  private spawnBurst(pos: THREE.Vector3, color: number, count: number, speed: number): void {
    const geo = new THREE.OctahedronGeometry(0.11, 0);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.4 + Math.random() * 0.7);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.abs(Math.cos(phi)) * spd * 0.75 + 1.2,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      this.stageRoot.add(mesh);
      const maxLife = 0.45 + Math.random() * 0.28;
      this.particles.push({ mesh, vel, life: maxLife, maxLife });
    }
  }

  private findTargetAtScreenPoint(
    screenX: number,
    screenY: number,
    maxPx: number
  ): { obj: THREE.Object3D; sx: number; sy: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    let best: { obj: THREE.Object3D; sx: number; sy: number } | null = null;
    let bestDist = maxPx;

    this.camera.updateMatrixWorld();
    this.stageRoot.traverse((obj) => {
      if (!obj.userData || !obj.userData.isTarget) return;
      this.getTargetCenter(obj, _targetCenter);
      _proj.copy(_targetCenter).project(this.camera);
      if (_proj.z < -1 || _proj.z > 1) return;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const d = Math.hypot(sx - screenX, sy - screenY);
      if (d <= bestDist) {
        bestDist = d;
        best = { obj, sx, sy };
      }
    });
    return best;
  }

  private shootPellet(clientX?: number, clientY?: number): void {
    if (!this.started || this.modalOpen || this.guideVisible) return;
    this.sound.init();
    this.sound.playPellet();

    const rect = this.renderer.domElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const refX = clientX !== undefined ? clientX - rect.left : w / 2;
    const refY = clientY !== undefined ? clientY - rect.top : h / 2;

    // 優先順序：滑鼠直接點選的冰妖 → 準星已鎖定的目標 → 準星射線遠點
    const directHit = this.findTargetAtScreenPoint(refX, refY, clientX !== undefined ? 92 : 115);
    const chosenTarget = directHit?.obj ?? this.aimTargetObj;

    // 從阿白右肩／掌心發射
    _right.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    _pelletOrigin.copy(this.playerPos);
    _pelletOrigin.y += 1.42 * this.currentScale;
    _pelletOrigin.addScaledVector(_right, 0.22 * this.currentScale);

    if (chosenTarget && chosenTarget.userData?.isTarget) {
      this.getTargetCenter(chosenTarget, _aimPoint);
    } else {
      // 透過準星／滑鼠 NDC 射線求取遠處會聚點，避免第三人稱俯角直接射進地板
      _ndc.set((refX / w) * 2 - 1, -(refY / h) * 2 + 1);
      _raycaster.setFromCamera(_ndc, this.camera);
      _aimPoint.copy(_raycaster.ray.origin).addScaledVector(_raycaster.ray.direction, 26);
      if (_aimPoint.y < _pelletOrigin.y - 0.1) {
        _aimPoint.y = _pelletOrigin.y + 0.15;
      }
    }

    _camDir.subVectors(_aimPoint, _pelletOrigin).normalize();
    this.playerGroup.rotation.y = Math.atan2(_camDir.x, _camDir.z);

    // 高辨識度火光黑鐵飛丸＋金色外暈＋拖尾焰錐
    const pelletGroup = new THREE.Group();
    pelletGroup.position.copy(_pelletOrigin);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.16 * this.currentScale, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0x26262a,
        emissive: 0xff8229,
        emissiveIntensity: 1.5,
        metalness: 0.72,
        roughness: 0.25,
      })
    );
    pelletGroup.add(core);

    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(0.28 * this.currentScale, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffcf75, transparent: true, opacity: 0.65 })
    );
    pelletGroup.add(aura);

    const trail = new THREE.Mesh(
      new THREE.ConeGeometry(0.12 * this.currentScale, 1.15 * this.currentScale, 8),
      new THREE.MeshBasicMaterial({ color: 0xff9e3d, transparent: true, opacity: 0.78 })
    );
    trail.rotation.x = Math.PI;
    trail.position.y = -0.58 * this.currentScale;
    const trailHolder = new THREE.Group();
    trailHolder.quaternion.setFromUnitVectors(_upAxis, _camDir);
    trailHolder.add(trail);
    pelletGroup.add(trailHolder);

    this.stageRoot.add(pelletGroup);
    this.spawnBurst(_pelletOrigin, 0xffc66d, 5, 3.2);
    this.exciteParrot('action', '咻——！飛丸出去啦！');
    this.pellets.push({
      group: pelletGroup,
      vel: _camDir.clone().multiplyScalar(24),
      prevPos: _pelletOrigin.clone(),
      life: 2.0,
    });
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys[code] = true;
    if (!this.started) return;

    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'SELECT' || activeTag === 'TEXTAREA') {
      if (code === 'Escape') this.onCloseModals();
      return;
    }

    if (code === 'Tab' || code === 'KeyB') {
      e.preventDefault();
      this.onToggleBookshelf();
      return;
    }
    if (code === 'KeyP') {
      this.onToggleWorkshop();
      return;
    }
    if (code === 'Escape') {
      if (this.guideVisible) {
        this.dismissGuide();
      } else {
        this.onCloseModals();
      }
      return;
    }
    if (this.modalOpen) return;

    if (code === 'KeyH') {
      this.toggleGuide();
      return;
    }
    if (this.guideVisible) {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.dismissGuide();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyY') {
      this.callParrot();
    } else if (code === 'KeyF') {
      this.toggleEagle();
    } else if (code === 'KeyC') {
      this.isShrunk = !this.isShrunk;
      this.targetScale = this.isShrunk ? 0.14 : 1.0;
      this.sound.playFluteShrink(this.isShrunk);
      this.showSubtitle('小樂吹笛', this.isShrunk ? '身形縮為一寸，步入微觀洞天。' : '笛聲一轉，恢復常人大小。', 2000);
      this.exciteParrot('action', this.isShrunk ? '啾！我也一起變小小啦！' : '嘎！變回大大的翅膀！');
      this.emitHud(true);
    } else if (code === 'KeyT') {
      if (this.is2DWall) {
        const w = this.wallData;
        this.is2DWall = false;
        this.wallData = null;
        if (w) {
          this.playerPos.z = w.fixedCoord + 0.6;
        }
        this.playerGroup.scale.set(this.currentScale, this.currentScale, this.currentScale);
        resolvePlayerCollisions(
          this.playerPos,
          this.playerVel,
          this.currentScale,
          this.colliders,
          this.cylinderColliders,
          this.stageResetPos,
          this.stageBounds
        );
        this.exciteParrot('action');
        this.emitHud(true);
      } else {
        for (const w of this.inkWalls) {
          if (Math.abs(this.playerPos.z - w.fixedCoord) < 2.2 && this.playerPos.x >= w.min - 1.5 && this.playerPos.x <= w.max + 1.5) {
            this.is2DWall = true;
            this.wallData = w;
            this.playerPos.z = w.fixedCoord;
            this.playerPos.y = Math.max(this.playerPos.y, 1.0);
            this.playerGroup.scale.set(this.currentScale, this.currentScale, 0.06);
            this.sound.playChime(2);
            this.showSubtitle('小葛', '化為 2D 水墨貼入畫壁！左右移動橫渡斷崖，再按【T】跳回立體空間。', 3200);
            this.exciteParrot('action', '哇！小主人貼進畫裡面啦！');
            this.emitHud(true);
            break;
          }
        }
      }
    } else if (code === 'KeyG' && this.stageFlags.onProject) {
      this.stageFlags.onProject();
      this.exciteParrot('action', '橋變出來囉！好厲害！');
    } else if (code === 'KeyV' && this.stageFlags.onWish) {
      this.stageFlags.onWish();
      this.exciteParrot('action', '許願囉！海潮漲起來啦！');
    } else if (code === 'KeyX') {
      if (this.stageFlags.onUnwish) {
        this.stageFlags.onUnwish();
        this.exciteParrot('action', '放下真輕盈呀！嘎～');
      } else if (this.inkInventory.length > 0) {
        const removed = this.inkInventory.pop();
        this.syncInkVisuals();
        this.showSubtitle('阿白', `洗去手臂上的「${removed}」，心神頓時清明。`, 2200);
        this.exciteParrot('action', '洗乾淨啦！飛高高！');
        this.emitHud(true);
      }
    } else if (code === 'KeyJ') {
      this.shootPellet();
    } else if (code === 'KeyQ') {
      this.mirrorActive = true;
      for (const m of this.mirages) {
        if (m.isFake) {
          (m.mesh.material as THREE.MeshStandardMaterial).opacity = 0.3;
        }
      }
      this.triggerContextInteract('Q');
      this.emitHud(true);
    } else if (code === 'KeyE') {
      this.triggerContextInteract('E');
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'KeyQ') {
      this.mirrorActive = false;
      this.emitHud(true);
    } else if (e.code === 'KeyR') {
      this.holdRProgress = 0;
      this.emitHud(true);
    }
  };

  private readonly handleMouseDown = (e: MouseEvent): void => {
    if (!this.started || this.modalOpen || this.guideVisible) return;
    this.sound.init();
    if (e.button === 0 || e.button === 2) {
      this.isDragging = true;
      this.mouseDownBtn = e.button;
      this.downMouseX = e.clientX;
      this.downMouseY = e.clientY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.dragDistance = 0;
    }
  };

  private readonly handleMouseUp = (e: MouseEvent): void => {
    const wasLeftClick =
      this.isDragging &&
      this.mouseDownBtn === 0 &&
      this.dragDistance <= 8 &&
      this.started &&
      !this.modalOpen &&
      !this.guideVisible;
    this.isDragging = false;
    this.mouseDownBtn = -1;
    if (wasLeftClick) {
      this.shootPellet(e.clientX, e.clientY);
    }
  };

  private readonly handleMouseMove = (e: MouseEvent): void => {
    if (!this.started || this.modalOpen || this.guideVisible) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.cameraYaw -= e.movementX * 0.0028;
      this.cameraPitch = Math.max(-0.18, Math.min(1.15, this.cameraPitch + e.movementY * 0.0024));
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.dragDistance = Math.hypot(e.clientX - this.downMouseX, e.clientY - this.downMouseY);
      this.cameraYaw -= dx * 0.005;
      this.cameraPitch = Math.max(-0.18, Math.min(1.15, this.cameraPitch + dy * 0.004));
    }
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private readonly handleContextLost = (e: Event): void => {
    e.preventDefault();
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private readonly handleContextRestored = (): void => {
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('resize', this.handleResize);
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private buildMiniMapSnapshot(): MiniMapSnapshot {
    const boxes: MiniMapBox[] = [];
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.active) continue;
      const sx = c.mesh ? c.mesh.scale.x : 1;
      const sz = c.mesh ? c.mesh.scale.z : 1;
      boxes.push({
        cx: c.mesh ? c.mesh.position.x : c.cx,
        cz: c.mesh ? c.mesh.position.z : c.cz,
        hw: c.hw * sx,
        hd: c.hd * sz,
        rotY: c.mesh ? c.mesh.rotation.y : (c.rotY ?? 0),
        kind: c.kind ?? 'obstacle',
      });
    }

    const cylinders: MiniMapCylinder[] = [];
    for (let i = 0; i < this.cylinderColliders.length; i++) {
      const cy = this.cylinderColliders[i];
      if (!cy.active) continue;
      cylinders.push({
        x: cy.x,
        z: cy.z,
        radius: cy.radius,
        kind: cy.kind ?? 'prop',
      });
    }

    const interactables: MiniMapInteractable[] = [];
    for (let i = 0; i < this.interactables.length; i++) {
      const it = this.interactables[i];
      if (!it.condition() || !it.mesh.visible) continue;
      let keyHint: MiniMapInteractable['keyHint'] = 'E';
      if (it.label.includes('按 Q') || it.label.includes(' Q ')) keyHint = 'Q';
      else if (it.label.includes('按 X') || it.label.includes(' X ')) keyHint = 'X';
      else if (it.label.includes('按 V') || it.label.includes(' V ')) keyHint = 'V';
      else if (it.label.includes('按 G') || it.label.includes(' G ')) keyHint = 'G';
      interactables.push({
        x: it.mesh.position.x,
        z: it.mesh.position.z,
        label: it.label,
        keyHint,
        isPortal: it.isPortal,
      });
    }

    const targets: MiniMapTarget[] = [];
    this.stageRoot.traverse((obj) => {
      if (obj.userData && obj.userData.isTarget) {
        targets.push({
          x: obj.position.x,
          z: obj.position.z,
          isReal: Boolean(obj.userData.isReal),
        });
      }
    });

    return {
      stageKey: this.currentStage,
      playerX: this.playerPos.x,
      playerY: this.playerPos.y,
      playerZ: this.playerPos.z,
      playerYaw: this.cameraYaw,
      worldRadius: this.miniMapRadius,
      boxes,
      cylinders,
      interactables,
      targets,
    };
  }

  private emitHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 50) return;
    this.lastHudEmit = now;
    this.lastEmittedX = this.playerPos.x;
    this.lastEmittedZ = this.playerPos.z;
    this.lastEmittedYaw = this.cameraYaw;

    const prog = this.modelManager.getProgress();
    const track = this.sound.getCurrentTrack();
    this.onHudChange({
      started: this.started,
      currentStage: this.currentStage,
      stageTitle: this.stageTitle,
      stageSubtitle: this.stageSubtitle,
      bugColor: this.bugColor,
      catTime: this.catTime,
      inkInventory: [...this.inkInventory],
      is2DWall: this.is2DWall,
      isShrunk: this.isShrunk,
      eagleMode: this.eagleMode,
      mirrorActive: this.mirrorActive,
      wishCount: this.wishCount,
      muted: this.sound.isMuted(),
      interactPrompt: this.interactPrompt,
      subtitleSpeaker: this.subtitleSpeaker,
      subtitleText: this.subtitleText,
      subtitleVisible: this.subtitleVisible,
      holdRVisible: this.awaitingLetGo,
      holdRTitle: this.holdRTitle,
      holdRProgress: this.holdRProgress,
      endingVisible: this.endingVisible,
      clearedStages: Array.from(this.clearedStages),
      glbLoaded: prog.loaded,
      glbTotal: prog.total,
      guideVisible: this.guideVisible,
      miniMap: this.buildMiniMapSnapshot(),
      aimTargetLocked: this.aimTargetLocked,
      aimTargetIsReal: this.aimTargetIsReal,
      aimTargetScreen: this.aimTargetScreen ? { ...this.aimTargetScreen } : null,
      vol1Remaining: this.vol1Remaining,
      vol1Total: this.vol1Total,
      musicTrackTitle: track.title,
      musicTrackMode: track.mode,
      musicTrackInstruments: track.instruments,
      parrotSpeech: this.parrotSpeech,
      parrotScreen: this.parrotScreen ? { ...this.parrotScreen } : null,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.started && !this.modalOpen && !this.guideVisible) {
      // 平滑縮放【縮】
      this.currentScale = THREE.MathUtils.damp(this.currentScale, this.targetScale, 7, dt);
      if (!this.is2DWall) {
        this.playerGroup.scale.set(this.currentScale, this.currentScale, this.currentScale);
      }

      if (this.keys['ArrowLeft']) this.cameraYaw += dt * 1.9;
      if (this.keys['ArrowRight']) this.cameraYaw -= dt * 1.9;

      const inkWeight = this.inkInventory.length >= 3 ? 0.58 : 1.0;
      const moveSpeed = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 7.6 : 5.2) * (this.isShrunk ? 0.38 : 1.0) * inkWeight;

      let mx = 0;
      let mz = 0;
      if (this.keys['KeyW']) mz -= 1;
      if (this.keys['KeyS']) mz += 1;
      if (this.keys['KeyA']) mx -= 1;
      if (this.keys['KeyD']) mx += 1;

      if (this.is2DWall && this.wallData) {
        this.playerPos.x = Math.max(this.wallData.min, Math.min(this.wallData.max, this.playerPos.x + mx * moveSpeed * dt));
        this.playerPos.z = this.wallData.fixedCoord;
        this.playerPos.y = Math.max(this.wallData.yMin, Math.min(this.wallData.yMax, this.playerPos.y - mz * 2.5 * dt));
      } else {
        if (mx !== 0 || mz !== 0) {
          _forward.set(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
          _right.set(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
          _moveDir.set(0, 0, 0).addScaledVector(_forward, -mz).addScaledVector(_right, mx).normalize();
          this.playerGroup.rotation.y = Math.atan2(_moveDir.x, _moveDir.z);

          // 水平移動細步子積分：防止高速奔跑或縮小身形時穿透薄牆與酒盞弧壁
          const moveDist = moveSpeed * dt;
          const stepSize = Math.max(0.05, 0.14 * this.currentScale);
          const steps = Math.max(1, Math.ceil(moveDist / stepSize));
          const stepDist = moveDist / steps;
          let groundedDuringSteps = false;
          for (let s = 0; s < steps; s++) {
            this.playerPos.addScaledVector(_moveDir, stepDist);
            const subCol = resolvePlayerCollisions(
              this.playerPos,
              this.playerVel,
              this.currentScale,
              this.colliders,
              this.cylinderColliders,
              this.stageResetPos,
              this.stageBounds
            );
            if (subCol.onGround) groundedDuringSteps = true;
          }
          this.onGround = groundedDuringSteps;

          if (this.onGround) {
            this.stepAccum += dt;
            if (this.stepAccum > 0.34) {
              this.stepAccum = 0;
              this.sound.playStep();
            }
          }
        }
        if (this.keys['Space'] && this.onGround) {
          this.playerVel.y = 6.8 * (this.isShrunk ? 0.52 : 1.0);
          this.onGround = false;
          this.exciteParrot('action');
        }
        this.playerVel.y -= 17.5 * (this.isShrunk ? 0.48 : 1.0) * dt;
        this.playerPos.y += this.playerVel.y * dt;

        const colRes = resolvePlayerCollisions(
          this.playerPos,
          this.playerVel,
          this.currentScale,
          this.colliders,
          this.cylinderColliders,
          this.stageResetPos,
          this.stageBounds
        );
        this.onGround = colRes.onGround;
      }

      this.playerGroup.position.copy(this.playerPos);
      this.inkOrbitRing.rotation.z = elapsed * 1.2;

      if (this.awaitingLetGo && this.keys['KeyR']) {
        this.holdRProgress = Math.min(1, this.holdRProgress + dt * 0.48);
        this.emitHud(true);
      }

      // 飛丸飛行與線段命中檢測（避免高速穿透冰妖）
      for (let i = this.pellets.length - 1; i >= 0; i--) {
        const p = this.pellets[i];
        p.life -= dt;
        p.prevPos.copy(p.group.position);
        p.group.position.addScaledVector(p.vel, dt);

        _segAB.subVectors(p.group.position, p.prevPos);
        const segLenSq = _segAB.lengthSq();
        let hit = false;

        this.stageRoot.traverse((obj) => {
          if (!hit && obj.userData && obj.userData.isTarget) {
            this.getTargetCenter(obj, _targetCenter);
            let tProj = 0;
            if (segLenSq > 1e-6) {
              _segAP.subVectors(_targetCenter, p.prevPos);
              tProj = Math.max(0, Math.min(1, _segAP.dot(_segAB) / segLenSq));
            }
            _closestPt.copy(p.prevPos).addScaledVector(_segAB, tProj);
            if (_closestPt.distanceTo(_targetCenter) < 1.65) {
              hit = true;
              (obj.userData.onHit as () => void)();
            }
          }
        });
        if (hit || p.life <= 0) {
          this.stageRoot.remove(p.group);
          this.pellets.splice(i, 1);
        }
      }

      // 爆裂火花／碎冰粒子更新
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.stageRoot.remove(pt.mesh);
          (pt.mesh.material as THREE.Material).dispose();
          this.particles.splice(i, 1);
          continue;
        }
        pt.vel.y -= 10.5 * dt;
        pt.mesh.position.addScaledVector(pt.vel, dt);
        pt.mesh.rotation.x += dt * 7;
        pt.mesh.rotation.y += dt * 5;
        const alpha = pt.life / pt.maxLife;
        (pt.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
        pt.mesh.scale.setScalar(0.5 + alpha * 0.7);
      }

      for (let i = 0; i < this.dynamicUpdaters.length; i++) {
        this.dynamicUpdaters[i](elapsed, dt);
      }

      // 最近互動提示
      let nearLabel: string | null = null;
      let nearDist = 999;
      for (const it of this.interactables) {
        if (!it.condition()) continue;
        const d = this.playerPos.distanceTo(it.mesh.position);
        if (d <= it.radius && d < nearDist) {
          nearDist = d;
          nearLabel = it.label;
        }
      }
      if (nearLabel !== this.interactPrompt) {
        this.interactPrompt = nearLabel;
        this.emitHud(true);
      }

      // 蒼鷹俯瞰或平滑第三人稱相機
      if (this.eagleMode) {
        this.eagleHolder.position.set(
          this.playerPos.x + Math.cos(elapsed * 0.9) * 5.5,
          this.playerPos.y + 12,
          this.playerPos.z + Math.sin(elapsed * 0.9) * 5.5
        );
        this.eagleHolder.rotation.y = -elapsed * 0.9;
        _targetCam.set(this.playerPos.x, this.playerPos.y + 23, this.playerPos.z + 10);
        const lerpAlpha = 1 - Math.exp(-4 * dt);
        this.camera.position.lerp(_targetCam, lerpAlpha);
        this.camera.lookAt(this.playerPos.x, this.playerPos.y, this.playerPos.z);
      } else {
        const dist = 5.6 * this.currentScale;
        const eyeY = this.playerPos.y + 1.55 * this.currentScale;
        _desiredCam.set(
          this.playerPos.x + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist,
          eyeY + Math.sin(this.cameraPitch) * dist,
          this.playerPos.z + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist
        );
        const lerpAlpha = 1 - Math.exp(-12 * dt);
        this.camera.position.lerp(_desiredCam, lerpAlpha);
        this.camera.lookAt(this.playerPos.x, eyeY, this.playerPos.z);
      }

      // 計算畫面中央準星鎖定的目標並投影螢幕座標
      const prevLocked = this.aimTargetLocked;
      const prevReal = this.aimTargetIsReal;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const locked = this.eagleMode
        ? null
        : this.findTargetAtScreenPoint(rect.width / 2, rect.height / 2, 115);
      if (locked) {
        this.aimTargetObj = locked.obj;
        this.aimTargetLocked = true;
        this.aimTargetIsReal = Boolean(locked.obj.userData.isReal);
        this.aimTargetScreen = { x: locked.sx, y: locked.sy };
      } else {
        this.aimTargetObj = null;
        this.aimTargetLocked = false;
        this.aimTargetIsReal = true;
        this.aimTargetScreen = null;
      }

      const aimMoved =
        this.aimTargetScreen !== null &&
        (Math.abs(this.aimTargetScreen.x - this.lastAimScreenX) > 2 ||
          Math.abs(this.aimTargetScreen.y - this.lastAimScreenY) > 2);

      // 更新伴飛金剛鸚鵡（跟飛、陪走、開心拍翅、頭頂盤旋與說話）
      const isPlayerMoving = !this.is2DWall && (mx !== 0 || mz !== 0);
      this.updateParrot(dt, elapsed, isPlayerMoving, rect.width, rect.height);

      // 移動、轉向、準星鎖定或鸚鵡泡泡位置改變時同步更新 HUD
      const parrotMoved =
        this.parrotScreen !== null &&
        (Math.abs(this.parrotScreen.x - this.lastParrotScreenX) > 3 ||
          Math.abs(this.parrotScreen.y - this.lastParrotScreenY) > 3);

      if (
        Math.abs(this.playerPos.x - this.lastEmittedX) > 0.015 ||
        Math.abs(this.playerPos.z - this.lastEmittedZ) > 0.015 ||
        Math.abs(this.cameraYaw - this.lastEmittedYaw) > 0.015 ||
        prevLocked !== this.aimTargetLocked ||
        prevReal !== this.aimTargetIsReal ||
        aimMoved ||
        parrotMoved
      ) {
        this.lastAimScreenX = this.aimTargetScreen ? this.aimTargetScreen.x : -999;
        this.lastAimScreenY = this.aimTargetScreen ? this.aimTargetScreen.y : -999;
        this.lastParrotScreenX = this.parrotScreen ? this.parrotScreen.x : -999;
        this.lastParrotScreenY = this.parrotScreen ? this.parrotScreen.y : -999;
        this.emitHud(false);
      }
    } else if (this.started && this.guideVisible) {
      // 閱讀操作說明時維持目前相機視角，讓鸚鵡持續輕柔振翅
      const eyeY = this.playerPos.y + 1.55 * this.currentScale;
      this.camera.lookAt(this.playerPos.x, eyeY, this.playerPos.z);
      this.updateParrotIdle(dt, elapsed);
    } else if (!this.started) {
      this.camera.position.set(Math.sin(elapsed * 0.22) * 10, 4.8, Math.cos(elapsed * 0.22) * 10 + 1.5);
      this.camera.lookAt(0, 2.0, -3.5);
      this.updateParrotIdle(dt, elapsed);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  /** 標題畫面／暫停時的鸚鵡柔飛待機動畫 */
  private updateParrotIdle(dt: number, elapsed: number): void {
    const s = Math.max(0.14, this.currentScale);
    this.parrotGroup.scale.setScalar(0.92 * s);
    this.parrotDesired.set(
      this.playerPos.x + 0.85 * s + Math.sin(elapsed * 0.9) * 0.14 * s,
      this.playerPos.y + 1.48 * s + Math.sin(elapsed * 2.4) * 0.12 * s,
      this.playerPos.z + 0.05 * s + Math.cos(elapsed * 0.9) * 0.14 * s
    );
    this.parrotPos.lerp(this.parrotDesired, 1 - Math.exp(-5 * dt));
    this.parrotGroup.position.copy(this.parrotPos);
    this.parrotGroup.rotation.y = this.playerGroup.rotation.y + Math.sin(elapsed * 0.8) * 0.25;
    this.animateMacawRig(elapsed, false, false, false);
  }

  /** 遊戲中金剛鸚鵡 AI：跟飛／陪走跳躍／開心拍翅／頭頂盤旋／自動聊天 */
  private updateParrot(dt: number, elapsed: number, isMoving: boolean, viewW: number, viewH: number): void {
    const s = Math.max(0.14, this.currentScale);
    this.parrotGroup.scale.setScalar(0.92 * s);

    if (this.parrotExciteTimer > 0) this.parrotExciteTimer = Math.max(0, this.parrotExciteTimer - dt);
    if (this.parrotModeTimer > 0) {
      this.parrotModeTimer -= dt;
      if (this.parrotModeTimer <= 0) {
        if (this.parrotMode === 'orbit') {
          this.parrotMode = 'hover';
          this.parrotModeTimer = 5.5;
        } else if (this.parrotMode === 'hover' && this.onGround && !this.is2DWall && !this.eagleMode) {
          // 偶爾降落到小童子身邊陪走／蹦跳！
          this.parrotMode = 'walk';
          this.parrotModeTimer = 5.5 + Math.random() * 3.0;
        } else {
          this.parrotMode = 'hover';
          this.parrotModeTimer = 6.0 + Math.random() * 3.0;
        }
      }
    } else if (this.parrotMode === 'hover' && this.parrotExciteTimer <= 0) {
      this.parrotModeTimer = 6.0;
    }

    // 說話倒數與隨機俏皮聊天
    if (this.parrotSpeechTimer > 0) {
      this.parrotSpeechTimer -= dt;
      if (this.parrotSpeechTimer <= 0) {
        this.parrotSpeech = null;
        this.parrotScreen = null;
        this.emitHud(true);
      }
    }
    this.parrotChatterTimer -= dt;
    if (this.parrotChatterTimer <= 0 && !this.modalOpen && !this.subtitleVisible && this.parrotSpeech === null) {
      this.parrotChatterTimer = 14 + Math.random() * 10;
      const idleLines = [
        '南無無量音聲王佛！',
        '小主人，按 Y 我會飛高高喔！',
        '嘎～紅黃藍翅膀好看嗎？',
        '一步一步，我陪你走天下！',
        '嘎嘎！前面有好玩的嗎？',
        '風好舒服喔，啾啾！',
      ];
      this.parrotSpeak(idleLines[Math.floor(Math.random() * idleLines.length)], 'chirp', 3200);
    }

    // 依狀態計算目標位置
    const yaw = this.playerGroup.rotation.y;
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);

    const isWalking = this.parrotMode === 'walk' && this.onGround && !this.is2DWall && this.parrotExciteTimer <= 0;
    const isOrbit = this.parrotMode === 'orbit';
    const isExcited = this.parrotExciteTimer > 0 || isOrbit;

    if (isOrbit) {
      this.parrotOrbitAngle += dt * 4.2;
      const r = 0.85 * s;
      const h = (1.96 + Math.sin(elapsed * 5.2) * 0.14) * s;
      this.parrotDesired.set(
        this.playerPos.x + Math.cos(this.parrotOrbitAngle) * r,
        this.playerPos.y + h,
        this.playerPos.z + Math.sin(this.parrotOrbitAngle) * r
      );
    } else if (isWalking) {
      const hop = isMoving ? Math.abs(Math.sin(elapsed * 12)) * 0.12 * s : Math.abs(Math.sin(elapsed * 4)) * 0.04 * s;
      this.parrotDesired.set(
        this.playerPos.x + rightX * 0.78 * s + fwdX * 0.12 * s,
        this.playerPos.y + hop,
        this.playerPos.z + rightZ * 0.78 * s + fwdZ * 0.12 * s
      );
    } else {
      const bob = Math.sin(elapsed * (isExcited ? 8.5 : 3.4)) * (isExcited ? 0.18 : 0.11) * s;
      this.parrotDesired.set(
        this.playerPos.x + rightX * 0.88 * s - fwdX * 0.18 * s,
        this.playerPos.y + 1.46 * s + bob,
        this.playerPos.z + rightZ * 0.88 * s - fwdZ * 0.18 * s
      );
    }

    // 距離太遠時自動加速追回小主人身邊
    const dist = this.parrotPos.distanceTo(this.parrotDesired);
    if (dist > 14 * s) {
      this.parrotPos.copy(this.parrotDesired);
    } else {
      const followRate = isOrbit ? 10 : dist > 3 * s ? 8.5 : isWalking ? 7.5 : 5.2;
      this.parrotPos.lerp(this.parrotDesired, 1 - Math.exp(-followRate * dt));
    }

    this.parrotMoveDir.subVectors(this.parrotDesired, this.parrotPos);
    this.parrotGroup.position.copy(this.parrotPos);

    // 朝向與傾斜
    if (isOrbit) {
      const tangentX = -Math.sin(this.parrotOrbitAngle);
      const tangentZ = Math.cos(this.parrotOrbitAngle);
      this.parrotGroup.rotation.y = Math.atan2(tangentX, tangentZ);
      this.parrotGroup.rotation.z = -0.32;
    } else if (dist > 0.25 * s) {
      const targetYaw = Math.atan2(this.parrotMoveDir.x, this.parrotMoveDir.z);
      let diff = targetYaw - this.parrotGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.parrotGroup.rotation.y += diff * Math.min(1, dt * 8);
      this.parrotGroup.rotation.z = THREE.MathUtils.clamp(-diff * 0.3, -0.32, 0.32);
    } else {
      let diff = yaw - this.parrotGroup.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.parrotGroup.rotation.y += diff * Math.min(1, dt * 4);
      this.parrotGroup.rotation.z = THREE.MathUtils.damp(
        this.parrotGroup.rotation.z,
        isWalking && isMoving ? Math.sin(elapsed * 12) * 0.14 : 0,
        6,
        dt
      );
    }

    this.animateMacawRig(elapsed, isWalking, isExcited, this.parrotSpeechTimer > 0);

    // 若鸚鵡正在說話，將頭頂位置投影成螢幕座標以顯示對話泡泡
    if (this.parrotSpeech && !this.modalOpen && !this.guideVisible && viewW > 0 && viewH > 0) {
      this.parrotProjVec.set(this.parrotPos.x, this.parrotPos.y + 0.56 * s, this.parrotPos.z);
      this.parrotProjVec.project(this.camera);
      if (this.parrotProjVec.z >= -1 && this.parrotProjVec.z <= 1) {
        const sx = Math.max(90, Math.min(viewW - 90, (this.parrotProjVec.x * 0.5 + 0.5) * viewW));
        const sy = Math.max(84, Math.min(viewH - 140, (-this.parrotProjVec.y * 0.5 + 0.5) * viewH));
        this.parrotScreen = { x: sx, y: sy };
      } else {
        this.parrotScreen = null;
      }
    } else {
      this.parrotScreen = null;
    }
  }

  private animateMacawRig(elapsed: number, isWalking: boolean, isExcited: boolean, isSpeaking: boolean): void {
    const model = this.parrotModel;
    if (!model) return;
    const { bodyPivot, headPivot, leftWingPivot, rightWingPivot, tailPivot, beakLower, feetGroup } =
      model.userData as {
        bodyPivot?: THREE.Group;
        headPivot?: THREE.Group;
        leftWingPivot?: THREE.Group;
        rightWingPivot?: THREE.Group;
        tailPivot?: THREE.Group;
        beakLower?: THREE.Group;
        feetGroup?: THREE.Group;
      };

    if (leftWingPivot && rightWingPivot) {
      if (isWalking) {
        // 走路／停留時收起翅膀，偶爾小幅拍一下
        const fold = -1.08;
        leftWingPivot.rotation.z = -fold;
        rightWingPivot.rotation.z = fold;
      } else {
        const flapSpeed = isExcited ? 21 : 10.5;
        const flapAmp = isExcited ? 0.78 : 0.48;
        const angle = Math.sin(elapsed * flapSpeed) * flapAmp + 0.1;
        leftWingPivot.rotation.z = -angle;
        rightWingPivot.rotation.z = angle;
      }
    }

    if (bodyPivot) {
      bodyPivot.rotation.x = isWalking ? -0.22 : isExcited ? 0.24 : 0.12;
      bodyPivot.position.y = isWalking ? 0.2 : 0.26;
    }

    if (feetGroup) {
      feetGroup.visible = isWalking;
      if (isWalking) {
        feetGroup.rotation.x = Math.sin(elapsed * 12) * 0.28;
      }
    }

    if (tailPivot) {
      tailPivot.rotation.x = isExcited ? Math.sin(elapsed * 14) * 0.22 : Math.sin(elapsed * 4) * 0.08;
      tailPivot.rotation.y = Math.sin(elapsed * 3.2) * 0.12;
    }

    if (headPivot) {
      headPivot.rotation.y = Math.sin(elapsed * (isSpeaking ? 6.5 : 1.8)) * (isSpeaking ? 0.25 : 0.18);
      headPivot.rotation.z = isExcited ? Math.sin(elapsed * 9) * 0.16 : Math.sin(elapsed * 1.4) * 0.08;
    }

    if (beakLower) {
      beakLower.rotation.x = isSpeaking ? Math.abs(Math.sin(elapsed * 22)) * 0.42 : 0;
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.subtitleTimer !== null) window.clearTimeout(this.subtitleTimer);
    if (this.finaleTimer !== null) window.clearTimeout(this.finaleTimer);
    if (this.stageTransitionTimer !== null) window.clearTimeout(this.stageTransitionTimer);

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('resize', this.handleResize);
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.sound.dispose();
    this.contactShadowTex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
