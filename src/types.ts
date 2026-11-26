export interface SpectralAnalysis {
  bass: number;       // 0.0 - 1.0
  mid: number;        // 0.0 - 1.0
  treble: number;     // 0.0 - 1.0
  volume: number;     // overall instantaneous energy 0.0 - 1.0
  beatDetected: boolean;
  beatStrength: number; // 0.0 - 1.0
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
}

export type VisualizerMode = 'nebula-core' | 'plasma-tunnel' | 'fractal-dream' | 'frequency-landscape';

export type CoreShape = 'sphere' | 'torus' | 'octahedron' | 'hypercube' | 'knot';

export interface VisualizerConfig {
  sensitivity: number;
  bloom: number;
  particles: number;
  deformation: number;
  speed: number;
  fov: number;
  autoRotate: boolean;
  dispersion: boolean;
  wireframe: boolean;
  shape: CoreShape;
  palette: 'cyberpunk' | 'cosmic' | 'supernova' | 'matrix' | 'infrared';
}

export interface ColorTheme {
  primary: [number, number, number];
  secondary: [number, number, number];
  accent: [number, number, number];
  background: [number, number, number];
}

export const PALETTES: Record<string, ColorTheme> = {
  cyberpunk: {
    primary: [0.02, 0.71, 0.83],    // Cyan
    secondary: [0.93, 0.28, 0.60],  // Magenta
    accent: [0.96, 0.62, 0.04],     // Amber
    background: [0.02, 0.02, 0.05]
  },
  cosmic: {
    primary: [0.55, 0.36, 0.96],    // Violet
    secondary: [0.24, 0.58, 0.95],  // Royal Blue
    accent: [0.96, 0.44, 0.82],     // Neon Orchid
    background: [0.03, 0.01, 0.06]
  },
  supernova: {
    primary: [0.96, 0.35, 0.12],    // Electric Orange
    secondary: [0.95, 0.77, 0.06],  // Solar Gold
    accent: [0.90, 0.15, 0.30],     // Crimson Flare
    background: [0.05, 0.02, 0.02]
  },
  matrix: {
    primary: [0.06, 0.88, 0.45],    // Neon Emerald
    secondary: [0.12, 0.65, 0.82],  // Cyan Aqua
    accent: [0.65, 0.98, 0.20],     // Acid Lime
    background: [0.01, 0.04, 0.02]
  },
  infrared: {
    primary: [0.96, 0.15, 0.35],    // Bright Red
    secondary: [0.70, 0.10, 0.85],  // Purple
    accent: [0.98, 0.85, 0.25],     // High-temp Yellow
    background: [0.04, 0.01, 0.03]
  }
};
