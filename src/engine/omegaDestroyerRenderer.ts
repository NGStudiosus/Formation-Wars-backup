/**
 * Babylon 5 Omega-Class Destroyer - Procedural 2D Canvas Renderer Module
 *
 * Visual Specifications:
 * - Forward Section: Tapered command superstructure with bridge details and weapon mounts. Completely static.
 * - Midsection Drum: Distinct cylindrical habitat section positioned between the forward hull and rear engines.
 *   Features high-contrast vertical stripes and window grids so rotational motion is immediately visible.
 * - Aft Section: Heavy engineering block with primary thruster nozzles. Completely static.
 *
 * Animation Mechanics:
 * - requestAnimationFrame loop where ONLY the midsection drum rotates along its local central axis
 *   at a constant, configurable angular velocity.
 * - Forward and aft sections exhibit strictly ZERO rotation and ZERO positional drift.
 */

export interface OmegaDestroyerOptions {
  /** Angular velocity of the midsection drum in radians per second (default: 0.8 rad/s ~ 7.64 RPM) */
  angularVelocity: number;
  /** Rotational direction: 1 for forward/clockwise, -1 for reverse */
  rotationDirection: 1 | -1;
  /** Axis of rotational projection: 'longitudinal' (canonical B5 roll axis) or 'transverse' (carousel view) */
  rotationAxis: 'longitudinal' | 'transverse';
  /** Contrast multiplier for drum vertical stripes and hazard chevrons (0.2 to 2.0, default: 1.0) */
  stripeContrast: number;
  /** Enable glowing window grid illumination (default: true) */
  showWindowGrids: boolean;
  /** Enable heavy plasma & pulse weapon mounts on dorsal and ventral hulls (default: true) */
  showWeaponMounts: boolean;
  /** Enable primary thruster ion/plasma exhaust flame animation (default: true) */
  showThrusters: boolean;
  /** Enable subtle deep-space parallax starfield in background (default: true) */
  showStarfield: boolean;
  /** Display telemetry / lock status overlay directly on canvas (default: true) */
  showHudTelemetry: boolean;
  /** Display section boundary bounding boxes proving zero rotation/drift (default: false) */
  showSectionBounds: boolean;
  /** Display rotation vector indicator around the drum (default: false) */
  showRotationVectors: boolean;
  /** Overall scale factor (1.0 = auto-fit canvas with margin) */
  scale: number;
  /** Ship designation name stenciled on the command hull */
  shipName: string;
  /** Base hull primary plate color */
  hullColor: string;
  /** Secondary darker armor plate color */
  armorColor: string;
  /** Primary Earth Alliance navy accent color */
  accentColor: string;
}

export interface SectionTelemetry {
  name: string;
  rotationRad: number;
  rotationDeg: number;
  driftX: number;
  driftY: number;
  isStatic: boolean;
}

export interface OmegaRendererTelemetry {
  fps: number;
  deltaTimeMs?: number;
  drumAngleRad: number;
  drumAngleDeg: number;
  angularVelocityRadPerSec: number;
  rpm: number;
  forwardSection: SectionTelemetry;
  midsectionDrum: SectionTelemetry;
  aftSection: SectionTelemetry;
  viewportWidth: number;
  viewportHeight: number;
}

export const DEFAULT_OMEGA_OPTIONS: OmegaDestroyerOptions = {
  angularVelocity: 0.8, // ~7.64 RPM
  rotationDirection: 1,
  rotationAxis: 'longitudinal',
  stripeContrast: 1.0,
  showWindowGrids: true,
  showWeaponMounts: true,
  showThrusters: true,
  showStarfield: true,
  showHudTelemetry: true,
  showSectionBounds: false,
  showRotationVectors: false,
  scale: 1.0,
  shipName: 'EAS AGAMEMNON • OMEGA-CLASS',
  hullColor: '#363f4e',
  armorColor: '#222935',
  accentColor: '#1a4472',
};

export class OmegaDestroyerRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private options: OmegaDestroyerOptions;

  // Animation loop management
  private animFrameId: number | null = null;
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private lastTimestamp: number = 0;

  // Rotational state: ONLY the drum angle changes!
  private drumAngle: number = 0;

  // Static section locks: Guaranteed strictly 0 drift and 0 rotation
  public readonly forwardSectionState: SectionTelemetry = {
    name: 'Forward Command Superstructure',
    rotationRad: 0,
    rotationDeg: 0,
    driftX: 0,
    driftY: 0,
    isStatic: true,
  };

  public readonly aftSectionState: SectionTelemetry = {
    name: 'Aft Engineering & Thrusters',
    rotationRad: 0,
    rotationDeg: 0,
    driftX: 0,
    driftY: 0,
    isStatic: true,
  };

  // Telemetry tracking
  private currentFps: number = 60;
  private frameCount: number = 0;
  private lastFpsUpdateTime: number = 0;

  // Background stars cache
  private stars: Array<{ x: number; y: number; size: number; alpha: number; speed: number }> = [];

  // Callback for telemetry
  public onTelemetry?: (telemetry: OmegaRendererTelemetry) => void;

  constructor(canvas: HTMLCanvasElement, options?: Partial<OmegaDestroyerOptions>) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!context) {
      throw new Error('OmegaDestroyerRenderer: Failed to acquire 2D Canvas Rendering Context.');
    }
    this.ctx = context;
    this.options = { ...DEFAULT_OMEGA_OPTIONS, ...options };

    this.initStars(150);
  }

  /**
   * Initializes background parallax star coordinates
   */
  private initStars(count: number) {
    this.stars = [];
    for (let i = 0; i < count; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        size: 0.5 + Math.random() * 1.8,
        alpha: 0.2 + Math.random() * 0.8,
        speed: 0.05 + Math.random() * 0.2,
      });
    }
  }

  /**
   * Starts the internal requestAnimationFrame loop
   */
  public start(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  /**
   * Stops/pauses the animation loop
   */
  public stop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.isRunning = false;
  }

  /**
   * Toggles pause state without destroying loop timing
   */
  public togglePause(): boolean {
    this.isPaused = !this.isPaused;
    return this.isPaused;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  /**
   * Updates configurable angular velocity of the rotating drum
   * @param radPerSec Angular velocity in radians per second
   */
  public setAngularVelocity(radPerSec: number): void {
    this.options.angularVelocity = radPerSec;
  }

  public getAngularVelocity(): number {
    return this.options.angularVelocity;
  }

  /**
   * Returns current rotation angle of the midsection drum in radians
   */
  public getDrumAngle(): number {
    return this.drumAngle;
  }

  /**
   * Updates renderer configuration options
   */
  public setOptions(newOptions: Partial<OmegaDestroyerOptions>): void {
    this.options = { ...this.options, ...newOptions };
  }

  public getOptions(): OmegaDestroyerOptions {
    return { ...this.options };
  }

  /**
   * Handles canvas resize ensuring crisp Hi-DPI scaling
   */
  public resize(width?: number, height?: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = width || this.canvas.clientWidth || 800;
    const h = height || this.canvas.clientHeight || 450;

    const physW = Math.floor(w * dpr);
    const physH = Math.floor(h * dpr);

    if (this.canvas.width !== physW || this.canvas.height !== physH) {
      this.canvas.width = physW;
      this.canvas.height = physH;
    }
  }

  /**
   * Single-step physics simulation
   */
  public step(dt: number = 1 / 60): void {
    const direction = this.options.rotationDirection;
    const deltaAngle = this.options.angularVelocity * dt * direction;
    this.drumAngle = (this.drumAngle + deltaAngle) % (Math.PI * 2);
    if (this.drumAngle < 0) this.drumAngle += Math.PI * 2;
    this.render();
  }

  /**
   * The core requestAnimationFrame animation loop
   */
  private loop = (timestamp: number) => {
    if (!this.isRunning) return;
    this.animFrameId = requestAnimationFrame(this.loop);

    if (this.lastTimestamp === 0) {
      this.lastTimestamp = timestamp;
      return;
    }

    const deltaMs = timestamp - this.lastTimestamp;
    this.lastTimestamp = timestamp;
    const dt = Math.min(deltaMs / 1000, 0.1); // Clamp against large tab switch stutters

    // FPS measurement
    this.frameCount++;
    if (timestamp - this.lastFpsUpdateTime > 500) {
      this.currentFps = Math.round((this.frameCount * 1000) / (timestamp - this.lastFpsUpdateTime));
      this.frameCount = 0;
      this.lastFpsUpdateTime = timestamp;
    }

    // Advance ONLY the midsection drum's rotation if not paused
    if (!this.isPaused) {
      const direction = this.options.rotationDirection;
      const deltaAngle = this.options.angularVelocity * dt * direction;
      this.drumAngle = (this.drumAngle + deltaAngle) % (Math.PI * 2);
      if (this.drumAngle < 0) this.drumAngle += Math.PI * 2;
    }

    // Render current frame
    this.render(timestamp);

    // Emit telemetry
    if (this.onTelemetry) {
      const rpm = (this.options.angularVelocity / (Math.PI * 2)) * 60 * this.options.rotationDirection;
      this.onTelemetry({
        fps: this.currentFps,
        deltaTimeMs: Math.round(deltaMs * 10) / 10,
        drumAngleRad: this.drumAngle,
        drumAngleDeg: (this.drumAngle * 180) / Math.PI,
        angularVelocityRadPerSec: this.options.angularVelocity,
        rpm,
        forwardSection: { ...this.forwardSectionState },
        midsectionDrum: {
          name: 'Midsection Rotating Habitat Drum',
          rotationRad: this.drumAngle,
          rotationDeg: (this.drumAngle * 180) / Math.PI,
          driftX: 0,
          driftY: 0,
          isStatic: false,
        },
        aftSection: { ...this.aftSectionState },
        viewportWidth: this.canvas.clientWidth || 800,
        viewportHeight: this.canvas.clientHeight || 450,
      });
    }
  };

  /**
   * Main render method. Can also be called directly with an external canvas context.
   */
  public render(timestamp: number = performance.now()): void {
    const ctx = this.ctx;
    const canvas = this.canvas;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || canvas.width / dpr || 800;
    const height = canvas.clientHeight || canvas.height / dpr || 450;

    const physW = Math.floor(width * dpr);
    const physH = Math.floor(height * dpr);

    if (canvas.width !== physW || canvas.height !== physH) {
      canvas.width = physW;
      canvas.height = physH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Deep Space Backdrop
    this.drawDeepSpace(ctx, width, height, timestamp);

    // 2. Compute Ship Dimensions & Transform
    // The ship is centered horizontally and vertically
    const baseShipLength = 760;
    const baseShipHeight = 160;
    const marginRatio = 0.88;
    const autoScale = Math.min((width * marginRatio) / baseShipLength, (height * marginRatio) / baseShipHeight);
    const currentScale = autoScale * this.options.scale;

    const centerX = width / 2;
    const centerY = height / 2;

    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.scale(currentScale, currentScale);

    // Profile geometry anchors (relative to ship center: (0, 0))
    // Total ship length: ~760 units
    // Aft section: -380 to -160 (length 220)
    // Midsection drum: -160 to +80 (length 240, drum radius: 64)
    // Forward section: +80 to +380 (length 300)
    const aftBounds = { x1: -380, x2: -160, y1: -72, y2: 72 };
    const midBounds = { x1: -160, x2: 80, y1: -68, y2: 68 };
    const forwardBounds = { x1: 80, x2: 380, y1: -65, y2: 65 };

    // 3. Central Titanium Spine & Bearing Hubs (Back Layer)
    this.drawCentralSpine(ctx, aftBounds, midBounds, forwardBounds);

    // 4. Aft Section (Static: 0 drift, 0 rotation)
    // Draw primary thrusters & heavy engineering reactor block
    this.drawAftSection(ctx, aftBounds, timestamp);

    // 5. Midsection Drum (Rotating Habitat Section with high-contrast stripes and window grids)
    this.drawMidsectionDrum(ctx, midBounds, timestamp);

    // 6. Forward Section (Static: 0 drift, 0 rotation)
    // Draw command superstructure, bridge tower, and weapon mounts
    this.drawForwardSection(ctx, forwardBounds, timestamp);

    // 7. Debug Overlays (Bounding Boxes & Rotation Vectors)
    if (this.options.showSectionBounds) {
      this.drawDebugSectionBounds(ctx, aftBounds, midBounds, forwardBounds);
    }

    if (this.options.showRotationVectors) {
      this.drawRotationVectors(ctx, midBounds);
    }

    ctx.restore(); // Restore ship transform

    // 8. On-Canvas Tactical HUD Telemetry
    if (this.options.showHudTelemetry) {
      this.drawHudOverlay(ctx, width, height);
    }

    ctx.restore(); // Restore DPR scale
  }

  /**
   * Procedural Deep Space Starfield with subtle nebular dusting
   */
  private drawDeepSpace(ctx: CanvasRenderingContext2D, width: number, height: number, timestamp: number): void {
    // Deep cosmic gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, '#04070d');
    bgGrad.addColorStop(0.5, '#070c16');
    bgGrad.addColorStop(1, '#03050a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    if (!this.options.showStarfield) return;

    // Distant subtle nebula cloud
    const nGrad = ctx.createRadialGradient(width * 0.7, height * 0.35, 20, width * 0.7, height * 0.35, width * 0.6);
    nGrad.addColorStop(0, 'rgba(18, 42, 80, 0.18)');
    nGrad.addColorStop(0.5, 'rgba(8, 24, 48, 0.08)');
    nGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nGrad;
    ctx.fillRect(0, 0, width, height);

    // Stars
    ctx.fillStyle = '#ffffff';
    const drift = (timestamp * 0.00002) % 1;
    for (const s of this.stars) {
      const sx = ((s.x - drift * s.speed + 1) % 1) * width;
      const sy = s.y * height;
      ctx.globalAlpha = s.alpha * (0.85 + Math.sin(timestamp * 0.002 + s.x * 50) * 0.15);
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
  }

  /**
   * Central longitudinal structural spine passing through the entire ship.
   */
  private drawCentralSpine(
    ctx: CanvasRenderingContext2D,
    aft: { x1: number; x2: number },
    mid: { x1: number; x2: number },
    fwd: { x1: number; x2: number }
  ): void {
    ctx.save();
    // Heavy structural keel / spine running from aft into forward command section
    const spineGrad = ctx.createLinearGradient(0, -14, 0, 14);
    spineGrad.addColorStop(0, '#1d232c');
    spineGrad.addColorStop(0.3, '#3b4554');
    spineGrad.addColorStop(0.7, '#2a333f');
    spineGrad.addColorStop(1, '#11151c');

    ctx.fillStyle = spineGrad;
    ctx.strokeStyle = '#0e1218';
    ctx.lineWidth = 1.5;

    // Main spine bar
    ctx.beginPath();
    ctx.rect(aft.x2 - 10, -12, (fwd.x1 - aft.x2) + 20, 24);
    ctx.fill();
    ctx.stroke();

    // Internal longitudinal reinforcing ribs visible through cutaways
    ctx.strokeStyle = '#5a687d';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mid.x1, -5);
    ctx.lineTo(mid.x2, -5);
    ctx.moveTo(mid.x1, 5);
    ctx.lineTo(mid.x2, 5);
    ctx.stroke();

    // Forward and Aft Static Bearing Collars (Magnetic seal rings)
    // Aft Collar (Non-rotating interface)
    this.drawBearingCollar(ctx, mid.x1, -38, 20, 76);
    // Forward Collar (Non-rotating interface)
    this.drawBearingCollar(ctx, mid.x2 - 20, -38, 20, 76);

    ctx.restore();
  }

  /**
   * Static bearing collar mounting the rotating drum to the stationary hull
   */
  private drawBearingCollar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    const bGrad = ctx.createLinearGradient(0, y, 0, y + h);
    bGrad.addColorStop(0, '#2b3442');
    bGrad.addColorStop(0.3, '#56657a');
    bGrad.addColorStop(0.5, '#3a4454');
    bGrad.addColorStop(1, '#1a202a');

    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#0f141c';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // Magnetic seal groove lines
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x + 5, y + 6);
    ctx.lineTo(x + 5, y + h - 6);
    ctx.moveTo(x + w - 5, y + 6);
    ctx.lineTo(x + w - 5, y + h - 6);
    ctx.stroke();
    ctx.globalAlpha = 1.0;
  }

  // =========================================================================
  // 1. FORWARD SECTION (Strictly Static: 0 drift, 0 rotation)
  // =========================================================================
  private drawForwardSection(
    ctx: CanvasRenderingContext2D,
    bounds: { x1: number; x2: number; y1: number; y2: number },
    timestamp: number
  ): void {
    ctx.save();
    // GUARANTEED ZERO ROTATION & ZERO DRIFT:
    // No rotation or translation transforms applied to forward section.
    const bx = bounds.x1; // +80
    const ex = bounds.x2; // +380
    const len = ex - bx;  // 300

    // Primary armor gradient
    const hullGrad = ctx.createLinearGradient(0, bounds.y1, 0, bounds.y2);
    hullGrad.addColorStop(0, '#4a576b');
    hullGrad.addColorStop(0.25, '#364050');
    hullGrad.addColorStop(0.5, '#28313e');
    hullGrad.addColorStop(0.8, '#1e2530');
    hullGrad.addColorStop(1, '#151a22');

    // 1. Tapered Main Superstructure Hull Wedge
    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#0d1218';
    ctx.lineWidth = 2;

    ctx.beginPath();
    // Dorsal line tapering forward
    ctx.moveTo(bx, -42);
    ctx.lineTo(bx + len * 0.35, -46); // Slight rise toward bridge base
    ctx.lineTo(bx + len * 0.70, -28); // Tapering prow
    ctx.lineTo(ex - 15, -12);         // Forward prow slope
    ctx.lineTo(ex, 0);                // Sensor nose tip (Ram-bow)
    ctx.lineTo(ex - 15, 12);          // Ventral prow slope
    ctx.lineTo(bx + len * 0.70, 28);  // Ventral keel
    ctx.lineTo(bx + len * 0.30, 44);  // Ventral hangar bay
    ctx.lineTo(bx, 40);               // Aft joint
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Multi-tier Armor Plating & Panel Grooves (Distinctive Omega chamfered panels)
    ctx.fillStyle = '#2f3846';
    ctx.strokeStyle = '#181f28';
    ctx.lineWidth = 1;

    // Dorsal armor slab
    ctx.beginPath();
    ctx.moveTo(bx + 20, -40);
    ctx.lineTo(bx + len * 0.34, -44);
    ctx.lineTo(bx + len * 0.60, -30);
    ctx.lineTo(bx + len * 0.60, -18);
    ctx.lineTo(bx + 20, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Ventral armor slab
    ctx.beginPath();
    ctx.moveTo(bx + 20, 18);
    ctx.lineTo(bx + len * 0.55, 18);
    ctx.lineTo(bx + len * 0.65, 26);
    ctx.lineTo(bx + len * 0.30, 40);
    ctx.lineTo(bx + 20, 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Earth Alliance Navy Blue Accent Stripe
    ctx.fillStyle = this.options.accentColor;
    ctx.beginPath();
    ctx.moveTo(bx + 40, -16);
    ctx.lineTo(bx + len * 0.75, -16);
    ctx.lineTo(bx + len * 0.78, -10);
    ctx.lineTo(bx + 40, -10);
    ctx.closePath();
    ctx.fill();

    // 3. Command Bridge Citadel (Elevated superstructure on dorsal spine)
    const bridgeX = bx + len * 0.22;
    const bridgeY = -46;
    const bridgeW = 75;
    const bridgeH = 22;

    const bridgeGrad = ctx.createLinearGradient(0, bridgeY - bridgeH, 0, bridgeY);
    bridgeGrad.addColorStop(0, '#59697f');
    bridgeGrad.addColorStop(0.5, '#3b4757');
    bridgeGrad.addColorStop(1, '#232b35');

    ctx.fillStyle = bridgeGrad;
    ctx.strokeStyle = '#0f141a';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(bridgeX, bridgeY);
    ctx.lineTo(bridgeX + 15, bridgeY - bridgeH);
    ctx.lineTo(bridgeX + bridgeW - 12, bridgeY - bridgeH);
    ctx.lineTo(bridgeX + bridgeW, bridgeY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bridge Observation Viewports / Command Deck Slits (Glowing Cyan/Amber)
    ctx.fillStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 6;
    ctx.fillRect(bridgeX + 22, bridgeY - bridgeH + 6, bridgeW - 38, 3.5);
    ctx.shadowBlur = 0;

    // Tactical Antennae & Comm Masts on Bridge
    ctx.strokeStyle = '#8a99ad';
    ctx.lineWidth = 1.5;
    // Primary comm mast
    ctx.beginPath();
    ctx.moveTo(bridgeX + 32, bridgeY - bridgeH);
    ctx.lineTo(bridgeX + 32, bridgeY - bridgeH - 18);
    ctx.lineTo(bridgeX + 38, bridgeY - bridgeH - 14);
    // Secondary sensor spike
    ctx.moveTo(bridgeX + 48, bridgeY - bridgeH);
    ctx.lineTo(bridgeX + 48, bridgeY - bridgeH - 12);
    ctx.stroke();

    // Phased-array sensor dome
    ctx.fillStyle = '#1c222b';
    ctx.beginPath();
    ctx.arc(bridgeX + bridgeW - 18, bridgeY - bridgeH + 2, 4, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // 4. Heavy Weapon Mounts (Dorsal & Ventral Heavy Pulse Beam Turrets)
    if (this.options.showWeaponMounts) {
      // Dorsal Main Weapon Turret
      this.drawWeaponTurret(ctx, bx + len * 0.48, -35, -1, 'dorsal');
      // Ventral Main Weapon Turret
      this.drawWeaponTurret(ctx, bx + len * 0.48, 31, 1, 'ventral');
      // Forward Point Defense Turret Blisters
      this.drawPointDefenseBlister(ctx, bx + len * 0.72, -22, -1);
      this.drawPointDefenseBlister(ctx, bx + len * 0.72, 22, 1);
    }

    // 5. Ventral Starfury Fighter Launch Bay Chute
    const hangarX = bx + len * 0.15;
    const hangarY = 32;
    const hangarW = 55;
    const hangarH = 14;

    ctx.fillStyle = '#0a0e14';
    ctx.strokeStyle = '#ffb700';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(hangarX, hangarY, hangarW, hangarH);
    ctx.fill();
    ctx.stroke();

    // Internal yellow launch bay guide lights
    ctx.fillStyle = '#ffb700';
    for (let i = 0; i < 4; i++) {
      const lx = hangarX + 8 + i * 12;
      ctx.fillRect(lx, hangarY + 4, 3, 6);
    }

    // 6. Hull Registry Stenciling ("EAS AGAMEMNON")
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#9cb1cc';
    ctx.fillText(this.options.shipName, bx + 55, -2);

    ctx.font = '6px monospace';
    ctx.fillStyle = '#65778f';
    ctx.fillText('EARTH DEFENSE FORCE // NAVAL COMMAND', bx + 55, 8);

    // Forward nose sensor cluster
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(ex - 4, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Heavy double-barreled plasma / pulse cannon turret
   */
  private drawWeaponTurret(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    directionY: 1 | -1,
    label: string
  ): void {
    ctx.save();
    // Turret Barbette / Base Ring
    ctx.fillStyle = '#1e242d';
    ctx.strokeStyle = '#0d1217';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(x - 14, y, 28, directionY * 6);
    ctx.fill();
    ctx.stroke();

    // Turret Armored Cap / Gimbal Housing
    const capY = y + directionY * 6;
    ctx.fillStyle = '#394556';
    ctx.beginPath();
    ctx.moveTo(x - 11, capY);
    ctx.lineTo(x - 8, capY + directionY * 8);
    ctx.lineTo(x + 8, capY + directionY * 8);
    ctx.lineTo(x + 11, capY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin Gun Barrels (slanted slightly forward)
    ctx.strokeStyle = '#181e26';
    ctx.lineWidth = 3;
    const barrelLength = 22;
    const angleOffset = directionY * -0.15; // Pointing forward/outward

    // Barrel 1
    ctx.beginPath();
    ctx.moveTo(x + 2, capY + directionY * 4);
    ctx.lineTo(x + 2 + barrelLength, capY + directionY * 4 + Math.sin(angleOffset) * barrelLength);
    ctx.stroke();

    // Barrel 2
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#5a6b82';
    ctx.beginPath();
    ctx.moveTo(x + 3, capY + directionY * 4);
    ctx.lineTo(x + 3 + barrelLength, capY + directionY * 4 + Math.sin(angleOffset) * barrelLength);
    ctx.stroke();

    // Muzzle flash arrestor
    ctx.fillStyle = '#0f141a';
    ctx.fillRect(x + 2 + barrelLength - 3, (capY + directionY * 4 + Math.sin(angleOffset) * barrelLength) - 2.5, 4, 5);

    ctx.restore();
  }

  /**
   * Point defense pulse laser blister
   */
  private drawPointDefenseBlister(ctx: CanvasRenderingContext2D, x: number, y: number, directionY: 1 | -1): void {
    ctx.fillStyle = '#202732';
    ctx.strokeStyle = '#0e1218';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Needle emitter
    ctx.strokeStyle = '#9bb0cc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7, y + directionY * 5);
    ctx.stroke();
  }

  // =========================================================================
  // 2. MIDSECTION DRUM (Rotates along local central axis at angular velocity)
  // =========================================================================
  private drawMidsectionDrum(
    ctx: CanvasRenderingContext2D,
    bounds: { x1: number; x2: number; y1: number; y2: number },
    timestamp: number
  ): void {
    ctx.save();
    const drumX = bounds.x1 + 18;
    const drumW = bounds.x2 - bounds.x1 - 36; // ~204 width
    const drumR = 64;                         // Radius of cylinder
    const centerY = 0;                        // Longitudinal central axis is y = 0
    const angle = this.drumAngle;             // Configured rotation angle

    // Clip to drum silhouette region with soft chamfered outer caps
    ctx.save();
    ctx.beginPath();
    ctx.rect(drumX, centerY - drumR, drumW, drumR * 2);
    ctx.clip();

    // 1. Base Cylindrical Surface with 3D Lambertian Shading
    // Light source comes from top-front: light vector [0, -0.4, 0.9]
    const drumBaseGrad = ctx.createLinearGradient(0, centerY - drumR, 0, centerY + drumR);
    drumBaseGrad.addColorStop(0, '#1c222b');   // Top rim shadow
    drumBaseGrad.addColorStop(0.2, '#384353'); // Highlight crest
    drumBaseGrad.addColorStop(0.5, '#2c3542'); // Center equator
    drumBaseGrad.addColorStop(0.8, '#1e242d'); // Lower limb
    drumBaseGrad.addColorStop(1, '#0e1218');   // Bottom rim shadow

    ctx.fillStyle = drumBaseGrad;
    ctx.fillRect(drumX, centerY - drumR, drumW, drumR * 2);

    // 2. ROTATIONAL ANIMATION: High-Contrast Vertical Stripes & Window Grids
    // The drum rotates along its central longitudinal axis.
    if (this.options.rotationAxis === 'longitudinal') {
      this.drawLongitudinalDrumSurface(ctx, drumX, drumW, drumR, centerY, angle);
    } else {
      this.drawTransverseDrumSurface(ctx, drumX, drumW, drumR, centerY, angle);
    }

    ctx.restore(); // Remove drum clip

    // 3. Outer Rotating Longitudinal Trusses & Counter-Weight Pods
    // In B5 canon, the Omega drum has 4 heavy longitudinal girder trusses
    // mounted at 90° intervals on the outside of the drum.
    this.drawRotatingExternalTrusses(ctx, drumX, drumW, drumR, centerY, angle);

    // 4. Rotating End-Cap Structural Spokes
    this.drawRotatingSpokes(ctx, drumX, centerY, drumR, angle);
    this.drawRotatingSpokes(ctx, drumX + drumW, centerY, drumR, angle);

    // 5. Outer Armored Retaining Rings (Stationary or semi-protective frame rings)
    this.drawDrumRetainingRings(ctx, drumX, drumW, drumR, centerY);

    ctx.restore();
  }

  /**
   * Draws rotating surface for canonical longitudinal roll-axis rotation.
   * Features high-contrast vertical stripes, hazard chevrons, and window grids
   * that roll smoothly across the cylinder with realistic 3D foreshortening.
   */
  private drawLongitudinalDrumSurface(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    r: number,
    cy: number,
    theta: number
  ): void {
    const contrast = this.options.stripeContrast;

    // A. Longitudinal Panel Slices & Rotating Window Deck Tiers
    // We model 16 longitudinal sector panels around the circumference (every 22.5°)
    const numSectors = 16;
    const sectorAngle = (Math.PI * 2) / numSectors;

    for (let s = 0; s < numSectors; s++) {
      const phi = s * sectorAngle + theta;
      const nextPhi = phi + sectorAngle;

      const cosMid = Math.cos(phi + sectorAngle * 0.5);
      // Only draw sectors on the visible front hemisphere (cos > 0)
      if (cosMid <= -0.05) continue;

      const y1 = cy + r * Math.sin(phi);
      const y2 = cy + r * Math.sin(nextPhi);
      const minY = Math.min(y1, y2);
      const maxY = Math.max(y1, y2);
      const height = maxY - minY;

      if (height < 0.5) continue;

      // Surface normal depth factor [0..1]
      const depthFactor = Math.max(0, cosMid);

      // Alternating high-contrast sector patterns
      const isEven = s % 2 === 0;
      const isAccent = s % 4 === 0;
      const isHazard = s % 8 === 2;

      let rVal = 42;
      let gVal = 50;
      let bVal = 62;

      if (isHazard) {
        // High-contrast industrial warning sector (yellow/charcoal)
        rVal = Math.floor(180 * contrast + 40);
        gVal = Math.floor(150 * contrast + 40);
        bVal = 25;
      } else if (isAccent) {
        // High-contrast Earth Alliance white/light plate
        rVal = Math.floor(140 * contrast + 50);
        gVal = Math.floor(150 * contrast + 55);
        bVal = Math.floor(170 * contrast + 65);
      } else if (isEven) {
        // Darker ballistic armor
        rVal = Math.floor(22 / contrast);
        gVal = Math.floor(28 / contrast);
        bVal = Math.floor(36 / contrast);
      }

      // Apply 3D cylindrical lighting
      const light = 0.35 + depthFactor * 0.65;
      ctx.fillStyle = `rgb(${Math.floor(rVal * light)}, ${Math.floor(gVal * light)}, ${Math.floor(bVal * light)})`;
      ctx.fillRect(x, minY, w, height);

      // Panel seam groove
      ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
      ctx.fillRect(x, minY, w, 1);

      // B. High-Contrast Window Grids along this sector
      if (this.options.showWindowGrids && height > 3 && depthFactor > 0.2) {
        const numWindowsAcross = 18;
        const winW = (w - 20) / numWindowsAcross;
        const winH = Math.min(height * 0.5, 3.5);
        const winY = minY + (height - winH) * 0.5;

        for (let wi = 0; wi < numWindowsAcross; wi++) {
          // Window clusters with intermittent dark structural bulkheads
          if (wi % 3 === 2) continue; // Bulkhead divider

          const winX = x + 10 + wi * winW + winW * 0.15;
          const actualWinW = winW * 0.7;

          // Glowing Habitat Windows (warm amber & habitat cyan)
          const isCyan = (s + wi) % 5 === 0;
          const windowAlpha = depthFactor * (0.65 + Math.sin(theta * 2 + wi) * 0.1);

          ctx.fillStyle = isCyan
            ? `rgba(0, 240, 255, ${windowAlpha})`
            : `rgba(255, 200, 80, ${windowAlpha})`;
          ctx.fillRect(winX, winY, actualWinW, winH);
        }
      }
    }

    // C. Distinct High-Contrast Vertical Bands / Stripes
    // The prompt specifies: "This drum must feature high-contrast vertical stripes or window grids
    // so rotational motion is immediately visible."
    // In addition to the rolling sectors and window grids, we render bold vertical girth bands
    // with rotating chevron/texture modulations!
    const stripeCols = 7;
    const colWidth = w / stripeCols;

    for (let c = 0; c < stripeCols; c++) {
      const colX = x + c * colWidth;

      // Alternating contrast vertical bands
      if (c % 2 === 1) {
        ctx.fillStyle = `rgba(0, 0, 0, ${0.28 * contrast})`;
        ctx.fillRect(colX, cy - r, colWidth, r * 2);
      }

      // Vertical structural stanchion divider
      ctx.fillStyle = 'rgba(15, 20, 28, 0.8)';
      ctx.fillRect(colX, cy - r, 2.5, r * 2);

      // High-contrast rotating diagonal chevron warning stripes on vertical band #2 and #5
      if (c === 1 || c === 5) {
        this.drawRotatingChevronsOnBand(ctx, colX, colWidth, r, cy, theta, contrast);
      }
    }

    // D. Outer Cylindrical Highlight and Shadow (volumetric depth)
    const overlayGrad = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    overlayGrad.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
    overlayGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.12)');
    overlayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    overlayGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0.35)');
    overlayGrad.addColorStop(1, 'rgba(0, 0, 0, 0.7)');

    ctx.fillStyle = overlayGrad;
    ctx.fillRect(x, cy - r, w, r * 2);
  }

  /**
   * Rotating diagonal hazard chevrons painted on a vertical drum band.
   * As the drum rotates, these chevrons visibly travel across the vertical column.
   */
  private drawRotatingChevronsOnBand(
    ctx: CanvasRenderingContext2D,
    bx: number,
    bw: number,
    r: number,
    cy: number,
    theta: number,
    contrast: number
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bx, cy - r, bw, r * 2);
    ctx.clip();

    const numChevrons = 12;
    for (let i = -2; i < numChevrons + 2; i++) {
      // Angle for this chevron strip
      const phi = (i / numChevrons) * Math.PI * 2 + theta;
      const cosZ = Math.cos(phi);
      if (cosZ < 0) continue; // Behind cylinder

      const y = cy + r * Math.sin(phi);
      const chevronH = Math.max(2, 6 * cosZ);

      // Stark hazard yellow
      ctx.fillStyle = `rgba(255, 210, 0, ${0.85 * contrast * cosZ})`;
      ctx.beginPath();
      ctx.moveTo(bx, y - chevronH);
      ctx.lineTo(bx + bw, y);
      ctx.lineTo(bx + bw, y + chevronH);
      ctx.lineTo(bx, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Transverse carousel projection mode (stripes travel horizontally)
   */
  private drawTransverseDrumSurface(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    r: number,
    cy: number,
    theta: number
  ): void {
    const contrast = this.options.stripeContrast;
    const numStripes = 16;
    const stripeAngle = (Math.PI * 2) / numStripes;

    for (let i = 0; i < numStripes; i++) {
      const phi = i * stripeAngle + theta;
      const cosVal = Math.cos(phi);
      if (cosVal < 0) continue; // Back half

      const sinVal = Math.sin(phi);
      const px = x + (w * 0.5) + (w * 0.48) * sinVal;
      const nextPhi = phi + stripeAngle;
      const nextPx = x + (w * 0.5) + (w * 0.48) * Math.sin(nextPhi);

      const minX = Math.min(px, nextPx);
      const stripeW = Math.max(1, Math.abs(nextPx - px));

      const isWhite = i % 2 === 0;
      const light = 0.3 + cosVal * 0.7;

      if (isWhite) {
        ctx.fillStyle = `rgba(${Math.floor(220 * light * contrast)}, ${Math.floor(220 * light * contrast)}, ${Math.floor(230 * light * contrast)}, 0.95)`;
      } else {
        ctx.fillStyle = `rgba(${Math.floor(30 * light)}, ${Math.floor(35 * light)}, ${Math.floor(45 * light)}, 0.95)`;
      }

      ctx.fillRect(minX, cy - r, stripeW, r * 2);

      // Window grid rows
      if (this.options.showWindowGrids && cosVal > 0.2) {
        const rows = 6;
        for (let rw = 0; rw < rows; rw++) {
          const wy = cy - r + 16 + rw * 18;
          ctx.fillStyle = 'rgba(0, 240, 255, 0.85)';
          ctx.fillRect(minX + 2, wy, Math.max(1, stripeW - 4), 3);
        }
      }
    }
  }

  /**
   * 4 External Longitudinal Truss Girders orbiting around the habitat drum
   */
  private drawRotatingExternalTrusses(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    r: number,
    cy: number,
    theta: number
  ): void {
    // 4 trusses at 0°, 90°, 180°, 270°
    const trussRadius = r + 6;
    for (let k = 0; k < 4; k++) {
      const phi = (k * Math.PI) / 2 + theta;
      const cosZ = Math.cos(phi); // >0 = front of drum, <0 = behind drum
      const sinY = Math.sin(phi);
      const ty = cy + trussRadius * sinY;

      // Only draw when in front or slightly near rim
      if (cosZ > -0.15) {
        ctx.save();
        // Drop shadow on drum surface when passing in front
        if (cosZ > 0.2) {
          ctx.fillStyle = `rgba(0, 0, 0, ${0.45 * cosZ})`;
          ctx.fillRect(x + 5, ty + 5 * cosZ, w - 10, 6);
        }

        // Heavy external support beam
        const tGrad = ctx.createLinearGradient(0, ty - 3, 0, ty + 3);
        tGrad.addColorStop(0, '#62738a');
        tGrad.addColorStop(0.5, '#3e4b5c');
        tGrad.addColorStop(1, '#1b232c');

        ctx.fillStyle = tGrad;
        ctx.strokeStyle = '#0e141a';
        ctx.lineWidth = 1;

        // Beam
        ctx.beginPath();
        ctx.rect(x + 2, ty - 3.5, w - 4, 7);
        ctx.fill();
        ctx.stroke();

        // Counter-weight pods mounted at 1/3 and 2/3 along each truss
        const pod1X = x + w * 0.3;
        const pod2X = x + w * 0.7;

        ctx.fillStyle = '#27313f';
        ctx.fillRect(pod1X - 8, ty - 6, 16, 12);
        ctx.strokeRect(pod1X - 8, ty - 6, 16, 12);
        ctx.fillRect(pod2X - 8, ty - 6, 16, 12);
        ctx.strokeRect(pod2X - 8, ty - 6, 16, 12);

        // Indicator strobe on pod
        ctx.fillStyle = cosZ > 0.5 ? '#ff3344' : '#661122';
        ctx.fillRect(pod1X - 2, ty - 2, 4, 4);
        ctx.fillRect(pod2X - 2, ty - 2, 4, 4);

        ctx.restore();
      }
    }
  }

  /**
   * Rotating end-cap spoke trusses connecting the outer drum to the center spine
   */
  private drawRotatingSpokes(
    ctx: CanvasRenderingContext2D,
    x: number,
    cy: number,
    r: number,
    theta: number
  ): void {
    ctx.save();
    ctx.strokeStyle = '#4e5d73';
    ctx.lineWidth = 2.5;

    // 4 centrifugal arms
    for (let i = 0; i < 4; i++) {
      const phi = (i * Math.PI) / 2 + theta;
      const cosZ = Math.cos(phi);
      if (cosZ < -0.1) continue; // Hidden behind collar

      const sy = cy + r * 0.95 * Math.sin(phi);
      ctx.beginPath();
      ctx.moveTo(x, cy);
      ctx.lineTo(x, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Outer Armored Retaining Rings framing the drum
   */
  private drawDrumRetainingRings(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    r: number,
    cy: number
  ): void {
    ctx.save();
    const ringPositions = [x - 2, x + w * 0.5 - 4, x + w - 4];

    for (const rx of ringPositions) {
      const isCenter = rx === x + w * 0.5 - 4;
      const rw = isCenter ? 8 : 6;
      const rh = (r + 4) * 2;
      const ry = cy - (r + 4);

      const rGrad = ctx.createLinearGradient(0, ry, 0, ry + rh);
      rGrad.addColorStop(0, '#536378');
      rGrad.addColorStop(0.3, '#323c4a');
      rGrad.addColorStop(0.7, '#232b35');
      rGrad.addColorStop(1, '#11161d');

      ctx.fillStyle = rGrad;
      ctx.strokeStyle = '#090d12';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // 3. AFT SECTION (Strictly Static: 0 drift, 0 rotation)
  // =========================================================================
  private drawAftSection(
    ctx: CanvasRenderingContext2D,
    bounds: { x1: number; x2: number; y1: number; y2: number },
    timestamp: number
  ): void {
    ctx.save();
    // GUARANTEED ZERO ROTATION & ZERO DRIFT:
    // No rotation or translation transforms applied to aft section.
    const bx = bounds.x1; // -380
    const ex = bounds.x2; // -160
    const len = ex - bx;  // 220

    // Heavy engineering block gradient
    const aftGrad = ctx.createLinearGradient(0, bounds.y1, 0, bounds.y2);
    aftGrad.addColorStop(0, '#424f60');
    aftGrad.addColorStop(0.2, '#313b48');
    aftGrad.addColorStop(0.5, '#222934');
    aftGrad.addColorStop(0.8, '#181e26');
    aftGrad.addColorStop(1, '#0f141a');

    // 1. Heavy Armored Engineering / Reactor Core Hull Block
    ctx.fillStyle = aftGrad;
    ctx.strokeStyle = '#0a0e14';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(ex, -38);               // Forward joint to drum collar
    ctx.lineTo(ex - len * 0.45, -52);  // Reactor housing dorsal shoulder
    ctx.lineTo(bx + 40, -56);          // Main engine block upper ridge
    ctx.lineTo(bx + 15, -48);          // Upper thruster mount notch
    ctx.lineTo(bx + 15, 48);           // Lower thruster mount notch
    ctx.lineTo(bx + 40, 56);           // Main engine block lower ridge
    ctx.lineTo(ex - len * 0.45, 52);   // Reactor housing ventral shoulder
    ctx.lineTo(ex, 38);                // Forward joint
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2. Heat Radiator Heatsink Fins (Dorsal & Ventral cooling panels)
    ctx.fillStyle = '#1b222c';
    ctx.strokeStyle = '#0b0f14';
    ctx.lineWidth = 1;

    // Dorsal radiator block
    const radW = 75;
    const radH = 12;
    ctx.beginPath();
    ctx.rect(ex - len * 0.65, -64, radW, radH);
    ctx.fill();
    ctx.stroke();

    // Radiator fin slits
    ctx.strokeStyle = '#ff6600';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    for (let f = 0; f < 9; f++) {
      ctx.beginPath();
      ctx.moveTo(ex - len * 0.65 + 6 + f * 7, -63);
      ctx.lineTo(ex - len * 0.65 + 6 + f * 7, -53);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;

    // Ventral radiator block
    ctx.fillStyle = '#1b222c';
    ctx.strokeStyle = '#0b0f14';
    ctx.beginPath();
    ctx.rect(ex - len * 0.65, 52, radW, radH);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ff6600';
    ctx.globalAlpha = 0.5;
    for (let f = 0; f < 9; f++) {
      ctx.beginPath();
      ctx.moveTo(ex - len * 0.65 + 6 + f * 7, 53);
      ctx.lineTo(ex - len * 0.65 + 6 + f * 7, 63);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;

    // 3. Reactor Access Gantry & Armor Slabs
    ctx.fillStyle = '#26303d';
    ctx.strokeStyle = '#12171f';
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.rect(ex - len * 0.40, -28, 55, 56);
    ctx.fill();
    ctx.stroke();

    // Fuel conduits & power transfer trunks
    ctx.strokeStyle = '#4f617a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(ex - len * 0.42, -16);
    ctx.lineTo(bx + 40, -16);
    ctx.moveTo(ex - len * 0.42, 16);
    ctx.lineTo(bx + 40, 16);
    ctx.stroke();

    // 4. Primary Thruster Nozzles (Quad Main Fusion / Ion Drive Bells)
    // 2 Upper Thrusters (outer and inner), 2 Lower Thrusters (inner and outer)
    const nozzleX = bx + 15;
    const nozzlePositions = [-38, -16, 16, 38];

    for (let i = 0; i < nozzlePositions.length; i++) {
      const ny = nozzlePositions[i];
      const isOuter = i === 0 || i === 3;
      const nRadius = isOuter ? 13 : 11;
      const nLength = isOuter ? 35 : 30;

      this.drawThrusterNozzle(ctx, nozzleX, ny, nLength, nRadius, timestamp);
    }

    // Aft defensive pulse blisters
    ctx.fillStyle = '#1c232d';
    ctx.beginPath();
    ctx.arc(ex - 25, -42, 4.5, 0, Math.PI * 2);
    ctx.arc(ex - 25, 42, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * Primary fusion / ion thruster bell nozzle and procedural plasma exhaust flare
   */
  private drawThrusterNozzle(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    length: number,
    radius: number,
    timestamp: number
  ): void {
    ctx.save();
    // Metal Thruster Bell
    const bellGrad = ctx.createLinearGradient(0, y - radius, 0, y + radius);
    bellGrad.addColorStop(0, '#4e5a6c');
    bellGrad.addColorStop(0.2, '#313945');
    bellGrad.addColorStop(0.5, '#1e242c');
    bellGrad.addColorStop(0.8, '#12161c');
    bellGrad.addColorStop(1, '#2c3542');

    ctx.fillStyle = bellGrad;
    ctx.strokeStyle = '#080b0f';
    ctx.lineWidth = 1.5;

    // Nozzle bell flare tapering forward into the hull
    ctx.beginPath();
    ctx.moveTo(x, y - radius * 0.65);
    ctx.lineTo(x - length, y - radius);
    ctx.lineTo(x - length, y + radius);
    ctx.lineTo(x, y + radius * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Heat discoloration rings (Titanium heat bloom)
    ctx.strokeStyle = '#c4823f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - length * 0.35, y - radius * 0.8);
    ctx.lineTo(x - length * 0.35, y + radius * 0.8);
    ctx.stroke();

    ctx.strokeStyle = '#437db8';
    ctx.beginPath();
    ctx.moveTo(x - length * 0.6, y - radius * 0.9);
    ctx.lineTo(x - length * 0.6, y + radius * 0.9);
    ctx.stroke();

    // Ceramic nozzle lip ring
    ctx.fillStyle = '#10141a';
    ctx.fillRect(x - length - 2, y - radius - 1, 3, (radius + 1) * 2);

    // Primary Animated Thruster Exhaust Flame
    if (this.options.showThrusters) {
      this.drawThrusterPlume(ctx, x - length - 2, y, radius, timestamp);
    }

    ctx.restore();
  }

  /**
   * Procedural ion/plasma exhaust plume with core white heat and trailing ion trails
   */
  private drawThrusterPlume(
    ctx: CanvasRenderingContext2D,
    exitX: number,
    y: number,
    radius: number,
    timestamp: number
  ): void {
    ctx.save();
    // High-frequency flame flicker
    const flicker1 = Math.sin(timestamp * 0.04 + y) * 0.15;
    const flicker2 = Math.cos(timestamp * 0.07 + y * 2) * 0.1;
    const plumeLength = (radius * 5.5) * (1 + flicker1 + flicker2);

    // Additive glow blending
    ctx.globalCompositeOperation = 'lighter';

    // 1. Outer Ion Plasma Flare
    const flareGrad = ctx.createLinearGradient(exitX, y, exitX - plumeLength, y);
    flareGrad.addColorStop(0, 'rgba(0, 240, 255, 0.95)');
    flareGrad.addColorStop(0.3, 'rgba(0, 140, 255, 0.7)');
    flareGrad.addColorStop(0.7, 'rgba(60, 40, 220, 0.35)');
    flareGrad.addColorStop(1, 'rgba(20, 10, 80, 0)');

    ctx.fillStyle = flareGrad;
    ctx.beginPath();
    ctx.moveTo(exitX, y - radius * 0.85);
    ctx.lineTo(exitX - plumeLength, y);
    ctx.lineTo(exitX, y + radius * 0.85);
    ctx.closePath();
    ctx.fill();

    // 2. High-Temperature Core (White hot center)
    const coreLength = plumeLength * 0.45;
    const coreGrad = ctx.createLinearGradient(exitX, y, exitX - coreLength, y);
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    coreGrad.addColorStop(0.5, 'rgba(180, 245, 255, 0.8)');
    coreGrad.addColorStop(1, 'rgba(0, 200, 255, 0)');

    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.moveTo(exitX, y - radius * 0.4);
    ctx.lineTo(exitX - coreLength, y);
    ctx.lineTo(exitX, y + radius * 0.4);
    ctx.closePath();
    ctx.fill();

    // 3. Shock Diamond Mach Discs
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.5;
    for (let d = 1; d <= 3; d++) {
      const dx = exitX - d * (radius * 1.2);
      const dySpan = radius * 0.35 * (1 - d * 0.2);
      ctx.beginPath();
      ctx.moveTo(dx, y - dySpan);
      ctx.lineTo(dx - 3, y);
      ctx.lineTo(dx, y + dySpan);
      ctx.stroke();
    }

    ctx.restore();
  }

  // =========================================================================
  // DEBUG & TELEMETRY OVERLAYS
  // =========================================================================

  /**
   * Bounding box overlay demonstrating strict zero rotation/drift on Forward & Aft
   */
  private drawDebugSectionBounds(
    ctx: CanvasRenderingContext2D,
    aft: { x1: number; x2: number; y1: number; y2: number },
    mid: { x1: number; x2: number; y1: number; y2: number },
    fwd: { x1: number; x2: number; y1: number; y2: number }
  ): void {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // Aft Box (Static - Green)
    ctx.strokeStyle = '#00ff88';
    ctx.strokeRect(aft.x1, aft.y1 - 10, aft.x2 - aft.x1, (aft.y2 - aft.y1) + 20);

    // Midsection Drum Box (Rotating - Cyan)
    ctx.strokeStyle = '#00f0ff';
    ctx.strokeRect(mid.x1, mid.y1 - 10, mid.x2 - mid.x1, (mid.y2 - mid.y1) + 20);

    // Forward Box (Static - Green)
    ctx.strokeStyle = '#00ff88';
    ctx.strokeRect(fwd.x1, fwd.y1 - 10, fwd.x2 - fwd.x1, (fwd.y2 - fwd.y1) + 20);

    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Visual rotational vector indicator around the midsection drum
   */
  private drawRotationVectors(
    ctx: CanvasRenderingContext2D,
    mid: { x1: number; x2: number; y1: number; y2: number }
  ): void {
    ctx.save();
    const mx = (mid.x1 + mid.x2) / 2;
    const my = 0;
    const r = 85;

    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;

    // Outer rotation arc
    ctx.beginPath();
    ctx.ellipse(mx, my, 25, r, 0, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    // Arrowhead at top
    const dir = this.options.rotationDirection;
    const arrowX = mx + (dir > 0 ? 12 : -12);
    const arrowY = my - r * 0.8;

    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.moveTo(arrowX, arrowY - 6);
    ctx.lineTo(arrowX + 8 * dir, arrowY);
    ctx.lineTo(arrowX, arrowY + 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  /**
   * On-Canvas Military HUD Readout proving strict mechanical specifications
   */
  private drawHudOverlay(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    ctx.save();
    ctx.font = '10px monospace';

    // Left HUD Box: Specifications & Mechanical Verification
    const boxW = 280;
    const boxH = 92;
    const boxX = 16;
    const boxY = height - boxH - 16;

    ctx.fillStyle = 'rgba(6, 10, 16, 0.82)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 4);
    ctx.fill();
    ctx.stroke();

    // Corner tactical brackets
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, 8, 8);
    ctx.strokeRect(boxX + boxW - 8, boxY + boxH - 8, 8, 8);

    // Telemetry text rows
    ctx.fillStyle = '#00f0ff';
    ctx.fillText('B5 OMEGA-CLASS // PROFILE KINEMATICS', boxX + 12, boxY + 16);

    const deg = Math.round((this.drumAngle * 180) / Math.PI);
    const rpm = ((this.options.angularVelocity / (Math.PI * 2)) * 60).toFixed(2);

    ctx.font = '9px monospace';
    // Forward Status
    ctx.fillStyle = '#00ff88';
    ctx.fillText('• FORWARD HULL:  0.000° ROT | 0.00px DRIFT [STATIC LOCKED]', boxX + 12, boxY + 34);

    // Drum Status
    ctx.fillStyle = '#00f0ff';
    ctx.fillText(`• MIDSECTION:   ${deg.toString().padStart(3, ' ')}° | ω = ${this.options.angularVelocity.toFixed(2)} rad/s (${rpm} RPM)`, boxX + 12, boxY + 50);

    // Aft Status
    ctx.fillStyle = '#00ff88';
    ctx.fillText('• AFT ENGINES:   0.000° ROT | 0.00px DRIFT [STATIC LOCKED]', boxX + 12, boxY + 66);

    // Verification Flag
    ctx.fillStyle = '#8899aa';
    ctx.fillText(`FPS: ${this.currentFps} | AXIS: ${this.options.rotationAxis.toUpperCase()} | DIR: ${this.options.rotationDirection > 0 ? '+CW' : '-CCW'}`, boxX + 12, boxY + 82);

    ctx.restore();
  }

  /**
   * Cleanup and resource disposal
   */
  public dispose(): void {
    this.stop();
    this.onTelemetry = undefined;
  }
}
