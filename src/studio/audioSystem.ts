import { StudioProject, TimelineClip } from "./types";

interface ActiveVoiceHandle {
  clipId: string;
  stop: () => void;
  gainNode: GainNode;
}

export class RakanAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private exportDest: MediaStreamAudioDestinationNode | null = null;
  private activeVoices = new Map<string, ActiveVoiceHandle>();
  private customBuffers = new Map<string, AudioBuffer>();
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.exportDest = this.ctx.createMediaStreamDestination();
      this.masterGain.connect(this.exportDest);

      // Build reusable white/pink noise buffer for rain, explosions, engines
      const len = this.ctx.sampleRate * 3;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.8;
      }
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getExportAudioStream(): MediaStream | null {
    this.ensureContext();
    return this.exportDest ? this.exportDest.stream : null;
  }

  public async registerCustomAudioArrayBuffer(
    customId: string,
    arrayBuffer: ArrayBuffer
  ): Promise<number> {
    const ctx = this.ensureContext();
    if (!ctx) return 4;
    const cloned = arrayBuffer.slice(0);
    const decoded = await ctx.decodeAudioData(cloned);
    this.customBuffers.set(customId, decoded);
    return Math.round(decoded.duration * 10) / 10;
  }

  public hasCustomBuffer(customId: string): boolean {
    return this.customBuffers.has(customId);
  }

  public previewSingleAsset(assetId: string) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.stopVoice("preview_one");
    const dummyClip: TimelineClip = {
      id: "preview_one",
      trackType: "sfx",
      label: "معاينة",
      startTime: 0,
      duration: 2.2,
      color: "#f59e0b",
      audioAssetId: assetId,
      volume: 0.75,
      fadeIn: 0.1,
      fadeOut: 0.4,
      keyframes: [],
    };
    const handle = this.spawnClipAudio(ctx, dummyClip, 0);
    if (handle) {
      this.activeVoices.set("preview_one", handle);
      setTimeout(() => this.stopVoice("preview_one"), 2200);
    }
  }

  public syncPlayback(project: StudioProject, currentTime: number, isPlaying: boolean) {
    if (!isPlaying) {
      this.stopAll();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const audioTrackTypes = new Set(["music", "sfx", "voiceover"]);
    const mutedTracks = new Set(
      project.tracks.filter((t) => t.muted || !t.visible).map((t) => t.type)
    );

    const shouldBeActive = new Set<string>();

    for (const clip of project.clips) {
      if (!audioTrackTypes.has(clip.trackType)) continue;
      if (mutedTracks.has(clip.trackType)) continue;

      const inRange =
        currentTime >= clip.startTime &&
        currentTime < clip.startTime + clip.duration - 0.04;
      if (!inRange) continue;

      shouldBeActive.add(clip.id);
      const localOffset = currentTime - clip.startTime;

      let voice = this.activeVoices.get(clip.id);
      if (!voice) {
        const created = this.spawnClipAudio(ctx, clip, localOffset);
        if (created) {
          this.activeVoices.set(clip.id, created);
          voice = created;
        }
      }

      // Apply real-time volume + Fade-In / Fade-Out envelope
      if (voice) {
        const baseVol = clip.volume ?? 0.75;
        const fadeIn = Math.max(0.02, clip.fadeIn ?? 0.2);
        const fadeOut = Math.max(0.02, clip.fadeOut ?? 0.3);
        const rem = clip.duration - localOffset;

        let env = 1;
        if (localOffset < fadeIn) {
          env = localOffset / fadeIn;
        } else if (rem < fadeOut) {
          env = Math.max(0, rem / fadeOut);
        }
        voice.gainNode.gain.setTargetAtTime(
          Math.max(0, Math.min(1, baseVol * env)),
          ctx.currentTime,
          0.04
        );
      }
    }

    // Stop clips that exited playhead window
    for (const activeId of Array.from(this.activeVoices.keys())) {
      if (activeId !== "preview_one" && !shouldBeActive.has(activeId)) {
        this.stopVoice(activeId);
      }
    }
  }

  private spawnClipAudio(
    ctx: AudioContext,
    clip: TimelineClip,
    offsetSec: number
  ): ActiveVoiceHandle | null {
    if (!this.masterGain) return null;

    const gainNode = ctx.createGain();
    gainNode.gain.value = (clip.volume ?? 0.7) * 0.4;
    gainNode.connect(this.masterGain);

    // 1. Custom imported audio buffer if available
    if (clip.customAudioId && this.customBuffers.has(clip.customAudioId)) {
      const buf = this.customBuffers.get(clip.customAudioId)!;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(gainNode);
      const safeOffset = Math.max(0, Math.min(buf.duration - 0.05, offsetSec));
      src.start(0, safeOffset);
      return {
        clipId: clip.id,
        gainNode,
        stop: () => {
          try {
            src.stop();
            src.disconnect();
            gainNode.disconnect();
          } catch {}
        },
      };
    }

    // 2. Procedural Studio Audio Synthesis per Asset ID
    const id = clip.audioAssetId || "aud_cinematic_epic";
    const stoppers: (() => void)[] = [];

    if (id.startsWith("aud_")) {
      // Rich harmonic pad / pulse score
      const freqs =
        id === "aud_tense_thriller"
          ? [55, 110, 130.81]
          : id === "aud_doc_ambient"
            ? [146.83, 220, 293.66]
            : id === "aud_military_march"
              ? [98, 146.83, 196]
              : [65.41, 130.81, 196.0];

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = id === "aud_tense_thriller" ? 520 : 780;
      filter.connect(gainNode);

      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "sawtooth" : "triangle";
        osc.frequency.value = f;
        const subGain = ctx.createGain();
        subGain.gain.value = 0.14 / freqs.length;
        osc.connect(subGain);
        subGain.connect(filter);
        osc.start();
        stoppers.push(() => {
          try {
            osc.stop();
            osc.disconnect();
          } catch {}
        });
      });
    } else if (this.noiseBuffer) {
      // Noise-based SFX (Explosion, Rain, Engine, Jet/Heli, Harbor Horn)
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (id === "sfx_explosion_boom") {
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(240, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 1.8);
      } else if (id === "sfx_rain_thunder") {
        filter.type = "bandpass";
        filter.frequency.value = 1100;
        filter.Q.value = 0.7;
      } else if (id === "sfx_jet_heli") {
        filter.type = "bandpass";
        filter.frequency.value = 420;
      } else {
        filter.type = "lowpass";
        filter.frequency.value = 160;
      }

      const sfxGain = ctx.createGain();
      sfxGain.gain.value = id === "sfx_explosion_boom" ? 0.55 : 0.25;
      noise.connect(filter);
      filter.connect(sfxGain);
      sfxGain.connect(gainNode);
      noise.start();
      stoppers.push(() => {
        try {
          noise.stop();
          noise.disconnect();
        } catch {}
      });

      if (id === "sfx_harbor_horn" || id === "vo_narrator_ar") {
        const horn = ctx.createOscillator();
        horn.type = id === "sfx_harbor_horn" ? "sawtooth" : "sine";
        horn.frequency.value = id === "sfx_harbor_horn" ? 82 : 165;
        const hFilter = ctx.createBiquadFilter();
        hFilter.type = "lowpass";
        hFilter.frequency.value = 280;
        const hGain = ctx.createGain();
        hGain.gain.value = id === "sfx_harbor_horn" ? 0.22 : 0.08;
        horn.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(gainNode);
        horn.start();
        stoppers.push(() => {
          try {
            horn.stop();
            horn.disconnect();
          } catch {}
        });
      }
    }

    return {
      clipId: clip.id,
      gainNode,
      stop: () => {
        stoppers.forEach((fn) => fn());
        try {
          gainNode.disconnect();
        } catch {}
      },
    };
  }

  private stopVoice(id: string) {
    const v = this.activeVoices.get(id);
    if (v) {
      v.stop();
      this.activeVoices.delete(id);
    }
  }

  public stopAll() {
    for (const id of Array.from(this.activeVoices.keys())) {
      this.stopVoice(id);
    }
  }
}
