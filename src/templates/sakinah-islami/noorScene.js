import { turned, pendantGeometry, dressPendant, dressGate, botanicalGeometry, plantBouquet } from './noorDecor.js';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  NOOR_PALETTE,
  createCourtyardSkyTexture,
  createDomeTexture,
  createDynamicPortraitTexture,
  createIslamicWallTexture,
  createMarbleFloorTexture,
  createMosqueDoorTextures,
  loadWatercolorFloralTexture,
} from './noorTextures.js';

const FLORAL_BASE = '/assets/images/templates/sakinah-islami/';

export function isWebGLAvailable() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2');
    ctx?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(ctx);
  } catch {
    return false;
  }
}

function createPointedArchShape(outerW, outerH, innerW, innerH) {
  const shape = new THREE.Shape();
  const hw = outerW * 0.5;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, outerH);
  shape.lineTo(-hw, outerH);
  shape.closePath();

  const hole = new THREE.Path();
  const ihw = innerW * 0.5;
  const springY = innerH * 0.62;
  hole.moveTo(-ihw, 0);
  hole.lineTo(-ihw, springY);
  hole.quadraticCurveTo(-ihw, innerH * 0.9, 0, innerH);
  hole.quadraticCurveTo(ihw, innerH * 0.9, ihw, springY);
  hole.lineTo(ihw, 0);
  hole.closePath();
  shape.holes.push(hole);

  return shape;
}

function createArchFrameMolding(innerW, innerH, thickness = 0.14) {
  const shape = new THREE.Shape();
  const ow = innerW * 0.5 + thickness;
  const oh = innerH + thickness;
  const oSpring = innerH * 0.62;
  shape.moveTo(-ow, 0);
  shape.lineTo(-ow, oSpring);
  shape.quadraticCurveTo(-ow, oh * 0.92, 0, oh);
  shape.quadraticCurveTo(ow, oh * 0.92, ow, oSpring);
  shape.lineTo(ow, 0);

  const ihw = innerW * 0.5;
  const iSpring = innerH * 0.62;
  shape.lineTo(ihw, 0);
  shape.lineTo(ihw, iSpring);
  shape.quadraticCurveTo(ihw, innerH * 0.9, 0, innerH);
  shape.quadraticCurveTo(-ihw, innerH * 0.9, -ihw, iSpring);
  shape.lineTo(-ihw, 0);
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.02,
    bevelThickness: 0.02,
  });
}

function createPointedArchPlaneGeometry(width, height) {
  const shape = new THREE.Shape();
  const hw = width * 0.5;
  const springY = height * 0.66;
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, springY);
  shape.quadraticCurveTo(-hw, height * 0.92, 0, height);
  shape.quadraticCurveTo(hw, height * 0.92, hw, springY);
  shape.lineTo(hw, 0);
  shape.closePath();

  const geo = new THREE.ShapeGeometry(shape, 24);
  // Normalize UVs cleanly to [0..1] for CanvasTexture mapping
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + hw) / width, y / height);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Defines exact camera positions, lookAt targets, and curved walkthrough paths
 * connecting Cover (0) -> Hall (1) -> Groom Sage Gallery (2) -> Bride Floral Gallery (3) -> Courtyard (4).
 */
const CAMERA_STATIONS = [
  // 0: Cover — standing directly before the pastel-sage double mosque doors (full doorway + florals framed cleanly in portrait)
  {
    pos: new THREE.Vector3(0, 2.3, 17.95),
    look: new THREE.Vector3(0, 3.16, 7.6),
    exteriorMix: 0,
  },
  // 1: Room 1 — Grand Mosque Hall (Kedua Mempelai)
  {
    pos: new THREE.Vector3(0, 2.15, -0.72),
    look: new THREE.Vector3(0, 1.83, -8.3),
    exteriorMix: 0,
  },
  // 2: Room 2 — Islamic Sage Gallery (Mempelai Pria, left wing)
  {
    pos: new THREE.Vector3(-8.1, 2.15, -6.5),
    look: new THREE.Vector3(-15.5, 1.83, -6.5),
    exteriorMix: 0,
  },
  // 3: Room 3 — Islamic Floral Gallery (Mempelai Wanita, right wing)
  {
    pos: new THREE.Vector3(7.1, 2.15, -15.5),
    look: new THREE.Vector3(14.5, 1.83, -15.5),
    exteriorMix: 0,
  },
  // 4: Room 4 — Grand Mosque Courtyard (Lokasi Acara, straight out from Room 3)
  {
    pos: new THREE.Vector3(11.4, 4.65, -24.8),
    look: new THREE.Vector3(11.4, 1.14, -40.8),
    exteriorMix: 1,
  },
];

function buildCameraTransitionCurves() {
  // 0 -> 1: Walk straight through opening double doors & sunlit entry corridor into Grand Hall
  const seg01Pos = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[0].pos.clone(),
    new THREE.Vector3(0, 2.12, 8.6),
    new THREE.Vector3(0.08, 2.08, 4.4),
    new THREE.Vector3(-0.05, 2.08, 0.8),
    CAMERA_STATIONS[1].pos.clone(),
  ]);
  const seg01Look = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[0].look.clone(),
    new THREE.Vector3(0, 2.28, 3.2),
    new THREE.Vector3(0, 2.38, -2.5),
    new THREE.Vector3(0, 2.44, -6.4),
    CAMERA_STATIONS[1].look.clone(),
  ]);

  // 1 -> 2: Curve smoothly LEFT past foreground marble pillar into Sage Gallery, revealing groom frame obliquely then frontally
  const seg12Pos = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[1].pos.clone(),
    new THREE.Vector3(-.32, 2.08, -2.85),
    new THREE.Vector3(-2.6, 2.06, -4.2),
    new THREE.Vector3(-5.8, 2.05, -5.2),
    new THREE.Vector3(-7.2, 2.08, -6.1),
    CAMERA_STATIONS[2].pos.clone(),
  ]);
  const seg12Look = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[1].look.clone(),
    new THREE.Vector3(-6.45, 2.35, -6.42),
    new THREE.Vector3(-12.2, 2.38, -6.45),
    new THREE.Vector3(-15.0, 2.42, -6.6),
    CAMERA_STATIONS[2].look.clone(),
  ]);

  // 2 -> 3: Move forward and curve gracefully RIGHT through arched ivory gallery past foreground florals into Blush Floral Gallery
  const seg23Pos = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[2].pos.clone(),
    new THREE.Vector3(-9.88, 2.12, -7.48),
    new THREE.Vector3(-9.7, 2.10, -9.52),
    new THREE.Vector3(-6.4, 2.08, -10.4),
    new THREE.Vector3(-0.8, 2.12, -12.3),
    new THREE.Vector3(4.8, 2.1, -14.2),
    CAMERA_STATIONS[3].pos.clone(),
  ]);
  const seg23Look = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[2].look.clone(),
    new THREE.Vector3(-10.8, 2.31, -11.45),
    new THREE.Vector3(-4.0, 2.35, -11.48),
    new THREE.Vector3(4.2, 2.38, -13.98),
    new THREE.Vector3(12.8, 2.42, -15.2),
    CAMERA_STATIONS[3].look.clone(),
  ]);

  // 3 -> 4: Pivot forward and walk straight through the sunlit courtyard archway into the open Grand Mosque Courtyard
  const seg34Pos = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[3].pos.clone(),
    new THREE.Vector3(10.6, 2.12, -16.65),
    new THREE.Vector3(11.4, 2.15, -20.6),
    new THREE.Vector3(11.4, 2.22, -23.1),
    CAMERA_STATIONS[4].pos.clone(),
  ]);
  const seg34Look = new THREE.CatmullRomCurve3([
    CAMERA_STATIONS[3].look.clone(),
    new THREE.Vector3(12.4, 2.42, -21.2),
    new THREE.Vector3(11.4, 2.55, -29.0),
    new THREE.Vector3(11.4, 2.72, -35.8),
    CAMERA_STATIONS[4].look.clone(),
  ]);

  return [
    { pos: seg01Pos, look: seg01Look, duration: 3.05 },
    { pos: seg12Pos, look: seg12Look, duration: 2.95 },
    { pos: seg23Pos, look: seg23Look, duration: 3.15 },
    { pos: seg34Pos, look: seg34Look, duration: 3.05 },
  ];
}

export class NoorSakinahWorld {
  constructor(container, { initialData, onReady, onTransitionChange } = {}) {
    this.container = container;
    this.onReady = onReady;
    this.onTransitionChange = onTransitionChange;
    this.disposed = false;
    this.isTransitioning = false;
    this.currentRoom = 0;
    this.exteriorMix = 0;
    this.activeTween = null;
    this.rafId = 0;
    this.clock = new THREE.Timer();
    this.aim = new THREE.Quaternion();
    this.aimMatrix = new THREE.Matrix4();
    this.lightPosition = new THREE.Vector3();

    this.disposables = {
      geometries: [],
      materials: [],
      textures: [],
    };
    this.pendants = [];
    this.floralPlanes = [];
    this.waterMesh = null;
    this.motes = null;
    this.leftDoorPivot = null;
    this.rightDoorPivot = null;

    this.isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
    this.reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    try {
      this.initRendererAndScene();
      this.initLighting();
      this.buildSharedMaterials();
      this.buildArchitecture(initialData || {});
      this.updateData(initialData || {});
    } catch (error) {
      this.dispose();
      throw error;
    }
    this.curves = buildCameraTransitionCurves();

    // Place camera at Cover station
    this.camera.position.copy(CAMERA_STATIONS[0].pos);
    this.lookTarget = CAMERA_STATIONS[0].look.clone();
    this.camera.lookAt(this.lookTarget);

    this.handleResize = this.handleResize.bind(this);
    this.handleVisibility = this.handleVisibility.bind(this);
    this.animate = this.animate.bind(this);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', this.handleResize, { passive: true });
    document.addEventListener('visibilitychange', this.handleVisibility);

    this.handleResize();
    this.rafId = window.requestAnimationFrame(this.animate);
    this.onReady?.();
  }

  trackGeo(geo) {
    this.disposables.geometries.push(geo);
    return geo;
  }

  trackMat(mat) {
    this.disposables.materials.push(mat);
    return mat;
  }

  trackTex(tex) {
    this.disposables.textures.push(tex);
    return tex;
  }

  initRendererAndScene() {
    const width = Math.max(1, this.container.clientWidth || 440);
    const height = Math.max(1, this.container.clientHeight || 800);

    this.scene = new THREE.Scene();
    this.interiorBgColor = new THREE.Color('#EFEBE1');
    this.exteriorBgColor = new THREE.Color('#E3ECE6');
    this.scene.background = this.interiorBgColor.clone();
    this.scene.fog = new THREE.FogExp2('#EFEBE1', 0.022);

    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.15, 110);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const maxDpr = this.isMobile ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.shadowMap.enabled = !this.isMobile;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.isMobile) {
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    }

    this.renderer.domElement.className = 'ns3d-canvas';
    this.container.appendChild(this.renderer.domElement);
  }

  initLighting() {
    // Soft morning ambient hemisphere light
    this.hemiLight = new THREE.HemisphereLight('#FFFCF5', '#E1DDCF', 1.75);
    this.hemiLight.position.set(0, 14, 0);
    this.scene.add(this.hemiLight);

    // Warm morning sun streaming obliquely through Islamic windows
    this.sunLight = new THREE.DirectionalLight('#FFF5E0', 1.15);
    this.sunLight.position.set(14, 18, 12);
    if (!this.isMobile) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 65;
      const d = 24;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0008;
    }
    this.scene.add(this.sunLight);

    // Gentle pastel fill bounce from sage walls
    this.fillLight = new THREE.DirectionalLight('#DCE9E1', 0.48);
    this.fillLight.position.set(-14, 7, -18);
    this.scene.add(this.fillLight);

    // Single warm architectural pendant glow light that follows the camera gently for crisp portrait illumination
    this.galleryGlow = new THREE.PointLight('#FFF3DA', 0.72, 16, 1.6);
    this.galleryGlow.position.set(0, 3.8, -5.5);
    this.scene.add(this.galleryGlow);
  }

  buildSharedMaterials() {
    const floorTex = this.trackTex(createMarbleFloorTexture());
    const ivoryWallTex = this.trackTex(createIslamicWallTexture({
      baseColor: NOOR_PALETTE.ivoryCream,
      lineColor: 'rgba(205, 184, 140, 0.25)',
      accentTint: 'rgba(237, 227, 211, 0.16)',
      repeatX: 4,
      repeatY: 2,
    }));
    const sageWallTex = this.trackTex(createIslamicWallTexture({
      baseColor: '#D6E2DA',
      lineColor: 'rgba(205, 184, 140, 0.3)',
      accentTint: 'rgba(200, 216, 206, 0.28)',
      repeatX: 3,
      repeatY: 2,
    }));
    const blushWallTex = this.trackTex(createIslamicWallTexture({
      baseColor: '#F3E6E2',
      lineColor: 'rgba(205, 184, 140, 0.28)',
      accentTint: 'rgba(235, 215, 210, 0.26)',
      repeatX: 3,
      repeatY: 2,
    }));
    const domeTex = this.trackTex(createDomeTexture());
    const skyTex = this.trackTex(createCourtyardSkyTexture());

    this.mats = {
      floor: this.trackMat(new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.26,
        metalness: 0.08,
      })),
      ivoryWall: this.trackMat(new THREE.MeshStandardMaterial({
        map: ivoryWallTex,
        roughness: 0.78,
        metalness: 0.02,
      })),
      sageWall: this.trackMat(new THREE.MeshStandardMaterial({
        map: sageWallTex,
        roughness: 0.75,
        metalness: 0.03,
      })),
      blushWall: this.trackMat(new THREE.MeshStandardMaterial({
        map: blushWallTex,
        roughness: 0.76,
        metalness: 0.03,
      })),
      marble: this.trackMat(new THREE.MeshStandardMaterial({
        color: NOOR_PALETTE.pearlWhite,
        roughness: 0.34,
        metalness: 0.05,
      })),
      softBeigeStone: this.trackMat(new THREE.MeshStandardMaterial({
        color: NOOR_PALETTE.softBeige,
        roughness: 0.62,
        metalness: 0.03,
      })),
      sageStone: this.trackMat(new THREE.MeshStandardMaterial({
        color: NOOR_PALETTE.softSage,
        roughness: 0.58,
        metalness: 0.04,
      })),
      blushStone: this.trackMat(new THREE.MeshStandardMaterial({
        color: NOOR_PALETTE.blushPink,
        roughness: 0.64,
        metalness: 0.03,
      })),
      champagneGold: this.trackMat(new THREE.MeshStandardMaterial({
        color: NOOR_PALETTE.champagneGold,
        roughness: 0.38,
        metalness: 0.62,
      })),
      brushedBrass: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#C4AE7E',
        roughness: 0.42,
        metalness: 0.68,
      })),
      opalGlass: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#FFFCF5',
        emissive: '#FFF4DC',
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.02,
        transparent: true,
        opacity: 0.92,
      })),
      windowGlow: this.trackMat(new THREE.MeshBasicMaterial({
        color: '#FFFDF7',
        transparent: true,
        opacity: 0.85,
      })),
      dome: this.trackMat(new THREE.MeshStandardMaterial({
        map: domeTex,
        roughness: 0.72,
        metalness: 0.05,
        side: THREE.BackSide,
      })),
      exteriorDome: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#C5D7CC',
        roughness: 0.46,
        metalness: 0.08,
      })),
      sky: this.trackMat(new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
        toneMapped: false,
      })),
      water: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#C9DED8',
        emissive: '#DCEBE6',
        emissiveIntensity: 0.16,
        roughness: 0.12,
        metalness: 0.32,
        transparent: true,
        opacity: 0.88,
      })),
      grass: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#C5D7C8',
        roughness: 0.88,
        metalness: 0,
      })),
      leafOlive: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#6C8A78',
        roughness: 0.74,
        metalness: 0.02,
      })),
      petalWhite: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#FFFCF6',
        roughness: 0.56,
        metalness: 0.02,
      })),
      petalBlush: this.trackMat(new THREE.MeshStandardMaterial({
        color: '#EBD4CE',
        roughness: 0.58,
        metalness: 0.02,
      })),
    };

    // Watercolor floral designer textures (existing hand-painted assets in sakinah-islami)
    const floralFiles = {
      corner: `${FLORAL_BASE}wc-blush-cabbage-corner.webp`,
      magnolia: `${FLORAL_BASE}wc-rose-magnolia-spray.webp`,
      hydrangea: `${FLORAL_BASE}wc-austin-hydrangea-bouquet.webp`,
      peony: `${FLORAL_BASE}wc-pink-peony-cluster.webp`,
      jasmine: `${FLORAL_BASE}wc-amber-jasmine-spray.webp`,
      apricot: `${FLORAL_BASE}wc-apricot-peony-fern.webp`,
    };
    this.floralMats = {};
    Object.entries(floralFiles).forEach(([key, path]) => {
      const tex = this.trackTex(loadWatercolorFloralTexture(path));
      this.floralMats[key] = this.trackMat(new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.08,
        forceSinglePass: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }));
    });
  }

  /**
   * Builds a custom Frosted Opal Glass Flower-Petal Pendant Lamp with thin brushed-brass rod.
   * Zero generic Ramadan lantern silhouettes, zero harsh yellow glow.
   */
  addOpalPendantLamp(x, ceilingY, z, { drop = 1.6, scale = 1, phase = 0 } = {}) {
    const pivot = new THREE.Group();
    pivot.position.set(x, ceilingY, z);

    // Ceiling canopy
    const canopy = new THREE.Mesh(this.sharedGeos.canopy, this.mats.brushedBrass);
    pivot.add(canopy);

    // Thin brushed brass drop rod
    const rodGeo = this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, drop, 8));
    const rod = new THREE.Mesh(rodGeo, this.mats.brushedBrass);
    rod.position.y = -drop * 0.5;
    pivot.add(rod);

    const lampHead = new THREE.Group();
    lampHead.position.y = -drop;
    lampHead.scale.setScalar(scale);

    // Champagne-gold crown cap
    const cap = new THREE.Mesh(this.sharedGeos.lampCap, this.mats.champagneGold);
    cap.position.y = 0.21;
    lampHead.add(cap);

    // Soft frosted opal glass inner orb
    const core = new THREE.Mesh(this.sharedGeos.opalOrb, this.mats.opalGlass);
    lampHead.add(core);

    dressPendant(lampHead, this);
    // Delicate brushed brass bottom finial bead
    const bead = new THREE.Mesh(this.sharedGeos.finialBead, this.mats.champagneGold);
    bead.position.y = -0.24;
    lampHead.add(bead);

    pivot.add(lampHead);
    this.scene.add(pivot);
    this.pendants.push({ pivot, phase });
    return pivot;
  }

  /**
   * Builds a floral-designer asymmetrical multi-depth botanical arrangement combining
   * a marble pedestal urn/base, 3D sculptural blooms/foliage, and layered watercolor floral planes.
   */
  addFloralArrangement(x, y, z, {
    rotY = 0,
    scale = 1,
    primary = 'hydrangea',
    secondary = 'magnolia',
    withUrn = true,
    tint = 'white',
    flipX = false,
  } = {}) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;
    group.scale.setScalar(scale);

    let bloomY = 0.52;
    if (withUrn) {
      const contact = new THREE.Mesh(this.sharedGeos.contact, this.mats.contact);
      contact.position.set(-.09,.012,0);
      group.add(contact);
      const plinth = new THREE.Mesh(this.sharedGeos.urnBase, this.mats.softBeigeStone);
      plinth.position.y = 0.26;
      group.add(plinth);
      const bowl = new THREE.Mesh(this.sharedGeos.urnBowl, this.mats.marble);
      bowl.position.y = 0.58;
      group.add(bowl);
      const trim = new THREE.Mesh(this.sharedGeos.urnRing, this.mats.champagneGold);
      trim.position.y = 0.66;
      trim.rotation.x = Math.PI * 0.5;
      group.add(trim);
      bloomY = 0.96;
    }

    // Layered watercolor botanical planes angled slightly in 3D so parallax reveals true volume
    const mainPlane = new THREE.Mesh(this.sharedGeos.floralPlane, this.floralMats[primary] || this.floralMats.hydrangea);
    mainPlane.position.set(0, bloomY, 0);
    if (flipX) mainPlane.scale.x = -1;
    group.add(mainPlane);

    const crossPlane = new THREE.Mesh(this.sharedGeos.floralPlaneSmall, this.floralMats[secondary] || this.floralMats.magnolia);
    crossPlane.position.set(flipX ? -0.18 : 0.18, bloomY + 0.08, -0.12);
    crossPlane.rotation.y = flipX ? -0.45 : 0.45;
    group.add(crossPlane);

    plantBouquet(group, this, bloomY, tint === 'blush', x * 13 + z);
    this.scene.add(group);
    this.floralPlanes.push({ group, baseRotZ: 0, phase: x * 0.7 + z * 0.3 });
    return group;
  }

  /**
   * Builds a monumental Islamic pointed-arch portrait shrine holding a dynamic CanvasTexture.
   */
  addPortraitShrine(x, z, {
    rotY = 0,
    width = 2.55,
    height = 3.4,
    frameMat = this.mats.champagneGold,
    stoneMat = this.mats.marble,
    portraitTex,
  }) {
    const shrine = new THREE.Group();
    shrine.position.set(x, 0, z);
    shrine.rotation.y = rotY;

    // Stepped marble altar plinth
    const step1 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(width + 1.1, 0.18, 0.95)), stoneMat);
    step1.position.y = 0.09;
    step1.receiveShadow = true;
    shrine.add(step1);

    const step2 = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(width + 0.55, 0.58, 0.65)), this.mats.softBeigeStone);
    step2.position.y = 0.47;
    step2.receiveShadow = true;
    shrine.add(step2);

    // Thin champagne-gold plinth accent band
    const band = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(width + 0.58, 0.04, 0.68)), frameMat);
    band.position.y = 0.75;
    shrine.add(band);

    // Backing ivory slab behind arch
    const backGeo = this.trackGeo(createPointedArchPlaneGeometry(width + 0.24, height + 0.2));
    const backMesh = new THREE.Mesh(backGeo, stoneMat);
    backMesh.position.set(0, 0.78, -0.05);
    shrine.add(backMesh);

    // Sculpted 3D Champagne Gold Islamic Pointed Arch Molding
    const moldGeo = this.trackGeo(createArchFrameMolding(width, height, 0.14));
    const moldMesh = new THREE.Mesh(moldGeo, frameMat);
    moldMesh.position.set(0, 0.78, -0.02);
    shrine.add(moldMesh);

    // Dynamic API Portrait CanvasTexture plane seated cleanly inside arch
    const photoGeo = this.trackGeo(createPointedArchPlaneGeometry(width - 0.02, height - 0.02));
    const photoMat = this.trackMat(new THREE.MeshBasicMaterial({
      map: portraitTex,
      toneMapped: false,
      side: THREE.FrontSide,
    }));
    const photoMesh = new THREE.Mesh(photoGeo, photoMat);
    photoMesh.position.set(0, 0.79, 0.08);
    shrine.add(photoMesh);

    // Offset floral sprays and fluted lamp pendants frame the portraits at portrait aspect ratios.
    for (const side of [-1, 1]) {
      const local = (u,v) => [x + u*Math.cos(rotY) + v*Math.sin(rotY), z - u*Math.sin(rotY) + v*Math.cos(rotY)];
      const [fx,fz] = local(side*1.38,.84);
      const [lx,lz] = local(side*1.19,1.48);
      this.addFloralArrangement(fx,0,fz,{
        rotY,scale:side < 0 ? 1.18 : .86,flipX:side>0,primary:rotY<0?'peony':'magnolia',
        secondary:rotY>0?'hydrangea':'jasmine',tint:rotY<0?'blush':'white',
      });
      this.addOpalPendantLamp(lx,7.3,lz,{drop:side<0 ? 3.18 : 3.5,phase:z+side,scale:.69});
    }
    this.scene.add(shrine);
    return shrine;
  }

  /**
   * Builds a carved pointed-arch architectural wall divider/portal so the camera glides
   * genuinely through layered rooms and arches.
   */
  addArchPortalWall(x, z, {
    rotY = 0,
    outerW = 9.2,
    outerH = 7.4,
    innerW = 4.4,
    innerH = 5.4,
    depth = 0.55,
    wallMat = this.mats.ivoryWall,
    trimMat = this.mats.champagneGold,
  } = {}) {
    const shape = createPointedArchShape(outerW, outerH, innerW, innerH);
    const geo = this.trackGeo(new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.03,
      bevelThickness: 0.03,
    }));
    geo.translate(0, 0, -depth * 0.5);

    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    const wall = new THREE.Mesh(geo, wallMat);
    wall.receiveShadow = true;
    wall.castShadow = !this.isMobile;
    group.add(wall);

    // Delicate champagne-gold arch fillet on front face
    const trimGeo = this.trackGeo(createArchFrameMolding(innerW, innerH, 0.08));
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0, 0, depth * 0.5 - 0.04);
    group.add(trim);

    this.scene.add(group);
    return group;
  }

  /**
   * Adds tall backlit Islamic arched windows with geometric brass mullions for natural morning sunlight.
   */
  addSunlitArchWindow(x, y, z, { rotY = 0, width = 1.65, height = 3.6 } = {}) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const paneGeo = this.trackGeo(createPointedArchPlaneGeometry(width, height));
    const pane = new THREE.Mesh(paneGeo, this.mats.windowGlow);
    group.add(pane);

    const frameGeo = this.trackGeo(createArchFrameMolding(width, height, 0.09));
    const frame = new THREE.Mesh(frameGeo, this.mats.champagneGold);
    frame.position.z = -0.02;
    group.add(frame);

    // Minimalist Islamic mashrabiya muntin bars
    const vBarGeo = this.trackGeo(new THREE.BoxGeometry(0.035, height * 0.88, 0.05));
    const vBar = new THREE.Mesh(vBarGeo, this.mats.champagneGold);
    vBar.position.set(0, height * 0.44, 0.04);
    group.add(vBar);

    const hBarGeo = this.trackGeo(new THREE.BoxGeometry(width * 0.94, 0.035, 0.05));
    [0.28, 0.54].forEach((ratio) => {
      const hBar = new THREE.Mesh(hBarGeo, this.mats.champagneGold);
      hBar.position.set(0, height * ratio, 0.04);
      group.add(hBar);
    });

    this.scene.add(group);
    return group;
  }

  buildArchitecture(initialData) {
    // Shared reusable micro-geometries
    this.sharedGeos = {
      ...pendantGeometry(this),
      ...botanicalGeometry(this),
      canopy: this.trackGeo(new THREE.CylinderGeometry(0.14, 0.1, 0.06, 12)),
      lampCap: this.trackGeo(new THREE.ConeGeometry(0.12, 0.12, 12)),
      opalOrb: this.trackGeo(new THREE.SphereGeometry(0.16, 16, 14)),
      finialBead: this.trackGeo(new THREE.SphereGeometry(0.035, 10, 8)),
      urnBase: this.trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.52, 12)),
      urnBowl: this.trackGeo(turned([[.16,-.12],[.22,-.08],[.34,-.04],[.38,.03],[.37,.09],[.32,.12],[0,.12]])),
      urnRing: this.trackGeo(new THREE.TorusGeometry(0.37, 0.018, 8, 20)),
      floralPlane: this.trackGeo(new THREE.PlaneGeometry(1.75, 1.55)),
      floralPlaneSmall: this.trackGeo(new THREE.PlaneGeometry(1.35, 1.2)),
    };

    // 1. CONTINUOUS VEINED MARBLE FLOOR spanning the entire interior complex
    const floorGeo = this.trackGeo(new THREE.PlaneGeometry(54, 46));
    const floorMesh = new THREE.Mesh(floorGeo, this.mats.floor);
    floorMesh.rotation.x = -Math.PI * 0.5;
    floorMesh.position.set(0, 0, -4);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    // Subtle interior ceiling slab covering corridor & galleries (with open cutout under Grand Hall dome)
    const roof = new THREE.Shape();
    roof.moveTo(-23,-18);
    roof.lineTo(23,-18);
    roof.lineTo(23,18);
    roof.lineTo(-23,18);
    roof.closePath();
    const opening = new THREE.Path();
    opening.absarc(1,-1.4,5.3,0,Math.PI*2,true);
    roof.holes.push(opening);
    const ceilGeo = this.trackGeo(new THREE.ShapeGeometry(roof,24));
    const ceilMesh = new THREE.Mesh(ceilGeo, this.mats.ivoryWall);
    ceilMesh.rotation.x = Math.PI * 0.5;
    ceilMesh.position.set(-1, 7.35, -3);
    this.scene.add(ceilMesh);

    // Ground-contact shadows give the urns and pillars weight on mobile
    // without a second shadow-map pass. One texture is shared by all bases.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const shade = ctx.createRadialGradient(48,48,0,48,48,48);
    shade.addColorStop(0,'rgba(0,0,0,.42)');
    shade.addColorStop(.46,'rgba(0,0,0,.16)');
    shade.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,96,96);
    this.mats.contact = this.trackMat(new THREE.MeshBasicMaterial({
      map:this.trackTex(new THREE.CanvasTexture(canvas)), transparent:true, depthWrite:false,
    }));
    this.sharedGeos.contact = this.trackGeo(new THREE.PlaneGeometry(2.1,1.64).rotateX(-Math.PI/2));

    // =========================================================================
    // Cull whole wings behind solid walls. During a walk both ends and the
    // connecting arcade stay visible, including on the reverse path.
    this.wings = [];
    let start = this.scene.children.length;
    const finishWing = (...rooms) => {
      this.wings.push({ rooms, objects:this.scene.children.slice(start) });
      start = this.scene.children.length;
    };

    // COVER ENTRANCE: Pastel-Sage Double Mosque Doors + Archway Portal (Z = +7.6)
    // =========================================================================
    this.addArchPortalWall(0, 7.6, {
      outerW: 11.4,
      outerH: 7.4,
      innerW: 3.36,
      innerH: 5.05,
      depth: 0.6,
      wallMat: this.mats.ivoryWall,
    });

    // Side wing walls framing cover so camera never sees void at edges
    const coverSideGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 7.4, 7.2));
    const coverSideL = new THREE.Mesh(coverSideGeo, this.mats.sageWall);
    coverSideL.position.set(-5.2, 3.7, 11.2);
    this.scene.add(coverSideL);
    const coverSideR = new THREE.Mesh(coverSideGeo, this.mats.sageWall);
    coverSideR.position.set(5.2, 3.7, 11.2);
    this.scene.add(coverSideR);

    // Hinged Left & Right Pastel-Sage Carved Mosque Doors
    const doorW = 1.66;
    const doorH = 4.95;
    const doorGeo = this.trackGeo(new THREE.BoxGeometry(doorW, doorH, 0.14));
    const leftDoorTex = createMosqueDoorTextures('left');
    const rightDoorTex = createMosqueDoorTextures('right');
    this.trackTex(leftDoorTex.map);
    this.trackTex(leftDoorTex.bumpMap);
    this.trackTex(rightDoorTex.map);
    this.trackTex(rightDoorTex.bumpMap);

    const leftDoorMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: leftDoorTex.map,
      bumpMap: leftDoorTex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.56,
      metalness: 0.08,
    }));
    const rightDoorMat = this.trackMat(new THREE.MeshStandardMaterial({
      map: rightDoorTex.map,
      bumpMap: rightDoorTex.bumpMap,
      bumpScale: 0.045,
      roughness: 0.56,
      metalness: 0.08,
    }));

    const handleRingGeo = this.trackGeo(new THREE.TorusGeometry(0.11, 0.02, 10, 22));
    const handlePlateGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.03, 14));

    this.leftDoorPivot = new THREE.Group();
    this.leftDoorPivot.position.set(-1.66, 0, 7.6);
    const leftLeaf = new THREE.Mesh(doorGeo, leftDoorMat);
    leftLeaf.position.set(doorW * 0.5, doorH * 0.5, 0);
    this.leftDoorPivot.add(leftLeaf);
    const leftPlate = new THREE.Mesh(handlePlateGeo, this.mats.champagneGold);
    leftPlate.rotation.x = Math.PI * 0.5;
    leftPlate.position.set(doorW - 0.24, 2.02, 0.09);
    this.leftDoorPivot.add(leftPlate);
    const leftRing = new THREE.Mesh(handleRingGeo, this.mats.champagneGold);
    leftRing.position.set(doorW - 0.24, 1.9, 0.11);
    this.leftDoorPivot.add(leftRing);
    this.scene.add(this.leftDoorPivot);

    this.rightDoorPivot = new THREE.Group();
    this.rightDoorPivot.position.set(1.66, 0, 7.6);
    const rightLeaf = new THREE.Mesh(doorGeo, rightDoorMat);
    rightLeaf.position.set(-doorW * 0.5, doorH * 0.5, 0);
    this.rightDoorPivot.add(rightLeaf);
    const rightPlate = new THREE.Mesh(handlePlateGeo, this.mats.champagneGold);
    rightPlate.rotation.x = Math.PI * 0.5;
    rightPlate.position.set(-(doorW - 0.24), 2.02, 0.09);
    this.rightDoorPivot.add(rightPlate);
    const rightRing = new THREE.Mesh(handleRingGeo, this.mats.champagneGold);
    rightRing.position.set(-(doorW - 0.24), 1.9, 0.11);
    this.rightDoorPivot.add(rightRing);
    this.scene.add(this.rightDoorPivot);

    this.doorMaterials = [leftDoorMat, rightDoorMat];
    dressGate(this, createArchFrameMolding);
    // Asymmetrical designer floral accents flanking the mosque doors
    this.addFloralArrangement(-2.1, 0, 8.2, { scale: 1.08, primary: 'hydrangea', secondary: 'magnolia', tint: 'white' });
    this.addFloralArrangement(2.15, 0, 8.35, { scale: 0.94, primary: 'corner', secondary: 'peony', tint: 'blush', flipX: true });
    // Foreground subtle foliage edge near cover lens
    this.addFloralArrangement(-1.85, 0.05, 10.35, { scale: 0.68, primary: 'magnolia', secondary: 'jasmine', withUrn: false });
    this.addFloralArrangement(1.9, 0.05, 10.45, { scale: 0.64, primary: 'apricot', secondary: 'corner', withUrn: false, flipX: true });

    // =========================================================================
    finishWing(0);
    // ENTRY CORRIDOR (Z = +7.0 down to +0.5): Sunlit Colonnade + Opal Pendants
    // =========================================================================
    const corridorWallGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 7.4, 8.0));
    const corrWallL = new THREE.Mesh(corridorWallGeo, this.mats.ivoryWall);
    corrWallL.position.set(-4.35, 3.7, 3.6);
    this.scene.add(corrWallL);
    const corrWallR = new THREE.Mesh(corridorWallGeo, this.mats.ivoryWall);
    corrWallR.position.set(4.35, 3.7, 3.6);
    this.scene.add(corrWallR);

    // Corridor arch ribs that pass gracefully overhead during the entrance walkthrough
    this.addArchPortalWall(0, 4.4, { outerW: 9.0, outerH: 7.4, innerW: 5.4, innerH: 5.9, depth: 0.44, wallMat: this.mats.ivoryWall });
    this.addArchPortalWall(0, 0.8, { outerW: 9.4, outerH: 7.4, innerW: 6.2, innerH: 6.1, depth: 0.48, wallMat: this.mats.ivoryWall });

    // Corridor sunlit windows & gently swaying frosted opal petal lamps
    this.addSunlitArchWindow(-4.08, 1.5, 5.4, { rotY: Math.PI * 0.5, width: 1.4, height: 3.3 });
    this.addSunlitArchWindow(4.08, 1.5, 5.4, { rotY: -Math.PI * 0.5, width: 1.4, height: 3.3 });
    this.addSunlitArchWindow(-4.08, 1.5, 2.3, { rotY: Math.PI * 0.5, width: 1.4, height: 3.3 });
    this.addSunlitArchWindow(4.08, 1.5, 2.3, { rotY: -Math.PI * 0.5, width: 1.4, height: 3.3 });

    this.addOpalPendantLamp(0, 7.3, 5.8, { drop: 2.35, scale: 1.0, phase: 0.2 });
    this.addOpalPendantLamp(0, 7.3, 2.6, { drop: 2.25, scale: 1.05, phase: 1.8 });

    // Corridor passing florals for side parallax
    this.addFloralArrangement(-2.55, 0, 5.2, { scale: 0.82, primary: 'magnolia', secondary: 'hydrangea', tint: 'white' });
    this.addFloralArrangement(2.6, 0, 2.5, { scale: 0.86, primary: 'peony', secondary: 'corner', tint: 'blush', flipX: true });

    // =========================================================================
    // ROOM 1 — GRAND MOSQUE HALL (Kedua Mempelai, X = 0, Z = -4.2)
    // =========================================================================
    // Towering Ottoman Ribbed Dome over the Grand Hall
    const hallDomeGeo = this.trackGeo(new THREE.SphereGeometry(5.6, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.52));
    const hallDome = new THREE.Mesh(hallDomeGeo, this.mats.dome);
    hallDome.position.set(0, 6.2, -4.4);
    this.scene.add(hallDome);

    // Champagne-gold dome drum cornice ring
    const drumRingGeo = this.trackGeo(new THREE.TorusGeometry(5.55, 0.08, 10, 44));
    const drumRing = new THREE.Mesh(drumRingGeo, this.mats.champagneGold);
    drumRing.rotation.x = Math.PI * 0.5;
    drumRing.position.set(0, 6.25, -4.4);
    this.scene.add(drumRing);

    // Back sanctuary wall behind Couple Portrait Shrine
    const hallBackGeo = this.trackGeo(new THREE.BoxGeometry(11.6, 7.4, 0.5));
    const hallBack = new THREE.Mesh(hallBackGeo, this.mats.ivoryWall);
    hallBack.position.set(0, 3.7, -9.2);
    this.scene.add(hallBack);

    // Right wall of Grand Hall with sunlit windows
    const hallRightGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 7.4, 10.6));
    const hallRight = new THREE.Mesh(hallRightGeo, this.mats.ivoryWall);
    hallRight.position.set(5.4, 3.7, -4.2);
    this.scene.add(hallRight);
    this.addSunlitArchWindow(5.1, 1.4, -2.8, { rotY: -Math.PI * 0.5, width: 1.75, height: 3.8 });
    this.addSunlitArchWindow(5.1, 1.4, -6.4, { rotY: -Math.PI * 0.5, width: 1.75, height: 3.8 });

    // Left wall of Grand Hall = Grand Pointed Archway opening directly toward Room 2 (Sage Gallery)!
    this.addArchPortalWall(-5.2, -5.0, {
      rotY: Math.PI * 0.5,
      outerW: 9.8,
      outerH: 7.4,
      innerW: 4.5,
      innerH: 5.6,
      depth: 0.55,
      wallMat: this.mats.sageWall,
    });

    // Dynamic Couple Portrait Shrine (Room 1)
    this.portraits = {
      couple: createDynamicPortraitTexture({
        url: initialData.couplePhoto,
        monogram: `${initialData.brideInitial || ''} & ${initialData.groomInitial || ''}`,
        subtitle: "Walimatul 'Ursy",
        tint: NOOR_PALETTE.pastelMint,
      }),
      groom: createDynamicPortraitTexture({
        url: initialData.groomPhoto,
        monogram: initialData.groomInitial || '',
        subtitle: 'Mempelai Pria',
        tint: NOOR_PALETTE.softSage,
      }),
      bride: createDynamicPortraitTexture({
        url: initialData.bridePhoto,
        monogram: initialData.brideInitial || '',
        subtitle: 'Mempelai Wanita',
        tint: NOOR_PALETTE.blushPink,
      }),
    };

    this.addPortraitShrine(0, -8.3, {
      rotY: 0,
      width: 2.65,
      height: 3.45,
      portraitTex: this.portraits.couple.texture,
    });

    // Central Grand Hall Frosted Opal Pendant Lamp + side flanking pendants
    this.addOpalPendantLamp(0, 10.6, -4.4, { drop: 5.4, scale: 1.25, phase: 0.9 });
    this.addOpalPendantLamp(-2.5, 7.2, -6.8, { drop: 2.4, scale: 0.85, phase: 2.4 });
    this.addOpalPendantLamp(2.5, 7.2, -6.8, { drop: 2.4, scale: 0.85, phase: 3.7 });

    // Asymmetrical designer floral compositions in Room 1 (foreground + shrine flanking)
    this.addFloralArrangement(-2.25, 0, -7.6, { scale: 1.15, primary: 'hydrangea', secondary: 'magnolia', tint: 'white' });
    this.addFloralArrangement(2.35, 0, -7.45, { scale: 0.98, primary: 'corner', secondary: 'peony', tint: 'blush', flipX: true });
    // Foreground depth flowers flanking camera view in Room 1
    this.addFloralArrangement(-2.15, 0, -3.55, { scale: 0.72, primary: 'magnolia', secondary: 'jasmine', withUrn: false });
    this.addFloralArrangement(2.2, 0, -3.4, { scale: 0.68, primary: 'apricot', secondary: 'hydrangea', withUrn: false, flipX: true });

    // =========================================================================
    finishWing(1);
    // ROOM 2 — ISLAMIC SAGE GALLERY (Mempelai Pria, X = -12.6, Z = -6.5)
    // =========================================================================
    const sageBackGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 7.4, 16.5));
    const sageBack = new THREE.Mesh(sageBackGeo, this.mats.sageWall);
    sageBack.position.set(-16.4, 3.7, -9.1);
    this.scene.add(sageBack);
    // Close the rear of the left wing beyond the turn into the second arcade.
    const alcove = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.8,7.4,.38)),this.mats.sageWall);
    alcove.position.set(-13.04,3.7,-12.65);
    this.scene.add(alcove);
    this.addSunlitArchWindow(-12.38,1.1,-12.4,{width:2.05,height:4.2});
    this.addSunlitArchWindow(-15.04,1.1,-12.4,{width:1.5,height:4.2});

    const sageFrontGeo = this.trackGeo(new THREE.BoxGeometry(11.6, 7.4, 0.5));
    const sageFront = new THREE.Mesh(sageFrontGeo, this.mats.sageWall);
    sageFront.position.set(-10.8, 3.7, -1.2);
    this.scene.add(sageFront);
    this.addSunlitArchWindow(-11.8, 1.4, -1.5, { rotY: Math.PI, width: 1.7, height: 3.7 });
    this.addSunlitArchWindow(-8.2, 1.4, -1.5, { rotY: Math.PI, width: 1.5, height: 3.5 });

    // Sculpted Groom Portrait Shrine (Room 2, facing +X)
    this.addPortraitShrine(-15.5, -6.5, {
      rotY: Math.PI * 0.5,
      width: 2.55,
      height: 3.35,
      portraitTex: this.portraits.groom.texture,
    });

    this.addOpalPendantLamp(-12.2, 7.3, -6.5, { drop: 2.4, scale: 1.05, phase: 1.4 });
    this.addOpalPendantLamp(-8.6, 7.3, -5.8, { drop: 2.3, scale: 0.9, phase: 2.9 });

    // Sage Gallery asymmetrical white magnolia, eucalyptus & olive botanicals
    this.addFloralArrangement(-14.6, 0, -4.4, { rotY: Math.PI * 0.5, scale: 1.12, primary: 'magnolia', secondary: 'hydrangea', tint: 'white' });
    this.addFloralArrangement(-14.5, 0, -8.55, { rotY: Math.PI * 0.5, scale: 0.96, primary: 'jasmine', secondary: 'magnolia', tint: 'white', flipX: true });
    this.addFloralArrangement(-6.4, 0, -3.7, { rotY: 0.4, scale: 0.78, primary: 'hydrangea', secondary: 'magnolia', withUrn: false });

    // =========================================================================
    finishWing(2);
    // CONNECTING ARCHED GALLERY BRIDGE (Room 2 -> Room 3, Z = -10.5 to -14.8)
    // =========================================================================
    this.addArchPortalWall(-5.8, -10.4, {
      rotY: -1.14,
      outerW: 9.8,
      outerH: 7.4,
      innerW: 4.9,
      innerH: 5.7,
      depth: 0.46,
      wallMat: this.mats.ivoryWall,
    });
    this.addArchPortalWall(0.6, -12.8, {
      rotY: -1.18,
      outerW: 10.2,
      outerH: 7.4,
      innerW: 5.2,
      innerH: 5.8,
      depth: 0.48,
      wallMat: this.mats.ivoryWall,
    });
    this.addArchPortalWall(5.6, -14.6, {
      rotY: Math.PI * 0.5,
      outerW: 9.6,
      outerH: 7.4,
      innerW: 4.6,
      innerH: 5.6,
      depth: 0.52,
      wallMat: this.mats.blushWall,
    });

    // Bridge back wall enclosing corridor cleanly
    const bridgeNorthGeo = this.trackGeo(new THREE.BoxGeometry(23.0, 7.4, 0.5));
    const bridgeNorth = new THREE.Mesh(bridgeNorthGeo, this.mats.ivoryWall);
    bridgeNorth.position.set(-4.5, 3.7, -17.1);
    this.scene.add(bridgeNorth);
    const arcadeSouth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(11.55,7.4,.3)),this.mats.ivoryWall);
    arcadeSouth.position.set(.28,3.7,-9.16);
    this.scene.add(arcadeSouth);
    this.addSunlitArchWindow(-3.2, 1.5, -16.8, { rotY: 0, width: 1.7, height: 3.7 });
    this.addSunlitArchWindow(1.8, 1.5, -16.8, { rotY: 0, width: 1.7, height: 3.7 });

    this.addOpalPendantLamp(-2.0, 7.3, -12.2, { drop: 2.35, scale: 1.0, phase: 0.5 });
    this.addOpalPendantLamp(3.4, 7.3, -13.8, { drop: 2.35, scale: 1.0, phase: 2.1 });

    // Foreground floral cluster sweeping past lens on approach to Room 3
    this.addFloralArrangement(4.3, 0, -12.6, { rotY: -0.6, scale: 0.92, primary: 'corner', secondary: 'peony', tint: 'blush' });

    // =========================================================================
    finishWing(2,3);
    // ROOM 3 — ISLAMIC FLORAL GALLERY (Mempelai Wanita, X = +11.4, Z = -15.5)
    // =========================================================================
    const blushBackGeo = this.trackGeo(new THREE.BoxGeometry(0.5, 7.4, 10.6));
    const blushBack = new THREE.Mesh(blushBackGeo, this.mats.blushWall);
    blushBack.position.set(15.4, 3.7, -15.5);
    this.scene.add(blushBack);

    const blushSouthGeo = this.trackGeo(new THREE.BoxGeometry(11.0, 7.4, 0.5));
    const blushSouth = new THREE.Mesh(blushSouthGeo, this.mats.blushWall);
    blushSouth.position.set(10.8, 3.7, -10.5);
    this.scene.add(blushSouth);
    this.addSunlitArchWindow(11.2, 1.4, -10.8, { rotY: Math.PI, width: 1.75, height: 3.8 });

    // Sculpted Bride Portrait Shrine (Room 3, facing -X)
    this.addPortraitShrine(14.5, -15.5, {
      rotY: -Math.PI * 0.5,
      width: 2.55,
      height: 3.35,
      portraitTex: this.portraits.bride.texture,
    });

    this.addOpalPendantLamp(11.4, 7.3, -15.5, { drop: 2.35, scale: 1.08, phase: 1.1 });
    this.addOpalPendantLamp(11.4, 7.3, -18.3, { drop: 2.25, scale: 0.92, phase: 3.3 });

    // Feminine blush rose, white peony & eucalyptus arrangements in Room 3
    this.addFloralArrangement(13.6, 0, -13.3, { rotY: -Math.PI * 0.5, scale: 1.14, primary: 'corner', secondary: 'peony', tint: 'blush' });
    this.addFloralArrangement(13.5, 0, -17.6, { rotY: -Math.PI * 0.5, scale: 1.06, primary: 'apricot', secondary: 'hydrangea', tint: 'blush', flipX: true });
    this.addFloralArrangement(7.1, 0, -13.8, { rotY: 0.5, scale: 0.72, primary: 'peony', secondary: 'corner', withUrn: false });

    // =========================================================================
    // GRAND COURTYARD EXIT ARCHWAY (X = +11.4, Z = -20.5) -> ROOM 4 EXTERIOR
    // =========================================================================
    this.addArchPortalWall(11.4, -20.5, {
      rotY: 0,
      outerW: 11.4,
      outerH: 7.4,
      innerW: 5.2,
      innerH: 5.8,
      depth: 0.62,
      wallMat: this.mats.ivoryWall,
    });

    // =========================================================================
    finishWing(3);
    // ROOM 4 — GRAND MOSQUE COURTYARD (Open Sky, Marble Path, Pool, Domes & Minarets)
    // =========================================================================
    const skyGeo = this.trackGeo(new THREE.SphereGeometry(56, 24, 16));
    const skyDome = new THREE.Mesh(skyGeo, this.mats.sky);
    skyDome.position.set(11.4, 4, -32);
    this.scene.add(skyDome);

    // Courtyard expansive stone paving & garden lawns
    const courtyardGroundGeo = this.trackGeo(new THREE.PlaneGeometry(58, 44));
    const courtyardGround = new THREE.Mesh(courtyardGroundGeo, this.mats.grass);
    courtyardGround.rotation.x = -Math.PI * 0.5;
    courtyardGround.position.set(11.4, -0.02, -41);
    courtyardGround.receiveShadow = true;
    this.scene.add(courtyardGround);

    // Central Marble Walkway leading straight out of the exit archway toward the Mosque Pavilion
    const walkwayGeo = this.trackGeo(new THREE.BoxGeometry(5.6, 0.08, 22.0));
    const walkway = new THREE.Mesh(walkwayGeo, this.mats.floor);
    walkway.position.set(11.4, 0.02, -31.0);
    walkway.receiveShadow = true;
    this.scene.add(walkway);

    // Champagne-gold walkway side curbs
    const curbGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.12, 22.0));
    [-2.86, 2.86].forEach((ox) => {
      const curb = new THREE.Mesh(curbGeo, this.mats.softBeigeStone);
      curb.position.set(11.4 + ox, 0.06, -31.0);
      this.scene.add(curb);
    });

    // Shallow Reflective Water Pool in center of courtyard walkway
    const poolRimGeo = this.trackGeo(new THREE.BoxGeometry(2.5, 0.16, 7.2));
    const poolRim = new THREE.Mesh(poolRimGeo, this.mats.marble);
    poolRim.position.set(11.4, 0.08, -32.2);
    this.scene.add(poolRim);

    const waterGeo = this.trackGeo(new THREE.PlaneGeometry(2.16, 6.84));
    this.waterMesh = new THREE.Mesh(waterGeo, this.mats.water);
    this.waterMesh.rotation.x = -Math.PI * 0.5;
    this.waterMesh.position.set(11.4, 0.168, -32.2);
    this.scene.add(this.waterMesh);

    // Courtyard Grand Mosque Pavilion Facade + Ottoman Domes + Twin Slender Minarets at Z = -40.8
    this.buildCourtyardMosquePavilion(11.4, -45.8);
    const cypress = this.trackGeo(turned([[.08,0],[.09,.29],[.29,.38],[.37,.6],[.42,1.05],[.35,1.7],[.29,2.5],[.18,3.4],[.07,3.83],[0,4]],18));
    const needles = cypress.attributes.position;
    for (let i=0;i<needles.count;i++) {
      const ripple = 1 + .13*Math.sin(i*13.4);
      needles.setXYZ(i,needles.getX(i)*ripple,needles.getY(i),needles.getZ(i)*ripple);
    }
    cypress.computeVertexNormals();
    const trees = new THREE.InstancedMesh(cypress,this.mats.leafOlive,16);
    const tree = new THREE.Object3D();
    for (let i=0;i<16;i++) {
      const side = i%2 ? -1 : 1;
      tree.position.set(11.4 + side*(2.94+.22*Math.sin(i)),0,-34-Math.floor(i/2)*1.35);
      tree.scale.y = .58+.18*Math.sin(i*4.1);
      tree.updateMatrix();
      trees.setMatrixAt(i,tree.matrix);
    }
    this.scene.add(trees);
    for (const offset of [-2.18,2.18]) {
      this.addFloralArrangement(11.4+offset,0,-33.4,{scale:1.05,primary:'peony',secondary:'jasmine',flipX:offset>0});
      this.addFloralArrangement(11.4+offset,0,-36.5,{scale:.78,primary:'magnolia',secondary:'hydrangea',flipX:offset<0});
    }

    // Courtyard side flower beds & asymmetrical garden arrangements
    this.addFloralArrangement(8.0, 0, -24.2, { scale: 1.05, primary: 'hydrangea', secondary: 'magnolia', tint: 'white' });
    this.addFloralArrangement(14.8, 0, -24.4, { scale: 1.02, primary: 'corner', secondary: 'peony', tint: 'blush', flipX: true });
    this.addFloralArrangement(7.8, 0, -29.2, { scale: 1.15, primary: 'apricot', secondary: 'jasmine', tint: 'blush' });
    this.addFloralArrangement(15.0, 0, -29.5, { scale: 1.12, primary: 'magnolia', secondary: 'hydrangea', tint: 'white', flipX: true });
    this.addFloralArrangement(8.4, 0, -35.6, { scale: 1.18, primary: 'peony', secondary: 'hydrangea', tint: 'white' });
    this.addFloralArrangement(14.4, 0, -35.6, { scale: 1.18, primary: 'corner', secondary: 'magnolia', tint: 'blush', flipX: true });

    // =========================================================================
    // INSTANCED IVORY MARBLE COLUMNS (Low Draw Calls across all 5 spaces!)
    // =========================================================================
    finishWing(4);
    const columnCoords = [
      // Entry corridor
      [-2.45,8.45], [2.45,8.45], [-1.52,2.8], [1.52,2.8],
      [-2.5, 6.2], [2.5, 6.2],
      [-2.5, 2.8], [2.5, 2.8],
      // Grand Mosque Hall (including foreground occlusion pillar at left entrance!)
      [-3.9, -1.6], [3.9, -1.6],
      [-1.73,-6.9],[1.73,-6.9],[-4.1, -6.9], [3.9, -6.9],
      [-4.9, -3.1], // foreground pillar passed on 1 -> 2 curve
      // Islamic Sage Gallery
      [-8.4, -4.0], [-8.4, -9.0],
      [-13.7, -4.9],[-13.7,-8.1],[-13.4, -3.2], [-13.4, -9.6],
      // Connecting Gallery Bridge
      [-4.2, -9.9], [-1.2, -14.2],
      [2.6, -11.4], [5.4, -12.6],
      // Islamic Floral Gallery
      [8.2, -12.8], [8.2, -18.2],
      [12.9,-13.85],[12.9,-17.15],[13.4, -12.2], [13.4, -18.6],
      // Courtyard flanking colonnade
      [7.4, -22.2], [15.4, -22.2],
      [7.4, -26.8], [15.4, -26.8],
      [7.4, -31.8], [15.4, -31.8],
    ];
    this.buildInstancedMarbleColumns(columnCoords);

    // Subtle floating sunlit dust motes (Instanced / Points, 1 draw call!)
    this.buildSunlitMotes();
  }

  buildInstancedMarbleColumns(coords) {
    const count = coords.length;
    const shaftGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 5.8, 14));
    const baseGeo = this.trackGeo(turned([[.42,-.21],[.42,-.12],[.36,-.09],[.36,-.03],[.31,.02],[.28,.21]]));
    const capGeo = this.trackGeo(turned([[.25,-.23],[.3,-.18],[.27,-.12],[.28,.04],[.43,.22],[.45,.29],[.41,.39],[.4,1.17]]));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.27, 0.025, 8, 18));
    ringGeo.rotateX(Math.PI * 0.5);

    const shadows = new THREE.InstancedMesh(this.sharedGeos.contact, this.mats.contact, count);
    const shafts = new THREE.InstancedMesh(shaftGeo, this.mats.marble, count);
    const bases = new THREE.InstancedMesh(baseGeo, this.mats.softBeigeStone, count);
    const caps = new THREE.InstancedMesh(capGeo, this.mats.softBeigeStone, count);
    const rings = new THREE.InstancedMesh(ringGeo, this.mats.champagneGold, count);

    shafts.castShadow = !this.isMobile;
    shafts.receiveShadow = true;
    bases.receiveShadow = true;

    const dummy = new THREE.Object3D();
    coords.forEach(([x, z], idx) => {
      shadows.setMatrixAt(idx, dummy.matrix.makeTranslation(x-.15,.01,z));
      dummy.position.set(x, 3.1, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shafts.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 0.21, z);
      dummy.updateMatrix();
      bases.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 6.18, z);
      dummy.updateMatrix();
      caps.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(x, 5.9, z);
      dummy.updateMatrix();
      rings.setMatrixAt(idx, dummy.matrix);
    });

    shafts.instanceMatrix.needsUpdate = true;
    bases.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    rings.instanceMatrix.needsUpdate = true;

    this.scene.add(shafts, bases, caps, rings, shadows);
  }

  buildCourtyardMosquePavilion(cx, cz) {
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    // Raised marble sanctuary terrace
    const terrace = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(15.6, 0.5, 6.8)), this.mats.marble);
    terrace.position.set(0, 0.25, 0);
    terrace.receiveShadow = true;
    group.add(terrace);

    // Main triple-arched Ottoman mosque facade
    const mainFacadeShape = createPointedArchShape(7.2, 6.4, 3.8, 4.6);
    const mainFacadeGeo = this.trackGeo(new THREE.ExtrudeGeometry(mainFacadeShape, {
      depth: 0.9,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    }));
    mainFacadeGeo.translate(0, 0, -0.45);
    const mainFacade = new THREE.Mesh(mainFacadeGeo, this.mats.ivoryWall);
    mainFacade.position.set(0, 0.5, 0);
    group.add(mainFacade);

    // Recessed warm shadow sanctuary interior behind pavilion arch
    const innerBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(13.8, 5.9, 0.5)), this.mats.sageWall);
    innerBack.position.set(0, 3.45, -2.5);
    group.add(innerBack);

    // Left & right wing arches
    [-5.3, 5.3].forEach((wx) => {
      const wingShape = createPointedArchShape(3.6, 5.3, 2.0, 3.6);
      const wingGeo = this.trackGeo(new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.75,
        bevelEnabled: true,
        bevelSegments: 1,
        steps: 1,
        bevelSize: 0.03,
        bevelThickness: 0.03,
      }));
      wingGeo.translate(0, 0, -0.375);
      const wing = new THREE.Mesh(wingGeo, this.mats.ivoryWall);
      wing.position.set(wx, 0.5, -0.2);
      group.add(wing);

      // Wing dome
      const sideDome = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(1.55, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        this.mats.exteriorDome,
      );
      sideDome.position.set(wx, 5.75, -0.7);
      group.add(sideDome);
    });

    // Grand Central Ottoman Dome + Drum + Champagne-Gold Finial
    // A repeating fretwork screen in the arches, with deep recessed doors.
    const grille = new THREE.InstancedMesh(this.trackGeo(turned([[.044,0],[.044,3.3]],8)),this.mats.brushedBrass,23);
    const spindle = new THREE.Object3D();
    let spindleIndex = 0;
    for (const center of [-5.3,0,5.3]) {
      const width = center ? 1.88 : 3.56;
      const height = center ? 3.52 : 4.58;
      const door = new THREE.Mesh(this.trackGeo(createPointedArchPlaneGeometry(width,height)),this.mats.sageStone);
      door.position.set(center,.51,-.45);
      group.add(door);
      const n = center ? 3 : 4;
      for (let i=-n;i<=n;i++) {
        spindle.position.set(center + i*width/(2*n+1),.54,-.38);
        spindle.scale.y = (height-.1-1.05*(i/n)**2)/3.3;
        spindle.updateMatrix();
        grille.setMatrixAt(spindleIndex++,spindle.matrix);
      }
    }
    group.add(grille);
    const drum = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(3.25, 3.35, 1.25, 24)), this.mats.marble);
    drum.position.set(0, 7.1, -0.8);
    group.add(drum);

    const centralDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(3.32, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.54)),
      this.mats.exteriorDome,
    );
    centralDome.position.set(0, 7.62, -0.8);
    group.add(centralDome);

    const finialRod = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.035, 0.05, 1.05, 8)), this.mats.champagneGold);
    finialRod.position.set(0, 11.4, -0.8);
    group.add(finialRod);
    const finialOrb = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), this.mats.champagneGold);
    finialOrb.position.set(0, 11.88, -0.8);
    group.add(finialOrb);

    // Twin Slender Ottoman Minarets flanking left & right
    [-8.1, 8.1].forEach((mx) => {
      const mGroup = new THREE.Group();
      mGroup.position.set(mx, 0.4, -0.8);

      const mBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.3, 2.2, 1.3)), this.mats.softBeigeStone);
      mBase.position.y = 1.1;
      mGroup.add(mBase);

      const mShaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.42, 0.54, 9.2, 16)), this.mats.marble);
      mShaft.position.y = 6.7;
      mGroup.add(mShaft);

      // Carved minaret balcony (sherefe)
      const balcony = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.68, 0.46, 0.45, 16)), this.mats.champagneGold);
      balcony.position.y = 8.9;
      mGroup.add(balcony);

      const mUpper = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.38, 2.1, 14)), this.mats.marble);
      mUpper.position.y = 12.1;
      mGroup.add(mUpper);

      const spire = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.36, 1.8, 14)), this.mats.exteriorDome);
      spire.position.y = 14.0;
      mGroup.add(spire);

      const tip = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 8)), this.mats.champagneGold);
      tip.position.y = 15.15;
      mGroup.add(tip);

      for (const height of [2.2, 8.45, 9.3, 13.1]) {
        const rail = new THREE.Mesh(this.trackGeo(turned([[.4,-.085],[.61,-.045],[.61,.045],[.4,.085]],16)), this.mats.champagneGold);
        rail.position.y = height;
        mGroup.add(rail);
      }
      group.add(mGroup);
    });

    for (const side of [-1, 0, 1]) {
      const trim = new THREE.Mesh(this.trackGeo(createArchFrameMolding(side ? 2 : 3.8,side ? 3.6 : 4.6,.12)),this.mats.champagneGold);
      trim.position.set(side*5.3,.5,side ? .18 : .46);
      group.add(trim);
    }
    const rimGeo = this.trackGeo(new THREE.TorusGeometry(3.32,.065,6,48));
    const rim = new THREE.Mesh(rimGeo, this.mats.champagneGold);
    rim.rotation.x = Math.PI/2;
    rim.position.set(0,7.62,-.8);
    group.add(rim);
    const ribs = new THREE.InstancedMesh(this.trackGeo(new THREE.TorusGeometry(3.34,.023,5,22,Math.PI)),this.mats.champagneGold,12);
    for (let i=0;i<12;i++) ribs.setMatrixAt(i,new THREE.Matrix4().makeRotationY(Math.PI*i/12));
    ribs.position.copy(rim.position);
    group.add(ribs);
    group.scale.setScalar(.49);
    this.scene.add(group);
  }

  buildSunlitMotes() {
    const count = this.isMobile ? 70 : 120;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 1] = 0.6 + Math.random() * 5.6;
      positions[i * 3 + 2] = 10 - Math.random() * 44;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackMat(new THREE.PointsMaterial({
      color: '#FFF6DE',
      size: 0.06,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }));
    this.motes = new THREE.Points(geo, mat);
    this.scene.add(this.motes);
  }

  updateData(data) {
    const c = data.colors;
    const {mats} = this;
    const tint = (mat, hex, strength = 1) => {
      mat.color.set('#ffffff');
      if (hex) mat.color.lerp(new THREE.Color(hex), strength);
    };
    tint(mats.ivoryWall, c?.bg);
    tint(mats.floor, c?.surface);
    tint(mats.sageWall, c?.ornament, .25);
    tint(mats.blushWall, c?.accent, .23);
    this.doorMaterials.forEach(mat => tint(mat,c?.ornament,.36));
    mats.marble.color.set(c?.photo_border || NOOR_PALETTE.pearlWhite);
    mats.sageStone.color.set(c?.ornament || NOOR_PALETTE.softSage);
    mats.champagneGold.color.set(c?.accent || NOOR_PALETTE.champagneGold);
    mats.brushedBrass.color.set(c?.accent || '#C4AE7E');
    mats.exteriorDome.color.set(c?.ornament || NOOR_PALETTE.softSage);
    this.interiorBgColor.set(c?.bg || '#EFEBE1');
    this.applyAtmosphere(this.exteriorMix);
    this.updatePortraits(data);
  }

  updatePortraits(data) {
    if (!this.portraits || this.disposed) return;
    this.portraits.couple.update({
      url: data.couplePhoto,
      monogram: `${data.brideInitial || ''} & ${data.groomInitial || ''}`,
      subtitle: "Walimatul 'Ursy",
      tint: NOOR_PALETTE.pastelMint,
    });
    this.portraits.groom.update({
      url: data.groomPhoto,
      monogram: data.groomInitial || '',
      subtitle: 'Mempelai Pria',
      tint: NOOR_PALETTE.softSage,
    });
    this.portraits.bride.update({
      url: data.bridePhoto,
      monogram: data.brideInitial || '',
      subtitle: 'Mempelai Wanita',
      tint: NOOR_PALETTE.blushPink,
    });
  }

  applyAtmosphere(mix) {
    this.exteriorMix = mix;
    this.scene.background.lerpColors(this.interiorBgColor, this.exteriorBgColor, mix);
    this.scene.fog.color.copy(this.scene.background);
    this.scene.fog.density = THREE.MathUtils.lerp(0.022, 0.011, mix);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.75, 2.05, mix);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.15, 1.52, mix);
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(1.22, 1.24, mix);
  }

  /**
   * Opens the pastel-sage double mosque doors from their hinges, then smoothly glides the camera
   * through the doorway & sunlit colonnade corridor into Room 1 (Grand Mosque Hall).
   */
  followPath(seg, t) {
    seg.pos.getPointAt(t, this.camera.position);
    seg.look.getPointAt(t, this.lookTarget);
    // Follow the optical axis independently of the curved walking path.
    this.aimMatrix.lookAt(this.camera.position, this.lookTarget, this.camera.up);
    this.aim.setFromRotationMatrix(this.aimMatrix);
    this.camera.quaternion.slerp(this.aim, t === 0 || t === 1 ? 1 : 1 - Math.exp(-gsap.ticker.deltaRatio() * .42));
  }

  openInvitationAndEnter(onDone) {
    if (this.disposed || this.isTransitioning || this.currentRoom !== 0) return;
    this.isTransitioning = true;
    this.destination = 1;
    this.onTransitionChange?.(true, 0, 1);

    const seg = this.curves[0];
    const proxy = { t: 0, door: 0 };
    const tl = gsap.timeline({
      onComplete: () => {
        this.currentRoom = 1;
        this.isTransitioning = false;
        this.activeTween = null;
        this.onTransitionChange?.(false, 1, 1);
        onDone?.(1);
      },
    });

    if (this.reducedMotion) {
      this.leftDoorPivot.rotation.y = Math.PI * 0.56;
      this.rightDoorPivot.rotation.y = -Math.PI * 0.56;
      this.camera.position.copy(CAMERA_STATIONS[1].pos);
      this.lookTarget.copy(CAMERA_STATIONS[1].look);
      this.camera.lookAt(this.lookTarget);
      tl.kill();
      this.currentRoom = 1;
      this.isTransitioning = false;
      this.onTransitionChange?.(false, 0, 1);
      onDone?.(1);
      return;
    }

    // 1. Both mosque doors swing inward smoothly from their respective hinges (0.0s -> 1.45s)
    tl.to(proxy, {
      door: 1,
      duration: 1.45,
      ease: 'power2.inOut',
      onUpdate: () => {
        const angle = proxy.door * Math.PI * 0.56;
        if (this.leftDoorPivot) this.leftDoorPivot.rotation.y = angle;
        if (this.rightDoorPivot) this.rightDoorPivot.rotation.y = -angle;
      },
    }, 0);

    // 2. Camera starts gliding forward through the opening doors & down the sunlit corridor (0.4s -> 3.45s)
    tl.to(proxy, {
      t: 1,
      duration: seg.duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.followPath(seg, proxy.t);
      },
    }, 0.4);

    this.activeTween = tl;
  }

  /**
   * Moves one room forward or backward along the exact same CatmullRomCurve3 path.
   */
  transitionStep(direction, onDone) {
    if (this.disposed || this.isTransitioning) return false;
    const fromRoom = this.currentRoom;
    const toRoom = fromRoom + direction;
    if (toRoom < 1 || toRoom > 4 || fromRoom < 1) return false;

    this.isTransitioning = true;
    this.destination = toRoom;
    this.onTransitionChange?.(true, fromRoom, toRoom);

    const segIndex = direction > 0 ? fromRoom : toRoom; // 1=>seg[1] (1<->2), 2=>seg[2] (2<->3), 3=>seg[3] (3<->4)
    const seg = this.curves[segIndex];
    const isCourtyardTransition = segIndex === 3;

    if (this.reducedMotion) {
      this.camera.position.copy(CAMERA_STATIONS[toRoom].pos);
      this.lookTarget.copy(CAMERA_STATIONS[toRoom].look);
      this.camera.lookAt(this.lookTarget);
      this.applyAtmosphere(CAMERA_STATIONS[toRoom].exteriorMix);
      this.currentRoom = toRoom;
      this.isTransitioning = false;
      this.onTransitionChange?.(false, toRoom, toRoom);
      onDone?.(toRoom);
      return true;
    }

    const proxy = { t: direction > 0 ? 0 : 1 };
    const targetT = direction > 0 ? 1 : 0;

    this.activeTween = gsap.to(proxy, {
      t: targetT,
      duration: seg.duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        const clamped = Math.max(0, Math.min(1, proxy.t));
        this.followPath(seg, clamped);
        if (isCourtyardTransition) {
          // Natural lighting transition from interior gallery to sunlit open courtyard
          const lightMix = THREE.MathUtils.smoothstep(clamped, 0.25, 0.85);
          this.applyAtmosphere(lightMix);
        }
      },
      onComplete: () => {
        this.currentRoom = toRoom;
        this.isTransitioning = false;
        this.activeTween = null;
        if (isCourtyardTransition) {
          this.applyAtmosphere(CAMERA_STATIONS[toRoom].exteriorMix);
        }
        this.onTransitionChange?.(false, toRoom, toRoom);
        onDone?.(toRoom);
      },
    });

    return true;
  }

  handleResize() {
    if (this.disposed || !this.container) return;
    const width = Math.max(1, this.container.clientWidth || 440);
    const height = Math.max(1, this.container.clientHeight || 800);
    const aspect = width / height;
    // Adapt vertical FOV slightly on narrower portrait screens so arches & shrines stay beautifully framed
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(.265 / aspect)), 49, 73);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  setPaused(value) {
    this.paused = value;
    this.handleVisibility();
  }

  handleVisibility() {
    if (this.disposed) return;
    if (document.hidden || this.paused) {
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    } else if (!this.rafId) {
      this.clock.reset();
      this.rafId = window.requestAnimationFrame(this.animate);
    }
  }

  animate() {
    if (this.disposed) return;
    this.rafId = window.requestAnimationFrame(this.animate);

    const now = performance.now();
    if (!this.isTransitioning && now - (this.lastRender || 0) < (this.reducedMotion ? 200 : 32)) return;
    this.lastRender = now;
    this.clock.update();
    const t = this.reducedMotion ? 0 : this.clock.getElapsed();

    // Very slow, natural pendulum sway on custom frosted opal glass pendant lamps
    for (let i = 0; i < this.pendants.length; i += 1) {
      const p = this.pendants[i];
      p.pivot.rotation.z = Math.sin(t * 0.65 + p.phase) * 0.022;
      p.pivot.rotation.x = Math.cos(t * 0.52 + p.phase) * 0.012;
    }

    // Gentle sunlit breeze on courtyard/gallery florals
    if (!this.reducedMotion) {
      for (let i = 0; i < this.floralPlanes.length; i += 1) {
        const f = this.floralPlanes[i];
        f.group.rotation.z = Math.sin(t * 0.85 + f.phase) * 0.014;
      }
    }

    // Gentle shimmering courtyard reflection pool
    if (this.waterMesh) {
      this.waterMesh.material.emissiveIntensity = 0.14 + Math.sin(t * 1.4) * 0.04;
    }

    // Floating morning sunlight dust motes
    if (this.motes && !this.reducedMotion) {
      this.motes.position.y = Math.sin(t * 0.35) * 0.14;
    }

    // Keep warm accent light smoothly near active room
    this.galleryGlow.position.lerp(
      this.lightPosition.set(this.camera.position.x, this.camera.position.y + 1.5, this.camera.position.z - 1.5),
      0.06,
    );

    // Subtle organic handheld camera breathing when settled at a station
    if (!this.isTransitioning && !this.reducedMotion) {
      const base = CAMERA_STATIONS[this.currentRoom];
      if (base) {
        this.camera.position.x = base.pos.x + Math.sin(t * 0.45) * 0.035;
        this.camera.position.y = base.pos.y + Math.cos(t * 0.6) * 0.024;
        this.camera.position.z = base.pos.z + Math.sin(t * 0.35 + 1.2) * 0.02;
        this.camera.lookAt(this.lookTarget);
      }
    }

    const mask = (1 << this.currentRoom) | (this.isTransitioning ? 1 << this.destination : 0);
    if (this.wingMask !== mask) {
      this.wingMask = mask;
      for (const wing of this.wings) {
        const visible = wing.rooms.some(i => mask & (1 << i));
        for (const object of wing.objects) object.visible = visible;
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.clock.dispose();
    this.sunLight?.shadow.dispose();
    this.scene?.traverse(node => { if (node.isInstancedMesh) node.dispose(); });
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.activeTween) {
      this.activeTween.kill();
      this.activeTween = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibility);

    if (this.portraits) {
      this.portraits.couple.dispose();
      this.portraits.groom.dispose();
      this.portraits.bride.dispose();
      this.portraits = null;
    }

    this.disposables.geometries.forEach((g) => g.dispose?.());
    this.disposables.materials.forEach((m) => m.dispose?.());
    this.disposables.textures.forEach((t) => t.dispose?.());
    this.disposables.geometries.length = 0;
    this.disposables.materials.length = 0;
    this.disposables.textures.length = 0;

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement?.remove();
      if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
      this.renderer = null;
    }
    this.wings = [];
    this.floralPlanes = [];
    this.pendants = [];
    this.scene = null;
  }
}
