import React, { useState } from 'react';
import { X, Copy, Check, Download, Code2, Terminal, Box, Sparkles } from 'lucide-react';

interface OmegaModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OmegaModuleModal: React.FC<OmegaModuleModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'3d' | '2d'>('3d');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const threeJsModuleCode = `/**
 * Babylon 5 Omega-Class Destroyer - Standalone 3D Browser Renderer Module
 * Uses Three.js via CDN (ES6 Module)
 *
 * Geometric Hierarchy & Mesh Construction:
 * 1. Parent Scene Group:
 *    Root spaceship object (THREE.Group) holding all vessel sub-components.
 *
 * 2. Static Hull (Forward & Aft):
 *    Primitive geometries (cones, tapered cylinders, and rectangular prisms)
 *    constructing the static nose, superstructure, bridge tower, heavy turrets,
 *    central structural spine, reactor hull, and engine blocks.
 *
 * 3. Rotating Drum:
 *    Distinct central cylinder mesh parented to the spaceship structure,
 *    positioned precisely in the midsection gap. Applied with a procedural
 *    canvas texture featuring warning stripes and window grids to display
 *    rotational speed clearly.
 *
 * 4. Hierarchical Transformation Logic:
 *    The render loop updates ONLY the rotation matrix of the midsection drum
 *    mesh along its longitudinal Z-axis (drumGroup.rotation.z += speed * dt).
 *    The parent hull and all forward/aft components remain completely static.
 *
 * 5. Orbiting Camera Controller:
 *    Built-in smooth mouse and touch orbit camera controller with azimuth,
 *    polar angle clamping, pan, and zoom.
 */

import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

export class OmegaDestroyer3D {
  constructor(container, options = {}) {
    this.container = container;
    this.options = {
      angularVelocity: 0.8, // rad/s (~7.64 RPM)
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

    // Forward Command Superstructure (Rectangular prism)
    const fwdHullGeo = new THREE.BoxGeometry(6.6, 5.2, 16);
    const fwdHull = new THREE.Mesh(fwdHullGeo, hullMat);
    fwdHull.position.set(0, 0, 23);
    this.staticHullGroup.add(fwdHull);

    // Bridge Citadel Tower & Glowing Viewport Slit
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

    // Forward Gap Collar (Torus framing ring at Z = +14)
    const fwdCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const fwdCollar = new THREE.Mesh(fwdCollarGeo, armorMat);
    fwdCollar.position.set(0, 0, 14.2);
    this.staticHullGroup.add(fwdCollar);

    // Central Structural Spine Shaft (Coaxial beam passing through drum center)
    if (this.options.showSpineShaft) {
      const spineGeo = new THREE.CylinderGeometry(1.8, 1.8, 30, 16);
      spineGeo.rotateX(Math.PI / 2);
      const spine = new THREE.Mesh(spineGeo, darkMat);
      this.staticHullGroup.add(spine);
    }

    // Aft Gap Collar (Torus framing ring at Z = -14)
    const aftCollarGeo = new THREE.TorusGeometry(6.6, 0.9, 12, 24);
    const aftCollar = new THREE.Mesh(aftCollarGeo, armorMat);
    aftCollar.position.set(0, 0, -14.2);
    this.staticHullGroup.add(aftCollar);

    // Aft Engineering Reactor Hull (Rectangular prism)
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

    // Procedural texture with high-contrast warning chevrons and window grids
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

    // Outer longitudinal truss rails & habitat nodules attached as children to drum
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

    window.addEventListener('pointerup', () => {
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

      // ----------------------------------------------------------------------
      // HIERARCHICAL TRANSFORMATION LOGIC:
      // Update ONLY the rotation of the midsection drum group along its
      // longitudinal Z-axis!
      // The parent spaceship group, forward hull, aft engines, turrets, and
      // central spine remain strictly static!
      // ----------------------------------------------------------------------
      const delta = this.options.angularVelocity * dt * this.options.rotationDirection;
      this.drumAngle = (this.drumAngle + delta) % (Math.PI * 2);
      this.drumGroup.rotation.z = this.drumAngle;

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
`;

  const canvas2dModuleCode = `/**
 * Babylon 5 Omega-Class Destroyer - Standalone 2D Canvas Procedural Renderer Module
 *
 * Visual Specifications:
 * - Forward Section: Tapered command superstructure with bridge details and weapon mounts. Completely static.
 * - Midsection Drum: Distinct cylindrical habitat section positioned between the forward hull and rear engines.
 *   Features high-contrast vertical stripes and window grids so rotational motion is immediately visible.
 * - Aft Section: Heavy engineering block with primary thruster nozzles. Completely static.
 *
 * Animation Mechanics:
 * - requestAnimationFrame loop where ONLY the midsection drum rotates along its local central axis.
 * - Forward and aft sections exhibit zero rotation and zero positional drift.
 */

export class OmegaDestroyerRenderer2D {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.options = {
      angularVelocity: 0.8, // rad/s (~7.64 RPM)
      rotationDirection: 1, // 1: CW, -1: CCW
      stripeContrast: 1.0,
      showWindowGrids: true,
      showWeaponMounts: true,
      showThrusters: true,
      ...options
    };
    this.drumAngle = 0;
    this.isRunning = false;
    this.lastTimestamp = 0;
    this.animFrameId = null;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastTimestamp = performance.now();
    const loop = (timestamp) => {
      if (!this.isRunning) return;
      this.animFrameId = requestAnimationFrame(loop);
      const dt = Math.min((timestamp - this.lastTimestamp) / 1000, 0.1);
      this.lastTimestamp = timestamp;

      // Rotate ONLY the midsection drum along its central axis
      const delta = this.options.angularVelocity * dt * this.options.rotationDirection;
      this.drumAngle = (this.drumAngle + delta) % (Math.PI * 2);

      this.render(timestamp);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  stop() {
    this.isRunning = false;
    if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
  }

  render(timestamp = performance.now()) {
    const { ctx, canvas } = this;
    const width = canvas.width;
    const height = canvas.height;

    ctx.fillStyle = '#04070d';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(width / 2, height / 2);

    // Static Aft
    this.drawAftSection(ctx, timestamp);

    // Rotating Midsection Drum
    this.drawMidsectionDrum(ctx, this.drumAngle);

    // Static Forward
    this.drawForwardSection(ctx);

    ctx.restore();
  }

  drawAftSection(ctx, timestamp) {
    ctx.save();
    ctx.fillStyle = '#222934';
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-160, -38);
    ctx.lineTo(-240, -52);
    ctx.lineTo(-340, -56);
    ctx.lineTo(-365, -48);
    ctx.lineTo(-365, 48);
    ctx.lineTo(-340, 56);
    ctx.lineTo(-240, 52);
    ctx.lineTo(-160, 38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const nozzles = [-38, -16, 16, 38];
    for (const ny of nozzles) {
      ctx.fillStyle = '#313945';
      ctx.fillRect(-375, ny - 10, 20, 20);
      if (this.options.showThrusters) {
        const flicker = Math.sin(timestamp * 0.05 + ny) * 10;
        ctx.fillStyle = 'rgba(0, 240, 255, 0.8)';
        ctx.beginPath();
        ctx.moveTo(-375, ny - 8);
        ctx.lineTo(-440 - flicker, ny);
        ctx.lineTo(-375, ny + 8);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawMidsectionDrum(ctx, angle) {
    ctx.save();
    const drumX = -142;
    const drumW = 204;
    const drumR = 64;

    ctx.save();
    ctx.beginPath();
    ctx.rect(drumX, -drumR, drumW, drumR * 2);
    ctx.clip();

    ctx.fillStyle = '#2c3542';
    ctx.fillRect(drumX, -drumR, drumW, drumR * 2);

    const sectors = 16;
    const secAngle = (Math.PI * 2) / sectors;
    for (let s = 0; s < sectors; s++) {
      const phi = s * secAngle + angle;
      const cosZ = Math.cos(phi + secAngle * 0.5);
      if (cosZ <= -0.05) continue;

      const y1 = drumR * Math.sin(phi);
      const y2 = drumR * Math.sin(phi + secAngle);
      const minY = Math.min(y1, y2);
      const h = Math.max(0.5, Math.abs(y2 - y1));

      const light = 0.35 + cosZ * 0.65;
      const isYellow = s % 8 === 2;
      const isWhite = s % 4 === 0;
      ctx.fillStyle = isYellow
        ? \`rgba(\${220 * light}, \${180 * light}, 30, 1)\`
        : isWhite
        ? \`rgba(\${180 * light}, \${190 * light}, \${210 * light}, 1)\`
        : \`rgba(\${40 * light}, \${48 * light}, \${60 * light}, 1)\`;
      ctx.fillRect(drumX, minY, drumW, h);
    }
    ctx.restore();
    ctx.restore();
  }

  drawForwardSection(ctx) {
    ctx.save();
    ctx.fillStyle = '#28313e';
    ctx.strokeStyle = '#0d1218';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(80, -42);
    ctx.lineTo(185, -46);
    ctx.lineTo(290, -28);
    ctx.lineTo(365, -12);
    ctx.lineTo(380, 0);
    ctx.lineTo(365, 12);
    ctx.lineTo(290, 28);
    ctx.lineTo(170, 44);
    ctx.lineTo(80, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3b4757';
    ctx.fillRect(145, -68, 75, 22);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(165, -62, 38, 4);
    ctx.restore();
  }
}
`;

  const currentCode = activeTab === '3d' ? threeJsModuleCode : canvas2dModuleCode;

  const handleCopy = () => {
    navigator.clipboard.writeText(currentCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownload = () => {
    const filename = activeTab === '3d' ? 'OmegaDestroyer3D.js' : 'OmegaDestroyer2D.js';
    const blob = new Blob([currentCode], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-[#090d14] border border-[#00f0ff]/50 rounded-lg w-full max-w-4xl max-h-[88vh] flex flex-col shadow-[0_0_35px_rgba(0,240,255,0.25)] font-mono text-xs">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#162032] bg-[#0c1320]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[#00f0ff]">
              <Code2 className="w-4 h-4" />
              <span className="font-bold tracking-wider">
                BABYLON 5 OMEGA-CLASS DESTROYER JAVASCRIPT MODULE
              </span>
            </div>

            {/* Tab Selector */}
            <div className="flex items-center bg-[#05080e] p-0.5 rounded border border-slate-800 ml-2">
              <button
                onClick={() => setActiveTab('3d')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeTab === '3d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                <span>3D Three.js Module</span>
              </button>
              <button
                onClick={() => setActiveTab('2d')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded transition-colors cursor-pointer text-[11px] ${
                  activeTab === '2d'
                    ? 'bg-[#00f0ff]/20 text-[#00f0ff] border border-[#00f0ff]/40 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>2D Canvas Module</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#00f0ff]/20 border border-[#00f0ff] text-[#00f0ff] hover:bg-[#00f0ff]/30 transition-colors cursor-pointer text-[11px]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Code'}
            </button>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer text-[11px]"
            >
              <Download className="w-3.5 h-3.5" />
              Download .js
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Verification Summary Banner */}
        <div className="bg-[#05080e] px-4 py-2 border-b border-[#162032] flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="text-emerald-400 font-bold">✓ PARENT SCENE GROUP</span>
            <span className="text-emerald-400 font-bold">✓ STATIC HULL (FORWARD & AFT)</span>
            <span className="text-[#00f0ff] font-bold">✓ ROTATING DRUM (Z-AXIS)</span>
            <span className="text-purple-400 font-bold">✓ ORBIT CAMERA CONTROLLER</span>
          </div>
          <div className="text-slate-500">
            {activeTab === '3d' ? 'Three.js via CDN (ES6 Module)' : 'Pure HTML5 Canvas 2D'}
          </div>
        </div>

        {/* Code View Area */}
        <div className="flex-1 overflow-auto p-4 bg-[#030508] text-slate-300 font-mono text-[11px] leading-relaxed select-text">
          <pre className="overflow-x-auto whitespace-pre">
            <code>{currentCode}</code>
          </pre>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-[#162032] bg-[#0c1320] flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-[#00f0ff]" />
            <span>
              {activeTab === '3d'
                ? 'Three.js ES6 module ready for web import or browser script tag.'
                : 'Standalone 2D Canvas script ready for zero-dependency execution.'}
            </span>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
