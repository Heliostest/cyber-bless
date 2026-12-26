// Deterministic WebAudio graph recorder attached to the virtual capture clock.
// Records all oscillators, buffer sources, gain envelopes, and biquad filters
// routed to AudioContext.destination during capture, then renders an exact
// 48 kHz stereo PCM WAV via native OfflineAudioContext at capture end.

type ParamOp =
  | { kind: 'set'; value: number; time: number }
  | { kind: 'linear'; value: number; time: number }
  | { kind: 'exp'; value: number; time: number }
  | { kind: 'target'; value: number; time: number; timeConstant: number };

type RecordedParam = {
  initial: number;
  value: number;
  ops: ParamOp[];
};

type RecordedNode =
  | {
      id: number;
      kind: 'destination';
      connections: number[];
    }
  | {
      id: number;
      kind: 'gain';
      gain: RecordedParam;
      connections: number[];
    }
  | {
      id: number;
      kind: 'biquad';
      type: BiquadFilterType;
      frequency: RecordedParam;
      Q: RecordedParam;
      gain: RecordedParam;
      connections: number[];
    }
  | {
      id: number;
      kind: 'oscillator';
      type: OscillatorType;
      frequency: RecordedParam;
      detune: RecordedParam;
      startAt: number | null;
      stopAt: number | null;
      disconnectedAt: number | null;
      connections: number[];
    }
  | {
      id: number;
      kind: 'bufferSource';
      buffer: AudioBuffer | null;
      loop: boolean;
      playbackRate: RecordedParam;
      startAt: number | null;
      stopAt: number | null;
      disconnectedAt: number | null;
      connections: number[];
    };

function makeParam(initial: number, getNow: () => number) {
  const rec: RecordedParam = { initial, value: initial, ops: [] };
  const api = {
    get value() {
      return rec.value;
    },
    set value(v: number) {
      if (!Number.isFinite(v)) return;
      rec.value = v;
      rec.ops.push({ kind: 'set', value: v, time: Math.max(0, getNow()) });
    },
    setValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t)) return api;
      rec.value = v;
      rec.ops.push({ kind: 'set', value: v, time: Math.max(0, t) });
      return api;
    },
    linearRampToValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t)) return api;
      rec.value = v;
      rec.ops.push({ kind: 'linear', value: v, time: Math.max(0, t) });
      return api;
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t)) return api;
      const safe = Math.max(1e-5, Math.abs(v));
      rec.value = safe;
      rec.ops.push({ kind: 'exp', value: safe, time: Math.max(0, t) });
      return api;
    },
    setTargetAtTime(v: number, t: number, tc: number) {
      if (!Number.isFinite(v) || !Number.isFinite(t)) return api;
      rec.value = v;
      rec.ops.push({
        kind: 'target',
        value: v,
        time: Math.max(0, t),
        timeConstant: Number.isFinite(tc) && tc > 0 ? tc : 0.015,
      });
      return api;
    },
    cancelScheduledValues() {
      return api;
    },
  };
  return { rec, api };
}

function applyRecordedParam(target: AudioParam, recorded: RecordedParam) {
  target.value = recorded.initial;
  const sorted = [...recorded.ops].sort((a, b) => a.time - b.time);
  for (const op of sorted) {
    try {
      if (op.kind === 'set') {
        target.setValueAtTime(op.value, op.time);
      } else if (op.kind === 'linear') {
        target.linearRampToValueAtTime(op.value, op.time);
      } else if (op.kind === 'exp') {
        target.exponentialRampToValueAtTime(Math.max(1e-5, op.value), op.time);
      } else if (op.kind === 'target') {
        target.setTargetAtTime(op.value, op.time, op.timeConstant);
      }
    } catch {
      // Ignore overlapping automation edge cases.
    }
  }
}

function encodeStereoWavBase64(rendered: AudioBuffer): string {
  const numChannels = 2;
  const sampleRate = rendered.sampleRate;
  const left = rendered.getChannelData(0);
  const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;
  const numFrames = rendered.length;
  const bytesPerSample = 2;
  const dataBytes = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]!));
    const r = Math.max(-1, Math.min(1, right[i]!));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function installPromoAudioTap(
  getCaptureTimeSec: () => number,
  isCapturing: () => boolean,
) {
  const RealOfflineContext =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  const sampleRate = 48000;
  const helperOffline = new RealOfflineContext(2, 128, sampleRate);
  const graphs: RecordedNode[][] = [];
  let soundTriggerCount = 0;

  class PromoRecordingAudioContext {
    readonly sampleRate = sampleRate;
    state: AudioContextState = 'running';
    private nextId = 1;
    private nodes = new Map<number, RecordedNode>();
    readonly destination: unknown;

    constructor() {
      const destNode: RecordedNode = { id: 0, kind: 'destination', connections: [] };
      this.nodes.set(0, destNode);
      graphs.push([]);
      const graphRef = graphs[graphs.length - 1]!;
      graphRef.push(destNode);
      this.destination = { __promoNodeId: 0 };
      this._graph = graphRef;
    }

    private _graph: RecordedNode[];

    get currentTime(): number {
      return isCapturing() ? Math.max(0, getCaptureTimeSec()) : 0;
    }

    resume(): Promise<void> {
      this.state = 'running';
      return Promise.resolve();
    }

    suspend(): Promise<void> {
      return Promise.resolve();
    }

    close(): Promise<void> {
      // Keep state ready until final render, mark closed so active loops terminate cleanly.
      const now = this.currentTime;
      for (const n of this._graph) {
        if ((n.kind === 'oscillator' || n.kind === 'bufferSource') && n.stopAt === null) {
          n.disconnectedAt ??= now;
        }
      }
      this.state = 'closed';
      return Promise.resolve();
    }

    createBuffer(numberOfChannels: number, length: number, rate: number): AudioBuffer {
      return helperOffline.createBuffer(numberOfChannels, Math.max(1, length), rate);
    }

    decodeAudioData(audioData: ArrayBuffer): Promise<AudioBuffer> {
      return helperOffline.decodeAudioData(audioData.slice(0));
    }

    private attachConnect(rec: RecordedNode, handle: Record<string, unknown>) {
      handle.__promoNodeId = rec.id;
      handle.connect = (target: unknown) => {
        const targetId = (target as { __promoNodeId?: number } | null)?.__promoNodeId;
        if (typeof targetId === 'number' && !rec.connections.includes(targetId)) {
          rec.connections.push(targetId);
        }
        return target;
      };
      handle.disconnect = () => {
        if (rec.kind === 'oscillator' || rec.kind === 'bufferSource') {
          if (rec.stopAt === null && rec.startAt !== null) {
            rec.disconnectedAt ??= this.currentTime;
          }
        }
      };
      return handle;
    }

    createGain() {
      const id = this.nextId++;
      const gain = makeParam(1, () => this.currentTime);
      const rec: RecordedNode = { id, kind: 'gain', gain: gain.rec, connections: [] };
      this._graph.push(rec);
      return this.attachConnect(rec, { gain: gain.api });
    }

    createBiquadFilter() {
      const id = this.nextId++;
      const freq = makeParam(350, () => this.currentTime);
      const q = makeParam(1, () => this.currentTime);
      const gain = makeParam(0, () => this.currentTime);
      const rec: RecordedNode = {
        id,
        kind: 'biquad',
        type: 'lowpass',
        frequency: freq.rec,
        Q: q.rec,
        gain: gain.rec,
        connections: [],
      };
      this._graph.push(rec);
      const handle: Record<string, unknown> = {
        get type() {
          return rec.type;
        },
        set type(v: BiquadFilterType) {
          rec.type = v;
        },
        frequency: freq.api,
        Q: q.api,
        gain: gain.api,
      };
      return this.attachConnect(rec, handle);
    }

    createOscillator() {
      const id = this.nextId++;
      const freq = makeParam(440, () => this.currentTime);
      const detune = makeParam(0, () => this.currentTime);
      const rec: RecordedNode = {
        id,
        kind: 'oscillator',
        type: 'sine',
        frequency: freq.rec,
        detune: detune.rec,
        startAt: null,
        stopAt: null,
        disconnectedAt: null,
        connections: [],
      };
      this._graph.push(rec);
      const handle: Record<string, unknown> = {
        onended: null as (() => void) | null,
        get type() {
          return rec.type;
        },
        set type(v: OscillatorType) {
          rec.type = v;
        },
        frequency: freq.api,
        detune: detune.api,
        start: (when?: number) => {
          if (!isCapturing()) return;
          rec.startAt = Math.max(0, typeof when === 'number' && Number.isFinite(when) ? when : this.currentTime);
          soundTriggerCount++;
        },
        stop: (when?: number) => {
          const t = Math.max(
            rec.startAt ?? 0,
            typeof when === 'number' && Number.isFinite(when) ? when : this.currentTime,
          );
          rec.stopAt = rec.stopAt === null ? t : Math.min(rec.stopAt, t);
        },
      };
      return this.attachConnect(rec, handle);
    }

    createBufferSource() {
      const id = this.nextId++;
      const rate = makeParam(1, () => this.currentTime);
      const rec: RecordedNode = {
        id,
        kind: 'bufferSource',
        buffer: null,
        loop: false,
        playbackRate: rate.rec,
        startAt: null,
        stopAt: null,
        disconnectedAt: null,
        connections: [],
      };
      this._graph.push(rec);
      const handle: Record<string, unknown> = {
        onended: null as (() => void) | null,
        get buffer() {
          return rec.buffer;
        },
        set buffer(b: AudioBuffer | null) {
          rec.buffer = b;
        },
        get loop() {
          return rec.loop;
        },
        set loop(v: boolean) {
          rec.loop = Boolean(v);
        },
        playbackRate: rate.api,
        start: (when?: number) => {
          if (!isCapturing()) return;
          rec.startAt = Math.max(0, typeof when === 'number' && Number.isFinite(when) ? when : this.currentTime);
          soundTriggerCount++;
        },
        stop: (when?: number) => {
          const t = Math.max(
            rec.startAt ?? 0,
            typeof when === 'number' && Number.isFinite(when) ? when : this.currentTime,
          );
          rec.stopAt = rec.stopAt === null ? t : Math.min(rec.stopAt, t);
        },
      };
      return this.attachConnect(rec, handle);
    }
  }

  (window as unknown as { AudioContext: unknown }).AudioContext = PromoRecordingAudioContext;
  (window as unknown as { webkitAudioContext: unknown }).webkitAudioContext =
    PromoRecordingAudioContext;

  return {
    createContext: () => new PromoRecordingAudioContext() as unknown as AudioContext,
    decodeAudioData: (bytes: ArrayBuffer) => helperOffline.decodeAudioData(bytes.slice(0)),
    getSoundTriggerCount: () => soundTriggerCount,
    async renderWavBase64(durationSec: number): Promise<{ wavBase64: string; triggerCount: number; peakAbs: number }> {
      const safeDuration = Math.max(0.25, durationSec);
      const totalFrames = Math.ceil(safeDuration * sampleRate);
      const offline = new RealOfflineContext(2, totalFrames, sampleRate);

      for (const graph of graphs) {
        const nativeMap = new Map<number, AudioNode>();
        nativeMap.set(0, offline.destination);

        for (const rec of graph) {
          if (rec.kind === 'destination') continue;
          if (rec.kind === 'gain') {
            const g = offline.createGain();
            applyRecordedParam(g.gain, rec.gain);
            nativeMap.set(rec.id, g);
          } else if (rec.kind === 'biquad') {
            const f = offline.createBiquadFilter();
            f.type = rec.type;
            applyRecordedParam(f.frequency, rec.frequency);
            applyRecordedParam(f.Q, rec.Q);
            applyRecordedParam(f.gain, rec.gain);
            nativeMap.set(rec.id, f);
          } else if (rec.kind === 'oscillator') {
            if (rec.startAt === null || rec.startAt >= safeDuration) continue;
            const osc = offline.createOscillator();
            osc.type = rec.type;
            applyRecordedParam(osc.frequency, rec.frequency);
            applyRecordedParam(osc.detune, rec.detune);
            nativeMap.set(rec.id, osc);
          } else if (rec.kind === 'bufferSource') {
            if (rec.startAt === null || !rec.buffer || rec.startAt >= safeDuration) continue;
            const src = offline.createBufferSource();
            src.buffer = rec.buffer;
            src.loop = rec.loop;
            applyRecordedParam(src.playbackRate, rec.playbackRate);
            nativeMap.set(rec.id, src);
          }
        }

        for (const rec of graph) {
          const fromNode = nativeMap.get(rec.id);
          if (!fromNode) continue;
          for (const targetId of rec.connections) {
            const toNode = nativeMap.get(targetId);
            if (toNode) {
              try {
                fromNode.connect(toNode);
              } catch {
                // Ignore invalid connection pairs.
              }
            }
          }
        }

        for (const rec of graph) {
          const node = nativeMap.get(rec.id);
          if (!node) continue;
          if (rec.kind === 'oscillator' && rec.startAt !== null) {
            const osc = node as OscillatorNode;
            const endAt = rec.stopAt ?? rec.disconnectedAt ?? safeDuration;
            osc.start(rec.startAt);
            osc.stop(Math.max(rec.startAt + 0.005, Math.min(safeDuration, endAt)));
          } else if (rec.kind === 'bufferSource' && rec.startAt !== null) {
            const src = node as AudioBufferSourceNode;
            src.start(rec.startAt);
            const endAt = rec.stopAt ?? (rec.loop ? (rec.disconnectedAt ?? safeDuration) : null);
            if (endAt !== null) {
              src.stop(Math.max(rec.startAt + 0.005, Math.min(safeDuration, endAt)));
            }
          }
        }
      }

      const rendered = await offline.startRendering();
      let peakAbs = 0;
      for (let ch = 0; ch < rendered.numberOfChannels; ch++) {
        const data = rendered.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
          const abs = Math.abs(data[i]!);
          if (abs > peakAbs) peakAbs = abs;
        }
      }

      return {
        wavBase64: encodeStereoWavBase64(rendered),
        triggerCount: soundTriggerCount,
        peakAbs,
      };
    },
  };
}
