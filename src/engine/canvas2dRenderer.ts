import { ParticleSystem } from './particleSystem';
import { EngineConfig } from '../types';
import { OmegaDestroyerRenderer } from './omegaDestroyerRenderer';

export class Canvas2DRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null = null;
  public drawCalls: number = 0;
  public versionString: string = 'HTML5 Canvas2D Context';
  private omegaRenderer: OmegaDestroyerRenderer | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  public init(): boolean {
    try {
      this.ctx = this.canvas.getContext('2d', {
        alpha: false,
        desynchronized: true,
      });
      return !!this.ctx;
    } catch (err) {
      console.error('Canvas2D initialization error:', err);
      return false;
    }
  }

  public getOmegaDrumAngle(): number {
    return this.omegaRenderer?.getDrumAngle() ?? 0;
  }

  public render(
    particles: ParticleSystem,
    config: EngineConfig,
    width: number,
    height: number,
    dpr: number
  ): number {
    if (!this.ctx) return 0;
    const ctx = this.ctx;
    this.drawCalls = 0;

    const physWidth = Math.floor(width * dpr);
    const physHeight = Math.floor(height * dpr);

    if (this.canvas.width !== physWidth || this.canvas.height !== physHeight) {
      this.canvas.width = physWidth;
      this.canvas.height = physHeight;
    }

    ctx.save();
    // Scale context according to DPR
    ctx.scale(dpr, dpr);

    if (config.sceneMode === 'omega_destroyer') {
      if (!this.omegaRenderer) {
        this.omegaRenderer = new OmegaDestroyerRenderer(this.canvas, {
          angularVelocity: config.omegaAngularVelocity ?? 0.8,
          rotationDirection: config.omegaRotationDirection ?? 1,
          rotationAxis: config.omegaRotationAxis ?? 'longitudinal',
          stripeContrast: config.omegaStripeContrast ?? 1.0,
          showWindowGrids: config.omegaShowWindowGrids ?? true,
          showWeaponMounts: config.omegaShowWeaponMounts ?? true,
          showThrusters: config.omegaShowThrusters ?? true,
          showSectionBounds: config.omegaShowSectionBounds ?? false,
          showRotationVectors: config.omegaShowRotationVectors ?? false,
          showHudTelemetry: config.showHudGrid ?? true,
        });
      } else {
        this.omegaRenderer.setOptions({
          angularVelocity: (config.omegaAngularVelocity ?? 0.8) * config.simulationSpeed,
          rotationDirection: config.omegaRotationDirection ?? 1,
          rotationAxis: config.omegaRotationAxis ?? 'longitudinal',
          stripeContrast: config.omegaStripeContrast ?? 1.0,
          showWindowGrids: config.omegaShowWindowGrids ?? true,
          showWeaponMounts: config.omegaShowWeaponMounts ?? true,
          showThrusters: config.omegaShowThrusters ?? true,
          showSectionBounds: config.omegaShowSectionBounds ?? false,
          showRotationVectors: config.omegaShowRotationVectors ?? false,
          showHudTelemetry: config.showHudGrid ?? true,
        });
        this.omegaRenderer.setPaused(config.isPaused);
      }

      // Step rotation based on simulation speed if not paused
      if (!config.isPaused) {
        this.omegaRenderer.step(1 / 60);
      } else {
        this.omegaRenderer.render(performance.now());
      }

      ctx.restore();
      this.drawCalls = 72;
      return this.drawCalls;
    }

    // Deep sci-fi backdrop
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, width, height);
    this.drawCalls++;

    // Luminous additive blending for holographic glowing aesthetics
    ctx.globalCompositeOperation = 'lighter';

    const count = particles.activeCount;
    const cx = width / 2;
    const cy = height / 2;

    // 1. Render Overlays / Rings if applicable
    if (config.sceneMode === 'orbital_core') {
      ctx.lineWidth = 1;
      const radii = [70, 140, 220];
      for (const r of radii) {
        ctx.strokeStyle = 'rgba(0, 220, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.7, particles.coreAngle * (r === 140 ? -0.5 : 0.7), 0, Math.PI * 2);
        ctx.stroke();
        this.drawCalls++;
      }
    } else if (config.sceneMode === 'vector_grid') {
      const r = Math.min(width, height) * 0.45;
      const ex = cx + Math.cos(particles.radarAngle) * r;
      const ey = cy + Math.sin(particles.radarAngle) * r;

      const grad = ctx.createLinearGradient(cx, cy, ex, ey);
      grad.addColorStop(0, 'rgba(0, 255, 136, 0.7)');
      grad.addColorStop(1, 'rgba(0, 255, 136, 0.05)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      this.drawCalls++;
    }

    // 2. Render Particles
    // In Canvas2D, batching by approximate color or using fast fillRect/arc gives excellent 60fps performance
    if (config.sceneMode === 'warp_matrix') {
      const fov = 350.0;
      for (let i = 0; i < count; i++) {
        const z = Math.max(particles.posZ[i], 5.0);
        const scale = fov / z;
        const px = cx + (particles.posX[i] - cx) * scale;
        const py = cy + (particles.posY[i] - cy) * scale;

        // Skip particles outside viewport bounds
        if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;

        const pSize = Math.max(0.8, particles.size[i] * scale * 0.8);
        const r = Math.floor(particles.colorR[i] * 255);
        const g = Math.floor(particles.colorG[i] * 255);
        const b = Math.floor(particles.colorB[i] * 255);
        const a = particles.colorA[i];

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawCalls += 1;
    } else {
      // Direct 2D particle rendering with high-speed batched paths
      for (let i = 0; i < count; i++) {
        const px = particles.posX[i];
        const py = particles.posY[i];

        if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;

        const pSize = Math.max(0.8, particles.size[i]);
        const r = Math.floor(particles.colorR[i] * 255);
        const g = Math.floor(particles.colorG[i] * 255);
        const b = Math.floor(particles.colorB[i] * 255);
        const a = particles.colorA[i];

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
        ctx.beginPath();
        ctx.arc(px, py, pSize, 0, Math.PI * 2);
        ctx.fill();
      }
      this.drawCalls += 1;
    }

    // 3. Debug vectors in Canvas2D
    if (config.showDebugVectors) {
      ctx.strokeStyle = 'rgba(255, 180, 0, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const sampleCount = Math.min(120, count);
      for (let i = 0; i < sampleCount; i += 2) {
        const px = particles.posX[i];
        const py = particles.posY[i];
        const vx = particles.velX[i] * 8;
        const vy = particles.velY[i] * 8;
        ctx.moveTo(px, py);
        ctx.lineTo(px + vx, py + vy);
      }
      ctx.stroke();
      this.drawCalls++;
    }

    ctx.restore();
    return this.drawCalls;
  }

  public dispose() {
    this.ctx = null;
  }
}
