import { SpectralAnalysis } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private sourceNode: AudioNode | null = null;
  
  // Custom synth demo generator
  private isSynthesizing = false;
  private synthInterval: number | null = null;
  private synthTime = 0;
  private currentGenre = 'cyber-bass';
  
  // Real audio element for local files
  private audioElement: HTMLAudioElement | null = null;
  private micStream: MediaStream | null = null;

  private fftSize = 1024;
  private frequencyData = new Uint8Array(512);
  private timeDomainData = new Uint8Array(512);

  // Beat detection state
  private beatCutoff = 0;
  private beatDecayRate = 0.96;
  private beatHoldFrames = 12;
  private beatHoldCounter = 0;
  private previousEnergy = 0;

  // Smoothing buffers
  private smoothedBass = 0;
  private smoothedMid = 0;
  private smoothedTreble = 0;
  private smoothedVolume = 0;

  public isPlaying = false;
  public inputType: 'synth' | 'file' | 'mic' = 'synth';
  public onTimeUpdate?: (current: number, total: number) => void;

  constructor() {
    this.audioElement = new Audio();
    this.audioElement.crossOrigin = 'anonymous';
    this.audioElement.addEventListener('timeupdate', () => {
      if (this.inputType === 'file' && this.audioElement && this.onTimeUpdate) {
        this.onTimeUpdate(this.audioElement.currentTime, this.audioElement.duration || 1);
      }
    });
    this.audioElement.addEventListener('ended', () => {
      this.isPlaying = false;
    });
  }

  private initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = this.fftSize;
      this.analyser.smoothingTimeConstant = 0.82;
      this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
      this.timeDomainData = new Uint8Array(this.analyser.frequencyBinCount);

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = 0.85;

      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setVolume(val: number) {
    if (this.gainNode) {
      this.gainNode.gain.setTargetAtTime(Math.max(0, Math.min(1, val)), this.ctx?.currentTime || 0, 0.05);
    }
    if (this.audioElement) {
      this.audioElement.volume = Math.max(0, Math.min(1, val));
    }
  }

  public async setInputSource(type: 'synth' | 'file' | 'mic', file?: File) {
    this.initContext();
    this.stop();
    this.inputType = type;

    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }

    if (type === 'synth') {
      this.startSynth();
      this.isPlaying = true;
    } else if (type === 'mic') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.micStream = stream;
        if (this.sourceNode) {
          try { this.sourceNode.disconnect(); } catch (_) {}
        }
        this.sourceNode = this.ctx!.createMediaStreamSource(stream);
        // Connect mic directly to analyser only (don't route to speakers to avoid feedback howl!)
        this.sourceNode.connect(this.analyser!);
        this.isPlaying = true;
      } catch (err) {
        console.error('Microphone access denied or error:', err);
        throw err;
      }
    } else if (type === 'file' && file) {
      const url = URL.createObjectURL(file);
      this.audioElement!.src = url;
      if (this.sourceNode) {
        try { this.sourceNode.disconnect(); } catch (_) {}
      }
      this.sourceNode = this.ctx!.createMediaElementSource(this.audioElement!);
      this.sourceNode.connect(this.gainNode!);
      this.gainNode!.connect(this.analyser!);
      await this.audioElement!.play();
      this.isPlaying = true;
    }
  }

  public setGenre(genre: string) {
    this.currentGenre = genre;
  }

  public togglePlayPause(): boolean {
    this.initContext();

    if (this.isPlaying) {
      this.pause();
      return false;
    } else {
      this.play();
      return true;
    }
  }

  public play() {
    this.initContext();
    if (this.inputType === 'synth') {
      this.startSynth();
      this.isPlaying = true;
    } else if (this.inputType === 'file' && this.audioElement) {
      this.audioElement.play();
      this.isPlaying = true;
    } else if (this.inputType === 'mic') {
      this.isPlaying = true;
    }
  }

  public pause() {
    this.isPlaying = false;
    if (this.inputType === 'synth') {
      this.stopSynth();
    } else if (this.inputType === 'file' && this.audioElement) {
      this.audioElement.pause();
    }
  }

  public stop() {
    this.pause();
    if (this.inputType === 'file' && this.audioElement) {
      this.audioElement.currentTime = 0;
    }
    this.synthTime = 0;
  }

  public seek(pct: number) {
    if (this.inputType === 'file' && this.audioElement && this.audioElement.duration) {
      this.audioElement.currentTime = pct * this.audioElement.duration;
    } else if (this.inputType === 'synth') {
      this.synthTime = pct * 150; // virtual 2.5 minutes synth sequence
    }
  }

  /**
   * High-end real-time multi-oscillator procedural synth engine
   * Creates driving EDM beats, deep sub-bass drops, sweeping filter arps and ambient pads
   * Generates real sound waves through Web Audio API nodes directly into the analyser.
   */
  private startSynth() {
    if (this.isSynthesizing || !this.ctx || !this.analyser || !this.gainNode) return;
    this.isSynthesizing = true;

    const ctx = this.ctx;
    const dest = this.gainNode;
    this.gainNode.connect(this.analyser);

    // BPM & timing clock
    const bpm = this.currentGenre === 'drum-bass' ? 174 : this.currentGenre === 'synthwave-arps' ? 124 : 128;
    const sixteenth = (60 / bpm) / 4;
    let step = 0;

    const playKick = (time: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, time);
      osc.frequency.exponentialRampToValueAtTime(32, time + 0.16);

      gain.gain.setValueAtTime(1.0, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.3);
    };

    const playSnare = (time: number) => {
      // Noise component
      const bufferSize = ctx.sampleRate * 0.15;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1000, time);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.6, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.16);

      // Tone punch
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, time);
      osc.frequency.exponentialRampToValueAtTime(50, time + 0.08);
      oscGain.gain.setValueAtTime(0.7, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      osc.connect(oscGain);
      oscGain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.1);
    };

    const playHiHat = (time: number, accent: boolean) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(8000, time);

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(6500, time);

      gain.gain.setValueAtTime(accent ? 0.35 : 0.18, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + (accent ? 0.07 : 0.04));

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.08);
    };

    const playBassNote = (time: number, freq: number, duration: number) => {
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      subOsc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      subOsc.frequency.setValueAtTime(freq / 2, time);

      // Resonant filter sweep
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(8, time);
      filter.frequency.setValueAtTime(200, time);
      filter.frequency.exponentialRampToValueAtTime(1200, time + duration * 0.4);
      filter.frequency.exponentialRampToValueAtTime(150, time + duration);

      gain.gain.setValueAtTime(0.75, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + duration);

      osc.connect(filter);
      subOsc.connect(gain);
      filter.connect(gain);
      gain.connect(dest);

      osc.start(time);
      subOsc.start(time);
      osc.stop(time + duration);
      subOsc.stop(time + duration);
    };

    const playArpNote = (time: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);

      gain.gain.setValueAtTime(0.35, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.25);
    };

    // Bass note scale progression (A minor / Cyber Phrygian)
    const bassFrequencies = [55, 55, 65.41, 73.42, 55, 49, 58.27, 55];
    // Arpeggio notes (Am9 chord: A4, C5, E5, G5, B5)
    const arpNotes = [440, 523.25, 659.25, 783.99, 987.77, 659.25, 523.25, 440];

    const scheduler = () => {
      if (!this.isSynthesizing) return;
      const now = ctx.currentTime;
      const stepTime = now + 0.05;

      const barStep = step % 16;
      const isKick = barStep === 0 || barStep === 8 || (this.currentGenre === 'cyber-bass' && (barStep === 6 || barStep === 14));
      const isSnare = barStep === 4 || barStep === 12;
      const isHat = barStep % 2 === 0;

      if (isKick) playKick(stepTime);
      if (isSnare) playSnare(stepTime);
      if (isHat) playHiHat(stepTime, barStep % 4 === 2);

      // Bass notes
      if (barStep % 4 === 0) {
        const bassIdx = Math.floor((step / 4) % bassFrequencies.length);
        playBassNote(stepTime, bassFrequencies[bassIdx], sixteenth * 3.8);
      }

      // Arpeggios
      if (this.currentGenre !== 'ambient-space') {
        const arpIdx = (step % arpNotes.length);
        playArpNote(stepTime, arpNotes[arpIdx]);
      }

      step++;
      this.synthTime += sixteenth;
      if (this.onTimeUpdate) {
        this.onTimeUpdate(this.synthTime % 150, 150);
      }
    };

    this.synthInterval = window.setInterval(scheduler, sixteenth * 1000);
  }

  private stopSynth() {
    this.isSynthesizing = false;
    if (this.synthInterval) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
  }

  /**
   * Compute real-time multi-band FFT spectral decomposition & Beat detection
   */
  public getAnalysis(sensitivity = 1.0): SpectralAnalysis {
    if (!this.analyser) {
      return {
        bass: 0,
        mid: 0,
        treble: 0,
        volume: 0,
        beatDetected: false,
        beatStrength: 0,
        frequencyData: this.frequencyData,
        timeDomainData: this.timeDomainData
      };
    }

    this.analyser.getByteFrequencyData(this.frequencyData);
    this.analyser.getByteTimeDomainData(this.timeDomainData);

    const length = this.frequencyData.length;
    // Segment indices for 512 bins (~0 - 22,050 Hz)
    // Bass: ~20Hz - 250Hz (bins 1 to 14)
    // Mid: ~250Hz - 3500Hz (bins 15 to 110)
    // Treble: ~3500Hz - 16000Hz (bins 111 to 380)
    let sumBass = 0;
    let countBass = 0;
    for (let i = 1; i <= 14; i++) {
      sumBass += this.frequencyData[i];
      countBass++;
    }

    let sumMid = 0;
    let countMid = 0;
    for (let i = 15; i <= 110; i++) {
      sumMid += this.frequencyData[i];
      countMid++;
    }

    let sumTreble = 0;
    let countTreble = 0;
    for (let i = 111; i <= 380; i++) {
      sumTreble += this.frequencyData[i];
      countTreble++;
    }

    const rawBass = (sumBass / countBass / 255) * sensitivity;
    const rawMid = (sumMid / countMid / 255) * sensitivity;
    const rawTreble = (sumTreble / countTreble / 255) * sensitivity;
    const rawVolume = (rawBass * 0.55 + rawMid * 0.3 + rawTreble * 0.15);

    // Smooth values for fluid physics & organic shader deformation
    this.smoothedBass += (rawBass - this.smoothedBass) * 0.28;
    this.smoothedMid += (rawMid - this.smoothedMid) * 0.22;
    this.smoothedTreble += (rawTreble - this.smoothedTreble) * 0.24;
    this.smoothedVolume += (rawVolume - this.smoothedVolume) * 0.22;

    // Advanced Peak / Beat detection with dynamic threshold
    let beatDetected = false;
    let beatStrength = 0;
    const instantaneousBass = rawBass;

    if (instantaneousBass > this.beatCutoff && instantaneousBass > 0.35) {
      if (this.beatHoldCounter <= 0) {
        beatDetected = true;
        beatStrength = Math.min(1.0, (instantaneousBass - this.beatCutoff) * 3.5 + 0.4);
        this.beatCutoff = instantaneousBass * 1.15;
        this.beatHoldCounter = this.beatHoldFrames;
      }
    } else {
      this.beatCutoff *= this.beatDecayRate;
      this.beatCutoff = Math.max(this.beatCutoff, 0.25);
    }

    if (this.beatHoldCounter > 0) {
      this.beatHoldCounter--;
    }

    this.previousEnergy = instantaneousBass;

    return {
      bass: Math.min(1.5, this.smoothedBass),
      mid: Math.min(1.5, this.smoothedMid),
      treble: Math.min(1.5, this.smoothedTreble),
      volume: Math.min(1.5, this.smoothedVolume),
      beatDetected,
      beatStrength,
      frequencyData: this.frequencyData,
      timeDomainData: this.timeDomainData
    };
  }
}
