import { AudioEngine } from './audio';
import { VisualizerRenderer } from './visualizer';
import { VisualizerConfig, VisualizerMode, CoreShape } from './types';

class NebulaApp {
  private audio: AudioEngine;
  private renderer: VisualizerRenderer;
  private config: VisualizerConfig = {
    sensitivity: 1.6,
    bloom: 1.8,
    particles: 60000,
    deformation: 1.4,
    speed: 1.2,
    fov: 65,
    autoRotate: true,
    dispersion: true,
    wireframe: false,
    shape: 'sphere',
    palette: 'cyberpunk'
  };

  // FPS tracking
  private lastTime = performance.now();
  private frameCount = 0;
  private fpsDisplay: HTMLElement | null = null;

  // Mini spectrum canvas
  private miniCanvas: HTMLCanvasElement | null = null;
  private miniCtx: CanvasRenderingContext2D | null = null;

  constructor() {
    const container = document.getElementById('canvas-container')!;
    this.renderer = new VisualizerRenderer(container);
    this.audio = new AudioEngine();

    this.miniCanvas = document.getElementById('spectrum-mini-canvas') as HTMLCanvasElement;
    if (this.miniCanvas) {
      this.miniCtx = this.miniCanvas.getContext('2d');
    }
    this.fpsDisplay = document.getElementById('fps-counter');

    this.bindControls();
    this.bindHotkeys();
    this.animate();
  }

  private bindControls() {
    // Mode Buttons
    const modeBtns = document.querySelectorAll<HTMLButtonElement>('.mode-btn');
    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-mode') as VisualizerMode;
        this.renderer.setMode(mode);
      });
    });

    // Core Shape Buttons
    const shapeBtns = document.querySelectorAll<HTMLButtonElement>('.shape-btn');
    shapeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        shapeBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const shape = btn.getAttribute('data-shape') as CoreShape;
        this.config.shape = shape;
        this.renderer.setShape(shape);
        // Switch to Nebula Core mode automatically if on another mode to see the shape immediately
        if (this.renderer.currentMode !== 'nebula-core') {
          this.switchModeByIndex(0);
        }
      });
    });

    // Color Palettes
    const paletteChips = document.querySelectorAll<HTMLButtonElement>('.chip');
    paletteChips.forEach(chip => {
      chip.addEventListener('click', () => {
        paletteChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        this.config.palette = chip.getAttribute('data-palette') as VisualizerConfig['palette'];
      });
    });

    // Preset Buttons
    const presetBtns = document.querySelectorAll<HTMLButtonElement>('.preset-btn');
    presetBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-preset');
        this.applyPreset(preset);
      });
    });

    // Audio Input Toggles
    const synthBtn = document.getElementById('synth-toggle-btn')!;
    const micBtn = document.getElementById('mic-toggle-btn')!;
    const fileInput = document.getElementById('audio-file-input') as HTMLInputElement;

    synthBtn.addEventListener('click', () => {
      synthBtn.classList.add('active');
      micBtn.classList.remove('active');
      this.audio.setInputSource('synth');
      this.updatePlayStateUI(true);
      this.updateTrackName('Procedural Electronic Bass Engine');
    });

    micBtn.addEventListener('click', async () => {
      try {
        await this.audio.setInputSource('mic');
        micBtn.classList.add('active');
        synthBtn.classList.remove('active');
        this.updatePlayStateUI(true);
        this.updateTrackName('Live Microphone Spectral Stream');
      } catch (_) {
        alert('Could not access microphone. Please allow audio permission in browser.');
      }
    });

    fileInput.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        micBtn.classList.remove('active');
        synthBtn.classList.remove('active');
        this.audio.setInputSource('file', file);
        this.updatePlayStateUI(true);
        this.updateTrackName(file.name);
      }
    });

    // Playback Controls
    const playPauseBtn = document.getElementById('btn-play-pause')!;
    const stopBtn = document.getElementById('btn-stop')!;

    playPauseBtn.addEventListener('click', () => {
      const isNowPlaying = this.audio.togglePlayPause();
      this.updatePlayStateUI(isNowPlaying);
    });

    stopBtn.addEventListener('click', () => {
      this.audio.stop();
      this.updatePlayStateUI(false);
    });

    // Timeline and Progress
    const timeline = document.getElementById('timeline-slider') as HTMLInputElement;
    const timelineFill = document.getElementById('timeline-progress-fill') as HTMLElement;
    const timeCurrent = document.getElementById('time-current')!;
    const timeTotal = document.getElementById('time-total')!;

    timeline.addEventListener('input', () => {
      const pct = parseFloat(timeline.value) / 100;
      this.audio.seek(pct);
      timelineFill.style.width = `${pct * 100}%`;
    });

    this.audio.onTimeUpdate = (current, total) => {
      const pct = (current / total) * 100;
      timeline.value = pct.toString();
      timelineFill.style.width = `${pct}%`;
      timeCurrent.textContent = this.formatTime(current);
      timeTotal.textContent = this.formatTime(total);
    };

    // Volume Slider
    const volSlider = document.getElementById('volume-slider') as HTMLInputElement;
    const volText = document.getElementById('vol-text')!;
    volSlider.addEventListener('input', () => {
      const val = parseFloat(volSlider.value);
      this.audio.setVolume(val);
      volText.textContent = `${Math.round(val * 100)}%`;
    });

    // Synth Genre Selector
    const synthSelect = document.getElementById('synth-track-select') as HTMLSelectElement;
    synthSelect.addEventListener('change', () => {
      this.audio.setGenre(synthSelect.value);
      const text = synthSelect.options[synthSelect.selectedIndex].text;
      this.updateTrackName(`Synth: ${text}`);
      if (this.audio.inputType === 'synth') {
        this.audio.setInputSource('synth');
        this.updatePlayStateUI(true);
      }
    });

    // Engine Parameter Sliders
    this.bindRange('param-sensitivity', 'lbl-sensitivity', (v) => {
      this.config.sensitivity = v;
      return `${v.toFixed(1)}x`;
    });

    this.bindRange('param-bloom', 'lbl-bloom', (v) => {
      this.config.bloom = v;
      return v.toFixed(1);
    });

    this.bindRange('param-particles', 'lbl-particles', (v) => {
      this.config.particles = v;
      this.renderer.updateParticleCount(v);
      return `${Math.round(v / 1000)}k`;
    });

    this.bindRange('param-deformation', 'lbl-deformation', (v) => {
      this.config.deformation = v;
      return v.toFixed(1);
    });

    this.bindRange('param-speed', 'lbl-speed', (v) => {
      this.config.speed = v;
      return `${v.toFixed(1)}x`;
    });

    this.bindRange('param-fov', 'lbl-fov', (v) => {
      this.config.fov = v;
      return `${Math.round(v)}°`;
    });

    // Toggles
    const autoRotateToggle = document.getElementById('param-autorotate') as HTMLInputElement;
    autoRotateToggle.addEventListener('change', () => {
      this.config.autoRotate = autoRotateToggle.checked;
    });

    const wireframeToggle = document.getElementById('param-wireframe') as HTMLInputElement;
    wireframeToggle.addEventListener('change', () => {
      this.config.wireframe = wireframeToggle.checked;
    });

    // Reset Defaults
    document.getElementById('params-reset')?.addEventListener('click', () => {
      this.applyPreset('hyperdrive');
    });

    // Top action buttons
    document.getElementById('cam-reset-btn')?.addEventListener('click', () => {
      this.renderer.resetCamera();
    });

    document.getElementById('fullscreen-btn')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    });

    document.getElementById('ui-toggle-btn')?.addEventListener('click', () => {
      this.toggleHUD();
    });
  }

  private bindRange(id: string, labelId: string, format: (val: number) => string) {
    const input = document.getElementById(id) as HTMLInputElement;
    const label = document.getElementById(labelId);
    if (!input || !label) return;

    input.addEventListener('input', () => {
      const val = parseFloat(input.value);
      label.textContent = format(val);
    });
  }

  private applyPreset(presetName: string | null) {
    if (!presetName) return;

    const setSlider = (id: string, lblId: string, val: number, suffix = '') => {
      const el = document.getElementById(id) as HTMLInputElement;
      const lbl = document.getElementById(lblId);
      if (el) el.value = val.toString();
      if (lbl) lbl.textContent = `${val}${suffix}`;
    };

    if (presetName === 'hyperdrive') {
      this.config.sensitivity = 2.0;
      this.config.bloom = 2.5;
      this.config.deformation = 1.8;
      this.config.speed = 1.8;
      this.config.palette = 'cyberpunk';
    } else if (presetName === 'ethereal') {
      this.config.sensitivity = 1.2;
      this.config.bloom = 1.6;
      this.config.deformation = 0.9;
      this.config.speed = 0.7;
      this.config.palette = 'cosmic';
    } else if (presetName === 'abyss') {
      this.config.sensitivity = 1.5;
      this.config.bloom = 1.2;
      this.config.deformation = 1.6;
      this.config.speed = 0.9;
      this.config.palette = 'matrix';
    } else if (presetName === 'zenith') {
      this.config.sensitivity = 2.2;
      this.config.bloom = 2.8;
      this.config.deformation = 2.2;
      this.config.speed = 1.5;
      this.config.palette = 'supernova';
    }

    setSlider('param-sensitivity', 'lbl-sensitivity', this.config.sensitivity, 'x');
    setSlider('param-bloom', 'lbl-bloom', this.config.bloom);
    setSlider('param-deformation', 'lbl-deformation', this.config.deformation);
    setSlider('param-speed', 'lbl-speed', this.config.speed, 'x');

    // Update active palette chip UI
    document.querySelectorAll('.chip').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-palette') === this.config.palette);
    });
  }

  private bindHotkeys() {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      if (e.code === 'Space') {
        e.preventDefault();
        const isPlaying = this.audio.togglePlayPause();
        this.updatePlayStateUI(isPlaying);
      } else if (e.key === 's' || e.key === 'S') {
        this.cycleShape();
      } else if (e.key === '1') {
        this.switchModeByIndex(0);
      } else if (e.key === '2') {
        this.switchModeByIndex(1);
      } else if (e.key === '3') {
        this.switchModeByIndex(2);
      } else if (e.key === '4') {
        this.switchModeByIndex(3);
      } else if (e.key === 'h' || e.key === 'H') {
        this.toggleHUD();
      } else if (e.key === 'f' || e.key === 'F') {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen();
        } else {
          document.exitFullscreen();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        const micBtn = document.getElementById('mic-toggle-btn');
        micBtn?.click();
      }
    });
  }

  private cycleShape() {
    const shapes: CoreShape[] = ['sphere', 'torus', 'octahedron', 'hypercube', 'knot'];
    const curIdx = shapes.indexOf(this.config.shape);
    const nextShape = shapes[(curIdx + 1) % shapes.length];
    this.config.shape = nextShape;
    this.renderer.setShape(nextShape);

    const shapeBtns = document.querySelectorAll<HTMLButtonElement>('.shape-btn');
    shapeBtns.forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-shape') === nextShape);
    });

    if (this.renderer.currentMode !== 'nebula-core') {
      this.switchModeByIndex(0);
    }
  }

  private switchModeByIndex(index: number) {
    const modes: VisualizerMode[] = ['nebula-core', 'plasma-tunnel', 'fractal-dream', 'frequency-landscape'];
    const mode = modes[index];
    const btns = document.querySelectorAll<HTMLButtonElement>('.mode-btn');
    btns.forEach((b, i) => b.classList.toggle('active', i === index));
    this.renderer.setMode(mode);
  }

  private toggleHUD() {
    const hud = document.getElementById('ui-container');
    if (hud) {
      hud.classList.toggle('ui-hidden');
    }
  }

  private updatePlayStateUI(isPlaying: boolean) {
    const playIcon = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    if (playIcon && pauseIcon) {
      playIcon.style.display = isPlaying ? 'none' : 'block';
      pauseIcon.style.display = isPlaying ? 'block' : 'none';
    }
  }

  private updateTrackName(name: string) {
    const el = document.getElementById('track-title');
    if (el) el.textContent = name;
  }

  private formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }

  private drawMiniSpectrum(freqData: Uint8Array) {
    if (!this.miniCanvas || !this.miniCtx) return;
    const ctx = this.miniCtx;
    const w = this.miniCanvas.width;
    const h = this.miniCanvas.height;

    ctx.clearRect(0, 0, w, h);
    const barWidth = 3;
    const gap = 1;
    const totalBars = Math.floor(w / (barWidth + gap));
    const step = Math.floor(freqData.length / totalBars);

    for (let i = 0; i < totalBars; i++) {
      const val = freqData[i * step] / 255.0;
      const barHeight = val * h;
      const x = i * (barWidth + gap);
      const y = h - barHeight;

      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#06b6d4');
      grad.addColorStop(1, '#ec4899');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, barWidth, barHeight);
    }
  }

  private updateHUDTelemetry(analysis: ReturnType<typeof this.audio.getAnalysis>) {
    // Spectral bars
    const bassEl = document.getElementById('band-bass');
    const midEl = document.getElementById('band-mid');
    const trebleEl = document.getElementById('band-treble');
    const valBass = document.getElementById('val-bass');
    const valMid = document.getElementById('val-mid');
    const valTreble = document.getElementById('val-treble');

    const bassPct = Math.min(100, Math.round(analysis.bass * 100));
    const midPct = Math.min(100, Math.round(analysis.mid * 100));
    const treblePct = Math.min(100, Math.round(analysis.treble * 100));

    if (bassEl) bassEl.style.height = `${bassPct}%`;
    if (midEl) midEl.style.height = `${midPct}%`;
    if (trebleEl) trebleEl.style.height = `${treblePct}%`;

    if (valBass) valBass.textContent = `${bassPct}%`;
    if (valMid) valMid.textContent = `${midPct}%`;
    if (valTreble) valTreble.textContent = `${treblePct}%`;

    // Beat Pulse indicator
    const beatBar = document.getElementById('beat-bar');
    const beatGlow = document.getElementById('beat-pulse-glow');
    if (beatBar && beatGlow) {
      if (analysis.beatDetected) {
        beatBar.style.width = '100%';
        beatGlow.style.opacity = '0.9';
      } else {
        const curW = parseFloat(beatBar.style.width || '0');
        beatBar.style.width = `${Math.max(0, curW - 8)}%`;
        beatGlow.style.opacity = '0.0';
      }
    }

    // Mini spectrum visualizer
    this.drawMiniSpectrum(analysis.frequencyData);

    // FPS Counter
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastTime >= 1000) {
      const fps = Math.round((this.frameCount * 1000) / (now - this.lastTime));
      if (this.fpsDisplay) this.fpsDisplay.textContent = `${fps} FPS`;
      this.frameCount = 0;
      this.lastTime = now;
    }
  }

  private animate = () => {
    requestAnimationFrame(this.animate);

    // Audio Analysis
    const analysis = this.audio.getAnalysis(this.config.sensitivity);

    // Render Scene with audio reaction
    this.renderer.render(
      this.config,
      analysis.bass,
      analysis.mid,
      analysis.treble,
      analysis.beatStrength
    );

    // Update Telemetry & Meters
    this.updateHUDTelemetry(analysis);
  };
}

// Start application when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  new NebulaApp();
});
