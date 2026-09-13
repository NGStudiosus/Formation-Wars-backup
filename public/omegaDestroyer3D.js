/**
 * Babylon 5 Omega-Class Destroyer - Standalone 3D Browser Renderer Module
 * Uses Three.js via ES6 Module CDN
 *
 * Geometric Hierarchy & Mesh Construction:
 * - Parent Scene Group: Root spaceship object (THREE.Group) holding all sub-components.
 * - Static Hull (Forward & Aft): Primitive geometries (cones, tapered cylinders, and rectangular prisms)
 *   constructing the static nose, superstructure, bridge tower, heavy turrets, central structural spine,
 *   reactor hull, and quad engine blocks.
 * - Rotating Drum: Distinct central cylinder mesh parented to the spaceship group, positioned precisely
 *   in the midsection gap. Mapped with a procedural canvas texture featuring high-contrast chevron stripes
 *   and window grids to display rotational motion.
 * - Hierarchical Transformation Logic: In the animation loop, ONLY the midsection drum's rotation along
 *   its longitudinal Z-axis is updated. The parent hull and all forward/aft components remain completely static.
 * - Orbiting Camera Controller: Intuitive mouse and touch orbit camera controller with smooth inertial damping.
 */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

export class OmegaDestroyer3D {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      angularVelocity: 0.8, // rad/s
      rotationDirection: 1, // 1 = CW, -1 = CCW
      stripeContrast: 1.0,
      showThrusters: true,
      showWeaponMounts: true,
      showWindowGrids: true,
      showSpineShaft: true,
      autoOrbit: false,
      autoOrbitSpeed: 0.15,
      ...options,
    };

    // Canvas & WebGL Renderer setup
    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.container.appendChild(this.canvas);

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 200);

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

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04070d);
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 2000);

    // Orbit Camera State
    this.cameraDistance = 75;
    this.cameraTheta = 0.65;
    this.cameraPhi = 1.25;
    this.target = new THREE.Vector3(0, 0, 0);
    this.targetCameraTheta = 0.65;
    this.targetCameraPhi = 1.25;
    this.targetCameraDistance = 75;
    this.isDragging = false;
    this.isRightDragging = false;
    this.previousMouseX = 0;
    this.previousMouseY = 0;

    this.updateCameraPosition();
    this.setupLighting();
    this.setupStarfield();

    // 1. Parent Scene Group: Root spaceship object
    this.spaceshipGroup = new THREE.Group();
    this.spaceshipGroup.name = 'OmegaClassDestroyer_Root';
    this.scene.add(this.spaceshipGroup);

    // 2. Static Hull Group (Child of spaceship group)
    this.staticHullGroup = new THREE.Group();
    this.staticHullGroup.name = 'StaticHull_Group';
    this.spaceshipGroup.add(this.staticHullGroup);

    // 3. Rotating Drum Group (Child of spaceship group, in midsection gap)
    this.drumGroup = new THREE.Group();
    this.drumGroup.name = 'RotatingDrum_Group';
    this.spaceshipGroup.add(this.drumGroup);

    this.drumAngle = 0;
    this.isRunning = false;
    this.lastTime = 0;
    this.animFrameId = null;

    this.buildStaticHull();
    this.buildRotatingDrum();
    this.attachEventListeners();
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight(0x182436, 1.2);
    this.scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.8);
    sunLight.position.set(40, 50, 30);
    this.scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x3a5f8a, 1.4);
    fillLight.position.set(-30, -20, -30);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x00f0ff, 0.9);
    rimLight.position.set(0, -40, 20);
    this.scene.add(rimLight);
  }

  setupStarfield() {
    const starCount = 600;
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

      colors[idx] = 0.6 + Math.random() * 0.4;
      colors[idx + 1] = 0.8 + Math.random() * 0.2;
      colors[idx + 2] = 1.0;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: 2.0,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
    });
    this.scene.add(new THREE.Points(geometry, material));
  }

  buildStaticHull() {
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x242d38, roughness: 0.55, metalness: 0.65 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x141a24, roughness: 0.7, metalness: 0.5 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x364353, roughness: 0.45, metalness: 0.7 });
    const bridgeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

    // Forward Prow: Tapered cylinder / cone along +Z
    const noseGeo = new THREE.CylinderGeometry(0.8, 3.8, 14, 4);
    noseGeo.rotateY(Math.PI / 4);
    noseGeo.rotateX(Math.PI / 2);
    const nose = new THREE.Mesh(noseGeo, hullMat);
    nose.position.set(0, 0, 36);
    this.staticHullGroup.add(nose);

    // Forward Command Superstructure
    const fwdHullGeo = new THREE.BoxGeometry(6.6, 5.2, 16);
    const fwdHull = new THREE.Mesh(fwdHullGeo, hullMat);
    fwdHull.position.set(0, 0, 23);
    this.staticHullGroup.add(fwdHull);

    // Bridge Citadel & Viewport Slit
    const bridgeGeo = new THREE.BoxGeometry(4.2, 2.6, 9);
    const bridge = new THREE.Mesh(bridgeGeo, armorMat);
    bridge.position.set(0, 3.6, 23);
    this.staticHullGroup.add(bridge);

    const visorGeo = new THREE.BoxGeometry(3.6, 0.45, 0.2);
    const visor = new THREE.Mesh(visorGeo, bridgeMat);
    visor.position.set(0, 4.4, 27.5);
    this.staticHullGroup.add(visor);

    // Weapon Turrets
    if (this.options.showWeaponMounts) {
      const turretBaseGeo = new THREE.CylinderGeometry(1.2, 1.4, 0.8, 12);
      const turretD = new THREE.Mesh(turretBaseGeo, darkMat);
      turretD.position.set(0, 5.0, 20);
      this.staticHullGroup.add(turretD);

      const barrelGeo = new THREE.CylinderGeometry(0.18, 0.18, 3.2, 8);
      barrelGeo.rotateX(Math.PI / 2);
      const b1 = new THREE.Mesh(barrelGeo, armorMat);
      b1.position.set(-0.45, 5.2, 21.8);
      const b2 = new THREE.Mesh(barrelGeo, armorMat);
      b2.position.set(0.45, 5.2, 21.8);
      this.staticHullGroup.add(b1, b2);
    }

    // Forward Gap Collar
    const fwdCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const fwdCollar = new THREE.Mesh(fwdCollarGeo, armorMat);
    fwdCollar.position.set(0, 0, 14.2);
    this.staticHullGroup.add(fwdCollar);

    // Central Structural Spine Shaft (Connects forward and aft hulls through drum center)
    if (this.options.showSpineShaft) {
      const spineGeo = new THREE.CylinderGeometry(1.8, 1.8, 30, 16);
      spineGeo.rotateX(Math.PI / 2);
      const spine = new THREE.Mesh(spineGeo, darkMat);
      this.staticHullGroup.add(spine);
    }

    // Aft Gap Collar
    const aftCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const aftCollar = new THREE.Mesh(aftCollarGeo, armorMat);
    aftCollar.position.set(0, 0, -14.2);
    this.staticHullGroup.add(aftCollar);

    // Aft Engineering Reactor Hull
    const aftHullGeo = new THREE.BoxGeometry(8.2, 6.4, 20);
    const aftHull = new THREE.Mesh(aftHullGeo, hullMat);
    aftHull.position.set(0, 0, -24.5);
    this.staticHullGroup.add(aftHull);

    // Radiator Cooling Fins
    const radGeo = new THREE.BoxGeometry(15.0, 0.35, 14);
    const rad = new THREE.Mesh(radGeo, darkMat);
    rad.position.set(0, 0, -24);
    this.staticHullGroup.add(rad);

    // Quad Thruster Nozzles & Ion Plumes
    const nozzleOffsets = [
      { x: -2.2, y: 1.6 },
      { x: 2.2, y: 1.6 },
      { x: -2.2, y: -1.6 },
      { x: 2.2, y: -1.6 },
    ];
    const bellGeo = new THREE.CylinderGeometry(1.2, 1.8, 3.8, 16, 1, true);
    bellGeo.rotateX(-Math.PI / 2);

    const plumeGeo = new THREE.ConeGeometry(1.5, 9, 16);
    plumeGeo.rotateX(-Math.PI / 2);
    const plumeMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.75 });

    this.plumes = [];
    for (const off of nozzleOffsets) {
      const bell = new THREE.Mesh(bellGeo, darkMat);
      bell.position.set(off.x, off.y, -37.2);
      this.staticHullGroup.add(bell);

      if (this.options.showThrusters) {
        const plume = new THREE.Mesh(plumeGeo, plumeMat);
        plume.position.set(off.x, off.y, -43.0);
        this.staticHullGroup.add(plume);
        this.plumes.push(plume);
      }
    }
  }

  buildRotatingDrum() {
    const drumRadius = 6.2;
    const drumLength = 26.5;

    // Procedural texture with warning chevrons and window grids
    this.drumTexture = this.generateDrumProceduralTexture();

    const drumGeo = new THREE.CylinderGeometry(drumRadius, drumRadius, drumLength, 36, 1, false);
    drumGeo.rotateX(Math.PI / 2); // Align cylinder along longitudinal Z-axis

    const drumMat = new THREE.MeshStandardMaterial({
      map: this.drumTexture,
      roughness: 0.45,
      metalness: 0.5,
    });

    this.drumMesh = new THREE.Mesh(drumGeo, drumMat);
    this.drumGroup.add(this.drumMesh);

    // Outer longitudinal truss rails
    const railMat = new THREE.MeshStandardMaterial({ color: 0x2e3846, roughness: 0.5, metalness: 0.6 });
    for (let k = 0; k < 4; k++) {
      const angle = (k * Math.PI) / 2;
      const railGeo = new THREE.BoxGeometry(0.7, 0.7, drumLength + 0.5);
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(Math.cos(angle) * (drumRadius + 0.35), Math.sin(angle) * (drumRadius + 0.35), 0);
      this.drumGroup.add(rail);
    }
  }

  generateDrumProceduralTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#222933';
    ctx.fillRect(0, 0, w, h);

    const bands = 16;
    const bw = w / bands;
    for (let b = 0; b < bands; b++) {
      const bx = b * bw;
      if (b % 8 === 2) {
        ctx.fillStyle = '#e6b914';
        ctx.fillRect(bx, 0, bw, h);
        ctx.strokeStyle = '#11151c';
        ctx.lineWidth = 14;
        for (let y = -bw; y < h + bw; y += 36) {
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.lineTo(bx + bw, y + bw);
          ctx.stroke();
        }
      } else if (b % 4 === 0) {
        ctx.fillStyle = '#d7e1ee';
        ctx.fillRect(bx, 0, bw, h);
      } else if (b % 2 === 1) {
        ctx.fillStyle = '#26303e';
        ctx.fillRect(bx, 0, bw, h);
      }

      ctx.fillStyle = '#0f141a';
      ctx.fillRect(bx, 0, 3, h);

      if (this.options.showWindowGrids && b % 8 !== 2) {
        for (let r = 1; r <= 12; r++) {
          if (r === 6 || r === 7) continue;
          for (let c = 1; c <= 4; c++) {
            ctx.fillStyle = (r + c) % 3 === 0 ? '#00f0ff' : '#ffdc8c';
            ctx.fillRect(bx + c * (bw / 5) - 3, r * (h / 13) - 2, 6, 4);
          }
        }
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  }

  attachEventListeners() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 0) this.isDragging = true;
      if (e.button === 2) this.isRightDragging = true;
      this.previousMouseX = e.clientX;
      this.previousMouseY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging && !this.isRightDragging) return;
      const dx = e.clientX - this.previousMouseX;
      const dy = e.clientY - this.previousMouseY;
      this.previousMouseX = e.clientX;
      this.previousMouseY = e.clientY;

      if (this.isDragging) {
        this.targetCameraTheta -= dx * 0.006;
        this.targetCameraPhi = Math.max(0.05, Math.min(Math.PI - 0.05, this.targetCameraPhi - dy * 0.006));
      } else if (this.isRightDragging) {
        const panSpeed = this.cameraDistance * 0.0015;
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
        const up = new THREE.Vector3().crossVectors(right, forward).normalize();
        this.target.addScaledVector(right, -dx * panSpeed);
        this.target.addScaledVector(up, dy * panSpeed);
      }
    });

    window.addEventListener('pointerup', (e) => {
      this.isDragging = false;
      this.isRightDragging = false;
    });

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.9;
      this.targetCameraDistance = Math.max(15, Math.min(220, this.targetCameraDistance * factor));
    }, { passive: false });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  updateCameraPosition() {
    this.cameraTheta += (this.targetCameraTheta - this.cameraTheta) * 0.12;
    this.cameraPhi += (this.targetCameraPhi - this.cameraPhi) * 0.12;
    this.cameraDistance += (this.targetCameraDistance - this.cameraDistance) * 0.12;

    const sinPhi = Math.sin(this.cameraPhi);
    const x = this.cameraDistance * sinPhi * Math.sin(this.cameraTheta);
    const y = this.cameraDistance * Math.cos(this.cameraPhi);
    const z = this.cameraDistance * sinPhi * Math.cos(this.cameraTheta);

    this.camera.position.set(this.target.x + x, this.target.y + y, this.target.z + z);
    this.camera.lookAt(this.target);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTime = performance.now();

    const loop = (timestamp) => {
      if (!this.isRunning) return;
      this.animFrameId = requestAnimationFrame(loop);
      const dt = Math.min((timestamp - this.lastTime) / 1000, 0.1);
      this.lastTime = timestamp;

      // HIERARCHICAL TRANSFORMATION LOGIC:
      // Update ONLY the midsection drum rotation along its longitudinal Z-axis!
      // Forward hull, aft engines, turrets, and central spine remain completely static.
      const delta = this.options.angularVelocity * dt * this.options.rotationDirection;
      this.drumAngle = (this.drumAngle + delta) % (Math.PI * 2);
      this.drumGroup.rotation.z = this.drumAngle;

      // Ensure static hull is locked at zero rotation and drift
      this.staticHullGroup.rotation.set(0, 0, 0);
      this.staticHullGroup.position.set(0, 0, 0);

      this.updateCameraPosition();
      this.renderer.render(this.scene, this.camera);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  stop() {
    this.isRunning = false;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
  }

  setCameraPreset(preset) {
    this.target.set(0, 0, 0);
    if (preset === 'iso') {
      this.targetCameraTheta = 0.65;
      this.targetCameraPhi = 1.25;
      this.targetCameraDistance = 75;
    } else if (preset === 'profile') {
      this.targetCameraTheta = 0;
      this.targetCameraPhi = Math.PI / 2;
      this.targetCameraDistance = 80;
    } else if (preset === 'top') {
      this.targetCameraTheta = 0;
      this.targetCameraPhi = 0.06;
      this.targetCameraDistance = 85;
    } else if (preset === 'front') {
      this.targetCameraTheta = Math.PI / 2;
      this.targetCameraPhi = Math.PI / 2;
      this.targetCameraDistance = 70;
    } else if (preset === 'aft') {
      this.targetCameraTheta = -Math.PI / 2;
      this.targetCameraPhi = Math.PI / 2;
      this.targetCameraDistance = 70;
    } else if (preset === 'drum_closeup') {
      this.targetCameraTheta = 0.45;
      this.targetCameraPhi = 1.35;
      this.targetCameraDistance = 24;
    }
  }

  resize(w, h) {
    if (w <= 0 || h <= 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  dispose() {
    this.stop();
    this.renderer.dispose();
    if (this.canvas.parentElement) this.canvas.parentElement.removeChild(this.canvas);
  }
}
