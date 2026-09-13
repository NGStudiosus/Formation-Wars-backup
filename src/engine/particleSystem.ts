import { SceneMode } from '../types';

export interface Attractor {
  x: number;
  y: number;
  active: boolean;
  radius: number;
  strength: number;
}

export class ParticleSystem {
  // Float32 arrays for high-performance memory cache locality
  public maxParticles: number;
  public activeCount: number;

  // Interleaved or separate arrays:
  // pos: [x, y, z] per particle
  // vel: [vx, vy, vz]
  // color: [r, g, b, a]
  // extra: [size, life, maxLife, type]
  public posX: Float32Array;
  public posY: Float32Array;
  public posZ: Float32Array;
  public velX: Float32Array;
  public velY: Float32Array;
  public velZ: Float32Array;
  public colorR: Float32Array;
  public colorG: Float32Array;
  public colorB: Float32Array;
  public colorA: Float32Array;
  public size: Float32Array;
  public life: Float32Array;
  public maxLife: Float32Array;

  // Ancillary rings / line structures for tactical overlays
  public coreAngle: number = 0;
  public radarAngle: number = 0;
  public attractor: Attractor = { x: 0, y: 0, active: false, radius: 150, strength: 1.2 };

  constructor(maxParticles: number = 30000) {
    this.maxParticles = maxParticles;
    this.activeCount = 3000;

    this.posX = new Float32Array(maxParticles);
    this.posY = new Float32Array(maxParticles);
    this.posZ = new Float32Array(maxParticles);
    this.velX = new Float32Array(maxParticles);
    this.velY = new Float32Array(maxParticles);
    this.velZ = new Float32Array(maxParticles);
    this.colorR = new Float32Array(maxParticles);
    this.colorG = new Float32Array(maxParticles);
    this.colorB = new Float32Array(maxParticles);
    this.colorA = new Float32Array(maxParticles);
    this.size = new Float32Array(maxParticles);
    this.life = new Float32Array(maxParticles);
    this.maxLife = new Float32Array(maxParticles);

    this.initScene('orbital_core', 800, 600);
  }

  public setParticleCount(count: number, width: number, height: number, scene: SceneMode) {
    const clamped = Math.max(100, Math.min(count, this.maxParticles));
    const prevCount = this.activeCount;
    this.activeCount = clamped;

    if (clamped > prevCount) {
      for (let i = prevCount; i < clamped; i++) {
        this.initParticle(i, scene, width, height);
      }
    }
  }

  public initScene(scene: SceneMode, width: number, height: number) {
    for (let i = 0; i < this.activeCount; i++) {
      this.initParticle(i, scene, width, height);
    }
  }

  private initParticle(i: number, scene: SceneMode, width: number, height: number) {
    const cx = width / 2;
    const cy = height / 2;

    switch (scene) {
      case 'omega_destroyer': {
        // Deep space dust & thruster embers
        this.posX[i] = Math.random() * width;
        this.posY[i] = Math.random() * height;
        this.posZ[i] = 0;
        this.velX[i] = -(0.5 + Math.random() * 2.0); // Drift left past the ship
        this.velY[i] = (Math.random() - 0.5) * 0.2;
        this.velZ[i] = 0;
        this.colorR[i] = 0.0;
        this.colorG[i] = 0.8;
        this.colorB[i] = 1.0;
        this.size[i] = 1.0 + Math.random() * 2.0;
        this.colorA[i] = 0.2 + Math.random() * 0.6;
        this.maxLife[i] = 200 + Math.random() * 200;
        this.life[i] = this.maxLife[i];
        break;
      }

      case 'orbital_core': {
        // Orbiting rings and core particulate
        const ringChoice = Math.random();
        let radius: number;
        let speedMult: number;

        if (ringChoice < 0.3) {
          // Central plasma singularity
          radius = Math.random() * 40;
          speedMult = (Math.random() - 0.5) * 4;
        } else if (ringChoice < 0.7) {
          // Inner primary accretion disk
          radius = 60 + Math.random() * 120;
          speedMult = 1.0 / Math.sqrt(radius) * 8;
        } else {
          // Outer containment ring
          radius = 200 + Math.random() * 140;
          speedMult = 1.0 / Math.sqrt(radius) * 6;
        }

        const angle = Math.random() * Math.PI * 2;
        this.posX[i] = cx + Math.cos(angle) * radius;
        this.posY[i] = cy + Math.sin(angle) * radius * 0.7; // slight elliptical tilt
        this.posZ[i] = (Math.random() - 0.5) * 100;

        // Tangential orbital velocity
        const speed = speedMult * (0.8 + Math.random() * 0.4);
        this.velX[i] = -Math.sin(angle) * speed;
        this.velY[i] = Math.cos(angle) * speed * 0.7;
        this.velZ[i] = (Math.random() - 0.5) * 0.4;

        // Color palette: Cyan, Electric Azure, Amber pulse
        if (ringChoice < 0.3) {
          this.colorR[i] = 1.0;
          this.colorG[i] = 0.7;
          this.colorB[i] = 0.2; // Amber/Gold core
          this.size[i] = 2.5 + Math.random() * 3.5;
        } else if (ringChoice < 0.7) {
          this.colorR[i] = 0.0;
          this.colorG[i] = 0.95;
          this.colorB[i] = 1.0; // Bright Cyan
          this.size[i] = 1.5 + Math.random() * 2.5;
        } else {
          this.colorR[i] = 0.3;
          this.colorG[i] = 0.45;
          this.colorB[i] = 1.0; // Deep Cobalt
          this.size[i] = 1.2 + Math.random() * 2.0;
        }

        this.colorA[i] = 0.4 + Math.random() * 0.6;
        this.maxLife[i] = 100 + Math.random() * 300;
        this.life[i] = Math.random() * this.maxLife[i];
        break;
      }

      case 'warp_matrix': {
        // Hyperspace warp tunnel
        const angle = Math.random() * Math.PI * 2;
        const radius = 20 + Math.random() * Math.min(width, height) * 0.45;
        this.posX[i] = cx + Math.cos(angle) * radius;
        this.posY[i] = cy + Math.sin(angle) * radius;
        this.posZ[i] = Math.random() * 1000 + 10; // Z depth

        this.velX[i] = 0;
        this.velY[i] = 0;
        this.velZ[i] = -(4 + Math.random() * 12); // Warp forward speed

        // High-contrast neon blue and violet streaks
        const cRatio = Math.random();
        if (cRatio < 0.6) {
          this.colorR[i] = 0.1;
          this.colorG[i] = 0.8;
          this.colorB[i] = 1.0;
        } else if (cRatio < 0.85) {
          this.colorR[i] = 0.6;
          this.colorG[i] = 0.2;
          this.colorB[i] = 1.0;
        } else {
          this.colorR[i] = 0.0;
          this.colorG[i] = 1.0;
          this.colorB[i] = 0.7; // Emerald tachyon
        }
        this.size[i] = 1.5 + Math.random() * 3.0;
        this.colorA[i] = 0.5 + Math.random() * 0.5;
        this.maxLife[i] = 500;
        this.life[i] = this.maxLife[i];
        break;
      }

      case 'quantum_swarm': {
        // Swarm flocking particles
        this.posX[i] = cx + (Math.random() - 0.5) * width * 0.7;
        this.posY[i] = cy + (Math.random() - 0.5) * height * 0.7;
        this.posZ[i] = 0;

        const dir = Math.random() * Math.PI * 2;
        const speed = 0.5 + Math.random() * 2.0;
        this.velX[i] = Math.cos(dir) * speed;
        this.velY[i] = Math.sin(dir) * speed;
        this.velZ[i] = 0;

        // Phosphor green & cyan bio-cybernetic tones
        if (i % 3 === 0) {
          this.colorR[i] = 0.0;
          this.colorG[i] = 1.0;
          this.colorB[i] = 0.5;
        } else if (i % 3 === 1) {
          this.colorR[i] = 0.0;
          this.colorG[i] = 0.8;
          this.colorB[i] = 1.0;
        } else {
          this.colorR[i] = 0.2;
          this.colorG[i] = 0.5;
          this.colorB[i] = 1.0;
        }

        this.size[i] = 1.8 + Math.random() * 2.5;
        this.colorA[i] = 0.4 + Math.random() * 0.6;
        this.maxLife[i] = 400;
        this.life[i] = this.maxLife[i];
        break;
      }

      case 'vector_grid': {
        // Oscillating topological vector mesh
        this.posX[i] = Math.random() * width;
        this.posY[i] = Math.random() * height;
        this.posZ[i] = (Math.random() - 0.5) * 50;

        this.velX[i] = (Math.random() - 0.5) * 0.6;
        this.velY[i] = (Math.random() - 0.5) * 0.6;
        this.velZ[i] = (Math.random() - 0.5) * 0.2;

        // Tactical amber / emerald warning readouts
        if (Math.random() < 0.2) {
          this.colorR[i] = 1.0;
          this.colorG[i] = 0.3;
          this.colorB[i] = 0.2; // Threat node
          this.size[i] = 3.5;
        } else {
          this.colorR[i] = 0.0;
          this.colorG[i] = 0.8;
          this.colorB[i] = 0.9;
          this.size[i] = 1.5 + Math.random() * 2.0;
        }

        this.colorA[i] = 0.5 + Math.random() * 0.5;
        this.maxLife[i] = 300;
        this.life[i] = this.maxLife[i];
        break;
      }
    }
  }

  public update(
    dt: number,
    width: number,
    height: number,
    scene: SceneMode,
    speedMultiplier: number = 1.0,
    elapsedTime: number = 0
  ) {
    const effectiveDt = Math.min(dt, 0.1) * speedMultiplier;
    const cx = width / 2;
    const cy = height / 2;

    this.coreAngle += effectiveDt * 0.8;
    this.radarAngle = (this.radarAngle + effectiveDt * 1.5) % (Math.PI * 2);

    // Dynamic autonomous attractor orbit if interactive attractor is not placed
    const targetAttractorX = this.attractor.active
      ? this.attractor.x
      : cx + Math.sin(elapsedTime * 0.9) * (width * 0.25);
    const targetAttractorY = this.attractor.active
      ? this.attractor.y
      : cy + Math.cos(elapsedTime * 0.7) * (height * 0.2);

    const count = this.activeCount;

    for (let i = 0; i < count; i++) {
      switch (scene) {
        case 'omega_destroyer': {
          this.posX[i] += this.velX[i] * effectiveDt * 60;
          this.posY[i] += this.velY[i] * effectiveDt * 60;
          if (this.posX[i] < -20) {
            this.posX[i] = width + 20;
            this.posY[i] = Math.random() * height;
          }
          break;
        }

        case 'orbital_core': {
          // Centripetal acceleration & rotation
          const dx = this.posX[i] - cx;
          const dy = (this.posY[i] - cy) / 0.7; // undo tilt for radial math
          const distSq = dx * dx + dy * dy;
          const dist = Math.sqrt(distSq) + 0.001;

          // Tangential orbital velocity update
          const force = 90 / (dist + 30);
          this.velX[i] += (-dy / dist * force - (dx / dist) * 0.15) * effectiveDt * 60;
          this.velY[i] += (dx / dist * force * 0.7 - (dy / dist) * 0.15 * 0.7) * effectiveDt * 60;

          // Drag / damping
          this.velX[i] *= 0.985;
          this.velY[i] *= 0.985;

          this.posX[i] += this.velX[i] * effectiveDt * 60;
          this.posY[i] += this.velY[i] * effectiveDt * 60;

          // Respawn if drifted too far or swallowed into singularity
          if (dist < 15 || dist > Math.max(width, height) * 0.75) {
            this.initParticle(i, scene, width, height);
          }
          break;
        }

        case 'warp_matrix': {
          // Move forward along Z
          this.posZ[i] += this.velZ[i] * effectiveDt * 60;

          // If crossed the near clipping plane, reset to back
          if (this.posZ[i] <= 10) {
            this.posZ[i] = 1000 + Math.random() * 100;
            const angle = Math.random() * Math.PI * 2;
            const radius = 20 + Math.random() * Math.min(width, height) * 0.45;
            this.posX[i] = cx + Math.cos(angle) * radius;
            this.posY[i] = cy + Math.sin(angle) * radius;
          }
          break;
        }

        case 'quantum_swarm': {
          // Gravitational pull toward attractor
          const ax = targetAttractorX - this.posX[i];
          const ay = targetAttractorY - this.posY[i];
          const distSq = ax * ax + ay * ay;
          const dist = Math.sqrt(distSq) + 1.0;

          if (dist < this.attractor.radius * 2.5) {
            const pull = (1.0 / dist) * 80 * this.attractor.strength;
            this.velX[i] += (ax / dist) * pull * effectiveDt * 60;
            this.velY[i] += (ay / dist) * pull * effectiveDt * 60;
          }

          // Subtle turbulence
          const noise = Math.sin(this.posX[i] * 0.01 + elapsedTime) * 0.4;
          this.velY[i] += noise * effectiveDt * 60;

          // Damping
          this.velX[i] *= 0.97;
          this.velY[i] *= 0.97;

          this.posX[i] += this.velX[i] * effectiveDt * 60;
          this.posY[i] += this.velY[i] * effectiveDt * 60;

          // Screen boundaries wrap
          if (this.posX[i] < -20) this.posX[i] = width + 20;
          if (this.posX[i] > width + 20) this.posX[i] = -20;
          if (this.posY[i] < -20) this.posY[i] = height + 20;
          if (this.posY[i] > height + 20) this.posY[i] = -20;
          break;
        }

        case 'vector_grid': {
          // Subtle harmonic wave motion
          const wave = Math.sin(this.posX[i] * 0.02 + elapsedTime * 2) * Math.cos(this.posY[i] * 0.02 + elapsedTime);
          this.posY[i] += (this.velY[i] + wave * 0.8) * effectiveDt * 60;
          this.posX[i] += this.velX[i] * effectiveDt * 60;

          if (this.posX[i] < 0) this.posX[i] = width;
          if (this.posX[i] > width) this.posX[i] = 0;
          if (this.posY[i] < 0) this.posY[i] = height;
          if (this.posY[i] > height) this.posY[i] = 0;
          break;
        }
      }

      // Life decay and subtle pulsing
      this.life[i] -= effectiveDt * 10;
      if (this.life[i] <= 0) {
        this.life[i] = this.maxLife[i];
      }
    }
  }
}
