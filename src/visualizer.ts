import * as THREE from 'three';
import { VisualizerMode, VisualizerConfig, CoreShape, PALETTES } from './types';
import {
  NebulaCoreShaders,
  PlasmaTunnelShaders,
  FractalDreamShaders,
  FrequencyLandscapeShaders,
  ParticleFieldShaders
} from './shaders';

export class VisualizerRenderer {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private clock: THREE.Clock;

  // Active mode & shape
  public currentMode: VisualizerMode = 'nebula-core';
  public currentShape: CoreShape = 'sphere';

  // Geometry cache for shape switching
  private shapeGeometries: Record<CoreShape, THREE.BufferGeometry> = {} as any;

  // Mode Meshes & Materials
  private nebulaCoreMesh!: THREE.Mesh;
  private nebulaCoreMaterial!: THREE.ShaderMaterial;
  private nebulaRingsGroup!: THREE.Group;

  private plasmaTunnelMesh!: THREE.Mesh;
  private plasmaTunnelMaterial!: THREE.ShaderMaterial;

  private fractalQuadMesh!: THREE.Mesh;
  private fractalMaterial!: THREE.ShaderMaterial;

  private landscapeMesh!: THREE.Mesh;
  private landscapeMaterial!: THREE.ShaderMaterial;

  // Universal Particle Starfield
  private particlesMesh!: THREE.Points;
  private particlesMaterial!: THREE.ShaderMaterial;
  private particlesGeometry!: THREE.BufferGeometry;

  // Camera Orbit controls
  private cameraAngle = 0;
  private isPointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.clock = new THREE.Clock();

    // Scene setup
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05060a);

    // Camera setup
    this.camera = new THREE.PerspectiveCamera(
      65,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.set(0, 0, 14);

    // WebGLRenderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.container.appendChild(this.renderer.domElement);

    // Initialize shapes dictionary
    this.initShapeGeometries();

    // Initialize all mode geometries and shaders
    this.initNebulaCore();
    this.initPlasmaTunnel();
    this.initFractalDream();
    this.initFrequencyLandscape();
    this.initParticleField();

    // Event listeners
    this.setupInteractivity();
    window.addEventListener('resize', this.onResize.bind(this));

    this.setMode('nebula-core');
  }

  private initShapeGeometries() {
    this.shapeGeometries = {
      // 1. Organic Icosahedral Energy Sphere
      sphere: new THREE.IcosahedronGeometry(4.2, 64),
      // 2. Quantum Torus Doughnut
      torus: new THREE.TorusGeometry(3.6, 1.4, 48, 128),
      // 3. Crystalline Geometric Octahedron
      octahedron: new THREE.OctahedronGeometry(4.8, 32),
      // 4. Multi-faceted Hypercube / Box
      hypercube: new THREE.BoxGeometry(5.2, 5.2, 5.2, 40, 40, 40),
      // 5. Complex Torus Knot / Möbius Core
      knot: new THREE.TorusKnotGeometry(3.0, 0.9, 140, 32, 2, 3)
    };
  }

  private initNebulaCore() {
    this.nebulaCoreMaterial = new THREE.ShaderMaterial({
      vertexShader: NebulaCoreShaders.vertex,
      fragmentShader: NebulaCoreShaders.fragment,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uBeat: { value: 0 },
        uDeform: { value: 1.4 },
        uBloom: { value: 1.8 },
        uColorPrimary: { value: new THREE.Vector3(0.02, 0.71, 0.83) },
        uColorSecondary: { value: new THREE.Vector3(0.93, 0.28, 0.60) },
        uColorAccent: { value: new THREE.Vector3(0.96, 0.62, 0.04) }
      },
      wireframe: false,
      transparent: true
    });

    this.nebulaCoreMesh = new THREE.Mesh(this.shapeGeometries.sphere, this.nebulaCoreMaterial);
    this.scene.add(this.nebulaCoreMesh);

    // Accompanying orbiting orbital rings
    this.nebulaRingsGroup = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(6.2 + i * 1.8, 0.04 + i * 0.02, 16, 128);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x38bdf8),
        transparent: true,
        opacity: 0.45 - i * 0.1,
        blending: THREE.AdditiveBlending
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / (2.5 + i * 0.4);
      ringMesh.rotation.y = (i * Math.PI) / 3;
      this.nebulaRingsGroup.add(ringMesh);
    }
    this.scene.add(this.nebulaRingsGroup);
  }

  public setShape(shape: CoreShape) {
    if (this.shapeGeometries[shape]) {
      this.currentShape = shape;
      this.nebulaCoreMesh.geometry = this.shapeGeometries[shape];
      
      // Adapt ring scaling for shapes
      if (shape === 'torus' || shape === 'knot') {
        this.nebulaRingsGroup.scale.set(1.2, 1.2, 1.2);
      } else if (shape === 'hypercube') {
        this.nebulaRingsGroup.scale.set(1.15, 1.15, 1.15);
      } else {
        this.nebulaRingsGroup.scale.set(1.0, 1.0, 1.0);
      }
    }
  }

  private initPlasmaTunnel() {
    const tunnelGeo = new THREE.CylinderGeometry(5.5, 5.5, 120, 64, 180, true);
    tunnelGeo.rotateX(Math.PI / 2);

    this.plasmaTunnelMaterial = new THREE.ShaderMaterial({
      vertexShader: PlasmaTunnelShaders.vertex,
      fragmentShader: PlasmaTunnelShaders.fragment,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uSpeed: { value: 1.2 },
        uBloom: { value: 1.8 },
        uColorPrimary: { value: new THREE.Vector3(0.02, 0.71, 0.83) },
        uColorSecondary: { value: new THREE.Vector3(0.93, 0.28, 0.60) },
        uColorAccent: { value: new THREE.Vector3(0.96, 0.62, 0.04) }
      },
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending
    });

    this.plasmaTunnelMesh = new THREE.Mesh(tunnelGeo, this.plasmaTunnelMaterial);
    this.plasmaTunnelMesh.position.set(0, 0, -45);
    this.scene.add(this.plasmaTunnelMesh);
  }

  private initFractalDream() {
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    this.fractalMaterial = new THREE.ShaderMaterial({
      vertexShader: FractalDreamShaders.vertex,
      fragmentShader: FractalDreamShaders.fragment,
      uniforms: {
        uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uSpeed: { value: 1.2 },
        uBloom: { value: 1.8 },
        uColorPrimary: { value: new THREE.Vector3(0.02, 0.71, 0.83) },
        uColorSecondary: { value: new THREE.Vector3(0.93, 0.28, 0.60) },
        uColorAccent: { value: new THREE.Vector3(0.96, 0.62, 0.04) }
      },
      depthWrite: false,
      depthTest: false
    });

    this.fractalQuadMesh = new THREE.Mesh(quadGeo, this.fractalMaterial);
    this.scene.add(this.fractalQuadMesh);
  }

  private initFrequencyLandscape() {
    const landscapeGeo = new THREE.PlaneGeometry(120, 160, 160, 180);
    this.landscapeMaterial = new THREE.ShaderMaterial({
      vertexShader: FrequencyLandscapeShaders.vertex,
      fragmentShader: FrequencyLandscapeShaders.fragment,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uMid: { value: 0 },
        uTreble: { value: 0 },
        uSpeed: { value: 1.2 },
        uDeform: { value: 1.4 },
        uBloom: { value: 1.8 },
        uWireframeMode: { value: false },
        uColorPrimary: { value: new THREE.Vector3(0.02, 0.71, 0.83) },
        uColorSecondary: { value: new THREE.Vector3(0.93, 0.28, 0.60) },
        uColorAccent: { value: new THREE.Vector3(0.96, 0.62, 0.04) }
      },
      wireframe: false
    });

    this.landscapeMesh = new THREE.Mesh(landscapeGeo, this.landscapeMaterial);
    this.landscapeMesh.rotation.x = -Math.PI * 0.42;
    this.landscapeMesh.position.set(0, -6, -30);
    this.scene.add(this.landscapeMesh);
  }

  private initParticleField() {
    const particleCount = 60000;
    this.particlesGeometry = new THREE.BufferGeometry();

    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const radius = 6 + Math.random() * 45;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);

      positions[i * 3 + 0] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = (Math.random() * 200) - 100;

      velocities[i * 3 + 0] = (Math.random() - 0.5) * 0.3;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.3;
      velocities[i * 3 + 2] = 0.5 + Math.random() * 0.8;

      sizes[i] = 1.5 + Math.random() * 3.5;
      phases[i] = Math.random();
    }

    this.particlesGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particlesGeometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
    this.particlesGeometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    this.particlesGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.particlesMaterial = new THREE.ShaderMaterial({
      vertexShader: ParticleFieldShaders.vertex,
      fragmentShader: ParticleFieldShaders.fragment,
      uniforms: {
        uTime: { value: 0 },
        uBass: { value: 0 },
        uTreble: { value: 0 },
        uSpeed: { value: 1.2 },
        uBloom: { value: 1.8 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uColorPrimary: { value: new THREE.Vector3(0.02, 0.71, 0.83) },
        uColorAccent: { value: new THREE.Vector3(0.96, 0.62, 0.04) }
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particlesMesh = new THREE.Points(this.particlesGeometry, this.particlesMaterial);
    this.scene.add(this.particlesMesh);
  }

  public setMode(mode: VisualizerMode) {
    this.currentMode = mode;

    this.nebulaCoreMesh.visible = (mode === 'nebula-core');
    this.nebulaRingsGroup.visible = (mode === 'nebula-core');
    this.plasmaTunnelMesh.visible = (mode === 'plasma-tunnel');
    this.fractalQuadMesh.visible = (mode === 'fractal-dream');
    this.landscapeMesh.visible = (mode === 'frequency-landscape');
    
    this.particlesMesh.visible = (mode !== 'fractal-dream');

    if (mode === 'nebula-core') {
      this.camera.position.set(0, 0, 14);
      this.camera.lookAt(0, 0, 0);
    } else if (mode === 'plasma-tunnel') {
      this.camera.position.set(0, 0, 10);
      this.camera.lookAt(0, 0, -50);
    } else if (mode === 'fractal-dream') {
      this.camera.position.set(0, 0, 1);
      this.camera.lookAt(0, 0, 0);
    } else if (mode === 'frequency-landscape') {
      this.camera.position.set(0, 8, 22);
      this.camera.lookAt(0, 2, -20);
    }
  }

  public updateParticleCount(count: number) {
    if (!this.particlesGeometry) return;
    this.particlesGeometry.setDrawRange(0, count);
  }

  public resetCamera() {
    this.cameraAngle = 0;
    this.setMode(this.currentMode);
  }

  private setupInteractivity() {
    const el = this.renderer.domElement;
    el.addEventListener('mousedown', (e) => {
      this.isPointerDown = true;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isPointerDown = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.isPointerDown || this.currentMode === 'fractal-dream') return;
      const dx = (e.clientX - this.pointerStartX) * 0.005;
      const dy = (e.clientY - this.pointerStartY) * 0.005;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;

      if (this.currentMode === 'nebula-core') {
        this.nebulaCoreMesh.rotation.y += dx;
        this.nebulaCoreMesh.rotation.x += dy;
        this.nebulaRingsGroup.rotation.y += dx * 0.8;
      } else if (this.currentMode === 'frequency-landscape') {
        this.landscapeMesh.rotation.z += dx * 0.5;
      }
    });

    el.addEventListener('wheel', (e) => {
      if (this.currentMode === 'fractal-dream') return;
      this.camera.position.z += e.deltaY * 0.02;
      this.camera.position.z = Math.max(5, Math.min(40, this.camera.position.z));
    }, { passive: true });
  }

  private onResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.fractalMaterial.uniforms.uResolution.value.set(width, height);
    this.particlesMaterial.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
  }

  public render(
    config: VisualizerConfig,
    bass: number,
    mid: number,
    treble: number,
    beatStrength: number
  ) {
    const elapsedTime = this.clock.getElapsedTime();
    const dt = this.clock.getDelta();

    const theme = PALETTES[config.palette] || PALETTES.cyberpunk;
    const colPri = new THREE.Vector3(...theme.primary);
    const colSec = new THREE.Vector3(...theme.secondary);
    const colAcc = new THREE.Vector3(...theme.accent);

    if (this.camera.fov !== config.fov) {
      this.camera.fov = config.fov;
      this.camera.updateProjectionMatrix();
    }

    if (config.autoRotate && this.currentMode !== 'fractal-dream') {
      this.cameraAngle += dt * 0.2 * config.speed;
      if (this.currentMode === 'nebula-core') {
        const radius = 14 + Math.sin(elapsedTime * 0.5) * 2;
        this.camera.position.x = Math.sin(this.cameraAngle) * radius;
        this.camera.position.z = Math.cos(this.cameraAngle) * radius;
        this.camera.position.y = Math.sin(this.cameraAngle * 0.5) * 4;
        this.camera.lookAt(0, 0, 0);
      } else if (this.currentMode === 'plasma-tunnel') {
        this.camera.rotation.z = Math.sin(this.cameraAngle * 0.5) * 0.2;
      }
    }

    // 1. Nebula Core Mode Updates
    if (this.currentMode === 'nebula-core') {
      const u = this.nebulaCoreMaterial.uniforms;
      u.uTime.value = elapsedTime;
      u.uBass.value = bass;
      u.uMid.value = mid;
      u.uTreble.value = treble;
      u.uBeat.value = beatStrength;
      u.uDeform.value = config.deformation;
      u.uBloom.value = config.bloom;
      u.uColorPrimary.value.copy(colPri);
      u.uColorSecondary.value.copy(colSec);
      u.uColorAccent.value.copy(colAcc);
      this.nebulaCoreMaterial.wireframe = config.wireframe;

      this.nebulaRingsGroup.rotation.z += 0.005 * config.speed;
      this.nebulaRingsGroup.rotation.x += 0.003 * config.speed;
      this.nebulaCoreMesh.rotation.y += 0.007 * config.speed;
      this.nebulaCoreMesh.rotation.z += 0.004 * config.speed;
    }

    // 2. Plasma Tunnel Mode Updates
    if (this.currentMode === 'plasma-tunnel') {
      const u = this.plasmaTunnelMaterial.uniforms;
      u.uTime.value = elapsedTime;
      u.uBass.value = bass;
      u.uMid.value = mid;
      u.uTreble.value = treble;
      u.uSpeed.value = config.speed;
      u.uBloom.value = config.bloom;
      u.uColorPrimary.value.copy(colPri);
      u.uColorSecondary.value.copy(colSec);
      u.uColorAccent.value.copy(colAcc);
      this.plasmaTunnelMaterial.wireframe = config.wireframe;
    }

    // 3. Fractal Dream Mode Updates
    if (this.currentMode === 'fractal-dream') {
      const u = this.fractalMaterial.uniforms;
      u.uTime.value = elapsedTime;
      u.uBass.value = bass;
      u.uMid.value = mid;
      u.uTreble.value = treble;
      u.uSpeed.value = config.speed;
      u.uBloom.value = config.bloom;
      u.uColorPrimary.value.copy(colPri);
      u.uColorSecondary.value.copy(colSec);
      u.uColorAccent.value.copy(colAcc);
    }

    // 4. Frequency Landscape Mode Updates
    if (this.currentMode === 'frequency-landscape') {
      const u = this.landscapeMaterial.uniforms;
      u.uTime.value = elapsedTime;
      u.uBass.value = bass;
      u.uMid.value = mid;
      u.uTreble.value = treble;
      u.uSpeed.value = config.speed;
      u.uDeform.value = config.deformation;
      u.uBloom.value = config.bloom;
      u.uColorPrimary.value.copy(colPri);
      u.uColorSecondary.value.copy(colSec);
      u.uColorAccent.value.copy(colAcc);
      this.landscapeMaterial.wireframe = config.wireframe;
    }

    // Universal Particle Field Updates
    if (this.particlesMesh.visible) {
      const u = this.particlesMaterial.uniforms;
      u.uTime.value = elapsedTime;
      u.uBass.value = bass;
      u.uTreble.value = treble;
      u.uSpeed.value = config.speed;
      u.uBloom.value = config.bloom;
      u.uColorPrimary.value.copy(colPri);
      u.uColorAccent.value.copy(colAcc);
      this.particlesMesh.rotation.y = elapsedTime * 0.02 * config.speed;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
