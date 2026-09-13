import * as THREE from 'three';

export interface Omega3DTelemetry {
  fps: number;
  deltaTimeMs: number;
  drumAngleRad: number;
  drumAngleDeg: number;
  rpm: number;
  isPaused: boolean;
  activeRenderer: string;
}

export interface Omega3DOptions {
  angularVelocity?: number; // radians per second
  rotationDirection?: 1 | -1; // 1 = clockwise, -1 = counter-clockwise
  stripeContrast?: number; // 0.2 to 2.0
  showThrusters?: boolean;
  showWeaponMounts?: boolean;
  showWindowGrids?: boolean;
  showSpineShaft?: boolean;
  showStarfield?: boolean;
  autoOrbit?: boolean;
  autoOrbitSpeed?: number;
  simulateHardwareError?: boolean;
  onError?: (err: Error) => void;
  onContextLost?: () => void;
  onTelemetry?: (telemetry: Omega3DTelemetry) => void;
}

export type CameraPreset = 'iso' | 'profile' | 'top' | 'front' | 'aft' | 'drum_closeup';

/**
 * Procedural 3D Babylon 5 Omega-Class Destroyer Renderer using Three.js.
 *
 * Architecture & Hierarchy:
 * - Root Scene & World: THREE.Scene, THREE.PerspectiveCamera, WebGLRenderer.
 * - Spaceship Group (Parent): Root container for all vessel parts.
 *   |- Static Hull Group (Child of Spaceship Group):
 *   |   |- Forward Section: Prow wedge, command superstructure, bridge tower, turrets.
 *   |   |- Central Structural Spine: Non-rotating coaxial transit shaft passing through drum center.
 *   |   |- Forward & Aft Bearing Collars: Heavy structural rings framing the midsection gap.
 *   |   |- Aft Section: Reactor engineering block, radiator fins, quad thruster bells + plasma plumes.
 *   |
 *   |- Rotating Drum Group (Child of Spaceship Group):
 *       |- Main Cylindrical Habitat Carousel: Mapped with procedural high-contrast canvas texture.
 *       |- Outer Truss Rings & Habitat Pods: Longitudinal ribs and counterweight rails rotating in unison.
 *
 * Transformation Mechanics:
 * - The animation loop updates ONLY the rotation angle of the midsection drum group along its
 *   longitudinal Z-axis.
 * - The parent spaceship group and static hull group undergo zero rotational drift.
 */
export class OmegaDestroyer3D {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  // Hierarchical Scene Objects
  public spaceshipGroup: THREE.Group;
  public staticHullGroup: THREE.Group;
  public drumGroup: THREE.Group;
  private drumMesh: THREE.Mesh | null = null;
  private drumTexture: THREE.CanvasTexture | null = null;
  private thrusterPlumes: THREE.Mesh[] = [];
  private starfield: THREE.Points | null = null;

  // Configuration & Kinematics
  public options: Required<Omega3DOptions>;
  public drumAngle: number = 0;
  public isRunning: boolean = false;
  private isPaused: boolean = false;
  private animFrameId: number | null = null;
  private lastTime: number = 0;

  // Camera Orbit Controller State
  public cameraDistance: number = 75;
  public cameraTheta: number = 0.65; // azimuthal angle (rad)
  public cameraPhi: number = 1.25; // polar angle (rad, clamped)
  public target: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private isDragging: boolean = false;
  private isRightDragging: boolean = false;
  private previousMouseX: number = 0;
  private previousMouseY: number = 0;
  private targetCameraTheta: number = 0.65;
  private targetCameraPhi: number = 1.25;
  private targetCameraDistance: number = 75;

  // Telemetry Metrics
  public currentFps: number = 60;
  public currentDeltaMs: number = 16.6;
  private lastTelemetryTime: number = 0;

  // Bound event listeners for cleanup
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;
  private onContextLostBound: (e: Event) => void;

  constructor(container: HTMLElement, options: Omega3DOptions = {}) {
    this.container = container;
    this.options = {
      angularVelocity: options.angularVelocity ?? 0.8,
      rotationDirection: options.rotationDirection ?? 1,
      stripeContrast: options.stripeContrast ?? 1.0,
      showThrusters: options.showThrusters ?? true,
      showWeaponMounts: options.showWeaponMounts ?? true,
      showWindowGrids: options.showWindowGrids ?? true,
      showSpineShaft: options.showSpineShaft ?? true,
      showStarfield: options.showStarfield ?? true,
      autoOrbit: options.autoOrbit ?? false,
      autoOrbitSpeed: options.autoOrbitSpeed ?? 0.15,
      simulateHardwareError: options.simulateHardwareError ?? false,
      onError: options.onError,
      onContextLost: options.onContextLost,
      onTelemetry: options.onTelemetry,
    };

    // Canvas & WebGL Renderer setup
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'w-full h-full block select-none';
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.container.appendChild(this.canvas);

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 200);

    // If hardware error simulation is requested, trigger failure immediately
    if (this.options.simulateHardwareError) {
      if (this.canvas.parentElement) {
        this.canvas.parentElement.removeChild(this.canvas);
      }
      const err = new Error('Hardware Flag Error: WebGL creation blocked by simulation');
      if (this.options.onError) {
        this.options.onError(err);
      }
      throw err;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setSize(width, height, false);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
    } catch (err: any) {
      if (this.canvas.parentElement) {
        this.canvas.parentElement.removeChild(this.canvas);
      }
      if (this.options.onError) {
        this.options.onError(err instanceof Error ? err : new Error(String(err)));
      }
      throw err;
    }

    // Listen for WebGL Context Loss event
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      console.warn('OmegaDestroyer3D: WebGL context lost!');
      if (this.options.onContextLost) {
        this.options.onContextLost();
      }
    };
    this.canvas.addEventListener('webglcontextlost', this.onContextLostBound, false);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070d);
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 2000);
    this.updateCameraPosition();

    // Setup Lighting
    this.setupLighting();

    // Setup Starfield
    if (this.options.showStarfield) {
      this.setupStarfield();
    }

    // Build Ship Geometric Hierarchy
    this.spaceshipGroup = new THREE.Group();
    this.spaceshipGroup.name = 'OmegaClassDestroyer_Root';
    this.scene.add(this.spaceshipGroup);

    this.staticHullGroup = new THREE.Group();
    this.staticHullGroup.name = 'StaticHull_Group';
    this.spaceshipGroup.add(this.staticHullGroup);

    this.drumGroup = new THREE.Group();
    this.drumGroup.name = 'RotatingDrum_Group';
    this.spaceshipGroup.add(this.drumGroup);

    // Build Sub-components
    this.buildStaticHull();
    this.buildRotatingDrum();

    // Setup Orbit Controller interaction listeners
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    this.attachEventListeners();
  }

  // --------------------------------------------------------------------------
  // Lighting Configuration
  // --------------------------------------------------------------------------
  private setupLighting(): void {
    // Ambient fill for deep space visibility
    const ambientLight = new THREE.AmbientLight(0x182436, 1.2);
    this.scene.add(ambientLight);

    // Primary key sun light (high-contrast directional illumination)
    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.8);
    sunLight.position.set(40, 50, 30);
    this.scene.add(sunLight);

    // Secondary fill light from opposite quadrant
    const fillLight = new THREE.DirectionalLight(0x3a5f8a, 1.4);
    fillLight.position.set(-30, -20, -30);
    this.scene.add(fillLight);

    // Subtle blue rim light from below
    const rimLight = new THREE.DirectionalLight(0x00f0ff, 0.9);
    rimLight.position.set(0, -40, 20);
    this.scene.add(rimLight);
  }

  // --------------------------------------------------------------------------
  // Starfield Generator
  // --------------------------------------------------------------------------
  private setupStarfield(): void {
    const starCount = 800;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const idx = i * 3;
      const radius = 400 + Math.random() * 500;
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const sinPhi = Math.sin(phi);

      positions[idx] = radius * sinPhi * Math.cos(theta);
      positions[idx + 1] = radius * sinPhi * Math.sin(theta);
      positions[idx + 2] = radius * Math.cos(phi);

      // Star hues: subtle cyan, blue, warm white
      const cType = Math.random();
      if (cType > 0.8) {
        colors[idx] = 0.4;
        colors[idx + 1] = 0.8;
        colors[idx + 2] = 1.0;
      } else if (cType > 0.6) {
        colors[idx] = 1.0;
        colors[idx + 1] = 0.9;
        colors[idx + 2] = 0.7;
      } else {
        colors[idx] = 0.8;
        colors[idx + 1] = 0.9;
        colors[idx + 2] = 1.0;
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 2.2,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
    });

    this.starfield = new THREE.Points(geometry, material);
    this.scene.add(this.starfield);
  }

  // --------------------------------------------------------------------------
  // Static Hull Construction (Forward + Aft + Structural Spine)
  // --------------------------------------------------------------------------
  private buildStaticHull(): void {
    // Materials for static warship plating
    const hullMaterial = new THREE.MeshStandardMaterial({
      color: 0x242d38,
      roughness: 0.55,
      metalness: 0.65,
    });

    const darkTrimMaterial = new THREE.MeshStandardMaterial({
      color: 0x141a24,
      roughness: 0.7,
      metalness: 0.5,
    });

    const armorPlatingMaterial = new THREE.MeshStandardMaterial({
      color: 0x364353,
      roughness: 0.45,
      metalness: 0.7,
    });

    const bridgeGlowMaterial = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
    });

    const thrusterBellMaterial = new THREE.MeshStandardMaterial({
      color: 0x1c222a,
      roughness: 0.4,
      metalness: 0.85,
    });

    // ------------------------------------------------------------------------
    // 1. FORWARD SUPERSTRUCTURE & PROW (Z = +14 to +45)
    // ------------------------------------------------------------------------
    // Forward Prow Nose: Tapered wedge extending forward along +Z
    const noseGeo = new THREE.CylinderGeometry(0.8, 3.8, 14, 4);
    noseGeo.rotateY(Math.PI / 4); // Diamond cross section
    noseGeo.rotateX(Math.PI / 2); // Point forward along +Z
    const noseMesh = new THREE.Mesh(noseGeo, hullMaterial);
    noseMesh.position.set(0, 0, 36);
    this.staticHullGroup.add(noseMesh);

    // Forward Command Hull Box (connects nose to bridge section)
    const fwdHullGeo = new THREE.BoxGeometry(6.6, 5.2, 16);
    const fwdHullMesh = new THREE.Mesh(fwdHullGeo, hullMaterial);
    fwdHullMesh.position.set(0, 0, 23);
    this.staticHullGroup.add(fwdHullMesh);

    // Upper Command Deck & Bridge Tower
    const bridgeTowerGeo = new THREE.BoxGeometry(4.2, 2.6, 9);
    const bridgeTowerMesh = new THREE.Mesh(bridgeTowerGeo, armorPlatingMaterial);
    bridgeTowerMesh.position.set(0, 3.6, 23);
    this.staticHullGroup.add(bridgeTowerMesh);

    // Bridge Observation Visor (glowing cyan slit)
    const visorGeo = new THREE.BoxGeometry(3.6, 0.45, 0.2);
    const visorMesh = new THREE.Mesh(visorGeo, bridgeGlowMaterial);
    visorMesh.position.set(0, 4.4, 27.5);
    this.staticHullGroup.add(visorMesh);

    // Sensor Comms Antenna Mast
    const antennaGeo = new THREE.CylinderGeometry(0.08, 0.15, 4.5, 6);
    const antennaMesh = new THREE.Mesh(antennaGeo, darkTrimMaterial);
    antennaMesh.position.set(0, 6.8, 22);
    this.staticHullGroup.add(antennaMesh);

    // Forward Dorsal Armor Slopes
    const dorsalPlateGeo = new THREE.BoxGeometry(5.0, 0.6, 12);
    const dorsalPlateMesh = new THREE.Mesh(dorsalPlateGeo, armorPlatingMaterial);
    dorsalPlateMesh.position.set(0, 2.8, 22);
    this.staticHullGroup.add(dorsalPlateMesh);

    // Forward Ventral Keel
    const keelGeo = new THREE.BoxGeometry(2.0, 1.8, 14);
    const keelMesh = new THREE.Mesh(keelGeo, darkTrimMaterial);
    keelMesh.position.set(0, -3.2, 23);
    this.staticHullGroup.add(keelMesh);

    // Heavy Pulse Cannon Turrets (Dorsal & Ventral)
    if (this.options.showWeaponMounts) {
      // Dorsal Turret Base
      const turretBaseGeo = new THREE.CylinderGeometry(1.2, 1.4, 0.8, 12);
      const turretBaseD = new THREE.Mesh(turretBaseGeo, darkTrimMaterial);
      turretBaseD.position.set(0, 5.0, 20);
      this.staticHullGroup.add(turretBaseD);

      // Dorsal Barrels
      const barrelGeo = new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8);
      barrelGeo.rotateX(Math.PI / 2);
      const barrelD1 = new THREE.Mesh(barrelGeo, armorPlatingMaterial);
      barrelD1.position.set(-0.45, 5.2, 21.8);
      const barrelD2 = new THREE.Mesh(barrelGeo, armorPlatingMaterial);
      barrelD2.position.set(0.45, 5.2, 21.8);
      this.staticHullGroup.add(barrelD1, barrelD2);

      // Ventral Turret Base
      const turretBaseV = new THREE.Mesh(turretBaseGeo, darkTrimMaterial);
      turretBaseV.position.set(0, -4.2, 21);
      this.staticHullGroup.add(turretBaseV);

      const barrelV1 = new THREE.Mesh(barrelGeo, armorPlatingMaterial);
      barrelV1.position.set(-0.45, -4.2, 22.8);
      const barrelV2 = new THREE.Mesh(barrelGeo, armorPlatingMaterial);
      barrelV2.position.set(0.45, -4.2, 22.8);
      this.staticHullGroup.add(barrelV1, barrelV2);
    }

    // Forward Gap Framing Collar (Bearing Bulkhead at Z = +14)
    const fwdCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const fwdCollarMesh = new THREE.Mesh(fwdCollarGeo, armorPlatingMaterial);
    fwdCollarMesh.position.set(0, 0, 14.2);
    this.staticHullGroup.add(fwdCollarMesh);

    // ------------------------------------------------------------------------
    // 2. CENTRAL STRUCTURAL SPINE (Z = -14 to +14)
    // ------------------------------------------------------------------------
    // Non-rotating coaxial structural shaft connecting forward and aft hulls
    if (this.options.showSpineShaft) {
      const spineGeo = new THREE.CylinderGeometry(1.8, 1.8, 30, 16);
      spineGeo.rotateX(Math.PI / 2); // Align along Z-axis
      const spineMesh = new THREE.Mesh(spineGeo, darkTrimMaterial);
      spineMesh.position.set(0, 0, 0);
      this.staticHullGroup.add(spineMesh);

      // Spine Conduit Trusses
      for (let i = 0; i < 4; i++) {
        const conduitGeo = new THREE.CylinderGeometry(0.25, 0.25, 29, 8);
        conduitGeo.rotateX(Math.PI / 2);
        const conduitMesh = new THREE.Mesh(conduitGeo, armorPlatingMaterial);
        const angle = (i * Math.PI) / 2;
        conduitMesh.position.set(Math.cos(angle) * 2.1, Math.sin(angle) * 2.1, 0);
        this.staticHullGroup.add(conduitMesh);
      }
    }

    // ------------------------------------------------------------------------
    // 3. AFT ENGINEERING SECTION & THRUSTER BLOCK (Z = -14 to -45)
    // ------------------------------------------------------------------------
    // Aft Gap Framing Collar (Bearing Bulkhead at Z = -14)
    const aftCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const aftCollarMesh = new THREE.Mesh(aftCollarGeo, armorPlatingMaterial);
    aftCollarMesh.position.set(0, 0, -14.2);
    this.staticHullGroup.add(aftCollarMesh);

    // Main Engineering Hull Block (Reactor Core & Machinery)
    const aftHullGeo = new THREE.BoxGeometry(8.2, 6.4, 20);
    const aftHullMesh = new THREE.Mesh(aftHullGeo, hullMaterial);
    aftHullMesh.position.set(0, 0, -24.5);
    this.staticHullGroup.add(aftHullMesh);

    // Dorsal Reactor Housing Ridge
    const ridgeGeo = new THREE.BoxGeometry(4.8, 2.2, 16);
    const ridgeMesh = new THREE.Mesh(ridgeGeo, armorPlatingMaterial);
    ridgeMesh.position.set(0, 4.0, -24);
    this.staticHullGroup.add(ridgeMesh);

    // Port & Starboard Radiator Cooling Fins
    const radiatorGeo = new THREE.BoxGeometry(15.0, 0.35, 14);
    const radiatorMesh = new THREE.Mesh(radiatorGeo, darkTrimMaterial);
    radiatorMesh.position.set(0, 0, -24);
    this.staticHullGroup.add(radiatorMesh);

    // Aft Engine Nozzle Bulkhead Mount
    const engineBulkheadGeo = new THREE.BoxGeometry(7.6, 5.8, 2.0);
    const engineBulkhead = new THREE.Mesh(engineBulkheadGeo, darkTrimMaterial);
    engineBulkhead.position.set(0, 0, -35.2);
    this.staticHullGroup.add(engineBulkhead);

    // Quad Main Fusion Thrusters
    const nozzleOffsets = [
      { x: -2.2, y: 1.6 },
      { x: 2.2, y: 1.6 },
      { x: -2.2, y: -1.6 },
      { x: 2.2, y: -1.6 },
    ];

    const bellGeo = new THREE.CylinderGeometry(1.2, 1.8, 3.8, 16, 1, true);
    bellGeo.rotateX(-Math.PI / 2); // Flare outward towards -Z

    const plumeGeo = new THREE.ConeGeometry(1.5, 9, 16);
    plumeGeo.rotateX(-Math.PI / 2); // Point backward towards -Z

    const plumeMaterial = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
    });

    this.thrusterPlumes = [];

    for (const offset of nozzleOffsets) {
      // Bell mesh
      const bell = new THREE.Mesh(bellGeo, thrusterBellMaterial);
      bell.position.set(offset.x, offset.y, -37.2);
      this.staticHullGroup.add(bell);

      // Inner glowing emitter disc
      const emitterGeo = new THREE.CircleGeometry(1.1, 16);
      const emitterMat = new THREE.MeshBasicMaterial({ color: 0x70ffff });
      const emitter = new THREE.Mesh(emitterGeo, emitterMat);
      emitter.position.set(offset.x, offset.y, -36.5);
      emitter.rotation.y = Math.PI;
      this.staticHullGroup.add(emitter);

      // Ion plume flare
      if (this.options.showThrusters) {
        const plume = new THREE.Mesh(plumeGeo, plumeMaterial);
        plume.position.set(offset.x, offset.y, -43.0);
        this.staticHullGroup.add(plume);
        this.thrusterPlumes.push(plume);
      }
    }
  }

  // --------------------------------------------------------------------------
  // Rotating Midsection Drum Construction
  // --------------------------------------------------------------------------
  private buildRotatingDrum(): void {
    const drumRadius = 6.2;
    const drumLength = 26.5;

    // Create Procedural High-Contrast Texture
    this.drumTexture = this.generateDrumProceduralTexture();

    // Cylindrical Carousel Mesh
    const drumGeo = new THREE.CylinderGeometry(
      drumRadius,
      drumRadius,
      drumLength,
      36,
      1,
      false
    );
    // Align cylinder length along local Z-axis so rotation around Z is longitudinal
    drumGeo.rotateX(Math.PI / 2);

    const drumMaterial = new THREE.MeshStandardMaterial({
      map: this.drumTexture,
      roughness: 0.45,
      metalness: 0.5,
    });

    this.drumMesh = new THREE.Mesh(drumGeo, drumMaterial);
    this.drumMesh.name = 'MidsectionDrum_Cylinder';
    this.drumMesh.position.set(0, 0, 0); // Exact midsection gap centering
    this.drumGroup.add(this.drumMesh);

    // Outer Rotating Truss Girders & Habitat Outriggers (Attached to drum group)
    const outriggerMaterial = new THREE.MeshStandardMaterial({
      color: 0x2e3846,
      roughness: 0.5,
      metalness: 0.6,
    });

    // 4 Longitudinal Heavy Rail Braces running along the outer rim of the drum
    for (let k = 0; k < 4; k++) {
      const railAngle = (k * Math.PI) / 2;
      const railGeo = new THREE.BoxGeometry(0.7, 0.7, drumLength + 0.5);
      const railMesh = new THREE.Mesh(railGeo, outriggerMaterial);
      railMesh.position.set(
        Math.cos(railAngle) * (drumRadius + 0.35),
        Math.sin(railAngle) * (drumRadius + 0.35),
        0
      );
      this.drumGroup.add(railMesh);

      // Habitat pod nodules mounted on each rail
      for (let podZ of [-8, 0, 8]) {
        const podGeo = new THREE.BoxGeometry(1.2, 1.0, 3.2);
        const podMesh = new THREE.Mesh(podGeo, outriggerMaterial);
        podMesh.position.set(
          Math.cos(railAngle) * (drumRadius + 0.6),
          Math.sin(railAngle) * (drumRadius + 0.6),
          podZ
        );
        this.drumGroup.add(podMesh);
      }
    }

    // 2 Circumferential External Reinforcing Hoops
    for (let hoopZ of [-7, 7]) {
      const hoopGeo = new THREE.TorusGeometry(drumRadius + 0.25, 0.3, 8, 36);
      const hoopMesh = new THREE.Mesh(hoopGeo, outriggerMaterial);
      hoopMesh.position.set(0, 0, hoopZ);
      this.drumGroup.add(hoopMesh);
    }
  }

  // --------------------------------------------------------------------------
  // Procedural Canvas Texture Generator
  // --------------------------------------------------------------------------
  private generateDrumProceduralTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const w = canvas.width;
    const h = canvas.height;
    const contrast = this.options.stripeContrast;

    // Dark base hull grey
    ctx.fillStyle = '#222933';
    ctx.fillRect(0, 0, w, h);

    // Longitudinal panel bands (vertical stripes in UV space)
    const bandCount = 16;
    const bandW = w / bandCount;

    for (let b = 0; b < bandCount; b++) {
      const bx = b * bandW;
      const isAlt = b % 2 === 1;
      const isHazard = b % 8 === 2;
      const isWhite = b % 4 === 0;

      if (isHazard) {
        // High-contrast industrial yellow chevron warning stripe
        ctx.fillStyle = `rgba(230, 185, 20, ${0.85 * contrast})`;
        ctx.fillRect(bx, 0, bandW, h);

        // Diagonal hazard chevrons
        ctx.strokeStyle = '#11151c';
        ctx.lineWidth = 14;
        for (let y = -bandW; y < h + bandW; y += 36) {
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.lineTo(bx + bandW, y + bandW);
          ctx.stroke();
        }
      } else if (isWhite) {
        // High-contrast off-white structural band
        ctx.fillStyle = `rgba(215, 225, 238, ${0.9 * contrast})`;
        ctx.fillRect(bx, 0, bandW, h);
      } else if (isAlt) {
        // Slate panel
        ctx.fillStyle = `rgba(38, 48, 62, ${0.9 * contrast})`;
        ctx.fillRect(bx, 0, bandW, h);
      }

      // Vertical panel divider seams
      ctx.fillStyle = '#0f141a';
      ctx.fillRect(bx, 0, 3, h);
      ctx.fillRect(bx + bandW - 3, 0, 3, h);

      // Illuminated Habitat Window Grids
      if (this.options.showWindowGrids && !isHazard) {
        const rows = 12;
        const cols = 4;
        const winW = bandW / (cols + 1);
        const winH = h / (rows + 1);

        for (let r = 1; r <= rows; r++) {
          if (r === 6 || r === 7) continue; // Walkway gap
          for (let c = 1; c <= cols; c++) {
            const wx = bx + c * winW - 3;
            const wy = r * winH - 2;

            // Warm and cyan interior glowing cabin lights
            ctx.fillStyle = (r + c) % 3 === 0 ? 'rgba(0, 240, 255, 0.95)' : 'rgba(255, 220, 140, 0.9)';
            ctx.fillRect(wx, wy, 6, 4);
          }
        }
      }
    }

    // Horizontal latitudinal rings / expansion seams
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.85)';
    ctx.lineWidth = 5;
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Centered Earth Alliance insignia band along drum circumference
    ctx.fillStyle = 'rgba(0, 240, 255, 0.3)';
    ctx.fillRect(0, h / 2 - 8, w, 16);
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2 - 8);
    ctx.lineTo(w, h / 2 - 8);
    ctx.moveTo(0, h / 2 + 8);
    ctx.lineTo(w, h / 2 + 8);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.needsUpdate = true;
    return texture;
  }

  // --------------------------------------------------------------------------
  // Camera Orbit Controller Logic
  // --------------------------------------------------------------------------
  private attachEventListeners(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    this.canvas.addEventListener('wheel', this.onWheelBound, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenuBound);
  }

  private detachEventListeners(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    this.canvas.removeEventListener('wheel', this.onWheelBound);
    this.canvas.removeEventListener('contextmenu', this.onContextMenuBound);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button === 0) {
      this.isDragging = true;
    } else if (e.button === 2) {
      this.isRightDragging = true;
    }
    this.previousMouseX = e.clientX;
    this.previousMouseY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDragging && !this.isRightDragging) return;

    const deltaX = e.clientX - this.previousMouseX;
    const deltaY = e.clientY - this.previousMouseY;
    this.previousMouseX = e.clientX;
    this.previousMouseY = e.clientY;

    if (this.isDragging) {
      // Orbit azimuth & elevation
      const sensitivity = 0.006;
      this.targetCameraTheta -= deltaX * sensitivity;
      this.targetCameraPhi -= deltaY * sensitivity;

      // Clamp polar angle to avoid gimbal flip
      const eps = 0.05;
      this.targetCameraPhi = Math.max(eps, Math.min(Math.PI - eps, this.targetCameraPhi));
    } else if (this.isRightDragging) {
      // Pan camera target
      const panSpeed = this.cameraDistance * 0.0015;
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
      const up = new THREE.Vector3().crossVectors(right, forward).normalize();

      this.target.addScaledVector(right, -deltaX * panSpeed);
      this.target.addScaledVector(up, deltaY * panSpeed);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.isDragging = false;
    this.isRightDragging = false;
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture was already released
    }
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const zoomFactor = e.deltaY > 0 ? 1.1 : 0.9;
    this.targetCameraDistance = Math.max(15, Math.min(220, this.targetCameraDistance * zoomFactor));
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.target.set(0, 0, 0);
    switch (preset) {
      case 'iso': // Isometric 3/4 overview
        this.targetCameraTheta = 0.65;
        this.targetCameraPhi = 1.25;
        this.targetCameraDistance = 75;
        break;
      case 'profile': // Pure broadside profile view (along X)
        this.targetCameraTheta = 0;
        this.targetCameraPhi = Math.PI / 2;
        this.targetCameraDistance = 80;
        break;
      case 'top': // Dorsal view from above (+Y)
        this.targetCameraTheta = 0;
        this.targetCameraPhi = 0.06;
        this.targetCameraDistance = 85;
        break;
      case 'front': // Bow view looking directly at command superstructure (+Z)
        this.targetCameraTheta = Math.PI / 2;
        this.targetCameraPhi = Math.PI / 2;
        this.targetCameraDistance = 70;
        break;
      case 'aft': // Stern view looking at engine thrusters (-Z)
        this.targetCameraTheta = -Math.PI / 2;
        this.targetCameraPhi = Math.PI / 2;
        this.targetCameraDistance = 70;
        break;
      case 'drum_closeup': // High-magnification inspection of rotating midsection drum
        this.targetCameraTheta = 0.45;
        this.targetCameraPhi = 1.35;
        this.targetCameraDistance = 24;
        break;
    }
  }

  private updateCameraPosition(): void {
    // Smooth damping interpolation
    const lerpFactor = 0.12;
    this.cameraTheta += (this.targetCameraTheta - this.cameraTheta) * lerpFactor;
    this.cameraPhi += (this.targetCameraPhi - this.cameraPhi) * lerpFactor;
    this.cameraDistance += (this.targetCameraDistance - this.cameraDistance) * lerpFactor;

    // Convert spherical coordinates to Cartesian
    const sinPhi = Math.sin(this.cameraPhi);
    const x = this.cameraDistance * sinPhi * Math.sin(this.cameraTheta);
    const y = this.cameraDistance * Math.cos(this.cameraPhi);
    const z = this.cameraDistance * sinPhi * Math.cos(this.cameraTheta);

    this.camera.position.set(this.target.x + x, this.target.y + y, this.target.z + z);
    this.camera.lookAt(this.target);
  }

  // --------------------------------------------------------------------------
  // Animation & Render Loop
  // --------------------------------------------------------------------------
  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();

    const loop = (timestamp: number) => {
      if (!this.isRunning) return;
      this.animFrameId = requestAnimationFrame(loop);

      const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
      this.lastTime = timestamp;

      this.step(dt, timestamp);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  public step(dt: number = 1 / 60, timestamp: number = performance.now()): void {
    if (!this.isPaused) {
      // ----------------------------------------------------------------------
      // HIERARCHICAL TRANSFORMATION LOGIC:
      // Update ONLY the rotation matrix of the midsection drum group along its
      // longitudinal Z-axis!
      // Forward hull, aft engine block, turrets, and central spine remain static!
      // ----------------------------------------------------------------------
      const deltaAngle = this.options.angularVelocity * dt * this.options.rotationDirection;
      this.drumAngle = (this.drumAngle + deltaAngle) % (Math.PI * 2);
      this.drumGroup.rotation.z = this.drumAngle;

      // Ensure static hull group is locked strictly at zero rotation & position
      this.staticHullGroup.rotation.set(0, 0, 0);
      this.staticHullGroup.position.set(0, 0, 0);

      // Animated thruster flicker
      if (this.thrusterPlumes.length > 0) {
        const flicker = Math.sin(timestamp * 0.02) * 0.15 + 0.95;
        for (let i = 0; i < this.thrusterPlumes.length; i++) {
          const plume = this.thrusterPlumes[i];
          plume.scale.set(flicker, flicker, flicker + Math.sin(timestamp * 0.03 + i) * 0.2);
        }
      }

      // Optional auto-orbit camera
      if (this.options.autoOrbit && !this.isDragging && !this.isRightDragging) {
        this.targetCameraTheta += this.options.autoOrbitSpeed * dt;
      }
    }

    this.updateCameraPosition();
    this.renderer.render(this.scene, this.camera);

    // Compute real-time FPS and Delta Time
    const instantFps = dt > 0 ? 1 / dt : 60;
    this.currentFps = this.currentFps * 0.9 + instantFps * 0.1;
    this.currentDeltaMs = dt * 1000;

    if (this.options.onTelemetry && (!this.lastTelemetryTime || timestamp - this.lastTelemetryTime > 60)) {
      this.lastTelemetryTime = timestamp;
      const deg = ((this.drumAngle % (Math.PI * 2)) * 180) / Math.PI;
      const normalizedDeg = deg < 0 ? deg + 360 : deg;
      const effectiveSpeed = this.options.angularVelocity * this.options.rotationDirection;
      const rpm = (effectiveSpeed / (Math.PI * 2)) * 60;

      this.options.onTelemetry({
        fps: Math.round(this.currentFps),
        deltaTimeMs: parseFloat(this.currentDeltaMs.toFixed(1)),
        drumAngleRad: parseFloat(this.drumAngle.toFixed(3)),
        drumAngleDeg: parseFloat(normalizedDeg.toFixed(1)),
        rpm: parseFloat(rpm.toFixed(1)),
        isPaused: this.isPaused,
        activeRenderer: 'WebGL 3D (Hardware Accelerated)',
      });
    }
  }

  public simulateContextLoss(): void {
    const gl = this.renderer.getContext();
    const loseExt = gl?.getExtension('WEBGL_lose_context');
    if (loseExt) {
      loseExt.loseContext();
    }
    if (this.options.onContextLost) {
      this.options.onContextLost();
    }
  }

  public getFps(): number {
    return Math.round(this.currentFps);
  }

  public getDeltaTimeMs(): number {
    return parseFloat(this.currentDeltaMs.toFixed(1));
  }

  public getDrumAngle(): number {
    return this.drumAngle;
  }

  public stop(): void {
    this.isRunning = false;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  public setAngularVelocity(radPerSec: number): void {
    this.options.angularVelocity = Math.max(0, radPerSec);
  }

  public setRotationDirection(dir: 1 | -1): void {
    this.options.rotationDirection = dir;
  }

  public setStripeContrast(contrast: number): void {
    this.options.stripeContrast = contrast;
    // Re-generate texture
    if (this.drumMesh && this.drumMesh.material instanceof THREE.MeshStandardMaterial) {
      if (this.drumTexture) this.drumTexture.dispose();
      this.drumTexture = this.generateDrumProceduralTexture();
      this.drumMesh.material.map = this.drumTexture;
      this.drumMesh.material.needsUpdate = true;
    }
  }

  public setOptions(opts: Partial<Omega3DOptions>): void {
    Object.assign(this.options, opts);
  }

  // --------------------------------------------------------------------------
  // Teardown & Resource Cleanup
  // --------------------------------------------------------------------------
  public dispose(): void {
    this.stop();
    this.detachEventListeners();

    if (this.drumTexture) {
      this.drumTexture.dispose();
      this.drumTexture = null;
    }

    this.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((mat) => mat.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
