import * as THREE from 'three';
import { getBoardThickness, getMaterialStock, getSurfaceFinish } from '../data/catalog';
import type { BoxDesignState, DielineLayout, DielinePanel, FaceSide } from '../types/studio';
import { createCorrugatedEdgeCanvas, renderPanelTextures } from './textureRenderer';

export const MM_TO_UNIT = 0.01;

export interface FoldRig {
  root: THREE.Group;
  applyFold: (fold01: number) => void;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
  interactiveMeshes: THREE.Object3D[];
}

function makeCanvasTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPanelMaterialSet(
  state: BoxDesignState,
  panel: DielinePanel,
  disposables: FoldRig['disposables'],
  anisotropy: number,
  edgeMat: THREE.Material,
  onAsyncLoad?: () => void
) {
  const finish = getSurfaceFinish(state.surfaceFinishId);
  const stock = getMaterialStock(state.outsideStockId);
  const res = panel.role === 'lid' || panel.role === 'wall' || panel.role === 'base' ? 768 : 384;

  const makeFaceMat = (face: FaceSide) => {
    const pbr = renderPanelTextures(state, panel, face, res, onAsyncLoad);
    const map = makeCanvasTexture(pbr.albedo, true, anisotropy);
    const roughnessMap = makeCanvasTexture(pbr.roughness, false, anisotropy);
    const metalnessMap = makeCanvasTexture(pbr.metalness, false, anisotropy);
    const bumpMap = makeCanvasTexture(pbr.bump, false, anisotropy);
    disposables.textures.push(map, roughnessMap, metalnessMap, bumpMap);

    const isMetallicStock = face === 'outside' && (stock.metalness ?? 0) > 0.2;
    const mat = new THREE.MeshPhysicalMaterial({
      map,
      roughnessMap,
      metalnessMap: isMetallicStock ? undefined : metalnessMap,
      bumpMap,
      bumpScale: 0.012,
      roughness: isMetallicStock ? 0.28 : 1.0,
      metalness: isMetallicStock ? stock.metalness ?? 0.78 : 1.0,
      clearcoat: face === 'outside' ? finish.clearcoat : 0,
      clearcoatRoughness: face === 'outside' ? finish.clearcoatRoughness : 0.8,
      envMapIntensity: isMetallicStock ? 1.28 : 0.48,
    });
    disposables.materials.push(mat);
    return mat;
  };

  return {
    outside: makeFaceMat('outside'),
    inside: makeFaceMat('inside'),
    edge: edgeMat,
  };
}

/** Rotate plane UVs around (0.5, 0.5) so artwork orients correctly WITHOUT tipping the mesh out of its slab plane. */
function rotatePlaneUvs(geo: THREE.PlaneGeometry, angleRad: number) {
  if (!angleRad) return;
  const uv = geo.attributes.uv;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i) - 0.5;
    const v = uv.getY(i) - 0.5;
    uv.setXY(i, u * c - v * s + 0.5, u * s + v * c + 0.5);
  }
  uv.needsUpdate = true;
}

function createSlab(
  w: number,
  h: number,
  t: number,
  mats: { outside: THREE.Material; inside: THREE.Material; edge: THREE.Material },
  panelId: string,
  disposables: FoldRig['disposables'],
  interactiveMeshes: THREE.Object3D[],
  outsideRotZ = 0,
  insideRotZ = 0
): THREE.Group {
  const g = new THREE.Group();
  const coreGeo = new THREE.BoxGeometry(w, t, h);
  // Show corrugated edge texture strictly on the 4 thin sides; never expose it on the broad +Y/-Y caps.
  const coreMesh = new THREE.Mesh(coreGeo, [
    mats.edge,
    mats.edge,
    mats.inside,
    mats.outside,
    mats.edge,
    mats.edge,
  ]);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  coreMesh.userData = { panelId };
  g.add(coreMesh);
  disposables.geometries.push(coreGeo);

  // Use UV rotation instead of mesh.rotation.z so the plane always stays 100% flush with the BoxGeometry cap.
  const outGeo = new THREE.PlaneGeometry(w, h);
  rotatePlaneUvs(outGeo, outsideRotZ);
  const outMesh = new THREE.Mesh(outGeo, mats.outside);
  outMesh.position.y = -t / 2 - 0.0018;
  outMesh.rotation.x = Math.PI / 2;
  outMesh.receiveShadow = true;
  outMesh.userData = { panelId, face: 'outside' as FaceSide };
  g.add(outMesh);
  disposables.geometries.push(outGeo);
  interactiveMeshes.push(outMesh);

  const inGeo = new THREE.PlaneGeometry(w, h);
  rotatePlaneUvs(inGeo, insideRotZ);
  const inMesh = new THREE.Mesh(inGeo, mats.inside);
  inMesh.position.y = t / 2 + 0.0018;
  inMesh.rotation.x = -Math.PI / 2;
  inMesh.receiveShadow = true;
  inMesh.userData = { panelId, face: 'inside' as FaceSide };
  g.add(inMesh);
  disposables.geometries.push(inGeo);
  interactiveMeshes.push(inMesh);

  return g;
}

function createWindowedLidSlab(
  w: number,
  h: number,
  t: number,
  mats: { outside: THREE.Material; inside: THREE.Material; edge: THREE.Material },
  panelId: string,
  disposables: FoldRig['disposables'],
  interactiveMeshes: THREE.Object3D[],
  windowEnabled: boolean,
  isSoftwareGl: boolean
): THREE.Group {
  if (!windowEnabled) {
    return createSlab(w, h, t, mats, panelId, disposables, interactiveMeshes, 0, Math.PI);
  }
  const g = new THREE.Group();
  const winW = w * 0.68;
  const winH = h * 0.66;
  const r = Math.min(0.12, winW * 0.12);

  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();

  const hole = new THREE.Path();
  const x0 = -winW / 2;
  const y0 = -winH / 2 + 0.04;
  hole.moveTo(x0 + r, y0);
  hole.lineTo(x0 + winW - r, y0);
  hole.quadraticCurveTo(x0 + winW, y0, x0 + winW, y0 + r);
  hole.lineTo(x0 + winW, y0 + winH - r);
  hole.quadraticCurveTo(x0 + winW, y0 + winH, x0 + winW - r, y0 + winH);
  hole.lineTo(x0 + r, y0 + winH);
  hole.quadraticCurveTo(x0, y0 + winH, x0, y0 + winH - r);
  hole.lineTo(x0, y0 + r);
  hole.quadraticCurveTo(x0, y0, x0 + r, y0);
  s.holes.push(hole);

  const extGeo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  const pos = extGeo.attributes.position;
  const uv = extGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  }
  uv.needsUpdate = true;
  extGeo.translate(0, 0, -t / 2);
  extGeo.rotateX(Math.PI / 2);

  const coreMesh = new THREE.Mesh(extGeo, [mats.outside, mats.edge]);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  coreMesh.userData = { panelId, face: 'outside' as FaceSide };
  g.add(coreMesh);
  disposables.geometries.push(extGeo);
  interactiveMeshes.push(coreMesh);

  const filmGeo = new THREE.PlaneGeometry(winW + 0.04, winH + 0.04);
  const filmMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.22,
    roughness: 0.06,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const filmMesh = new THREE.Mesh(filmGeo, filmMat);
  filmMesh.rotation.x = Math.PI / 2;
  filmMesh.position.set(0, 0.002, -0.04);
  filmMesh.renderOrder = 3;
  g.add(filmMesh);
  disposables.geometries.push(filmGeo);
  disposables.materials.push(filmMat);

  return g;
}

function createRoundedFlap(
  w: number,
  h: number,
  t: number,
  mat: THREE.Material,
  edgeMat: THREE.Material,
  dir: 'negZ' | 'posZ' | 'negX' | 'posX',
  disposables: FoldRig['disposables'],
  taperRatio = 0
): THREE.Group {
  const g = new THREE.Group();
  // Shape width (fw) always runs along the hinge edge; shape height (fh) always projects outward along `dir`.
  const fw = w;
  const fh = h;
  const inset = taperRatio > 0 ? Math.min(fw * 0.16, fh * taperRatio) : 0;
  const r = Math.min(0.18, Math.max(0.02, (fw - inset * 2) * 0.22), fh * 0.48);
  const shape = new THREE.Shape();
  shape.moveTo(-fw / 2, 0);
  shape.lineTo(fw / 2, 0);
  shape.lineTo(fw / 2 - inset, fh - r);
  shape.quadraticCurveTo(fw / 2 - inset, fh, fw / 2 - inset - r, fh);
  shape.lineTo(-fw / 2 + inset + r, fh);
  shape.quadraticCurveTo(-fw / 2 + inset, fh, -fw / 2 + inset, fh - r);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
  geo.translate(0, 0, -t / 2);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, [mat, edgeMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (dir === 'posZ') mesh.rotation.y = Math.PI;
  if (dir === 'negX') mesh.rotation.y = Math.PI / 2;
  if (dir === 'posX') mesh.rotation.y = -Math.PI / 2;
  g.add(mesh);
  disposables.geometries.push(geo);
  return g;
}

/**
 * Build photorealistic curved Stand-Up Pouch (Doypack) / 3-Side Seal / Spout Pouch!
 * Sculpted smoothly with flat crimped side/top seals & inflated lower gusset belly.
 */
function buildSculptedPouchSurface(
  L: number,
  W: number,
  H: number,
  isStandUp: boolean,
  zSign: 1 | -1
): THREE.BufferGeometry {
  const segX = 32;
  const segY = 36;
  const geo = new THREE.PlaneGeometry(L, H, segX, segY);
  const pos = geo.attributes.position;

  const sideSeal = 0.045; // crisp flat vertical side seals
  const topSeal = 0.21; // flat rectangular heat-sealed top header matching Pack Arrow doypack

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i); // -L/2 .. L/2
    const py = pos.getY(i); // -H/2 .. H/2
    const u = (px + L / 2) / L; // 0..1 left->right
    const v = (py + H / 2) / H; // 0..1 bottom->top

    // Horizontal profile: completely flat along side heat-seals, broad smooth face across center
    const uInner = Math.max(0, Math.min(1, (u - sideSeal) / (1 - sideSeal * 2)));
    const hBase = Math.max(0, Math.sin(uInner * Math.PI));
    const hProfile = Math.pow(hBase, 0.42); // fuller, flatter studio pouch face (not pointy)

    // Vertical profile: flat top header, gentle sleek stand-up gusset taper down to rounded base
    let vProfile = 0;
    if (v < 1 - topSeal) {
      const vt = v / (1 - topSeal); // 0 at bottom .. 1 at bottom of top seal
      if (isStandUp) {
        // Smooth shoulder easing into flat top header
        const topEase = Math.sin(Math.min(1, (1 - vt) / 0.14) * (Math.PI / 2));
        // Sleek filled stand-up silhouette: slightly fuller near the bottom third, flat straight edges
        const bodySwell = 0.56 + 0.44 * Math.pow(Math.max(0, 1 - vt), 0.65);
        // Subtle inward pinch right at the very bottom seam so the pouch sits flush on the floor
        const footTuck = vt < 0.06 ? 0.88 + 0.12 * (vt / 0.06) : 1.0;
        vProfile = bodySwell * topEase * footTuck;
      } else {
        // 3-side seal flat sachet: very subtle pillow swell
        vProfile = Math.sin(vt * Math.PI);
      }
    }

    const halfDepth = isStandUp ? W * 0.42 : Math.max(W * 0.25, 0.06);
    const zOffset = zSign * (0.004 + halfDepth * hProfile * vProfile);
    pos.setZ(i, zOffset);

    // Subtle curved doypack bottom arch across the center (strictly inside side edges)
    if (isStandUp) {
      const arch = 1 - Math.pow(Math.abs(u - 0.5) * 2, 2.2);
      const lift = (1 - Math.min(1, v / 0.12)) * 0.032 * H * (1 - arch);
      pos.setY(i, py + lift);
    }
  }
  geo.computeVertexNormals();
  geo.translate(0, H / 2, 0);
  return geo;
}

/** Build curved Pillow Box surface */
function buildPillowHalf(L: number, W: number, H: number, zSign: 1 | -1): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(L, H, 24, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = THREE.MathUtils.clamp((px + L / 2) / L, 0, 1); // 0..1
    const v = THREE.MathUtils.clamp((py + H / 2) / H, 0, 1); // 0..1
    const swellX = Math.max(0, Math.sin(u * Math.PI));
    const swellY = Math.max(0, Math.sin(v * Math.PI));
    // Curve pillow arch slightly inward on ends
    const z = zSign * (W * 0.55 * swellX * Math.pow(swellY, 0.45));
    pos.setZ(i, z);
    // Subtle crescent end pinch
    const pinY = (v - 0.5) * H * (0.86 + 0.14 * swellX);
    pos.setY(i, pinY + H / 2);
  }
  geo.computeVertexNormals();
  return geo;
}

function phase(fold01: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (fold01 - start) / Math.max(0.001, end - start)));
  return t * t * (3 - 2 * t);
}

function fallbackPanel(id: string, w: number, h: number): DielinePanel {
  return { id, name: id, shortLabel: id, x: 0, y: 0, w, h, isPrintable: true, role: 'wall' };
}

export function buildFoldableBox(
  state: BoxDesignState,
  layout: DielineLayout,
  anisotropy: number,
  isSoftwareGl: boolean,
  onAsyncLoad?: () => void
): FoldRig {
  const root = new THREE.Group();
  const disposables: FoldRig['disposables'] = { geometries: [], materials: [], textures: [] };
  const interactiveMeshes: THREE.Object3D[] = [];

  const board = getBoardThickness(state.boardThicknessId);
  const stock = getMaterialStock(state.outsideStockId);

  const L = state.dimensions.length * MM_TO_UNIT;
  const W = state.dimensions.width * MM_TO_UNIT;
  const H = state.dimensions.height * MM_TO_UNIT;
  const T = Math.max(0.012, board.thicknessMm * MM_TO_UNIT * 1.15);

  const edgeCanvas = createCorrugatedEdgeCanvas(stock.edgeColor, board.isFluted);
  const edgeTex = makeCanvasTexture(edgeCanvas, true, anisotropy);
  edgeTex.wrapS = THREE.RepeatWrapping;
  edgeTex.repeat.set(3, 1);
  disposables.textures.push(edgeTex);

  const edgeMat = new THREE.MeshStandardMaterial({
    map: edgeTex,
    roughness: stock.metalness ? 0.35 : 0.9,
    metalness: stock.metalness ? 0.65 : 0.0,
  });
  disposables.materials.push(edgeMat);

  const getPanel = (id: string, wMm: number, hMm: number) =>
    layout.panels.find((p) => p.id === id) || fallbackPanel(id, wMm, hMm);

  const matFor = (id: string, wMm: number, hMm: number) =>
    createPanelMaterialSet(state, getPanel(id, wMm, hMm), disposables, anisotropy, edgeMat, onAsyncLoad);

  const style = state.styleId;

  // 1. STAND-UP POUCH / 3-SIDE SEAL / SPOUT POUCH
  if (style === 'pouch-standup' || style === 'pouch-threesideseal' || style === 'pouch-spout') {
    const isStandUp = style !== 'pouch-threesideseal';
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    frontMats.outside.side = THREE.DoubleSide;
    backMats.outside.side = THREE.DoubleSide;

    const frontGeo = buildSculptedPouchSurface(L, W, H, isStandUp, 1);
    const frontMesh = new THREE.Mesh(frontGeo, frontMats.outside);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    frontMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };

    const backGeo = buildSculptedPouchSurface(L, W, H, isStandUp, -1);
    // Flip UV horizontally on back so artwork reads upright from behind!
    const bUv = backGeo.attributes.uv;
    for (let i = 0; i < bUv.count; i++) {
      bUv.setX(i, 1 - bUv.getX(i));
    }
    bUv.needsUpdate = true;
    const backMesh = new THREE.Mesh(backGeo, backMats.outside);
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    backMesh.userData = { panelId: 'back', face: 'outside' as FaceSide };

    disposables.geometries.push(frontGeo, backGeo);
    interactiveMeshes.push(frontMesh, backMesh);
    root.add(frontMesh, backMesh);

    if (isStandUp) {
      // Subtle recessed bottom gusset fold kept strictly inside the pouch silhouette
      const gGeo = new THREE.ShapeGeometry(
        (() => {
          const s = new THREE.Shape();
          const rx = L * 0.38;
          const rz = W * 0.28;
          s.absellipse(0, 0, rx, rz, 0, Math.PI * 2, false, 0);
          return s;
        })(),
        32
      );
      gGeo.rotateX(Math.PI / 2);
      const gussetMat = new THREE.MeshStandardMaterial({
        color: stock.baseColor,
        roughness: 0.9,
        side: THREE.DoubleSide,
      });
      const baseMesh = new THREE.Mesh(gGeo, gussetMat);
      baseMesh.position.y = 0.02;
      baseMesh.receiveShadow = true;
      disposables.geometries.push(gGeo);
      disposables.materials.push(gussetMat);
      root.add(baseMesh);
    }

    if (style === 'pouch-spout') {
      const neckGeo = new THREE.CylinderGeometry(0.1, 0.11, 0.16, 20);
      const capGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.12, 20);
      const plasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.02 });
      const neck = new THREE.Mesh(neckGeo, plasticMat);
      neck.position.set(0, H + 0.06, 0);
      const cap = new THREE.Mesh(capGeo, plasticMat);
      cap.position.set(0, H + 0.18, 0);
      cap.castShadow = true;
      root.add(neck, cap);
      disposables.geometries.push(neckGeo, capGeo);
      disposables.materials.push(plasticMat);
    }

    const applyFold = (f: number) => {
      const p = phase(f, 0, 1);
      // Scale depth gently between flat pouch & filled stand-up pouch
      root.scale.set(1, 1, THREE.MathUtils.lerp(0.16, 1.0, p));
      root.position.y = 0;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 2. FLAT BOTTOM POUCH (Pack Arrow 5-panel box coffee pouch with swept shoulder curve & side gussets!)
  if (style === 'pouch-flatbottom') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    frontMats.outside.side = THREE.DoubleSide;
    backMats.outside.side = THREE.DoubleSide;
    leftMats.outside.side = THREE.DoubleSide;
    rightMats.outside.side = THREE.DoubleSide;

    const shoulderY = 0.56; // straight vertical body up to 56% height
    const finStartY = 0.85; // flat heat-sealed top fin occupies top 15%

    // Compute pouch half-depth profile z(v) along height v in [0..1]
    const depthAtV = (v: number): number => {
      if (v <= shoulderY) return W * 0.5;
      if (v >= finStartY) return 0.012;
      const t = (v - shoulderY) / (finStartY - shoulderY);
      // Graceful S-curve sweeping inward from full box shoulder to crisp flat top seal
      return THREE.MathUtils.lerp(W * 0.5, 0.012, t * t * (2.2 - 1.2 * t));
    };

    // Sculpted curved front & back walls curving smoothly into flat top seal fin
    const makeFbWall = (zSign: 1 | -1, flipU: boolean) => {
      const geo = new THREE.PlaneGeometry(L, H, 18, 32);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const py = pos.getY(i);
        const v = (py + H / 2) / H;
        pos.setZ(i, zSign * depthAtV(v));
        if (flipU) uv.setX(i, 1 - uv.getX(i));
        // Subtle crisp corner rounding on outer edges along mid body
        if (v < finStartY && Math.abs(px) > L * 0.44) {
          const edgeT = (Math.abs(px) - L * 0.44) / (L * 0.06);
          pos.setZ(i, pos.getZ(i) * (1 - edgeT * 0.04));
        }
      }
      uv.needsUpdate = true;
      geo.computeVertexNormals();
      geo.translate(0, H / 2, 0);
      disposables.geometries.push(geo);
      return geo;
    };

    // Side gusset wall with subtle inward vertical V-fold & pinched shoulder ear
    const makeGussetSide = (xSign: 1 | -1) => {
      const segU = 16;
      const segV = 30;
      const geo = new THREE.PlaneGeometry(W, H, segU, segV);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = (pos.getX(i) + W / 2) / W; // 0 (back) .. 1 (front)
        const v = (pos.getY(i) + H / 2) / H; // 0 (bottom) .. 1 (top)
        const halfD = depthAtV(v);
        const z = (u * 2 - 1) * halfD;
        // Center vertical gusset crease dips gently inward, deepening near the top shoulder fold
        const centerFactor = 1 - Math.abs(u * 2 - 1); // 0 at seams, 1 at center line
        const baseFold = v <= shoulderY ? 0.045 * W : 0.045 * W + 0.16 * W * Math.sin(Math.min(1, (v - shoulderY) / (finStartY - shoulderY)) * Math.PI);
        const tuckIn = v >= finStartY ? 0 : baseFold * centerFactor;
        const x = xSign * (L / 2 - tuckIn);
        // Clamp side gusset height slightly underneath the top seal fin
        const clampedY = Math.min(v, finStartY - 0.02 * centerFactor) * H;
        pos.setXYZ(i, x, clampedY, z);
      }
      geo.computeVertexNormals();
      disposables.geometries.push(geo);
      return geo;
    };

    const fMesh = new THREE.Mesh(makeFbWall(1, false), frontMats.outside);
    fMesh.castShadow = true; fMesh.receiveShadow = true;
    fMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };

    const bMesh = new THREE.Mesh(makeFbWall(-1, true), backMats.outside);
    bMesh.castShadow = true; bMesh.receiveShadow = true;
    bMesh.userData = { panelId: 'back', face: 'outside' as FaceSide };

    const lMesh = new THREE.Mesh(makeGussetSide(-1), leftMats.outside);
    lMesh.castShadow = true; lMesh.receiveShadow = true;
    lMesh.userData = { panelId: 'left', face: 'outside' as FaceSide };

    const rMesh = new THREE.Mesh(makeGussetSide(1), rightMats.outside);
    rMesh.castShadow = true; rMesh.receiveShadow = true;
    rMesh.userData = { panelId: 'right', face: 'outside' as FaceSide };

    const bot = createSlab(L, W, T * 0.45, botMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T * 0.225, 0);

    // Subtle crisp satin reflection on flexible coffee pouch film
    [frontMats.outside, backMats.outside, leftMats.outside, rightMats.outside].forEach((m) => {
      if (m instanceof THREE.MeshPhysicalMaterial) {
        m.roughness = 0.36;
        m.clearcoat = 0.35;
        m.clearcoatRoughness = 0.28;
      }
    });

    root.add(fMesh, bMesh, lMesh, rMesh, bot);
    interactiveMeshes.push(fMesh, bMesh, lMesh, rMesh);

    const applyFold = (f: number) => {
      root.scale.set(1, 1, THREE.MathUtils.lerp(0.18, 1.0, phase(f, 0, 1)));
      root.position.y = 0;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3. PILLOW BOX (Exact vertical hourglass flat dieline w/ thumb notches + sleek arched cushion w/ crescent end caps!)
  if (style === 'pillow-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    frontMats.outside.side = THREE.DoubleSide;
    backMats.outside.side = THREE.DoubleSide;

    const flatGroup = new THREE.Group();
    const closedGroup = new THREE.Group();
    root.add(flatGroup, closedGroup);

    // Dimensions for balanced pillow proportions matching both reference images
    const pLen = Math.max(L, H * 1.15); // horizontal length of cushion
    const pHeight = Math.max(0.62, Math.min(L * 0.68, H * 0.72)); // vertical height of pillow face
    const pDepth = Math.max(0.24, Math.min(W * 0.95, pHeight * 0.44)); // front-to-back pillow bulge
    const crescentBulge = Math.min(pLen * 0.16, pHeight * 0.36);

    // --- A) FLAT STATE (Exact Image 1 vertical peanut/hourglass silhouette with lower thumb notches!) ---
    const fShape = new THREE.Shape();
    const hw = pLen / 2;
    const hSingle = pHeight * 0.92;
    const notchR = Math.max(0.065, crescentBulge * 0.32);

    // Build centered vertically (y from -hSingle to +hSingle)
    fShape.moveTo(-hw, hSingle);
    fShape.lineTo(hw, hSingle);
    // Upper right outward crescent
    fShape.quadraticCurveTo(hw + crescentBulge * 1.18, hSingle * 0.5, hw, 0);
    // Lower right outward crescent with semicircular thumb-notch cutout
    fShape.quadraticCurveTo(hw + crescentBulge * 1.05, -hSingle * 0.28, hw + crescentBulge * 0.54, -hSingle * 0.5 + notchR);
    fShape.absarc(hw + crescentBulge * 0.54, -hSingle * 0.5, notchR, Math.PI / 2, -Math.PI / 2, false);
    fShape.quadraticCurveTo(hw + crescentBulge * 1.05, -hSingle * 0.72, hw, -hSingle);
    // Bottom straight seam edge
    fShape.lineTo(-hw, -hSingle);
    // Lower left outward crescent with semicircular thumb-notch cutout
    fShape.quadraticCurveTo(-hw - crescentBulge * 1.05, -hSingle * 0.72, -hw - crescentBulge * 0.54, -hSingle * 0.5 - notchR);
    fShape.absarc(-hw - crescentBulge * 0.54, -hSingle * 0.5, notchR, -Math.PI / 2, Math.PI / 2, false);
    fShape.quadraticCurveTo(-hw - crescentBulge * 1.05, -hSingle * 0.28, -hw, 0);
    // Upper left outward crescent
    fShape.quadraticCurveTo(-hw - crescentBulge * 1.18, hSingle * 0.5, -hw, hSingle);
    fShape.closePath();

    const flatGeo = new THREE.ExtrudeGeometry(fShape, { depth: T * 0.65, bevelEnabled: false, curveSegments: 24 });
    // Normalize UVs across full flat sheet so uploaded artwork maps straight across!
    const fPos = flatGeo.attributes.position;
    const fUv = flatGeo.attributes.uv;
    const fullW = pLen + crescentBulge * 2.2;
    const fullH = hSingle * 2;
    for (let i = 0; i < fPos.count; i++) {
      fUv.setXY(i, (fPos.getX(i) + fullW / 2) / fullW, (fPos.getY(i) + hSingle) / fullH);
    }
    fUv.needsUpdate = true;
    flatGeo.translate(0, 0, -T * 0.325);
    disposables.geometries.push(flatGeo);

    const flatMesh = new THREE.Mesh(flatGeo, [frontMats.outside, edgeMat]);
    flatMesh.castShadow = true;
    flatMesh.receiveShadow = true;
    flatMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };
    flatGroup.add(flatMesh);
    interactiveMeshes.push(flatMesh);

    // Subtle crisp crescent fold crease lines on the flat sheet
    const pCreaseMat = new THREE.LineBasicMaterial({ color: 0x8ea69a, transparent: true, opacity: 0.55 });
    disposables.materials.push(pCreaseMat);
    const addFlatArc = (pts: THREE.Vector3[]) => {
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      disposables.geometries.push(lg);
      [1, -1].forEach((zs) => {
        const lm = new THREE.Line(lg, pCreaseMat);
        lm.position.z = zs * (T * 0.34 + 0.002);
        flatGroup.add(lm);
      });
    };
    addFlatArc([new THREE.Vector3(-hw, 0, 0), new THREE.Vector3(hw, 0, 0)]);
    const sampleArc = (xSide: -1 | 1, yStart: number, yEnd: number) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(xSide * hw, yStart, 0),
        new THREE.Vector3(xSide * (hw - crescentBulge * 0.72), (yStart + yEnd) / 2, 0),
        new THREE.Vector3(xSide * hw, yEnd, 0)
      );
      addFlatArc(curve.getPoints(18));
    };
    sampleArc(-1, 0, hSingle);
    sampleArc(1, 0, hSingle);
    sampleArc(-1, -hSingle, 0);
    sampleArc(1, -hSingle, 0);

    // --- B) CLOSED STATE (Exact Image 2 sleek arched horizontal pillow cushion w/ sealed crescent end caps!) ---
    const makeArchedWall = (zSign: 1 | -1, flipU: boolean) => {
      const segX = 28;
      const segY = 28;
      const geo = new THREE.PlaneGeometry(pLen, pHeight, segX, segY);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const u = (pos.getX(i) + pLen / 2) / pLen; // 0..1 left -> right
        const v = THREE.MathUtils.clamp((pos.getY(i) + pHeight / 2) / pHeight, 0, 1); // 0..1 bottom -> top
        // Smooth vertical lens arch: crisp zero-thickness flat top & bottom edges, plump curved belly across midline
        const vSwell = Math.max(0, Math.sin(v * Math.PI));
        // Very subtle longitudinal pillow softness so faces feel natural, never blocky
        const uSoft = 0.94 + 0.06 * Math.max(0, Math.sin(THREE.MathUtils.clamp(u, 0, 1) * Math.PI));
        const z = zSign * (pDepth * 0.52 * Math.pow(vSwell, 0.88) * uSoft);
        // Subtle inward pinch at the mid-side opening creating the gentle crescent smile line
        const edgeX = pos.getX(i);
        pos.setXYZ(i, edgeX, pos.getY(i) + pHeight / 2, z);
        if (flipU) uv.setX(i, 1 - uv.getX(i));
      }
      uv.needsUpdate = true;
      geo.computeVertexNormals();
      disposables.geometries.push(geo);
      return geo;
    };

    // Sealed curved crescent end caps matching the exact curved lens cross-section!
    const makeCrescentEndCap = (xSign: -1 | 1, mat: THREE.Material) => {
      const segV = 28;
      const segT = 12;
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];

      for (let iv = 0; iv <= segV; iv++) {
        const v = iv / segV;
        const y = v * pHeight;
        const vSwell = Math.max(0, Math.sin(v * Math.PI));
        const maxZ = pDepth * 0.52 * Math.pow(vSwell, 0.88) * 0.94;
        // Classic concave pillow end tuck bowing gently inward toward the box center
        const tuckDepth = crescentBulge * 0.58 * Math.pow(vSwell, 0.92);

        for (let it = 0; it <= segT; it++) {
          const t = it / segT; // 0 (back wall) .. 1 (front wall)
          const z = (t * 2 - 1) * maxZ;
          // Deepest inward curve at mid-thickness (t=0.5), flush at front & back seams
          const arcIn = Math.sin(t * Math.PI) * tuckDepth;
          const x = xSign * (pLen / 2 - arcIn);
          verts.push(x, y, z);
          uvs.push(t, v);
        }
      }
      for (let iv = 0; iv < segV; iv++) {
        for (let it = 0; it < segT; it++) {
          const a = iv * (segT + 1) + it;
          const b = a + 1;
          const c = a + segT + 1;
          const d = c + 1;
          if (xSign > 0) {
            indices.push(a, c, b, b, c, d);
          } else {
            indices.push(a, b, c, b, d, c);
          }
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      disposables.geometries.push(geo);

      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const fMesh = new THREE.Mesh(makeArchedWall(1, false), frontMats.outside);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };

    const bMesh = new THREE.Mesh(makeArchedWall(-1, true), backMats.outside);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    bMesh.userData = { panelId: 'back', face: 'outside' as FaceSide };

    // Crescent end caps shaded softly as inner-side panels
    const capMat = frontMats.inside.clone();
    capMat.side = THREE.DoubleSide;
    disposables.materials.push(capMat);
    const lCap = makeCrescentEndCap(-1, capMat);
    const rCap = makeCrescentEndCap(1, capMat);

    // Subtle crisp crescent rim edge arcs matching Image 2
    const rimArcPts = (xSign: -1 | 1, zSign: -1 | 1) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const v = i / 24;
        const vSwell = Math.max(0, Math.sin(v * Math.PI));
        const z = zSign * (pDepth * 0.52 * Math.pow(vSwell, 0.88) * 0.94 + 0.002);
        pts.push(new THREE.Vector3(xSign * (pLen / 2), v * pHeight, z));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      disposables.geometries.push(g);
      return new THREE.Line(g, pCreaseMat);
    };
    closedGroup.add(
      fMesh,
      bMesh,
      lCap,
      rCap,
      rimArcPts(-1, 1),
      rimArcPts(1, 1),
      rimArcPts(-1, -1),
      rimArcPts(1, -1)
    );
    interactiveMeshes.push(fMesh, bMesh);

    const _pBox = new THREE.Box3();
    const applyFold = (f: number) => {
      const showFlat = f < 0.42;
      flatGroup.visible = showFlat;
      closedGroup.visible = !showFlat;
      if (showFlat) {
        flatGroup.position.y = hSingle;
      } else {
        const p = phase(f, 0.42, 1.0);
        closedGroup.scale.set(1, 1, THREE.MathUtils.lerp(0.28, 1.0, p));
      }
      root.position.y = 0;
      root.updateMatrixWorld(true);
      _pBox.setFromObject(root);
      if (!_pBox.isEmpty() && Number.isFinite(_pBox.min.y)) {
        root.position.y -= _pBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3b. CIGARETTE BOX (Flip-top pack w/ beveled side cut, inner thumb-notch collar & 2-piece flat dieline!)
  if (style === 'cigarette-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const lidFrontMats = matFor('lid-front', state.dimensions.length, state.dimensions.height * 0.26);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    const collarMats = matFor('collar', state.dimensions.length, state.dimensions.height * 0.42);
    [frontMats, backMats, leftMats, rightMats, lidMats, lidFrontMats, botMats, collarMats].forEach((m) => {
      m.outside.side = THREE.DoubleSide;
      m.inside.side = THREE.DoubleSide;
    });

    const lidFrontH = Math.max(0.2, H * 0.26);
    const frontH = H - lidFrontH;

    const flatGroup = new THREE.Group();
    const packGroup = new THREE.Group();
    root.add(flatGroup, packGroup);

    const creaseMat = new THREE.LineBasicMaterial({ color: 0x8ea69a, transparent: true, opacity: 0.55 });
    disposables.materials.push(creaseMat);

    // --- A) FLAT STATE (Exact Image 2 two-piece layout: main blank left + inner collar right!) ---
    const fScale = 0.62;
    const fL = L * fScale;
    const fW = W * fScale;
    const fH = H * fScale;
    const fSide = Math.max(0.18, fW * 0.92);
    const fEar = Math.min(fSide * 0.72, 0.2);
    const fLidF = Math.max(0.2, fH * 0.26);
    const fFrontH = fH - fLidF;
    const fNotch = Math.min(fSide * 0.65, fH * 0.16);
    const fTabH = Math.max(0.15, fW * 0.56);
    const fTabIn = fL * 0.18;

    const yBotTab = 0;
    const yFrontB = fTabH;
    const yFrontT = yFrontB + fFrontH;
    const yBackB = yFrontT + fW;
    const yBackT = yBackB + fH;
    const yLidF = yBackT + fW;
    const yLidEdge = yLidF + fLidF;
    const yEarPeak = yLidEdge + fEar;

    const mainBlankShape = new THREE.Shape();
    mainBlankShape.moveTo(-fL / 2 - fSide, yEarPeak);
    mainBlankShape.lineTo(-fL / 2, yLidEdge);
    mainBlankShape.lineTo(fL / 2, yLidEdge);
    mainBlankShape.lineTo(fL / 2 + fSide, yEarPeak);
    mainBlankShape.lineTo(fL / 2 + fSide, yBackB + 0.04);
    mainBlankShape.lineTo(fL / 2 + fSide * 0.2, yBackB - fW * 0.52);
    mainBlankShape.lineTo(fL / 2 + fSide, yFrontT - fNotch);
    mainBlankShape.lineTo(fL / 2 + fSide, yFrontB + 0.05);
    mainBlankShape.lineTo(fL / 2, yFrontB);
    mainBlankShape.lineTo(fL / 2 - fTabIn, yFrontB);
    mainBlankShape.lineTo(fL / 2 - fTabIn, yBotTab);
    mainBlankShape.lineTo(-fL / 2 + fTabIn, yBotTab);
    mainBlankShape.lineTo(-fL / 2 + fTabIn, yFrontB);
    mainBlankShape.lineTo(-fL / 2, yFrontB);
    mainBlankShape.lineTo(-fL / 2 - fSide, yFrontB + 0.05);
    mainBlankShape.lineTo(-fL / 2 - fSide, yFrontT - fNotch);
    mainBlankShape.lineTo(-fL / 2 - fSide * 0.2, yBackB - fW * 0.52);
    mainBlankShape.lineTo(-fL / 2 - fSide, yBackB + 0.04);
    mainBlankShape.closePath();

    const mainBlankGeo = new THREE.ExtrudeGeometry(mainBlankShape, { depth: T * 0.55, bevelEnabled: false });
    const mbPos = mainBlankGeo.attributes.position;
    const mbUv = mainBlankGeo.attributes.uv;
    const mbW = fL + fSide * 2;
    for (let i = 0; i < mbPos.count; i++) {
      mbUv.setXY(i, (mbPos.getX(i) + mbW / 2) / mbW, mbPos.getY(i) / yEarPeak);
    }
    mbUv.needsUpdate = true;
    mainBlankGeo.translate(-fSide * 0.85, 0, -T * 0.275);
    disposables.geometries.push(mainBlankGeo);

    const mainBlankMesh = new THREE.Mesh(mainBlankGeo, [backMats.outside, edgeMat]);
    mainBlankMesh.castShadow = true;
    mainBlankMesh.receiveShadow = true;
    mainBlankMesh.userData = { panelId: 'back', face: 'outside' as FaceSide };
    flatGroup.add(mainBlankMesh);
    interactiveMeshes.push(mainBlankMesh);

    const addFlatLine = (x1: number, y1: number, x2: number, y2: number, ox = -fSide * 0.85) => {
      const lg = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x1 + ox, y1, T * 0.29),
        new THREE.Vector3(x2 + ox, y2, T * 0.29),
      ]);
      disposables.geometries.push(lg);
      flatGroup.add(new THREE.Line(lg, creaseMat));
    };
    [yFrontB, yFrontT, yBackB, yBackT, yLidF].forEach((yy) => addFlatLine(-fL / 2, yy, fL / 2, yy));
    addFlatLine(-fL / 2, yFrontB, -fL / 2, yLidEdge);
    addFlatLine(fL / 2, yFrontB, fL / 2, yLidEdge);

    // Standalone Inner Collar strip (upper right matching Image 2!)
    const fColSide = fSide * 0.68;
    const fColW = fL + fColSide * 2;
    const fColH = Math.max(0.32, fH * 0.42);
    const fNotchW = fL * 0.44;
    const fNotchD = fColH * 0.44;
    const fNotchR = Math.min(0.055, fNotchW * 0.22, fNotchD * 0.35);

    const colFlatShape = new THREE.Shape();
    colFlatShape.moveTo(-fColW / 2, 0);
    colFlatShape.lineTo(fColW / 2, 0);
    colFlatShape.lineTo(fColW / 2, fColH);
    colFlatShape.lineTo(fNotchW / 2, fColH);
    colFlatShape.lineTo(fNotchW / 2, fColH - fNotchD + fNotchR);
    colFlatShape.quadraticCurveTo(fNotchW / 2, fColH - fNotchD, fNotchW / 2 - fNotchR, fColH - fNotchD);
    colFlatShape.lineTo(-fNotchW / 2 + fNotchR, fColH - fNotchD);
    colFlatShape.quadraticCurveTo(-fNotchW / 2, fColH - fNotchD, -fNotchW / 2, fColH - fNotchD + fNotchR);
    colFlatShape.lineTo(-fNotchW / 2, fColH);
    colFlatShape.lineTo(-fColW / 2, fColH);
    colFlatShape.closePath();

    const colFlatGeo = new THREE.ExtrudeGeometry(colFlatShape, { depth: T * 0.55, bevelEnabled: false });
    const cfPos = colFlatGeo.attributes.position;
    const cfUv = colFlatGeo.attributes.uv;
    for (let i = 0; i < cfPos.count; i++) {
      cfUv.setXY(i, (cfPos.getX(i) + fColW / 2) / fColW, cfPos.getY(i) / fColH);
    }
    cfUv.needsUpdate = true;
    colFlatGeo.translate(0, 0, -T * 0.275);
    disposables.geometries.push(colFlatGeo);

    const colOffsetX = fL / 2 + fSide + fColW / 2 + 0.16;
    const colOffsetY = yBackT - fColH * 0.25;
    const colFlatMesh = new THREE.Mesh(colFlatGeo, [collarMats.outside, edgeMat]);
    colFlatMesh.position.set(colOffsetX, colOffsetY, 0);
    colFlatMesh.castShadow = true;
    colFlatMesh.receiveShadow = true;
    colFlatMesh.userData = { panelId: 'collar', face: 'outside' as FaceSide };
    flatGroup.add(colFlatMesh);
    interactiveMeshes.push(colFlatMesh);

    // --- B) 3D FOLDED / HINGED FLIP-TOP PACK (Exact Image 1!) ---
    // Helper to extrude a vertical polygon in the (z, y) plane centered on X = 0
    const makeSideWall = (shape: THREE.Shape, matOut: THREE.Material) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
      g.translate(0, 0, -T / 2);
      g.rotateY(-Math.PI / 2);
      const p = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        uv.setXY(i, (p.getZ(i) + W / 2) / W, p.getY(i) / H);
      }
      uv.needsUpdate = true;
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [matOut, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    // Body bottom panel
    const botSlab = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
    botSlab.position.set(0, T / 2, 0);
    packGroup.add(botSlab);

    // Body back wall (full height H, outside -Y rotated to -Z outward)
    const backSlab = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    backSlab.position.set(0, H / 2, -W / 2 + T / 2);
    backSlab.rotation.x = Math.PI / 2;
    packGroup.add(backSlab);

    // Body front wall (cut height frontH, outside -Y rotated to +Z outward)
    const frontSlab = createSlab(L, frontH, T, frontMats, 'front', disposables, interactiveMeshes);
    frontSlab.position.set(0, frontH / 2, W / 2 - T / 2);
    frontSlab.rotation.x = -Math.PI / 2;
    packGroup.add(frontSlab);

    // Body beveled side walls (front height -> rear full height H)
    const bodySideShape = new THREE.Shape();
    bodySideShape.moveTo(-W / 2, 0);
    bodySideShape.lineTo(W / 2, 0);
    bodySideShape.lineTo(W / 2, frontH);
    bodySideShape.lineTo(-W / 2, H);
    bodySideShape.closePath();

    const leftWallMesh = makeSideWall(bodySideShape, leftMats.outside);
    leftWallMesh.position.x = -L / 2 + T / 2;
    leftWallMesh.userData = { panelId: 'left', face: 'outside' as FaceSide };
    const rightWallMesh = makeSideWall(bodySideShape, rightMats.outside);
    rightWallMesh.position.x = L / 2 - T / 2;
    rightWallMesh.userData = { panelId: 'right', face: 'outside' as FaceSide };
    packGroup.add(leftWallMesh, rightWallMesh);
    interactiveMeshes.push(leftWallMesh, rightWallMesh);

    // Inner Collar / Shoulder Insert (protruding cleanly above front wall with rounded U-shaped thumb cutout!)
    const inset = T * 1.12;
    const cL = L - inset * 2;
    const cW = W - inset * 2;
    const cBotY = frontH * 0.42;
    const cTopY = frontH + lidFrontH * 0.56;
    const cH = cTopY - cBotY;
    const cNotchW = cL * 0.44;
    const cNotchD = lidFrontH * 0.54;
    const cNotchR = Math.min(0.055, cNotchW * 0.24, cNotchD * 0.4);

    const collarFrontShape = new THREE.Shape();
    collarFrontShape.moveTo(-cL / 2, 0);
    collarFrontShape.lineTo(cL / 2, 0);
    collarFrontShape.lineTo(cL / 2, cH);
    collarFrontShape.lineTo(cNotchW / 2, cH);
    collarFrontShape.lineTo(cNotchW / 2, cH - cNotchD + cNotchR);
    collarFrontShape.quadraticCurveTo(cNotchW / 2, cH - cNotchD, cNotchW / 2 - cNotchR, cH - cNotchD);
    collarFrontShape.lineTo(-cNotchW / 2 + cNotchR, cH - cNotchD);
    collarFrontShape.quadraticCurveTo(-cNotchW / 2, cH - cNotchD, -cNotchW / 2, cH - cNotchD + cNotchR);
    collarFrontShape.lineTo(-cNotchW / 2, cH);
    collarFrontShape.lineTo(-cL / 2, cH);
    collarFrontShape.closePath();

    const cf3dGeo = new THREE.ExtrudeGeometry(collarFrontShape, { depth: T * 0.65, bevelEnabled: false });
    const cf3dPos = cf3dGeo.attributes.position;
    const cf3dUv = cf3dGeo.attributes.uv;
    for (let i = 0; i < cf3dPos.count; i++) {
      cf3dUv.setXY(i, (cf3dPos.getX(i) + cL / 2) / cL, cf3dPos.getY(i) / cH);
    }
    cf3dUv.needsUpdate = true;
    cf3dGeo.translate(0, 0, -T * 0.325);
    disposables.geometries.push(cf3dGeo);

    const collarFrontMesh = new THREE.Mesh(cf3dGeo, [collarMats.outside, edgeMat]);
    collarFrontMesh.position.set(0, cBotY, W / 2 - inset - T * 0.32);
    collarFrontMesh.castShadow = true;
    collarFrontMesh.receiveShadow = true;
    collarFrontMesh.userData = { panelId: 'collar', face: 'outside' as FaceSide };
    packGroup.add(collarFrontMesh);
    interactiveMeshes.push(collarFrontMesh);

    // Collar side wings tucked neatly inside left & right walls
    const wingGeo = new THREE.BoxGeometry(T * 0.6, cH * 0.96, cW);
    disposables.geometries.push(wingGeo);
    [-1, 1].forEach((sideSign) => {
      const wm = new THREE.Mesh(wingGeo, collarMats.outside);
      wm.position.set(sideSign * (cL / 2 - T * 0.3), cBotY + cH * 0.48, 0);
      wm.castShadow = true;
      wm.receiveShadow = true;
      packGroup.add(wm);
    });

    // Recessed inner collar top lip shadow deck (gives realistic solid pack interior from Image 1)
    const deckGeo = new THREE.BoxGeometry(cL - T, T * 0.6, cW - T);
    const deckMat = collarMats.inside.clone();
    disposables.geometries.push(deckGeo);
    disposables.materials.push(deckMat);
    const deckMesh = new THREE.Mesh(deckGeo, deckMat);
    deckMesh.position.set(0, frontH + lidFrontH * 0.24, 0);
    packGroup.add(deckMesh);

    // Hinged Flip-Top Lid pivoting at rear top crease (0, H, -W/2)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, H, -W / 2);
    packGroup.add(lidPivot);

    const lidTopSlab = createSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes);
    lidTopSlab.position.set(0, -T / 2, W / 2);
    lidTopSlab.rotation.x = Math.PI;
    lidPivot.add(lidTopSlab);

    const lidFrontSlab = createSlab(L, lidFrontH, T, lidFrontMats, 'lid-front', disposables, interactiveMeshes);
    lidFrontSlab.position.set(0, -lidFrontH / 2, W - T / 2);
    lidFrontSlab.rotation.x = -Math.PI / 2;
    lidPivot.add(lidFrontSlab);

    // Lid complementary beveled triangular side walls meeting body side cut flush when closed
    const lidSideShape = new THREE.Shape();
    lidSideShape.moveTo(0, 0);
    lidSideShape.lineTo(W, 0);
    lidSideShape.lineTo(W, -lidFrontH);
    lidSideShape.closePath();

    const makeLidSide = (matOut: THREE.Material) => {
      const g = new THREE.ExtrudeGeometry(lidSideShape, { depth: T, bevelEnabled: false });
      g.translate(0, 0, -T / 2);
      g.rotateY(-Math.PI / 2);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [matOut, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    const lidLeftSide = makeLidSide(leftMats.outside);
    lidLeftSide.position.x = -L / 2 + T / 2;
    const lidRightSide = makeLidSide(rightMats.outside);
    lidRightSide.position.x = L / 2 - T / 2;
    lidPivot.add(lidLeftSide, lidRightSide);

    // Subtle interior center crease line inside the open back wall (matching Image 1)
    const backCreaseGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, frontH + 0.02, -W / 2 + T + 0.002),
      new THREE.Vector3(0, H - 0.01, -W / 2 + T + 0.002),
    ]);
    disposables.geometries.push(backCreaseGeo);
    packGroup.add(new THREE.Line(backCreaseGeo, creaseMat));

    const _cBox = new THREE.Box3();
    const applyFold = (f: number) => {
      const showFlat = f < 0.35;
      flatGroup.visible = showFlat;
      packGroup.visible = !showFlat;
      if (!showFlat) {
        const lidP = phase(f, 0.35, 1.0);
        // Open wide at f=0.35 (~-112 deg), showcase Image 1 angle at f=0.68 (~-62 deg), flush closed at f=1.0 (0 deg)
        lidPivot.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.62, 0, lidP);
      }
      root.position.y = 0;
      root.updateMatrixWorld(true);
      _cBox.setFromObject(root);
      if (!_cBox.isEmpty() && Number.isFinite(_cBox.min.y)) {
        root.position.y -= _cBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3c. COUNTER DISPLAY TRAY (Continuous articulated hinged folding from flat sheet on floor!)
  if (style === 'display-tray') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height * 0.44);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const hdrMats = matFor('lid', state.dimensions.length, state.dimensions.height * 0.64);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    [frontMats, backMats, hdrMats, leftMats, rightMats, botMats].forEach((m) => {
      m.outside.side = THREE.DoubleSide;
      m.inside.side = THREE.DoubleSide;
    });

    const frontH = Math.max(0.28, H * 0.44);
    const headerH = Math.max(0.46, H * 0.64);
    const totalBackH = H + headerH;
    const rHdr = Math.min(L * 0.16, headerH * 0.46);
    const earW = Math.min(W * 0.38, frontH * 0.92);

    // Base flat on the floor
    const bot = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T / 2, 0);
    root.add(bot);

    // Back wall + rounded arched header hinged along -Z edge (rotX: 0 -> +PI/2)
    const backShape = new THREE.Shape();
    backShape.moveTo(-L / 2, 0);
    backShape.lineTo(L / 2, 0);
    backShape.lineTo(L / 2, -(totalBackH - rHdr));
    backShape.quadraticCurveTo(L / 2, -totalBackH, L / 2 - rHdr, -totalBackH);
    backShape.lineTo(-L / 2 + rHdr, -totalBackH);
    backShape.quadraticCurveTo(-L / 2, -totalBackH, -L / 2, -(totalBackH - rHdr));
    backShape.closePath();

    const backGeo = new THREE.ExtrudeGeometry(backShape, { depth: T, bevelEnabled: false });
    backGeo.translate(0, 0, -T / 2);
    backGeo.rotateX(Math.PI / 2);
    const bp = backGeo.attributes.position;
    const bu = backGeo.attributes.uv;
    for (let i = 0; i < bp.count; i++) {
      bu.setXY(i, (bp.getX(i) + L / 2) / L, -bp.getZ(i) / totalBackH);
    }
    bu.needsUpdate = true;
    disposables.geometries.push(backGeo);

    const bPivot = new THREE.Group();
    bPivot.position.set(0, T / 2, -W / 2);
    const backMesh = new THREE.Mesh(backGeo, [hdrMats.outside, edgeMat]);
    backMesh.castShadow = true;
    backMesh.receiveShadow = true;
    backMesh.userData = { panelId: 'lid', face: 'outside' as FaceSide };
    bPivot.add(backMesh);
    root.add(bPivot);
    interactiveMeshes.push(backMesh);

    // Front lip hinged along +Z edge (rotX: 0 -> -PI/2)
    const fPivot = new THREE.Group();
    fPivot.position.set(0, T / 2, W / 2);
    const fWall = createSlab(L, frontH, T, frontMats, 'front', disposables, interactiveMeshes);
    fWall.position.set(0, 0, frontH / 2);
    fPivot.add(fWall);

    // Front corner lock tabs hinged along +-L/2 of front lip (slightly inset to avoid z-fighting side walls)
    const fEarL = new THREE.Group();
    fEarL.position.set(-L / 2 + T * 0.95, 0, frontH / 2);
    const fEarLSlab = createSlab(earW, frontH * 0.94, T * 0.85, frontMats, 'front', disposables, interactiveMeshes);
    fEarLSlab.position.set(-earW / 2, 0, 0);
    fEarL.add(fEarLSlab);
    fPivot.add(fEarL);

    const fEarR = new THREE.Group();
    fEarR.position.set(L / 2 - T * 0.95, 0, frontH / 2);
    const fEarRSlab = createSlab(earW, frontH * 0.94, T * 0.85, frontMats, 'front', disposables, interactiveMeshes);
    fEarRSlab.position.set(earW / 2, 0, 0);
    fEarR.add(fEarRSlab);
    fPivot.add(fEarR);
    root.add(fPivot);

    // Left & right diagonal sloped side walls lying FLAT in XZ plane, pivoting up smoothly!
    const makeSlopeFlap = (dirX: -1 | 1, matOut: THREE.Material, panelId: string) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, -W / 2);
      sh.lineTo(dirX * H, -W / 2);
      sh.lineTo(dirX * frontH, W / 2);
      sh.lineTo(0, W / 2);
      sh.closePath();

      const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false });
      g.translate(0, 0, -T / 2);
      g.rotateX(Math.PI / 2);
      const p = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        uv.setXY(i, (p.getZ(i) + W / 2) / W, Math.abs(p.getX(i)) / H);
      }
      uv.needsUpdate = true;
      disposables.geometries.push(g);

      const m = new THREE.Mesh(g, [matOut, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { panelId, face: 'outside' as FaceSide };
      interactiveMeshes.push(m);
      return m;
    };

    const lPivot = new THREE.Group();
    lPivot.position.set(-L / 2, T / 2, 0);
    lPivot.add(makeSlopeFlap(-1, leftMats.outside, 'left'));
    root.add(lPivot);

    const rPivot = new THREE.Group();
    rPivot.position.set(L / 2, T / 2, 0);
    rPivot.add(makeSlopeFlap(1, rightMats.outside, 'right'));
    root.add(rPivot);

    const _dtBox = new THREE.Box3();
    const applyFold = (f: number) => {
      const earP = phase(f, 0.04, 0.42);
      const frontP = phase(f, 0.16, 0.68);
      const sideP = phase(f, 0.24, 0.78);
      const backP = phase(f, 0.30, 0.90);

      fEarL.rotation.z = -earP * (Math.PI / 2);
      fEarR.rotation.z = earP * (Math.PI / 2);
      fPivot.rotation.x = -frontP * (Math.PI / 2);
      lPivot.rotation.z = -sideP * (Math.PI / 2);
      rPivot.rotation.z = sideP * (Math.PI / 2);
      bPivot.rotation.x = backP * (Math.PI / 2);

      root.position.y = 0;
      root.updateMatrixWorld(true);
      _dtBox.setFromObject(root);
      if (!_dtBox.isEmpty() && Number.isFinite(_dtBox.min.y)) {
        root.position.y -= _dtBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3d. RETAIL DISPLAY BOX (Continuous articulated hinged folding w/ tall tapered header & U-scoop front!)
  if (style === 'display-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const hdrMats = matFor('lid', state.dimensions.length, state.dimensions.height * 0.85);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    [frontMats, backMats, hdrMats, leftMats, rightMats, botMats].forEach((m) => {
      m.outside.side = THREE.DoubleSide;
      m.inside.side = THREE.DoubleSide;
    });

    const headerH = Math.max(0.65, H * 0.85);
    const totalBackH = H + headerH;
    const shoulderY = H + headerH * 0.55;
    const uW = L * 0.52;
    const uD = H * 0.48;
    const uR = Math.min(0.11, uW * 0.24, uD * 0.36);

    const bot = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T / 2, 0);
    root.add(bot);

    // Back wall + tall tapered header hinged along -Z (rotX: 0 -> +PI/2)
    const bShape = new THREE.Shape();
    bShape.moveTo(-L / 2, 0);
    bShape.lineTo(L / 2, 0);
    bShape.lineTo(L / 2, -shoulderY);
    bShape.lineTo(L * 0.34, -totalBackH);
    bShape.lineTo(-L * 0.34, -totalBackH);
    bShape.lineTo(-L / 2, -shoulderY);
    bShape.closePath();

    const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: T, bevelEnabled: false });
    bGeo.translate(0, 0, -T / 2);
    bGeo.rotateX(Math.PI / 2);
    const bp = bGeo.attributes.position;
    const bu = bGeo.attributes.uv;
    for (let i = 0; i < bp.count; i++) {
      bu.setXY(i, (bp.getX(i) + L / 2) / L, -bp.getZ(i) / totalBackH);
    }
    bu.needsUpdate = true;
    disposables.geometries.push(bGeo);

    const bPivot = new THREE.Group();
    bPivot.position.set(0, T / 2, -W / 2);
    const bMesh = new THREE.Mesh(bGeo, [hdrMats.outside, edgeMat]);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    bMesh.userData = { panelId: 'lid', face: 'outside' as FaceSide };
    bPivot.add(bMesh);
    root.add(bPivot);
    interactiveMeshes.push(bMesh);

    // Front wall with deep U-scoop cutout hinged along +Z (rotX: 0 -> -PI/2)
    const frShape = new THREE.Shape();
    frShape.moveTo(-L / 2, 0);
    frShape.lineTo(L / 2, 0);
    frShape.lineTo(L / 2, H);
    frShape.lineTo(uW / 2, H);
    frShape.lineTo(uW / 2, H - uD + uR);
    frShape.quadraticCurveTo(uW / 2, H - uD, uW / 2 - uR, H - uD);
    frShape.lineTo(-uW / 2 + uR, H - uD);
    frShape.quadraticCurveTo(-uW / 2, H - uD, -uW / 2, H - uD + uR);
    frShape.lineTo(-uW / 2, H);
    frShape.lineTo(-L / 2, H);
    frShape.closePath();

    const frGeo = new THREE.ExtrudeGeometry(frShape, { depth: T, bevelEnabled: false });
    frGeo.translate(0, 0, -T / 2);
    frGeo.rotateX(Math.PI / 2);
    const frp = frGeo.attributes.position;
    const fru = frGeo.attributes.uv;
    for (let i = 0; i < frp.count; i++) {
      fru.setXY(i, (frp.getX(i) + L / 2) / L, frp.getZ(i) / H);
    }
    fru.needsUpdate = true;
    disposables.geometries.push(frGeo);

    const fPivot = new THREE.Group();
    fPivot.position.set(0, T / 2, W / 2);
    const frMesh = new THREE.Mesh(frGeo, [frontMats.outside, edgeMat]);
    frMesh.castShadow = true;
    frMesh.receiveShadow = true;
    frMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };
    fPivot.add(frMesh);
    root.add(fPivot);
    interactiveMeshes.push(frMesh);

    // Left & right full-height side walls hinged along +-L/2 (rotZ: 0 -> -+PI/2)
    const lPivot = new THREE.Group();
    lPivot.position.set(-L / 2, T / 2, 0);
    const lWall = createSlab(H, W, T, leftMats, 'left', disposables, interactiveMeshes);
    lWall.position.set(-H / 2, 0, 0);
    lPivot.add(lWall);
    root.add(lPivot);

    const rPivot = new THREE.Group();
    rPivot.position.set(L / 2, T / 2, 0);
    const rWall = createSlab(H, W, T, rightMats, 'right', disposables, interactiveMeshes);
    rWall.position.set(H / 2, 0, 0);
    rPivot.add(rWall);
    root.add(rPivot);

    const _dbBox = new THREE.Box3();
    const applyFold = (f: number) => {
      const sideP = phase(f, 0.12, 0.66);
      const frontP = phase(f, 0.24, 0.78);
      const backP = phase(f, 0.32, 0.90);

      lPivot.rotation.z = -sideP * (Math.PI / 2);
      rPivot.rotation.z = sideP * (Math.PI / 2);
      fPivot.rotation.x = -frontP * (Math.PI / 2);
      bPivot.rotation.x = backP * (Math.PI / 2);

      root.position.y = 0;
      root.updateMatrixWorld(true);
      _dbBox.setFromObject(root);
      if (!_dbBox.isEmpty() && Number.isFinite(_dbBox.min.y)) {
        root.position.y -= _dbBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3e. DISPENSER DISPLAY BOX (Continuous articulated hinged folding w/ front arch, top tuck lid & curved scoop tray!)
  if (style === 'dispenser-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const trayMats = matFor('bottom', state.dimensions.length, state.dimensions.width * 1.65);
    [frontMats, backMats, leftMats, rightMats, lidMats, trayMats].forEach((m) => {
      m.outside.side = THREE.DoubleSide;
      m.inside.side = THREE.DoubleSide;
    });

    const archRx = L * 0.44;
    const archRy = Math.min(H * 0.34, L * 0.48);
    const trayOut = Math.max(0.46, W * 0.64);
    const finH = Math.min(archRy * 0.85, H * 0.24);
    const tuckH = Math.max(0.22, W * 0.36);
    const dustH = Math.max(0.24, W * 0.52);

    const bot = createSlab(L, W, T, trayMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T / 2, 0);
    root.add(bot);

    // Back wall -> Top Lid -> Front Tuck Lip hinged chain along -Z (rotX: 0 -> +PI/2)
    const bPivot = new THREE.Group();
    bPivot.position.set(0, T / 2, -W / 2);
    const backWall = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    backWall.position.set(0, 0, -H / 2);
    bPivot.add(backWall);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0, -H);
    const topLid = createSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes);
    topLid.position.set(0, 0, -W / 2);
    lidPivot.add(topLid);

    const tuckPivot = new THREE.Group();
    tuckPivot.position.set(0, T * 0.45, -W + T * 0.95);
    const tuckSlab = createSlab(L * 0.96, tuckH, T * 0.9, lidMats, 'lid', disposables, interactiveMeshes);
    tuckSlab.position.set(0, 0, -tuckH / 2);
    tuckPivot.add(tuckSlab);
    lidPivot.add(tuckPivot);
    bPivot.add(lidPivot);
    root.add(bPivot);

    // Left & right side walls + top dust flaps hinged along +-L/2
    const lPivot = new THREE.Group();
    lPivot.position.set(-L / 2, T / 2, 0);
    const lWall = createSlab(H, W, T, leftMats, 'left', disposables, interactiveMeshes);
    lWall.position.set(-H / 2, 0, 0);
    const lDustPivot = new THREE.Group();
    lDustPivot.position.set(-H + T * 0.9, 0, 0);
    const lDustSlab = createSlab(dustH, W * 0.94, T * 0.85, leftMats, 'left', disposables, interactiveMeshes);
    lDustSlab.position.set(-dustH / 2, 0, 0);
    lDustPivot.add(lDustSlab);
    lPivot.add(lWall, lDustPivot);
    root.add(lPivot);

    const rPivot = new THREE.Group();
    rPivot.position.set(L / 2, T / 2, 0);
    const rWall = createSlab(H, W, T, rightMats, 'right', disposables, interactiveMeshes);
    rWall.position.set(H / 2, 0, 0);
    const rDustPivot = new THREE.Group();
    rDustPivot.position.set(H - T * 0.9, 0, 0);
    const rDustSlab = createSlab(dustH, W * 0.94, T * 0.85, rightMats, 'right', disposables, interactiveMeshes);
    rDustSlab.position.set(dustH / 2, 0, 0);
    rDustPivot.add(rDustSlab);
    rPivot.add(rWall, rDustPivot);
    root.add(rPivot);

    // Front wall with wide semicircular arch cutout hinged along +Z (rotX: 0 -> -PI/2)
    const archFrontShape = new THREE.Shape();
    archFrontShape.moveTo(-L / 2, 0);
    archFrontShape.lineTo(-archRx, 0);
    archFrontShape.absellipse(0, 0, archRx, archRy, Math.PI, 0, true, 0);
    archFrontShape.lineTo(L / 2, 0);
    archFrontShape.lineTo(L / 2, H);
    archFrontShape.lineTo(-L / 2, H);
    archFrontShape.closePath();

    const afGeo = new THREE.ExtrudeGeometry(archFrontShape, { depth: T, bevelEnabled: false, curveSegments: 28 });
    afGeo.translate(0, 0, -T / 2);
    afGeo.rotateX(Math.PI / 2);
    const afp = afGeo.attributes.position;
    const afu = afGeo.attributes.uv;
    for (let i = 0; i < afp.count; i++) {
      afu.setXY(i, (afp.getX(i) + L / 2) / L, afp.getZ(i) / H);
    }
    afu.needsUpdate = true;
    disposables.geometries.push(afGeo);

    const fPivot = new THREE.Group();
    fPivot.position.set(0, T / 2, W / 2);
    const afMesh = new THREE.Mesh(afGeo, [frontMats.outside, edgeMat]);
    afMesh.castShadow = true;
    afMesh.receiveShadow = true;
    afMesh.userData = { panelId: 'front', face: 'outside' as FaceSide };
    fPivot.add(afMesh);
    root.add(fPivot);
    interactiveMeshes.push(afMesh);

    // Curved projecting bottom scoop tray + quarter-circle retainer fins anchored flat on +Z front lip
    const scoopShape = new THREE.Shape();
    scoopShape.moveTo(-L / 2, 0);
    scoopShape.lineTo(L / 2, 0);
    scoopShape.lineTo(L / 2, trayOut * 0.25);
    scoopShape.quadraticCurveTo(0, trayOut * 1.48, -L / 2, trayOut * 0.25);
    scoopShape.closePath();

    const scoopGeo = new THREE.ExtrudeGeometry(scoopShape, { depth: T, bevelEnabled: false, curveSegments: 28 });
    scoopGeo.translate(0, 0, -T / 2);
    scoopGeo.rotateX(Math.PI / 2);
    const sp = scoopGeo.attributes.position;
    const su = scoopGeo.attributes.uv;
    for (let i = 0; i < sp.count; i++) {
      su.setXY(i, (sp.getX(i) + L / 2) / L, sp.getZ(i) / (trayOut * 1.2));
    }
    su.needsUpdate = true;
    disposables.geometries.push(scoopGeo);

    const scoopPivot = new THREE.Group();
    scoopPivot.position.set(0, T / 2, W / 2);
    const scoopMesh = new THREE.Mesh(scoopGeo, [trayMats.inside, edgeMat]);
    scoopMesh.castShadow = true;
    scoopMesh.receiveShadow = true;
    scoopMesh.userData = { panelId: 'bottom', face: 'outside' as FaceSide };
    scoopPivot.add(scoopMesh);
    interactiveMeshes.push(scoopMesh);

    const makeFin = (dirX: -1 | 1) => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(dirX * finH, 0);
      sh.quadraticCurveTo(dirX * finH * 0.92, trayOut * 0.72, 0, trayOut * 0.85);
      sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: T * 0.85, bevelEnabled: false, curveSegments: 20 });
      g.translate(0, 0, -T * 0.425);
      g.rotateX(Math.PI / 2);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [trayMats.inside, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    const finLPivot = new THREE.Group();
    finLPivot.position.set(-L / 2, 0, 0);
    finLPivot.add(makeFin(-1));
    const finRPivot = new THREE.Group();
    finRPivot.position.set(L / 2, 0, 0);
    finRPivot.add(makeFin(1));
    scoopPivot.add(finLPivot, finRPivot);
    root.add(scoopPivot);

    const _dpBox = new THREE.Box3();
    const applyFold = (f: number) => {
      const dustP = phase(f, 0.36, 0.66);
      const wallP = phase(f, 0.12, 0.50);
      const lidP = phase(f, 0.56, 0.86);
      const tuckP = phase(f, 0.72, 0.96);
      const finP = phase(f, 0.44, 0.86);
      const scoopP = phase(f, 0.30, 0.72);

      lPivot.rotation.z = -wallP * (Math.PI / 2);
      rPivot.rotation.z = wallP * (Math.PI / 2);
      lDustPivot.rotation.z = -dustP * (Math.PI / 2);
      rDustPivot.rotation.z = dustP * (Math.PI / 2);
      bPivot.rotation.x = wallP * (Math.PI / 2);
      fPivot.rotation.x = -wallP * (Math.PI / 2);
      lidPivot.rotation.x = lidP * (Math.PI / 2);
      tuckPivot.rotation.x = tuckP * (Math.PI / 2);
      scoopPivot.visible = f > 0.24;
      scoopPivot.rotation.x = -(1 - scoopP) * (Math.PI / 2);
      finLPivot.rotation.z = -finP * (Math.PI / 2);
      finRPivot.rotation.z = finP * (Math.PI / 2);

      root.position.y = 0;
      root.updateMatrixWorld(true);
      _dpBox.setFromObject(root);
      if (!_dpBox.isEmpty() && Number.isFinite(_dpBox.min.y)) {
        root.position.y -= _dpBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 3f. TEAR-STRIP DISPLAY BOX (Exact continuous articulated hinged folding from the user's screen recording!)
  if (style === 'tear-display') {
    const frontMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const topMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    [frontMats, topMats, leftMats, rightMats, botMats].forEach((m) => {
      m.outside.side = THREE.DoubleSide;
      m.inside.side = THREE.DoubleSide;
    });

    const tuckH = Math.max(0.24, H * 0.42);
    const dustW = Math.min(H * 0.48, W * 0.56);
    const sideEarW = Math.min(H * 0.45, W * 0.48);

    // Base anchored flat on the floor
    const bot = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T / 2, 0);
    root.add(bot);

    // Back wall -> side dust flaps -> top lid -> lid dust flaps -> front tuck lip (exact sequence from video!)
    const bPivot = new THREE.Group();
    bPivot.position.set(0, T / 2, -W / 2);
    const backWall = createSlab(L, H, T, frontMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    backWall.position.set(0, 0, -H / 2);
    bPivot.add(backWall);

    const bDustL = new THREE.Group();
    bDustL.position.set(-L / 2 + T * 0.95, 0, -H / 2);
    const bDustLSlab = createSlab(dustW, H * 0.92, T * 0.85, leftMats, 'left', disposables, interactiveMeshes);
    bDustLSlab.position.set(-dustW / 2, 0, 0);
    bDustL.add(bDustLSlab);

    const bDustR = new THREE.Group();
    bDustR.position.set(L / 2 - T * 0.95, 0, -H / 2);
    const bDustRSlab = createSlab(dustW, H * 0.92, T * 0.85, rightMats, 'right', disposables, interactiveMeshes);
    bDustRSlab.position.set(dustW / 2, 0, 0);
    bDustR.add(bDustRSlab);
    bPivot.add(bDustL, bDustR);

    // Top cover hinged along outer -Z edge of back wall (rotX: 0 -> +PI/2)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0, -H);
    const topLid = createSlab(L, W, T, topMats, 'lid', disposables, interactiveMeshes);
    topLid.position.set(0, 0, -W / 2);
    lidPivot.add(topLid);

    // Lid side dust ears (inset slightly so they tuck cleanly inside left/right walls under the lid)
    const lDust = new THREE.Group();
    lDust.position.set(-L / 2 + T * 0.95, T * 0.9, -W / 2);
    const lDustSlab = createSlab(sideEarW, W * 0.9, T * 0.85, leftMats, 'left', disposables, interactiveMeshes);
    lDustSlab.position.set(-sideEarW / 2, 0, 0);
    lDust.add(lDustSlab);

    const rDust = new THREE.Group();
    rDust.position.set(L / 2 - T * 0.95, T * 0.9, -W / 2);
    const rDustSlab = createSlab(sideEarW, W * 0.9, T * 0.85, rightMats, 'right', disposables, interactiveMeshes);
    rDustSlab.position.set(sideEarW / 2, 0, 0);
    rDust.add(rDustSlab);
    lidPivot.add(lDust, rDust);

    // Rounded top tuck lip hinged along outer -Z edge of lid (inset cleanly inside front wall)
    const tuckPivot = new THREE.Group();
    tuckPivot.position.set(0, T * 0.45, -W + T * 0.95);
    const tShape = new THREE.Shape();
    const tw = L * 0.9;
    const tr = Math.min(0.1, tw * 0.12, tuckH * 0.35);
    tShape.moveTo(-tw / 2, 0);
    tShape.lineTo(tw / 2, 0);
    tShape.lineTo(tw / 2, -(tuckH - tr));
    tShape.quadraticCurveTo(tw / 2, -tuckH, tw / 2 - tr, -tuckH);
    tShape.lineTo(-tw / 2 + tr, -tuckH);
    tShape.quadraticCurveTo(-tw / 2, -tuckH, -tw / 2, -(tuckH - tr));
    tShape.closePath();

    const tGeo = new THREE.ExtrudeGeometry(tShape, { depth: T * 0.88, bevelEnabled: false });
    tGeo.translate(0, 0, -T * 0.44);
    tGeo.rotateX(Math.PI / 2);
    disposables.geometries.push(tGeo);
    const tMesh = new THREE.Mesh(tGeo, [topMats.outside, edgeMat]);
    tMesh.castShadow = true;
    tMesh.receiveShadow = true;
    tuckPivot.add(tMesh);
    lidPivot.add(tuckPivot);
    bPivot.add(lidPivot);
    root.add(bPivot);

    // Front wall hinged along +Z edge (rotX: 0 -> -PI/2) carrying curved perforated tear strip flush on exterior!
    const fPivot = new THREE.Group();
    fPivot.position.set(0, T / 2, W / 2);
    const frontWall = createSlab(L, H, T, frontMats, 'back', disposables, interactiveMeshes);
    frontWall.position.set(0, 0, H / 2);
    fPivot.add(frontWall);

    const perfCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-L * 0.42, -T / 2 - 0.004, H * 0.24),
      new THREE.Vector3(0, -T / 2 - 0.004, H * 0.72),
      new THREE.Vector3(L * 0.42, -T / 2 - 0.004, H * 0.24)
    );
    const perfGeo = new THREE.BufferGeometry().setFromPoints(perfCurve.getPoints(36));
    const perfMat = new THREE.LineDashedMaterial({ color: 0x8ea69a, dashSize: 0.06, gapSize: 0.04, transparent: true, opacity: 0.75 });
    disposables.geometries.push(perfGeo);
    disposables.materials.push(perfMat);
    const perfLine = new THREE.Line(perfGeo, perfMat);
    perfLine.computeLineDistances();
    fPivot.add(perfLine);
    root.add(fPivot);

    // Left & right walls hinged along +-L/2 (rotZ: 0 -> -+PI/2) with small front corner tuck ears
    const lPivot = new THREE.Group();
    lPivot.position.set(-L / 2, T / 2, 0);
    const leftWall = createSlab(H, W, T, leftMats, 'left', disposables, interactiveMeshes);
    leftWall.position.set(-H / 2, 0, 0);
    lPivot.add(leftWall);
    root.add(lPivot);

    const rPivot = new THREE.Group();
    rPivot.position.set(L / 2, T / 2, 0);
    const rightWall = createSlab(H, W, T, rightMats, 'right', disposables, interactiveMeshes);
    rightWall.position.set(H / 2, 0, 0);
    rPivot.add(rightWall);
    root.add(rPivot);

    const _tdBox = new THREE.Box3();
    const applyFold = (f: number) => {
      // Exact choreographed sequence from user's screen recording:
      // 1) Short side dust flaps lift first (0.02..0.28)
      // 2) Front, back, left & right walls fold up to 90 deg (0.14..0.52)
      // 3) Lid side dust ears tuck inward (0.42..0.70)
      // 4) Top lid swings forward 90 deg (0.58..0.86)
      // 5) Rounded tuck lip folds neatly inside front wall (0.72..0.96)
      const bDustP = phase(f, 0.02, 0.28);
      const wallP = phase(f, 0.14, 0.52);
      const lDustP = phase(f, 0.42, 0.70);
      const lidP = phase(f, 0.58, 0.86);
      const tuckP = phase(f, 0.72, 0.96);

      bDustL.rotation.z = -bDustP * (Math.PI / 2);
      bDustR.rotation.z = bDustP * (Math.PI / 2);
      bPivot.rotation.x = wallP * (Math.PI / 2);
      fPivot.rotation.x = -wallP * (Math.PI / 2);
      lPivot.rotation.z = -wallP * (Math.PI / 2);
      rPivot.rotation.z = wallP * (Math.PI / 2);
      lDust.rotation.z = -lDustP * (Math.PI / 2);
      rDust.rotation.z = lDustP * (Math.PI / 2);
      lidPivot.rotation.x = lidP * (Math.PI / 2);
      tuckPivot.rotation.x = tuckP * (Math.PI / 2);

      root.position.y = 0;
      root.updateMatrixWorld(true);
      _tdBox.setFromObject(root);
      if (!_tdBox.isEmpty() && Number.isFinite(_tdBox.min.y)) {
        root.position.y -= _tdBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 4. SLEEVE & TRAY BOX (Sliding drawer animation!)
  if (style === 'sleeve-tray') {
    const trayGroup = new THREE.Group();
    const sleeveGroup = new THREE.Group();
    root.add(trayGroup, sleeveGroup);

    const bot = createSlab(L, W, T, matFor('bottom', state.dimensions.length, state.dimensions.width), 'bottom', disposables, interactiveMeshes);
    const bk = createSlab(L, H, T, matFor('back', state.dimensions.length, state.dimensions.height), 'back', disposables, interactiveMeshes, Math.PI, 0);
    bk.position.set(0, H / 2, -W / 2); bk.rotation.x = Math.PI / 2;
    const fr = createSlab(L, H, T, matFor('front', state.dimensions.length, state.dimensions.height), 'front', disposables, interactiveMeshes);
    fr.position.set(0, H / 2, W / 2); fr.rotation.x = -Math.PI / 2;
    const lf = createSlab(H, W, T, matFor('left', state.dimensions.height, state.dimensions.width), 'left', disposables, interactiveMeshes, Math.PI / 2, -Math.PI / 2);
    lf.position.set(-L / 2, H / 2, 0); lf.rotation.z = -Math.PI / 2;
    const rt = createSlab(H, W, T, matFor('right', state.dimensions.height, state.dimensions.width), 'right', disposables, interactiveMeshes, -Math.PI / 2, Math.PI / 2);
    rt.position.set(L / 2, H / 2, 0); rt.rotation.z = Math.PI / 2;
    trayGroup.add(bot, bk, fr, lf, rt);

    const slPad = T * 1.4;
    const slTop = createSlab(L + slPad * 2, W + slPad * 2, T, matFor('lid', state.dimensions.length, state.dimensions.width), 'lid', disposables, interactiveMeshes, 0, Math.PI);
    slTop.rotation.x = Math.PI; slTop.position.set(0, H + slPad, 0);
    const slBot = createSlab(L + slPad * 2, W + slPad * 2, T, matFor('sleeve-bot', state.dimensions.length, state.dimensions.width), 'sleeve-bot', disposables, interactiveMeshes);
    slBot.position.set(0, -slPad * 0.5, 0);
    const slBk = createSlab(L + slPad * 2, H + slPad * 1.5, T, matFor('sleeve-side1', state.dimensions.length, state.dimensions.height), 'sleeve-side1', disposables, interactiveMeshes, Math.PI, 0);
    slBk.rotation.x = Math.PI / 2; slBk.position.set(0, H / 2, -W / 2 - slPad);
    const slFr = createSlab(L + slPad * 2, H + slPad * 1.5, T, matFor('sleeve-side2', state.dimensions.length, state.dimensions.height), 'sleeve-side2', disposables, interactiveMeshes);
    slFr.rotation.x = -Math.PI / 2; slFr.position.set(0, H / 2, W / 2 + slPad);
    sleeveGroup.add(slTop, slBot, slBk, slFr);

    const applyFold = (f: number) => {
      const p = phase(f, 0, 1);
      trayGroup.position.x = THREE.MathUtils.lerp(L * 0.62, 0, p);
      root.position.y = slPad;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 5. FRENCH FRY SCOOP BOX (Seamless tapered scoop with curved front cutout & arched back!)
  if (style === 'fry-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);

    const bL = L * 0.64; // narrow bottom width
    const bW = W * 0.68; // narrow bottom depth
    const tL = L; // flared top width
    const tW = W; // flared top depth
    const frontH = H * 0.64; // lower front edge height
    const backH = H; // tall arched back height

    // Bottom base sitting flush on y = 0
    const bot = createSlab(bL, bW, T, frontMats, 'bottom', disposables, interactiveMeshes);
    bot.position.set(0, T / 2, 0);
    root.add(bot);

    // Helper: extruded tapered wall whose base spans (-bLen/2..bLen/2) at y=0 and top reaches y=topH
    const makeScoopWall = (
      botW: number,
      topW: number,
      wallH: number,
      topCurveMode: 'scoop' | 'arch',
      mat: THREE.Material
    ) => {
      const s = new THREE.Shape();
      s.moveTo(-botW / 2, 0);
      s.lineTo(botW / 2, 0);
      s.lineTo(topW / 2, wallH);
      if (topCurveMode === 'scoop') {
        // Flat corner shoulders with smooth concave U-shaped front scoop cutout
        const sh = topW * 0.08;
        s.lineTo(topW / 2 - sh, wallH);
        s.quadraticCurveTo(0, wallH - H * 0.34, -topW / 2 + sh, wallH);
        s.lineTo(-topW / 2, wallH);
      } else {
        // Graceful convex upward arch on tall back wall
        s.quadraticCurveTo(0, wallH + H * 0.1, -topW / 2, wallH);
      }
      s.closePath();

      const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false, curveSegments: 24 });
      const pos = g.attributes.position;
      const uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        uv.setXY(i, (pos.getX(i) + topW / 2) / topW, pos.getY(i) / Math.max(0.01, wallH * 1.1));
      }
      uv.needsUpdate = true;
      g.translate(0, 0, -T / 2);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const flareZFront = Math.atan2((tW - bW) / 2, frontH);
    const frontSlantH = Math.hypot(frontH, (tW - bW) / 2);
    const fWall = makeScoopWall(bL, tL, frontSlantH, 'scoop', frontMats.outside);
    fWall.rotation.x = flareZFront;
    fWall.position.set(0, 0, bW / 2);
    fWall.userData = { panelId: 'front', face: 'outside' as FaceSide };

    const flareZBack = Math.atan2((tW - bW) / 2, backH);
    const backSlantH = Math.hypot(backH, (tW - bW) / 2);
    const bWall = makeScoopWall(bL, tL, backSlantH, 'arch', backMats.outside);
    bWall.rotation.x = -flareZBack;
    bWall.position.set(0, 0, -bW / 2);
    bWall.userData = { panelId: 'back', face: 'outside' as FaceSide };

    // Exact corner-to-corner slanted side walls so ZERO gaps appear from any angle
    const makeExactQuadSide = (
      xSign: -1 | 1,
      mat: THREE.Material,
      panelId: string
    ) => {
      const bf = new THREE.Vector3(xSign * (bL / 2), 0, bW / 2);
      const bb = new THREE.Vector3(xSign * (bL / 2), 0, -bW / 2);
      const tb = new THREE.Vector3(xSign * (tL / 2), backH, -tW / 2);
      const tf = new THREE.Vector3(xSign * (tL / 2), frontH, tW / 2);

      // Compute outward wall normal for solid cardboard thickness
      const e1 = new THREE.Vector3().subVectors(tf, bf);
      const e2 = new THREE.Vector3().subVectors(bb, bf);
      const n = new THREE.Vector3().crossVectors(e1, e2).normalize();
      if (n.x * xSign < 0) n.negate();

      const off = (v: THREE.Vector3, d: number) => v.clone().addScaledVector(n, d);
      const p0 = off(bf, -T / 2);
      const p1 = off(bb, -T / 2);
      const p2 = off(tb, -T / 2);
      const p3 = off(tf, -T / 2);
      const q0 = off(bf, T / 2);
      const q1 = off(bb, T / 2);
      const q2 = off(tb, T / 2);
      const q3 = off(tf, T / 2);

      const verts: number[] = [];
      const uvs: number[] = [];
      const pushQuad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
        verts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        verts.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
        uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      };
      // Outer, inner, and 4 thin rim edges
      pushQuad(q0, q1, q2, q3);
      pushQuad(p1, p0, p3, p2);
      pushQuad(p3, p2, q2, q3); // top slanted rim
      pushQuad(p0, q0, q3, p3); // front rim
      pushQuad(q1, p1, p2, q2); // back rim
      pushQuad(p0, p1, q1, q0); // bottom rim

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.computeVertexNormals();
      disposables.geometries.push(geo);

      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData = { panelId, face: 'outside' as FaceSide };
      return m;
    };

    const lWall = makeExactQuadSide(-1, leftMats.outside, 'left');
    const rWall = makeExactQuadSide(1, rightMats.outside, 'right');

    // Make front/back outside materials double-sided so interior scoop reads cleanly
    frontMats.outside.side = THREE.DoubleSide;
    backMats.outside.side = THREE.DoubleSide;
    leftMats.outside.side = THREE.DoubleSide;
    rightMats.outside.side = THREE.DoubleSide;

    root.add(fWall, bWall, lWall, rWall);
    interactiveMeshes.push(fWall, bWall, lWall, rWall);

    const applyFold = () => {
      root.position.y = 0;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 6. GABLE BOX (Pack Arrow FULL flat sheet unfolding matching Image 2 + upright dual handle showcase + closed roof!)
  if (style === 'gable-box') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const glueMats = matFor('glue', 18, state.dimensions.height);
    const _gBox = new THREE.Box3();

    // Subtle teal/sage crease lines visible in flat & semi-open states
    const gCreaseMat = new THREE.MeshBasicMaterial({
      color: 0x6f8f8a,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    disposables.materials.push(gCreaseMat);
    const gCreaseMeshes: THREE.Mesh[] = [];
    const addGCrease = (
      parent: THREE.Object3D,
      len: number,
      x: number,
      y: number,
      z: number,
      horizontal: boolean
    ) => {
      const lw = 0.0085;
      const g = new THREE.PlaneGeometry(horizontal ? len : lw, horizontal ? lw : len);
      disposables.geometries.push(g);
      [1, -1].forEach((zs) => {
        const m = new THREE.Mesh(g, gCreaseMat);
        m.position.set(x, y, z + zs * (T * 0.56 + 0.003));
        if (zs < 0) m.rotation.y = Math.PI;
        m.renderOrder = 2;
        parent.add(m);
        gCreaseMeshes.push(m);
      });
    };

    const bodyCenter = new THREE.Group();
    bodyCenter.position.set(0, H / 2, 0);
    root.add(bodyCenter);

    // Flat left-to-right chain: glue | front | right | back | left
    const fWall = createSlab(L, H, T, frontMats, 'front', disposables, interactiveMeshes);
    fWall.rotation.x = -Math.PI / 2;
    fWall.position.set(0, 0, W / 2);
    bodyCenter.add(fWall);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(L / 2, 0, W / 2);
    const rWall = createSlab(W, H, T, rightMats, 'right', disposables, interactiveMeshes);
    rWall.rotation.x = -Math.PI / 2;
    rWall.position.set(W / 2, 0, 0);
    rightPivot.add(rWall);
    bodyCenter.add(rightPivot);

    const backPivot = new THREE.Group();
    backPivot.position.set(W, 0, 0);
    const bWall = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes);
    bWall.rotation.x = -Math.PI / 2;
    bWall.position.set(L / 2, 0, 0);
    backPivot.add(bWall);
    rightPivot.add(backPivot);

    const leftPivot = new THREE.Group();
    leftPivot.position.set(L, 0, 0);
    const lWall = createSlab(W, H, T, leftMats, 'left', disposables, interactiveMeshes);
    lWall.rotation.x = -Math.PI / 2;
    lWall.position.set(W / 2, 0, 0);
    leftPivot.add(lWall);
    backPivot.add(leftPivot);

    // Left tapered glue tab
    const glueW = Math.max(0.14, Math.min(W * 0.25, 0.22));
    const gluePivot = new THREE.Group();
    gluePivot.position.set(-L / 2, 0, W / 2);
    const gs = new THREE.Shape();
    const gh = H - T * 0.6;
    const ch = Math.min(glueW * 0.55, gh * 0.14);
    gs.moveTo(0, -gh / 2);
    gs.lineTo(-glueW, -gh / 2 + ch);
    gs.lineTo(-glueW, gh / 2 - ch);
    gs.lineTo(0, gh / 2);
    gs.closePath();
    const gg = new THREE.ExtrudeGeometry(gs, { depth: T * 0.85, bevelEnabled: false });
    gg.translate(0, 0, -T * 0.425);
    disposables.geometries.push(gg);
    const glueMesh = new THREE.Mesh(gg, [glueMats.outside, edgeMat]);
    glueMesh.castShadow = true;
    glueMesh.receiveShadow = true;
    gluePivot.add(glueMesh);
    bodyCenter.add(gluePivot);

    addGCrease(bodyCenter, H, -L / 2, 0, W / 2, false);
    addGCrease(bodyCenter, H, L / 2, 0, W / 2, false);
    addGCrease(rightPivot, H, W, 0, 0, false);
    addGCrease(backPivot, H, L, 0, 0, false);

    // Side peaked triangular gable flaps with subtle center vertical lock slit
    const sidePeakH = Math.min(H * 0.56, W * 0.64);
    const makeSideGableFlap = (mat: THREE.Material) => {
      const s = new THREE.Shape();
      const hw = W / 2 - T * 0.4;
      const flatTop = hw * 0.34;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(flatTop + 0.04, sidePeakH - 0.05);
      s.quadraticCurveTo(flatTop, sidePeakH, flatTop - 0.05, sidePeakH);
      s.lineTo(-flatTop + 0.05, sidePeakH);
      s.quadraticCurveTo(-flatTop, sidePeakH, -flatTop - 0.04, sidePeakH - 0.05);
      s.closePath();

      const slit = new THREE.Path();
      const sw = 0.008;
      slit.moveTo(-sw, sidePeakH * 0.25);
      slit.lineTo(sw, sidePeakH * 0.25);
      slit.lineTo(sw, sidePeakH * 0.68);
      slit.lineTo(-sw, sidePeakH * 0.68);
      slit.closePath();
      s.holes.push(slit);

      const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false });
      g.translate(0, 0, -T * 0.45);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const gRightPivot = new THREE.Group();
    gRightPivot.position.set(W / 2, H / 2, 0);
    gRightPivot.add(makeSideGableFlap(rightMats.outside));
    rightPivot.add(gRightPivot);

    const gLeftPivot = new THREE.Group();
    gLeftPivot.position.set(W / 2, H / 2, 0);
    gLeftPivot.add(makeSideGableFlap(leftMats.outside));
    leftPivot.add(gLeftPivot);

    addGCrease(rightPivot, W, W / 2, H / 2, 0, true);
    addGCrease(leftPivot, W, W / 2, H / 2, 0, true);

    // Roof slopes + notched carry-handle walls on Front & Back
    const roofPanelH = Math.min(H * 0.44, W * 0.48);
    const handleH = Math.max(0.28, Math.min(H * 0.34, 0.44));
    const earW = L * 0.085;
    const earH = handleH * 0.24;

    const makeNotchedHandlePanel = (mat: THREE.Material) => {
      const s = new THREE.Shape();
      const hw = L / 2;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, handleH + earH * 0.55);
      s.quadraticCurveTo(hw, handleH + earH, hw - earW * 0.45, handleH + earH);
      s.quadraticCurveTo(hw - earW * 0.85, handleH + earH, hw - earW, handleH + earH * 0.45);
      s.lineTo(hw - earW * 1.12, handleH * 0.86);
      s.lineTo(hw - earW * 1.38, handleH);
      s.lineTo(-hw + earW * 1.38, handleH);
      s.lineTo(-hw + earW * 1.12, handleH * 0.86);
      s.lineTo(-hw + earW, handleH + earH * 0.45);
      s.quadraticCurveTo(-hw + earW * 0.85, handleH + earH, -hw + earW * 0.45, handleH + earH);
      s.quadraticCurveTo(-hw, handleH + earH, -hw, handleH + earH * 0.55);
      s.closePath();

      const gw = L * 0.56;
      const ghHole = handleH * 0.42;
      const gy = handleH * 0.14;
      const gr = Math.min(0.05, ghHole * 0.32);
      const hole = new THREE.Path();
      hole.moveTo(-gw / 2 + gr, gy);
      hole.lineTo(gw / 2 - gr, gy);
      hole.quadraticCurveTo(gw / 2, gy, gw / 2, gy + gr);
      hole.lineTo(gw / 2, gy + ghHole - gr);
      hole.quadraticCurveTo(gw / 2, gy + ghHole, gw / 2 - gr, gy + ghHole);
      hole.lineTo(-gw / 2 + gr, gy + ghHole);
      hole.quadraticCurveTo(-gw / 2, gy + ghHole, -gw / 2, gy + ghHole - gr);
      hole.lineTo(-gw / 2, gy + gr);
      hole.quadraticCurveTo(-gw / 2, gy, -gw / 2 + gr, gy);
      s.holes.push(hole);

      const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false, curveSegments: 16 });
      g.translate(0, 0, -T * 0.45);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const rFrontPivot = new THREE.Group();
    rFrontPivot.position.set(0, H / 2, W / 2);
    const rfSlab = createSlab(L, roofPanelH, T, frontMats, 'lid', disposables, interactiveMeshes);
    rfSlab.rotation.x = -Math.PI / 2;
    rfSlab.position.set(0, roofPanelH / 2, 0);
    rFrontPivot.add(rfSlab);
    const hFrontPivot = new THREE.Group();
    hFrontPivot.position.set(0, roofPanelH, 0);
    hFrontPivot.add(makeNotchedHandlePanel(frontMats.outside));
    rFrontPivot.add(hFrontPivot);
    bodyCenter.add(rFrontPivot);

    const rBackPivot = new THREE.Group();
    rBackPivot.position.set(L / 2, H / 2, 0);
    const rbSlab = createSlab(L, roofPanelH, T, backMats, 'lid', disposables, interactiveMeshes);
    rbSlab.rotation.x = -Math.PI / 2;
    rbSlab.position.set(0, roofPanelH / 2, 0);
    rBackPivot.add(rbSlab);
    const hBackPivot = new THREE.Group();
    hBackPivot.position.set(0, roofPanelH, 0);
    hBackPivot.add(makeNotchedHandlePanel(backMats.outside));
    rBackPivot.add(hBackPivot);
    backPivot.add(rBackPivot);

    addGCrease(bodyCenter, L, 0, H / 2, W / 2, true);
    addGCrease(rFrontPivot, L, 0, roofPanelH, 0, true);
    addGCrease(backPivot, L, L / 2, H / 2, 0, true);
    addGCrease(rBackPivot, L, 0, roofPanelH, 0, true);

    // Auto-lock bottom crash flaps on Front & Back + angled diamond dust flaps on Right & Left (matching Image 2!)
    const lockH = Math.max(0.28, W * 0.72);
    const makeGableAutoLock = (mat: THREE.Material) => {
      const s = new THREE.Shape();
      const hw = L / 2 - T * 0.3;
      const footR = Math.min(0.08, L * 0.06);
      const notchTopY = -lockH * 0.52;
      const footLeftY = -lockH * 0.72;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, -(lockH - footR));
      s.quadraticCurveTo(hw, -lockH, hw - footR * 0.9, -lockH);
      s.lineTo(hw * 0.62, -lockH * 0.94);
      s.lineTo(hw * 0.24, notchTopY);
      s.lineTo(-hw * 0.16, notchTopY);
      s.lineTo(-hw * 0.44, footLeftY);
      s.lineTo(-hw, footLeftY + lockH * 0.06);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false, curveSegments: 12 });
      g.translate(0, 0, -T * 0.45);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const makeGableBotDiamond = (mat: THREE.Material) => {
      const s = new THREE.Shape();
      const hw = W / 2 - T * 0.4;
      const h = lockH * 0.85;
      const foot = hw * 0.36;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, -h * 0.56);
      s.lineTo(foot, -h);
      s.lineTo(-foot, -h);
      s.lineTo(-hw, -h * 0.56);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false });
      g.translate(0, 0, -T * 0.45);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const bFrontPivot = new THREE.Group();
    bFrontPivot.position.set(0, -H / 2, W / 2);
    bFrontPivot.add(makeGableAutoLock(frontMats.outside));
    bodyCenter.add(bFrontPivot);

    const bBackPivot = new THREE.Group();
    bBackPivot.position.set(L / 2, -H / 2, 0);
    bBackPivot.add(makeGableAutoLock(backMats.outside));
    backPivot.add(bBackPivot);

    const bRightPivot = new THREE.Group();
    bRightPivot.position.set(W / 2, -H / 2, 0);
    bRightPivot.add(makeGableBotDiamond(rightMats.outside));
    rightPivot.add(bRightPivot);

    const bLeftPivot = new THREE.Group();
    bLeftPivot.position.set(W / 2, -H / 2, 0);
    bLeftPivot.add(makeGableBotDiamond(leftMats.outside));
    leftPivot.add(bLeftPivot);

    addGCrease(bodyCenter, L, 0, -H / 2, W / 2, true);
    addGCrease(backPivot, L, L / 2, -H / 2, 0, true);
    addGCrease(rightPivot, W, W / 2, -H / 2, 0, true);
    addGCrease(leftPivot, W, W / 2, -H / 2, 0, true);

    const addDiag = (parent: THREE.Object3D) => {
      const len = Math.hypot(L * 0.56, lockH * 0.72);
      const dg = new THREE.PlaneGeometry(len, 0.0085);
      disposables.geometries.push(dg);
      const ang = Math.atan2(lockH * 0.72, L * 0.56);
      [1, -1].forEach((zs) => {
        const dm = new THREE.Mesh(dg, gCreaseMat);
        dm.position.set(L * 0.22, -lockH * 0.36, zs * (T * 0.56 + 0.003));
        dm.rotation.z = ang;
        if (zs < 0) dm.rotation.y = Math.PI;
        dm.renderOrder = 2;
        parent.add(dm);
        gCreaseMeshes.push(dm);
      });
    };
    addDiag(bFrontPivot);
    addDiag(bBackPivot);

    const pitchMax = Math.atan2(W / 2, Math.max(0.15, roofPanelH));
    const applyFold = (f: number) => {
      // Unfold 100% flat at f = 0 (matches Pack Arrow Image 2!), upright dual handles at f = 0.72, closed roof at f = 1!
      const pTube = phase(f, 0.0, 0.40);
      const wallAng = THREE.MathUtils.lerp(0, Math.PI / 2, pTube);
      rightPivot.rotation.y = wallAng;
      backPivot.rotation.y = wallAng;
      leftPivot.rotation.y = wallAng;
      gluePivot.rotation.y = -wallAng * 0.99;

      gCreaseMat.opacity = THREE.MathUtils.lerp(0.75, 0.08, phase(f, 0.45, 0.95));
      gCreaseMeshes.forEach((m) => {
        m.visible = f < 0.98;
      });

      const pBot = phase(f, 0.24, 0.58);
      bRightPivot.rotation.x = pBot * (Math.PI / 2 - 0.02);
      bLeftPivot.rotation.x = pBot * (Math.PI / 2 - 0.02);
      bFrontPivot.rotation.x = pBot * (Math.PI / 2);
      bBackPivot.rotation.x = pBot * (Math.PI / 2);

      const pSide = phase(f, 0.55, 1.0);
      const pClose = phase(f, 0.72, 1.0);
      rFrontPivot.rotation.x = -pClose * pitchMax;
      rBackPivot.rotation.x = -pClose * pitchMax;
      hFrontPivot.rotation.x = pClose * pitchMax;
      hBackPivot.rotation.x = pClose * pitchMax;
      gRightPivot.rotation.x = -THREE.MathUtils.lerp(0, 0.36, pSide);
      gLeftPivot.rotation.x = -THREE.MathUtils.lerp(0, 0.36, pSide);

      // Ground dynamically so bottom flaps never clip through the studio floor!
      root.position.y = 0;
      root.updateMatrixWorld(true);
      _gBox.setFromObject(root);
      if (!_gBox.isEmpty() && Number.isFinite(_gBox.min.y)) {
        root.position.y -= _gBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 6B. BURGER CLAMSHELL BOX (Dedicated tapered one-piece clamshell matching Image 2!)
  if (style === 'burger-box') {
    const bottomMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.height, state.dimensions.width);
    const rightMats = matFor('right', state.dimensions.height, state.dimensions.width);
    const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const _cbBox = new THREE.Box3();

    const hHalf = Math.max(0.26, H * 0.44);
    const flareAng = 0.32; // ~18.3 deg authentic burger clamshell flare
    const flare = hHalf * Math.tan(flareAng);
    const earW = Math.max(0.11, hHalf * 0.42);
    const tabW = L * 0.36;
    const tabH = Math.max(0.16, hHalf * 0.56);

    const creaseMat = new THREE.MeshBasicMaterial({
      color: 0x3b6352,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const edgeLineMat = new THREE.LineBasicMaterial({ color: 0x2f5a47, transparent: true, opacity: 0.75 });
    disposables.materials.push(creaseMat, edgeLineMat);

    // Helper: create extruded tapered panel in XZ plane (shape built in XY then rotated -90 deg X)
    const makeFlatShape = (shape: THREE.Shape, mat: THREE.Material, panelId?: string) => {
      const g = new THREE.ExtrudeGeometry(shape, { depth: T * 0.85, bevelEnabled: false, curveSegments: 14 });
      g.translate(0, 0, -T * 0.425);
      g.rotateX(-Math.PI / 2);
      disposables.geometries.push(g);
      const m = new THREE.Mesh(g, [mat, edgeMat]);
      m.castShadow = true;
      m.receiveShadow = true;
      if (panelId) {
        m.userData = { panelId, face: 'outside' as FaceSide };
        interactiveMeshes.push(m);
      }
      // Subtle crisp outer contour matching Image 2
      const edges = new THREE.EdgesGeometry(g, 28);
      const line = new THREE.LineSegments(edges, edgeLineMat);
      disposables.geometries.push(edges);
      m.add(line);
      return m;
    };

    const makeTrapWall = (baseLen: number, depth: number, zSign: 1 | -1, withEars: boolean, mat: THREE.Material) => {
      const g = new THREE.Group();
      const s = new THREE.Shape();
      // Local Y maps to -Z after rotateX(-PI/2)
      const sy = -zSign * depth;
      s.moveTo(-baseLen / 2, 0);
      s.lineTo(baseLen / 2, 0);
      s.lineTo(baseLen / 2 + flare, sy);
      s.lineTo(-baseLen / 2 - flare, sy);
      s.closePath();
      g.add(makeFlatShape(s, mat));

      if (withEars) {
        [-1, 1].forEach((xs) => {
          const es = new THREE.Shape();
          const xBase = xs * (baseLen / 2);
          const xOut = xs * (baseLen / 2 + flare);
          es.moveTo(xBase, 0);
          es.lineTo(xOut, sy);
          es.lineTo(xOut + xs * earW, sy * 0.86);
          es.lineTo(xBase + xs * earW * 0.72, sy * 0.14);
          es.closePath();
          g.add(makeFlatShape(es, mat));
        });
      }
      return g;
    };

    const makeSideWing = (xSign: 1 | -1, mat: THREE.Material, panelId?: string) => {
      const s = new THREE.Shape();
      const sx = xSign * hHalf;
      s.moveTo(0, -W / 2);
      s.lineTo(0, W / 2);
      s.lineTo(sx, W / 2 + flare * 0.88);
      s.lineTo(sx, -W / 2 - flare * 0.88);
      s.closePath();
      return makeFlatShape(s, mat, panelId);
    };

    // Bottom square tray base
    const bottomSlab = createSlab(L, W, T, bottomMats, 'bottom', disposables, interactiveMeshes, 0, 0);
    root.add(bottomSlab);

    const bLeftPivot = new THREE.Group();
    bLeftPivot.position.set(-L / 2, 0, 0);
    bLeftPivot.add(makeSideWing(-1, leftMats.outside, 'left'));
    root.add(bLeftPivot);

    const bRightPivot = new THREE.Group();
    bRightPivot.position.set(L / 2, 0, 0);
    bRightPivot.add(makeSideWing(1, rightMats.outside, 'right'));
    root.add(bRightPivot);

    // Bottom front wall + rounded center locking tongue
    const bFrontPivot = new THREE.Group();
    bFrontPivot.position.set(0, 0, W / 2);
    bFrontPivot.add(makeTrapWall(L, hHalf, 1, true, frontMats.outside));
    const tonguePivot = new THREE.Group();
    tonguePivot.position.set(0, 0, hHalf);
    const ts = new THREE.Shape();
    const tr = Math.min(0.11, tabW * 0.25, tabH * 0.65);
    ts.moveTo(-tabW / 2, 0);
    ts.lineTo(tabW / 2, 0);
    ts.lineTo(tabW / 2 - tr * 0.25, -(tabH - tr));
    ts.quadraticCurveTo(tabW / 2 - tr * 0.35, -tabH, tabW / 2 - tr, -tabH);
    ts.lineTo(-tabW / 2 + tr, -tabH);
    ts.quadraticCurveTo(-tabW / 2 + tr * 0.35, -tabH, -tabW / 2 + tr * 0.25, -(tabH - tr));
    ts.closePath();
    tonguePivot.add(makeFlatShape(ts, frontMats.outside));
    bFrontPivot.add(tonguePivot);
    root.add(bFrontPivot);

    // Twin rear hinge walls + corner ears
    const bBackPivot = new THREE.Group();
    bBackPivot.position.set(0, 0, -W / 2);
    bBackPivot.add(makeTrapWall(L, hHalf, -1, true, backMats.outside));
    root.add(bBackPivot);

    const uBackPivot = new THREE.Group();
    uBackPivot.position.set(0, 0, -hHalf);
    uBackPivot.add(makeTrapWall(L, hHalf, -1, true, backMats.outside));
    bBackPivot.add(uBackPivot);

    // Top lid panel + wide flared side wings + front lip with corner ears
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0, -hHalf);
    const lidSlab = createSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes, 0, Math.PI);
    lidSlab.position.set(0, 0, -W / 2);
    lidPivot.add(lidSlab);
    uBackPivot.add(lidPivot);

    const lLeftPivot = new THREE.Group();
    lLeftPivot.position.set(-L / 2, 0, -W / 2);
    lLeftPivot.add(makeSideWing(-1, lidMats.outside));
    lidPivot.add(lLeftPivot);

    const lRightPivot = new THREE.Group();
    lRightPivot.position.set(L / 2, 0, -W / 2);
    lRightPivot.add(makeSideWing(1, lidMats.outside));
    lidPivot.add(lRightPivot);

    const lFrontPivot = new THREE.Group();
    lFrontPivot.position.set(0, 0, -W);
    lFrontPivot.add(makeTrapWall(L, hHalf, -1, true, lidMats.outside));
    lidPivot.add(lFrontPivot);

    const wallTarget = Math.PI / 2 - flareAng;
    const applyFold = (f: number) => {
      // Exact flat dieline at f = 0, crisp open clamshell at f = 0.68, watertight closed clamshell at f = 1!
      const pTray = phase(f, 0.0, 0.42);
      const pClose = phase(f, 0.66, 1.0);
      const pTongue = phase(f, 0.72, 1.0);

      bFrontPivot.rotation.x = -pTray * wallTarget;
      bBackPivot.rotation.x = pTray * wallTarget;
      bLeftPivot.rotation.z = -pTray * wallTarget;
      bRightPivot.rotation.z = pTray * wallTarget;

      // Lid side wings & front lip form into matching upper tray
      lLeftPivot.rotation.z = -pTray * wallTarget;
      lRightPivot.rotation.z = pTray * wallTarget;
      lFrontPivot.rotation.x = pTray * wallTarget;

      // Twin rear hinge closes top lid smoothly to exact parallel alignment (sum = PI!)
      uBackPivot.rotation.x = THREE.MathUtils.lerp(0, 2 * flareAng, pClose);
      lidPivot.rotation.x = THREE.MathUtils.lerp(0, wallTarget, pClose);
      tonguePivot.rotation.x = -pTongue * (Math.PI * 0.42);

      // Hide flat outline edge lines only when completely closed for smooth realism
      edgeLineMat.opacity = THREE.MathUtils.lerp(0.75, 0.14, phase(f, 0.45, 0.98));

      root.position.y = 0;
      root.updateMatrixWorld(true);
      _cbBox.setFromObject(root);
      if (!_cbBox.isEmpty() && Number.isFinite(_cbBox.min.y)) {
        root.position.y -= _cbBox.min.y;
      }
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 7. MAILER BOX / BAKERY WINDOW / PIZZA BOX
  if (
    style === 'mailer-retf' ||
    style === 'bakery-window' ||
    style === 'pizza-box'
  ) {
    const isBakery = style === 'bakery-window';
    const isMailer = style === 'mailer-retf';
    const bottomMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.height, state.dimensions.width);
    const rightMats = matFor('right', state.dimensions.height, state.dimensions.width);
    const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const tuckMats = matFor('tuck', state.dimensions.length, Math.min(state.dimensions.height * 0.85, 56));

    const bottomSlab = createSlab(L, W, T, bottomMats, 'bottom', disposables, interactiveMeshes, 0, 0);
    root.add(bottomSlab);

    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0, -W / 2);
    const backSlab = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    backSlab.position.set(0, 0, -H / 2);
    backPivot.add(backSlab);
    root.add(backPivot);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0, -H);
    const lidSlab = isBakery
      ? createWindowedLidSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes, state.windowEnabled, isSoftwareGl)
      : createSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes, 0, Math.PI);
    lidSlab.position.set(0, 0, -W / 2);
    lidPivot.add(lidSlab);
    backPivot.add(lidPivot);

    // Lid Side Flaps (inset inside side walls so they never poke out when folded closed)
    const sideInset = isMailer ? T * 1.9 : T * 1.05;
    const flapLen = Math.max(0.16, Math.min(H * 0.78, W * 0.38));
    const flapWidth = Math.max(0.2, W - (isMailer ? T * 5 : T * 2.6));
    const flapTaper = isMailer ? 0.18 : 0.12;

    const lidFlapLPivot = new THREE.Group();
    lidFlapLPivot.position.set(-L / 2 + sideInset, 0, -W / 2);
    lidFlapLPivot.add(
      createRoundedFlap(flapWidth, flapLen, T * 0.85, lidMats.outside, edgeMat, 'negX', disposables, flapTaper)
    );
    lidPivot.add(lidFlapLPivot);

    const lidFlapRPivot = new THREE.Group();
    lidFlapRPivot.position.set(L / 2 - sideInset, 0, -W / 2);
    lidFlapRPivot.add(
      createRoundedFlap(flapWidth, flapLen, T * 0.85, lidMats.outside, edgeMat, 'posX', disposables, flapTaper)
    );
    lidPivot.add(lidFlapRPivot);

    // Front Flap + Folding Tuck Ears (Mailer / Bakery / Pizza / Burger)
    const tuckH = Math.max(0.2, Math.min(H * (isMailer ? 0.86 : 0.62), isMailer ? 0.62 : 0.44));
    const tuckW = Math.max(0.3, L - (isMailer ? T * 4.2 : T * 2.4));
    const tuckPivot = new THREE.Group();
    tuckPivot.position.set(0, 0, -W + T * 0.9);
    const tuckSlab = createSlab(tuckW, tuckH, T * 0.85, tuckMats, 'tuck', disposables, interactiveMeshes, 0, Math.PI);
    tuckSlab.position.set(0, 0, -tuckH / 2);
    tuckPivot.add(tuckSlab);

    // Tuck Ears (hinged so they fold cleanly inside the side walls on Mailer boxes)
    const teLPivot = new THREE.Group();
    const teRPivot = new THREE.Group();
    if (isMailer) {
      const teLen = Math.max(0.14, Math.min(flapLen * 0.72, W * 0.28));
      const teWidth = Math.max(0.16, tuckH * 0.86);
      teLPivot.position.set(-tuckW / 2 + T * 0.35, 0, -tuckH / 2);
      teLPivot.add(
        createRoundedFlap(teWidth, teLen, T * 0.8, tuckMats.outside, edgeMat, 'negX', disposables, 0.22)
      );
      teRPivot.position.set(tuckW / 2 - T * 0.35, 0, -tuckH / 2);
      teRPivot.add(
        createRoundedFlap(teWidth, teLen, T * 0.8, tuckMats.outside, edgeMat, 'posX', disposables, 0.22)
      );
      tuckPivot.add(teLPivot, teRPivot);
    }
    lidPivot.add(tuckPivot);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0, W / 2);
    const frontSlab = createSlab(L, H, T, frontMats, 'front', disposables, interactiveMeshes, 0, 0);
    frontSlab.position.set(0, 0, H / 2);
    frontPivot.add(frontSlab);
    root.add(frontPivot);

    // Subtle Mailer dust flaps on back & front walls that tuck inside the side walls
    const backDustLPivot = new THREE.Group();
    const backDustRPivot = new THREE.Group();
    const frontDustLPivot = new THREE.Group();
    const frontDustRPivot = new THREE.Group();
    if (isMailer) {
      const dLen = Math.max(0.18, Math.min(H * 0.72, W * 0.28));
      const dWid = Math.max(0.18, H - T * 2.2);
      backDustLPivot.position.set(-L / 2 + T * 0.6, 0, -H / 2);
      backDustLPivot.add(createRoundedFlap(dWid, dLen, T * 0.75, backMats.inside, edgeMat, 'negX', disposables, 0.08));
      backDustRPivot.position.set(L / 2 - T * 0.6, 0, -H / 2);
      backDustRPivot.add(createRoundedFlap(dWid, dLen, T * 0.75, backMats.inside, edgeMat, 'posX', disposables, 0.08));
      backPivot.add(backDustLPivot, backDustRPivot);

      frontDustLPivot.position.set(-L / 2 + T * 0.6, 0, H / 2);
      frontDustLPivot.add(createRoundedFlap(dWid, dLen, T * 0.75, frontMats.inside, edgeMat, 'negX', disposables, 0.08));
      frontDustRPivot.position.set(L / 2 - T * 0.6, 0, H / 2);
      frontDustRPivot.add(createRoundedFlap(dWid, dLen, T * 0.75, frontMats.inside, edgeMat, 'posX', disposables, 0.08));
      frontPivot.add(frontDustLPivot, frontDustRPivot);
    }

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-L / 2, 0, 0);
    const leftSlab = createSlab(H, W, T, leftMats, 'left', disposables, interactiveMeshes, Math.PI / 2, -Math.PI / 2);
    leftSlab.position.set(-H / 2, 0, 0);
    leftPivot.add(leftSlab);
    root.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(L / 2, 0, 0);
    const rightSlab = createSlab(H, W, T, rightMats, 'right', disposables, interactiveMeshes, -Math.PI / 2, Math.PI / 2);
    rightSlab.position.set(H / 2, 0, 0);
    rightPivot.add(rightSlab);
    root.add(rightPivot);

    const innerWallW = Math.max(0.2, W - T * 3.2);
    const innerWallH = Math.max(0.18, H * 0.9);
    const leftRollPivot = new THREE.Group();
    leftRollPivot.position.set(-H, T * 0.92, 0);
    leftRollPivot.add(createRoundedFlap(innerWallW, innerWallH, T * 0.85, leftMats.inside, edgeMat, 'negX', disposables));
    leftPivot.add(leftRollPivot);

    const rightRollPivot = new THREE.Group();
    rightRollPivot.position.set(H, T * 0.92, 0);
    rightRollPivot.add(createRoundedFlap(innerWallW, innerWallH, T * 0.85, rightMats.inside, edgeMat, 'posX', disposables));
    rightPivot.add(rightRollPivot);

    const applyFold = (f: number) => {
      const pWalls = phase(f, 0.0, 0.34);
      const pDust = phase(f, 0.14, 0.42);
      const pRoll = phase(f, 0.22, 0.50);
      // At f = 0.68 (default Mailer view), tray is fully assembled and lid stands upright open like Pack Arrow reference!
      const pLid = isMailer ? phase(f, 0.68, 1.0) : phase(f, 0.48, 0.96);
      const pEars = isMailer ? phase(f, 0.72, 0.96) : phase(f, 0.52, 0.88);
      const pTuck = isMailer ? phase(f, 0.76, 1.0) : phase(f, 0.66, 1.0);
      const pTuckEars = phase(f, 0.72, 0.96);

      leftPivot.rotation.z = -pWalls * (Math.PI / 2);
      rightPivot.rotation.z = pWalls * (Math.PI / 2);
      frontPivot.rotation.x = -pWalls * (Math.PI / 2);
      backPivot.rotation.x = pWalls * (Math.PI / 2);

      if (isMailer) {
        backDustLPivot.rotation.z = -pDust * (Math.PI / 2 - 0.02);
        backDustRPivot.rotation.z = pDust * (Math.PI / 2 - 0.02);
        frontDustLPivot.rotation.z = -pDust * (Math.PI / 2 - 0.02);
        frontDustRPivot.rotation.z = pDust * (Math.PI / 2 - 0.02);
        leftRollPivot.rotation.z = -pRoll * (Math.PI * 0.985);
        rightRollPivot.rotation.z = pRoll * (Math.PI * 0.985);
        teLPivot.rotation.z = -pTuckEars * (Math.PI / 2 - 0.03);
        teRPivot.rotation.z = pTuckEars * (Math.PI / 2 - 0.03);
      } else {
        leftRollPivot.visible = false;
        rightRollPivot.visible = false;
      }

      lidPivot.rotation.x = pLid * (Math.PI / 2);
      lidFlapLPivot.rotation.z = -pEars * (Math.PI / 2 - 0.03);
      lidFlapRPivot.rotation.z = pEars * (Math.PI / 2 - 0.03);
      tuckPivot.rotation.x = pTuck * (Math.PI / 2 - 0.03);
      root.position.y = T / 2;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 8. MAGNETIC CLOSURE BOX
  if (style === 'rigid-magnetic') {
    const bottomMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.height, state.dimensions.width);
    const rightMats = matFor('right', state.dimensions.height, state.dimensions.width);
    const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
    const flapMats = matFor('flap', state.dimensions.length, 46);

    root.add(createSlab(L, W, T, bottomMats, 'bottom', disposables, interactiveMeshes));
    const backPivot = new THREE.Group();
    backPivot.position.set(0, 0, -W / 2);
    const backSlab = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    backSlab.position.set(0, 0, -H / 2);
    backPivot.add(backSlab);
    root.add(backPivot);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0, -H);
    const lidSlab = createSlab(L + T, W + T * 0.5, T, lidMats, 'lid', disposables, interactiveMeshes, 0, Math.PI);
    lidSlab.position.set(0, 0, -(W + T * 0.5) / 2);
    lidPivot.add(lidSlab);
    backPivot.add(lidPivot);

    const lipH = Math.max(0.36, Math.min(H * 0.62, 0.56));
    const flapPivot = new THREE.Group();
    flapPivot.position.set(0, 0, -(W + T * 0.5));
    const flapSlab = createSlab(L + T, lipH, T, flapMats, 'flap', disposables, interactiveMeshes, 0, Math.PI);
    flapSlab.position.set(0, 0, -lipH / 2);
    flapPivot.add(flapSlab);
    lidPivot.add(flapPivot);

    const frontPivot = new THREE.Group();
    frontPivot.position.set(0, 0, W / 2);
    const frontSlab = createSlab(L, H, T, frontMats, 'front', disposables, interactiveMeshes);
    frontSlab.position.set(0, 0, H / 2);
    frontPivot.add(frontSlab);
    root.add(frontPivot);

    const leftPivot = new THREE.Group();
    leftPivot.position.set(-L / 2, 0, 0);
    const leftSlab = createSlab(H, W, T, leftMats, 'left', disposables, interactiveMeshes, Math.PI / 2, -Math.PI / 2);
    leftSlab.position.set(-H / 2, 0, 0);
    leftPivot.add(leftSlab);
    root.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(L / 2, 0, 0);
    const rightSlab = createSlab(H, W, T, rightMats, 'right', disposables, interactiveMeshes, -Math.PI / 2, Math.PI / 2);
    rightSlab.position.set(H / 2, 0, 0);
    rightPivot.add(rightSlab);
    root.add(rightPivot);

    const applyFold = (f: number) => {
      const pTray = phase(f, 0.0, 0.38);
      const pLid = phase(f, 0.35, 0.88);
      const pFlap = phase(f, 0.65, 1.0);
      leftPivot.rotation.z = -pTray * (Math.PI / 2);
      rightPivot.rotation.z = pTray * (Math.PI / 2);
      frontPivot.rotation.x = -pTray * (Math.PI / 2);
      backPivot.rotation.x = pTray * (Math.PI / 2);
      lidPivot.rotation.x = pLid * (Math.PI / 2);
      flapPivot.rotation.x = pFlap * (Math.PI / 2);
      root.position.y = T / 2;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 9. TWO-PIECE RIGID BOX
  if (style === 'rigid-twopiece') {
    const lidH = Math.max(0.24, Math.min(H * 0.52, 0.44));
    const lidL = L + T * 2.4;
    const lidW = W + T * 2.4;
    const baseGroup = new THREE.Group();
    const lidGroup = new THREE.Group();
    root.add(baseGroup, lidGroup);

    baseGroup.add(createSlab(L, W, T, matFor('bottom', state.dimensions.length, state.dimensions.width), 'bottom', disposables, interactiveMeshes));
    const bBack = createSlab(L, H, T, matFor('back', state.dimensions.length, state.dimensions.height), 'back', disposables, interactiveMeshes, Math.PI, 0);
    bBack.position.set(0, H / 2, -W / 2 - T / 2); bBack.rotation.x = Math.PI / 2;
    const bFront = createSlab(L, H, T, matFor('front', state.dimensions.length, state.dimensions.height), 'front', disposables, interactiveMeshes);
    bFront.position.set(0, H / 2, W / 2 + T / 2); bFront.rotation.x = -Math.PI / 2;
    const bLeft = createSlab(H, W, T, matFor('left', state.dimensions.height, state.dimensions.width), 'left', disposables, interactiveMeshes, Math.PI / 2, -Math.PI / 2);
    bLeft.position.set(-L / 2 - T / 2, H / 2, 0); bLeft.rotation.z = -Math.PI / 2;
    const bRight = createSlab(H, W, T, matFor('right', state.dimensions.height, state.dimensions.width), 'right', disposables, interactiveMeshes, -Math.PI / 2, Math.PI / 2);
    bRight.position.set(L / 2 + T / 2, H / 2, 0); bRight.rotation.z = Math.PI / 2;
    baseGroup.add(bBack, bFront, bLeft, bRight);

    const lidTop = createSlab(lidL, lidW, T, matFor('lid', state.dimensions.length, state.dimensions.width), 'lid', disposables, interactiveMeshes, 0, Math.PI);
    lidTop.rotation.x = Math.PI;
    const lBack = createSlab(lidL, lidH, T, matFor('lid-back', state.dimensions.length, 35), 'lid-back', disposables, interactiveMeshes, Math.PI, 0);
    lBack.position.set(0, -lidH / 2, -lidW / 2 + T / 2); lBack.rotation.x = Math.PI / 2;
    const lFront = createSlab(lidL, lidH, T, matFor('lid-front', state.dimensions.length, 35), 'lid-front', disposables, interactiveMeshes);
    lFront.position.set(0, -lidH / 2, lidW / 2 - T / 2); lFront.rotation.x = -Math.PI / 2;
    const lLeft = createSlab(lidH, lidW, T, matFor('lid-left', 35, state.dimensions.width), 'lid-left', disposables, interactiveMeshes, Math.PI / 2, -Math.PI / 2);
    lLeft.position.set(-lidL / 2 + T / 2, -lidH / 2, 0); lLeft.rotation.z = -Math.PI / 2;
    const lRight = createSlab(lidH, lidW, T, matFor('lid-right', 35, state.dimensions.width), 'lid-right', disposables, interactiveMeshes, -Math.PI / 2, Math.PI / 2);
    lRight.position.set(lidL / 2 - T / 2, -lidH / 2, 0); lRight.rotation.z = Math.PI / 2;
    lidGroup.add(lidTop, lBack, lFront, lLeft, lRight);

    const applyFold = (f: number) => {
      const p = phase(f, 0.0, 1.0);
      lidGroup.position.y = THREE.MathUtils.lerp(H + lidH + 0.9, H + T * 0.6, p);
      lidGroup.position.z = THREE.MathUtils.lerp(-0.42, 0, p);
      lidGroup.rotation.x = THREE.MathUtils.lerp(-0.16, 0, p);
      root.position.y = T / 2;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 10. BAGS (Paper Carrier Bag / Kraft Takeaway Bag)
  if (style === 'bag-carrier' || style === 'bag-takeaway') {
    const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
    const backMats = matFor('back', state.dimensions.length, state.dimensions.height);
    const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
    const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
    const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);

    const fSlab = createSlab(L, H, T, frontMats, 'front', disposables, interactiveMeshes);
    fSlab.position.set(0, H / 2, W / 2); fSlab.rotation.x = -Math.PI / 2;
    const bSlab = createSlab(L, H, T, backMats, 'back', disposables, interactiveMeshes, Math.PI, 0);
    bSlab.position.set(0, H / 2, -W / 2); bSlab.rotation.x = Math.PI / 2;
    const lSlab = createSlab(W, H, T, leftMats, 'left', disposables, interactiveMeshes, Math.PI, 0);
    lSlab.position.set(-L / 2, H / 2, 0); lSlab.rotation.order = 'YXZ'; lSlab.rotation.y = -Math.PI / 2; lSlab.rotation.x = -Math.PI / 2;
    const rSlab = createSlab(W, H, T, rightMats, 'right', disposables, interactiveMeshes, Math.PI, 0);
    rSlab.position.set(L / 2, H / 2, 0); rSlab.rotation.order = 'YXZ'; rSlab.rotation.y = Math.PI / 2; rSlab.rotation.x = -Math.PI / 2;
    const bot = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
    bot.position.y = T / 2;
    root.add(fSlab, bSlab, lSlab, rSlab, bot);

    if (style === 'bag-carrier') {
      const handleMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(state.handleColor || '#1E2228'), roughness: 0.78 });
      const eyeMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.25, metalness: 0.88 });
      disposables.materials.push(handleMat, eyeMat);
      [1, -1].forEach((zs) => {
        const span = L * 0.22;
        const archH = Math.min(0.85, H * 0.34);
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-span, H - 0.14, zs * (W / 2 - 0.01)),
          new THREE.Vector3(-span * 0.85, H + archH * 0.68, zs * (W / 2 + 0.03)),
          new THREE.Vector3(0, H + archH, zs * (W / 2 + 0.04)),
          new THREE.Vector3(span * 0.85, H + archH * 0.68, zs * (W / 2 + 0.03)),
          new THREE.Vector3(span, H - 0.14, zs * (W / 2 - 0.01)),
        ]);
        const tGeo = new THREE.TubeGeometry(curve, 24, 0.032, 10, false);
        const m = new THREE.Mesh(tGeo, handleMat); m.castShadow = true;
        disposables.geometries.push(tGeo);
        root.add(m);
      });
    }

    const applyFold = (f: number) => {
      root.scale.set(1, 1, THREE.MathUtils.lerp(0.28, 1, phase(f, 0, 1)));
      root.position.y = 0;
    };
    return { root, applyFold, disposables, interactiveMeshes };
  }

  // 11. CARTONS (RTE / STE / Auto Lock) & SHIPPING RSC
  const isRsc = style === 'shipping-rsc';
  const isAutoLock = style === 'auto-lock';
  const isSte = style === 'carton-ste';
  const _groundBox = new THREE.Box3();

  const bodyCenter = new THREE.Group();
  bodyCenter.position.set(0, H / 2, 0);
  root.add(bodyCenter);

  // Subtle teal/sage crease line material matching Pack Arrow 3D flat die-cut sheets
  const creaseMat = new THREE.MeshBasicMaterial({
    color: 0x6f8f8a,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  disposables.materials.push(creaseMat);
  const creaseMeshes: THREE.Mesh[] = [];
  const addCreaseLine = (
    parent: THREE.Object3D,
    len: number,
    x: number,
    y: number,
    z: number,
    horizontal: boolean
  ) => {
    const lw = 0.0085;
    const g = new THREE.PlaneGeometry(horizontal ? len : lw, horizontal ? lw : len);
    disposables.geometries.push(g);
    const makeOne = (zOff: number, ry: number) => {
      const m = new THREE.Mesh(g, creaseMat);
      m.position.set(x, y, z + zOff);
      m.rotation.y = ry;
      m.renderOrder = 2;
      parent.add(m);
      creaseMeshes.push(m);
    };
    makeOne(T * 0.56 + 0.003, 0);
    makeOne(-(T * 0.56 + 0.003), Math.PI);
  };

  // Shared 4-panel wall chain (left to right when flat: glue | front | right | back | left)
  const frontWall = createSlab(L, H, T, matFor('front', state.dimensions.length, state.dimensions.height), 'front', disposables, interactiveMeshes);
  frontWall.rotation.x = -Math.PI / 2;
  frontWall.position.set(0, 0, W / 2);
  bodyCenter.add(frontWall);

  const rightPivot = new THREE.Group();
  rightPivot.position.set(L / 2, 0, W / 2);
  const rightWall = createSlab(W, H, T, matFor('right', state.dimensions.width, state.dimensions.height), 'right', disposables, interactiveMeshes);
  rightWall.rotation.x = -Math.PI / 2;
  rightWall.position.set(W / 2, 0, 0);
  rightPivot.add(rightWall);
  bodyCenter.add(rightPivot);

  const backPivot = new THREE.Group();
  backPivot.position.set(W, 0, 0);
  const backWall = createSlab(L, H, T, matFor('back', state.dimensions.length, state.dimensions.height), 'back', disposables, interactiveMeshes);
  backWall.rotation.x = -Math.PI / 2;
  backWall.position.set(L / 2, 0, 0);
  backPivot.add(backWall);
  rightPivot.add(backPivot);

  const leftPivot = new THREE.Group();
  leftPivot.position.set(L, 0, 0);
  const leftWall = createSlab(W, H, T, matFor('left', state.dimensions.width, state.dimensions.height), 'left', disposables, interactiveMeshes);
  leftWall.rotation.x = -Math.PI / 2;
  leftWall.position.set(W / 2, 0, 0);
  leftPivot.add(leftWall);
  backPivot.add(leftPivot);

  // Left glue flap (tapered outer edge attached to left side of front wall)
  const glueW = Math.max(0.14, Math.min(W * 0.28, 0.24));
  const gluePivot = new THREE.Group();
  gluePivot.position.set(-L / 2, 0, W / 2);
  const makeGlueTab = (mat: THREE.Material) => {
    const s = new THREE.Shape();
    const gh = H - T * 0.6;
    const ch = Math.min(glueW * 0.55, gh * 0.14);
    s.moveTo(0, -gh / 2);
    s.lineTo(-glueW, -gh / 2 + ch);
    s.lineTo(-glueW, gh / 2 - ch);
    s.lineTo(0, gh / 2);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.85, bevelEnabled: false });
    g.translate(0, 0, -T * 0.425);
    disposables.geometries.push(g);
    const m = new THREE.Mesh(g, [mat, edgeMat]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const glueMats = matFor('glue', Math.max(15, state.dimensions.width * 0.24), state.dimensions.height);
  gluePivot.add(makeGlueTab(glueMats.outside));
  bodyCenter.add(gluePivot);

  // Crease lines along the vertical wall joints (glue|front, front|right, right|back, back|left)
  addCreaseLine(bodyCenter, H, -L / 2, 0, W / 2, false);
  addCreaseLine(bodyCenter, H, L / 2, 0, W / 2, false);
  addCreaseLine(rightPivot, H, W, 0, 0, false);
  addCreaseLine(backPivot, H, L, 0, 0, false);

  // Helper: Pack Arrow notched shoulder dust flap (top dir = +1, bottom dir = -1)
  const makeCartonDustFlap = (
    w: number,
    h: number,
    dir: 1 | -1,
    mat: THREE.Material,
    diamondBottom = false
  ) => {
    const s = new THREE.Shape();
    const fw = Math.max(0.14, w - T * 0.8);
    const hw = fw / 2;
    if (diamondBottom) {
      // Auto-lock side diamond dust flap
      const foot = hw * 0.36;
      const sideH = h * 0.56;
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, dir * sideH);
      s.lineTo(foot, dir * h);
      s.lineTo(-foot, dir * h);
      s.lineTo(-hw, dir * sideH);
      s.closePath();
    } else {
      // Stepped shoulder + angled taper + rounded outer corners matching Pack Arrow cartons
      const neck = h * 0.14;
      const stepIn = hw * 0.1;
      const topHalf = hw * 0.72;
      const r = Math.min(0.11, topHalf * 0.36, h * 0.28);
      s.moveTo(-hw, 0);
      s.lineTo(hw, 0);
      s.lineTo(hw, dir * neck);
      s.lineTo(hw - stepIn, dir * (neck + 0.025));
      s.lineTo(topHalf, dir * (h - r));
      s.quadraticCurveTo(topHalf - r * 0.18, dir * h, topHalf - r, dir * h);
      s.lineTo(-topHalf + r, dir * h);
      s.quadraticCurveTo(-topHalf + r * 0.18, dir * h, -topHalf, dir * (h - r));
      s.lineTo(-hw + stepIn, dir * (neck + 0.025));
      s.lineTo(-hw, dir * neck);
      s.closePath();
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, -T * 0.45);
    disposables.geometries.push(g);
    const m = new THREE.Mesh(g, [mat, edgeMat]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Helper: Rounded tuck lip (dir = +1 upward, -1 downward)
  const makeTuckLip = (w: number, h: number, dir: 1 | -1, mat: THREE.Material) => {
    const s = new THREE.Shape();
    const tw = Math.max(0.2, w - T * 1.4);
    const hw = tw / 2;
    const r = Math.min(0.15, hw * 0.24, h * 0.58);
    s.moveTo(-hw, 0);
    s.lineTo(hw, 0);
    s.lineTo(hw, dir * (h - r));
    s.quadraticCurveTo(hw, dir * h, hw - r, dir * h);
    s.lineTo(-hw + r, dir * h);
    s.quadraticCurveTo(-hw, dir * h, -hw, dir * (h - r));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false, curveSegments: 16 });
    g.translate(0, 0, -T * 0.45);
    disposables.geometries.push(g);
    const m = new THREE.Mesh(g, [mat, edgeMat]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Helper: Iconic Auto-Lock Bottom asymmetric crash-lock flap (projects downward in -Y)
  const makeAutoLockBottomFlap = (w: number, h: number, mat: THREE.Material) => {
    const s = new THREE.Shape();
    const hw = w / 2 - T * 0.3;
    const footR = Math.min(0.08, w * 0.06);
    const notchTopY = -h * 0.52;
    const footLeftY = -h * 0.72;
    s.moveTo(-hw, 0);
    s.lineTo(hw, 0);
    s.lineTo(hw, -(h - footR));
    s.quadraticCurveTo(hw, -h, hw - footR * 0.9, -h);
    s.lineTo(hw * 0.62, -h * 0.94);
    s.lineTo(hw * 0.24, notchTopY);
    s.lineTo(-hw * 0.16, notchTopY);
    s.lineTo(-hw * 0.44, footLeftY);
    s.lineTo(-hw, footLeftY + h * 0.06);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: T * 0.9, bevelEnabled: false, curveSegments: 12 });
    g.translate(0, 0, -T * 0.45);
    disposables.geometries.push(g);
    const m = new THREE.Mesh(g, [mat, edgeMat]);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  // Pivots for top & bottom flaps across all 4 walls
  const topFrontPivot = new THREE.Group();
  const topBackPivot = new THREE.Group();
  const topLeftPivot = new THREE.Group();
  const topRightPivot = new THREE.Group();
  const topTuckPivot = new THREE.Group();

  const botFrontPivot = new THREE.Group();
  const botBackPivot = new THREE.Group();
  const botLeftPivot = new THREE.Group();
  const botRightPivot = new THREE.Group();
  const botTuckPivot = new THREE.Group();

  const lidMats = matFor('lid', state.dimensions.length, state.dimensions.width);
  const botMats = matFor('bottom', state.dimensions.length, state.dimensions.width);
  const leftMats = matFor('left', state.dimensions.width, state.dimensions.height);
  const rightMats = matFor('right', state.dimensions.width, state.dimensions.height);
  const frontMats = matFor('front', state.dimensions.length, state.dimensions.height);
  const backMats = matFor('back', state.dimensions.length, state.dimensions.height);

  if (isRsc) {
    // Shipping RSC (all 4 top + all 4 bottom equal flaps)
    const fH = W * 0.5;
    topFrontPivot.position.set(0, H / 2, W / 2);
    const tf = createSlab(L - 0.03, fH, T, matFor('top-front', state.dimensions.length, state.dimensions.width / 2), 'top-front', disposables, interactiveMeshes);
    tf.rotation.x = -Math.PI / 2; tf.position.set(0, fH / 2, 0); topFrontPivot.add(tf); bodyCenter.add(topFrontPivot);
    topBackPivot.position.set(L / 2, H / 2, 0);
    const tb = createSlab(L - 0.03, fH, T, matFor('top-back', state.dimensions.length, state.dimensions.width / 2), 'top-back', disposables, interactiveMeshes, Math.PI, 0);
    tb.rotation.x = -Math.PI / 2; tb.position.set(0, fH / 2, 0); topBackPivot.add(tb); backPivot.add(topBackPivot);
    topLeftPivot.position.set(W / 2, H / 2, 0);
    const tl = createSlab(W - 0.03, fH, T, matFor('top-left', state.dimensions.width, state.dimensions.width / 2), 'top-left', disposables, interactiveMeshes);
    tl.rotation.x = -Math.PI / 2; tl.position.set(0, fH / 2, 0); topLeftPivot.add(tl); leftPivot.add(topLeftPivot);
    topRightPivot.position.set(W / 2, H / 2, 0);
    const tr = createSlab(W - 0.03, fH, T, matFor('top-right', state.dimensions.width, state.dimensions.width / 2), 'top-right', disposables, interactiveMeshes);
    tr.rotation.x = -Math.PI / 2; tr.position.set(0, fH / 2, 0); topRightPivot.add(tr); rightPivot.add(topRightPivot);

    botFrontPivot.position.set(0, -H / 2, W / 2);
    const bf = createSlab(L - 0.03, fH, T, botMats, 'bottom', disposables, interactiveMeshes);
    bf.rotation.x = -Math.PI / 2; bf.position.set(0, -fH / 2, 0); botFrontPivot.add(bf); bodyCenter.add(botFrontPivot);
    botBackPivot.position.set(L / 2, -H / 2, 0);
    const bb = createSlab(L - 0.03, fH, T, botMats, 'bottom', disposables, interactiveMeshes, Math.PI, 0);
    bb.rotation.x = -Math.PI / 2; bb.position.set(0, -fH / 2, 0); botBackPivot.add(bb); backPivot.add(botBackPivot);
    botLeftPivot.position.set(W / 2, -H / 2, 0);
    const bl = createSlab(W - 0.03, fH, T, leftMats, 'left', disposables, interactiveMeshes);
    bl.rotation.x = -Math.PI / 2; bl.position.set(0, -fH / 2, 0); botLeftPivot.add(bl); leftPivot.add(botLeftPivot);
    botRightPivot.position.set(W / 2, -H / 2, 0);
    const br = createSlab(W - 0.03, fH, T, rightMats, 'right', disposables, interactiveMeshes);
    br.rotation.x = -Math.PI / 2; br.position.set(0, -fH / 2, 0); botRightPivot.add(br); rightPivot.add(botRightPivot);

    addCreaseLine(bodyCenter, L, 0, H / 2, W / 2, true);
    addCreaseLine(bodyCenter, L, 0, -H / 2, W / 2, true);
    addCreaseLine(rightPivot, W, W / 2, H / 2, 0, true);
    addCreaseLine(rightPivot, W, W / 2, -H / 2, 0, true);
    addCreaseLine(backPivot, L, L / 2, H / 2, 0, true);
    addCreaseLine(backPivot, L, L / 2, -H / 2, 0, true);
    addCreaseLine(leftPivot, W, W / 2, H / 2, 0, true);
    addCreaseLine(leftPivot, W, W / 2, -H / 2, 0, true);
  } else {
    // Pack Arrow Tuck-End / Straight Tuck / Reverse Tuck / Auto-Lock Bottom Cartons
    const dustH = Math.max(0.18, W * 0.62);
    const tuckH = Math.max(0.2, Math.min(W * 0.42, H * 0.22));
    const lockH = Math.max(0.28, W * 0.72);

    // Top Lid + Tuck Lip on FRONT panel (matches 2D dieline & all 3 Pack Arrow flat sheets!)
    topFrontPivot.position.set(0, H / 2, W / 2);
    const topLidSlab = createSlab(L, W, T, lidMats, 'lid', disposables, interactiveMeshes, 0, Math.PI);
    topLidSlab.rotation.x = -Math.PI / 2;
    topLidSlab.position.set(0, W / 2, 0);
    topFrontPivot.add(topLidSlab);

    topTuckPivot.position.set(0, W, 0);
    topTuckPivot.add(makeTuckLip(L, tuckH, 1, lidMats.outside));
    topFrontPivot.add(topTuckPivot);
    bodyCenter.add(topFrontPivot);

    addCreaseLine(bodyCenter, L, 0, H / 2, W / 2, true);
    addCreaseLine(topFrontPivot, L, 0, W, 0, true);

    // Top Dust Flaps on RIGHT & LEFT side walls
    topRightPivot.position.set(W / 2, H / 2, 0);
    topRightPivot.add(makeCartonDustFlap(W, dustH, 1, rightMats.outside));
    rightPivot.add(topRightPivot);

    topLeftPivot.position.set(W / 2, H / 2, 0);
    topLeftPivot.add(makeCartonDustFlap(W, dustH, 1, leftMats.outside));
    leftPivot.add(topLeftPivot);

    addCreaseLine(rightPivot, W, W / 2, H / 2, 0, true);
    addCreaseLine(leftPivot, W, W / 2, H / 2, 0, true);

    // Bottom Closure: Auto-Lock Crash Flaps OR Straight Tuck (front) OR Reverse Tuck (back)
    if (isAutoLock) {
      botFrontPivot.position.set(0, -H / 2, W / 2);
      botFrontPivot.add(makeAutoLockBottomFlap(L, lockH, frontMats.outside));
      bodyCenter.add(botFrontPivot);

      botBackPivot.position.set(L / 2, -H / 2, 0);
      botBackPivot.add(makeAutoLockBottomFlap(L, lockH, backMats.outside));
      backPivot.add(botBackPivot);

      botRightPivot.position.set(W / 2, -H / 2, 0);
      botRightPivot.add(makeCartonDustFlap(W, dustH * 0.96, -1, rightMats.outside, true));
      rightPivot.add(botRightPivot);

      botLeftPivot.position.set(W / 2, -H / 2, 0);
      botLeftPivot.add(makeCartonDustFlap(W, dustH * 0.96, -1, leftMats.outside, true));
      leftPivot.add(botLeftPivot);

      addCreaseLine(bodyCenter, L, 0, -H / 2, W / 2, true);
      addCreaseLine(backPivot, L, L / 2, -H / 2, 0, true);
      addCreaseLine(rightPivot, W, W / 2, -H / 2, 0, true);
      addCreaseLine(leftPivot, W, W / 2, -H / 2, 0, true);

      // Iconic diagonal glue crease lines inside both Auto-Lock crash-bottom flaps
      const addDiagCrease = (parent: THREE.Object3D) => {
        const len = Math.hypot(L * 0.56, lockH * 0.72);
        const dg = new THREE.PlaneGeometry(len, 0.0085);
        disposables.geometries.push(dg);
        const ang = Math.atan2(lockH * 0.72, L * 0.56);
        [1, -1].forEach((zs) => {
          const dm = new THREE.Mesh(dg, creaseMat);
          dm.position.set(L * 0.22, -lockH * 0.36, zs * (T * 0.56 + 0.003));
          dm.rotation.z = ang;
          if (zs < 0) dm.rotation.y = Math.PI;
          dm.renderOrder = 2;
          parent.add(dm);
          creaseMeshes.push(dm);
        });
      };
      addDiagCrease(botFrontPivot);
      addDiagCrease(botBackPivot);
    } else {
      // Bottom Dust Flaps on RIGHT & LEFT
      botRightPivot.position.set(W / 2, -H / 2, 0);
      botRightPivot.add(makeCartonDustFlap(W, dustH, -1, rightMats.outside));
      rightPivot.add(botRightPivot);

      botLeftPivot.position.set(W / 2, -H / 2, 0);
      botLeftPivot.add(makeCartonDustFlap(W, dustH, -1, leftMats.outside));
      leftPivot.add(botLeftPivot);

      addCreaseLine(rightPivot, W, W / 2, -H / 2, 0, true);
      addCreaseLine(leftPivot, W, W / 2, -H / 2, 0, true);

      // Bottom Lid + Tuck Lip: on FRONT (Straight Tuck End) or BACK (Reverse Tuck End)
      const botLidSlab = createSlab(L, W, T, botMats, 'bottom', disposables, interactiveMeshes);
      botLidSlab.rotation.x = -Math.PI / 2;
      botLidSlab.position.set(0, -W / 2, 0);
      botTuckPivot.position.set(0, -W, 0);
      botTuckPivot.add(makeTuckLip(L, tuckH, -1, botMats.outside));

      if (isSte) {
        botFrontPivot.position.set(0, -H / 2, W / 2);
        botFrontPivot.add(botLidSlab);
        botFrontPivot.add(botTuckPivot);
        bodyCenter.add(botFrontPivot);
        addCreaseLine(bodyCenter, L, 0, -H / 2, W / 2, true);
        addCreaseLine(botFrontPivot, L, 0, -W, 0, true);
      } else {
        botBackPivot.position.set(L / 2, -H / 2, 0);
        botBackPivot.add(botLidSlab);
        botBackPivot.add(botTuckPivot);
        backPivot.add(botBackPivot);
        addCreaseLine(backPivot, L, L / 2, -H / 2, 0, true);
        addCreaseLine(botBackPivot, L, 0, -W, 0, true);
      }
    }
  }

  const applyFold = (f: number) => {
    const pTube = phase(f, 0.0, 0.36);
    const wallAng = THREE.MathUtils.lerp(0, Math.PI / 2, pTube);
    rightPivot.rotation.y = wallAng;
    backPivot.rotation.y = wallAng;
    leftPivot.rotation.y = wallAng;
    gluePivot.rotation.y = -wallAng * 0.99;

    // Show crisp crease lines prominently in flat sheet mode, gently soften as box closes
    creaseMat.opacity = THREE.MathUtils.lerp(0.75, 0.08, phase(f, 0.45, 0.95));
    creaseMeshes.forEach((m) => {
      m.visible = f < 0.98;
    });

    if (isRsc) {
      const pBot = phase(f, 0.25, 0.56);
      const pLid = phase(f, 0.48, 0.96);
      botLeftPivot.rotation.x = pBot * (Math.PI / 2 - 0.02);
      botRightPivot.rotation.x = pBot * (Math.PI / 2 - 0.02);
      botBackPivot.rotation.x = pBot * (Math.PI / 2);
      botFrontPivot.rotation.x = pBot * (Math.PI / 2);
      topLeftPivot.rotation.x = -pLid * (Math.PI / 2 - 0.02);
      topRightPivot.rotation.x = -pLid * (Math.PI / 2 - 0.02);
      topBackPivot.rotation.x = -pLid * (Math.PI / 2);
      topFrontPivot.rotation.x = -pLid * (Math.PI / 2);
      root.rotation.y = 0;
    } else {
      // Smoothly turn the carton as it forms so:
      //  - at f = 0 (Flat): reads glue | front (top lid) | right | back | left matching Pack Arrow flat sheets!
      //  - at f = 0.68 (Showcase): lid rises tall at the back opening facing straight toward the viewer!
      root.rotation.y = THREE.MathUtils.lerp(0, Math.PI, phase(f, 0.12, 0.48));

      const pBotDust = phase(f, 0.22, 0.52);
      const pBotLid = phase(f, 0.30, 0.58);
      const pBotTuck = phase(f, 0.38, 0.64);
      botLeftPivot.rotation.x = pBotDust * (Math.PI / 2 - 0.02);
      botRightPivot.rotation.x = pBotDust * (Math.PI / 2 - 0.02);
      botFrontPivot.rotation.x = pBotLid * (Math.PI / 2);
      botBackPivot.rotation.x = pBotLid * (Math.PI / 2);
      botTuckPivot.rotation.x = pBotTuck * (Math.PI / 2 - 0.02);

      // Top lid open showcase pose at f = 0.68 matching Pack Arrow Image 1!
      const pDust = phase(f, 0.56, 0.94);
      const pLid = phase(f, 0.68, 1.0);
      const pTuck = phase(f, 0.60, 0.96);
      topLeftPivot.rotation.x = -pDust * (Math.PI / 2 - 0.02);
      topRightPivot.rotation.x = -pDust * (Math.PI / 2 - 0.02);
      topFrontPivot.rotation.x = -pLid * (Math.PI / 2);
      topTuckPivot.rotation.x = -pTuck * (Math.PI / 2 - 0.02);
    }

    // Dynamic grounding so unfolded bottom flaps NEVER clip below the studio floor!
    root.position.y = 0;
    root.updateMatrixWorld(true);
    _groundBox.setFromObject(root);
    if (!_groundBox.isEmpty() && Number.isFinite(_groundBox.min.y)) {
      root.position.y -= _groundBox.min.y;
    }
  };
  return { root, applyFold, disposables, interactiveMeshes };
}
