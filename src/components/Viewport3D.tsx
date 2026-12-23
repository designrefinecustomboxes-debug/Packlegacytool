import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildFoldableBox, type FoldRig } from '../engine/threeBoxBuilder';
import type {
  BackdropTheme,
  BoxDesignState,
  CameraPreset,
  DielineLayout,
  FaceSide,
} from '../types/studio';

export interface Viewport3DHandle {
  captureSnapshot: () => string | null;
  resetCamera: () => void;
}

interface Viewport3DProps {
  design: BoxDesignState;
  layout: DielineLayout;
  foldProgress: number; // 0 (flat) .. 1 (closed)
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  autoRotate: boolean;
  backdrop: BackdropTheme;
  showDimensions: boolean;
  selectedPanelId: string | null;
  onSelectPanel: (panelId: string, face?: FaceSide) => void;
}

const BACKDROP_COLORS: Record<
  BackdropTheme,
  { bg: number; fog: number; gridMain: number; gridSub: number; shadowOpacity: number }
> = {
  studio: { bg: 0xd8dada, fog: 0xd8dada, gridMain: 0xc2c5c5, gridSub: 0xd0d2d2, shadowOpacity: 0.24 },
  warm: { bg: 0xefe9df, fog: 0xefe9df, gridMain: 0xd6cab8, gridSub: 0xe2d8c9, shadowOpacity: 0.21 },
  paper: { bg: 0xf7f8f8, fog: 0xf7f8f8, gridMain: 0xe2e8f0, gridSub: 0xedf0f2, shadowOpacity: 0.14 },
  slate: { bg: 0x1e293b, fog: 0x1e293b, gridMain: 0x475569, gridSub: 0x334155, shadowOpacity: 0.38 },
};

const CAMERA_DIRS: Record<CameraPreset, THREE.Vector3> = {
  hero: new THREE.Vector3(1.15, 0.82, 1.42).normalize(),
  front: new THREE.Vector3(0, 0.14, 1).normalize(),
  back: new THREE.Vector3(0, 0.14, -1).normalize(),
  left: new THREE.Vector3(-1, 0.14, 0).normalize(),
  right: new THREE.Vector3(1, 0.14, 0).normalize(),
  top: new THREE.Vector3(0, 1, 0.05).normalize(),
  bottom: new THREE.Vector3(0, -1, 0.08).normalize(),
};

// Fixed zoomed-out studio framing so every box style opens at the exact same position & zoom
const FIXED_CAM_TARGET = new THREE.Vector3(0, 0.78, 0);
const FIXED_CAM_DIST = 6.9;

// Pre-allocated scratch helpers (zero GC inside frame loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _box3 = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _pointer = new THREE.Vector2();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D(
    {
      design,
      layout,
      foldProgress,
      cameraPreset,
      cameraTrigger,
      autoRotate,
      backdrop,
      showDimensions,
      onSelectPanel,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      grid: THREE.GridHelper | null;
      shadowPlane: THREE.Mesh;
      castShadowPlane: THREE.Mesh;
      rig: FoldRig | null;
      isSoftwareGl: boolean;
      currentFold: number;
      targetFold: number;
      camGoalActive: boolean;
      autoRotate: boolean;
      requestRender: () => void;
      fitCamera: (preset: CameraPreset, instant?: boolean) => void;
      disposeRig: () => void;
    } | null>(null);

    const onSelectPanelRef = useRef(onSelectPanel);
    onSelectPanelRef.current = onSelectPanel;

    const designRef = useRef(design);
    designRef.current = design;
    const layoutRef = useRef(layout);
    layoutRef.current = layout;
    const foldProgressRef = useRef(foldProgress);
    foldProgressRef.current = foldProgress;
    const lastStyleIdRef = useRef(design.styleId);

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const eng = engineRef.current;
        if (!eng) return null;
        eng.renderer.render(eng.scene, eng.camera);
        return eng.renderer.domElement.toDataURL('image/png');
      },
      resetCamera: () => {
        engineRef.current?.fitCamera('hero', false);
      },
    }));

    // Mount WebGL scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.96;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(Math.max(100, container.clientWidth), Math.max(100, container.clientHeight));
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const theme = BACKDROP_COLORS.studio;
      scene.background = new THREE.Color(theme.bg);
      scene.fog = new THREE.Fog(theme.fog, 16, 40);

      // Procedural Studio Environment reflections (crucial for Gold/Silver foil & Spot UV!)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(
        34,
        Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
        0.1,
        80
      );
      camera.position.copy(FIXED_CAM_TARGET).addScaledVector(CAMERA_DIRS.hero, FIXED_CAM_DIST);

      // Sculpted Pack Arrow studio lighting: bright front-left key, cool soft shadow side, diagonal back-right floor shadow
      const hemi = new THREE.HemisphereLight(0xffffff, 0xc4c9ce, 0.54);
      hemi.position.set(0, 12, 0);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.42);
      keyLight.position.set(-4.2, 6.8, 5.0);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 28;
      const d = 6.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0003;
      keyLight.shadow.normalBias = 0.015;
      keyLight.shadow.radius = 3.2;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd9e4f0, 0.34);
      fillLight.position.set(6.5, 3.2, -1.5);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xffffff, 0.28);
      rimLight.position.set(-1.5, 5.5, -7.0);
      scene.add(rimLight);

      // Real directional shadow receiver plane for crisp exact silhouette shadows on the studio floor
      const castShadowGeo = new THREE.PlaneGeometry(36, 36);
      const castShadowMat = new THREE.ShadowMaterial({
        opacity: theme.shadowOpacity,
        transparent: true,
        depthWrite: false,
      });
      const castShadowPlane = new THREE.Mesh(castShadowGeo, castShadowMat);
      castShadowPlane.rotation.x = -Math.PI / 2;
      castShadowPlane.position.y = -0.002;
      castShadowPlane.receiveShadow = true;
      scene.add(castShadowPlane);

      // Subtle soft ambient contact shadow directly beneath the box (stronger only when WebGL shadows are disabled)
      const shadowTex = makeContactShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(7.0, 7.0);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: isSoftwareGl ? theme.shadowOpacity : theme.shadowOpacity * 0.38,
        depthWrite: false,
      });
      const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.006;
      scene.add(shadowPlane);

      // Ground drafting grid (kept hidden for clean seamless Pack Arrow studio backdrop)
      const grid = new THREE.GridHelper(16, 32, theme.gridMain, theme.gridSub);
      grid.position.y = -0.012;
      grid.visible = false;
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.25;
      });
      scene.add(grid);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.minDistance = 1.6;
      controls.maxDistance = 30;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.autoRotate = false;
      controls.autoRotateSpeed = 1.4;

      // On-demand render scheduler with SwiftShader fenceSync pacing
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();
      let disposed = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || !gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          const eng = engineRef.current;
          let keepGoing = false;

          if (eng) {
            // Smooth exponential damping on fold animation
            const foldDiff = Math.abs(eng.currentFold - eng.targetFold);
            if (foldDiff > 0.002) {
              eng.currentFold = THREE.MathUtils.damp(eng.currentFold, eng.targetFold, 8.5, dt);
              eng.rig?.applyFold(eng.currentFold);
              keepGoing = true;
            } else if (foldDiff > 0 && eng.rig) {
              eng.currentFold = eng.targetFold;
              eng.rig.applyFold(eng.currentFold);
            }

            // Smooth camera preset transition
            if (eng.camGoalActive) {
              const alpha = 1 - Math.exp(-7.5 * dt);
              camera.position.lerp(_targetPos, alpha);
              controls.target.lerp(_targetLook, alpha);
              if (
                camera.position.distanceTo(_targetPos) < 0.025 &&
                controls.target.distanceTo(_targetLook) < 0.02
              ) {
                camera.position.copy(_targetPos);
                controls.target.copy(_targetLook);
                eng.camGoalActive = false;
              } else {
                keepGoing = true;
              }
            }

            if (eng.autoRotate && !isSoftwareGl) {
              controls.autoRotate = true;
              keepGoing = true;
            } else {
              controls.autoRotate = false;
            }
          }

          controls.update();
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || keepGoing) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      const fitCamera = (preset: CameraPreset, instant = false) => {
        const eng = engineRef.current;
        if (!eng || !eng.rig) return;
        eng.rig.root.updateMatrixWorld(true);
        _box3.setFromObject(eng.rig.root);
        if (_box3.isEmpty()) return;
        _box3.getSize(_size);
        _box3.getCenter(_center);

        // Center the full box in the exact middle of the viewport
        _targetLook.copy(_center);

        // Compute generous zoomed-out distance across BOTH vertical & horizontal FOV
        // so tall, wide, or diagonal open boxes always show completely even in narrow split view.
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const tanHalfV = Math.tan(fovRad / 2);
        const aspect = Math.max(0.45, camera.aspect || 1);
        const tanHalfH = tanHalfV * aspect;

        // Effective bounding radius projected onto camera plane (generous padding factor 1.55)
        const radius = Math.sqrt(_size.x * _size.x + _size.y * _size.y + _size.z * _size.z) * 0.5;
        const distV = radius / Math.max(0.18, tanHalfV);
        const distH = radius / Math.max(0.18, tanHalfH);
        const fitDist = Math.max(distV, distH) * 1.18;
        // Floor at a comfortable zoomed-out studio distance so selecting smaller boxes never zooms in
        const dist = Math.max(FIXED_CAM_DIST, fitDist);

        const dir = CAMERA_DIRS[preset] || CAMERA_DIRS.hero;
        _targetPos.copy(_targetLook).addScaledVector(dir, dist);

        // Keep soft studio shadow sized proportionally to the current container footprint
        const footprint = Math.max(_size.x, _size.z, 1.0);
        eng.shadowPlane.scale.setScalar(Math.max(0.55, footprint * 0.42));
        eng.shadowPlane.position.set(_center.x, -0.005, _center.z);

        if (instant || isSoftwareGl) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          eng.camGoalActive = false;
          controls.update();
        } else {
          eng.camGoalActive = true;
        }
        requestRender();
      };

      const disposeRig = () => {
        const eng = engineRef.current;
        if (!eng || !eng.rig) return;
        scene.remove(eng.rig.root);
        eng.rig.disposables.geometries.forEach((g) => g.dispose());
        eng.rig.disposables.materials.forEach((m) => m.dispose());
        eng.rig.disposables.textures.forEach((t) => t.dispose());
        eng.rig = null;
      };

      controls.addEventListener('change', requestRender);
      controls.addEventListener('start', () => {
        if (engineRef.current) engineRef.current.camGoalActive = false;
      });

      // Click raycasting to select panels directly on 3D box
      const raycaster = new THREE.Raycaster();
      let pointerDownX = 0;
      let pointerDownY = 0;
      const onPointerDown = (ev: PointerEvent) => {
        pointerDownX = ev.clientX;
        pointerDownY = ev.clientY;
      };
      const onPointerUp = (ev: PointerEvent) => {
        const moved = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
        if (moved > 6) return;
        const eng = engineRef.current;
        if (!eng || !eng.rig) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointer, camera);
        const hits = raycaster.intersectObjects(eng.rig.interactiveMeshes, false);
        if (hits.length > 0) {
          const ud = hits[0].object.userData as { panelId?: string; face?: FaceSide };
          if (ud?.panelId) {
            onSelectPanelRef.current(ud.panelId, ud.face);
          }
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // WebGL context loss guard
      const onContextLost = (e: Event) => {
        e.preventDefault();
      };
      const onContextRestored = () => {
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

      // Resize observer
      const ro = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = Math.max(100, container.clientWidth);
        const h = Math.max(100, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      ro.observe(container);

      engineRef.current = {
        scene,
        camera,
        renderer,
        controls,
        grid,
        shadowPlane,
        castShadowPlane,
        rig: null,
        isSoftwareGl,
        currentFold: foldProgress,
        targetFold: foldProgress,
        camGoalActive: false,
        autoRotate,
        requestRender,
        fitCamera,
        disposeRig,
      };

      // Initial rig build
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const rig = buildFoldableBox(
        designRef.current,
        layoutRef.current,
        maxAniso,
        isSoftwareGl,
        requestRender
      );
      rig.applyFold(foldProgress);
      scene.add(rig.root);
      engineRef.current.rig = rig;

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      fitCamera('hero', true);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        disposeRig();
        controls.dispose();
        castShadowGeo.dispose();
        castShadowMat.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        shadowTex.dispose();
        envTex.dispose();
        renderer.dispose();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Rebuild 3D box textures & geometry whenever design state changes
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const styleChanged = lastStyleIdRef.current !== design.styleId;
      lastStyleIdRef.current = design.styleId;

      eng.disposeRig();
      const maxAniso = eng.renderer.capabilities.getMaxAnisotropy();
      const rig = buildFoldableBox(design, layout, maxAniso, eng.isSoftwareGl, eng.requestRender);

      // When switching box style, snap immediately to the new style's target fold
      // so the container never inherits a stale fold angle or mis-centered camera bounds.
      if (styleChanged) {
        eng.currentFold = foldProgressRef.current;
        eng.targetFold = foldProgressRef.current;
      }

      rig.applyFold(eng.currentFold);
      rig.root.updateMatrixWorld(true);
      _box3.setFromObject(rig.root);
      if (!_box3.isEmpty() && Number.isFinite(_box3.min.y) && Math.abs(_box3.min.y) > 0.001) {
        rig.root.position.y -= _box3.min.y;
      }

      eng.scene.add(rig.root);
      eng.rig = rig;

      if (styleChanged) {
        eng.fitCamera('hero', true);
      } else {
        eng.shadowPlane.scale.setScalar(
          Math.max(0.65, Math.max(design.dimensions.length, design.dimensions.width) / 220)
        );
        eng.requestRender();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [design, layout]);

    // Update target fold progress smoothly
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.targetFold = foldProgress;
      eng.requestRender();
    }, [foldProgress]);

    // Update camera preset
    useEffect(() => {
      if (cameraTrigger === 0) return;
      engineRef.current?.fitCamera(cameraPreset, false);
    }, [cameraPreset, cameraTrigger]);

    // Update autoRotate flag
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      eng.autoRotate = autoRotate;
      eng.requestRender();
    }, [autoRotate]);

    // Update studio backdrop theme
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      const t = BACKDROP_COLORS[backdrop];
      (eng.scene.background as THREE.Color).setHex(t.bg);
      if (eng.scene.fog instanceof THREE.Fog) {
        eng.scene.fog.color.setHex(t.fog);
      }
      (eng.castShadowPlane.material as THREE.ShadowMaterial).opacity = t.shadowOpacity;
      (eng.shadowPlane.material as THREE.MeshBasicMaterial).opacity = eng.isSoftwareGl
        ? t.shadowOpacity
        : t.shadowOpacity * 0.38;
      if (eng.grid) {
        eng.scene.remove(eng.grid);
        eng.grid.geometry.dispose();
        const ng = new THREE.GridHelper(16, 32, t.gridMain, t.gridSub);
        ng.position.y = -0.012;
        ng.visible = false;
        const gm = Array.isArray(ng.material) ? ng.material : [ng.material];
        gm.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.25;
        });
        eng.scene.add(ng);
        eng.grid = ng;
      }
      eng.requestRender();
    }, [backdrop]);

    const unitLabel = design.unit === 'mm' ? 'mm' : design.unit === 'cm' ? 'cm' : 'in';
    const dimFmt = (v: number) =>
      design.unit === 'cm' ? (v / 10).toFixed(1) : design.unit === 'in' ? (v / 25.4).toFixed(2) : Math.round(v);

    return (
      <div className="relative h-full w-full overflow-hidden">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        {showDimensions && (
          <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 font-mono text-[11px] font-medium text-slate-700 shadow-sm tabular-nums">
            <span>L {dimFmt(design.dimensions.length)}{unitLabel}</span>
            <span className="text-slate-300">×</span>
            <span>W {dimFmt(design.dimensions.width)}{unitLabel}</span>
            <span className="text-slate-300">×</span>
            <span>H {dimFmt(design.dimensions.height)}{unitLabel}</span>
          </div>
        )}
      </div>
    );
  }
);
