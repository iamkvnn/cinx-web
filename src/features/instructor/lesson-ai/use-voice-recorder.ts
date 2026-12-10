import { useCallback, useEffect, useRef, useState } from "react";

export const MIN_VOICE_SECONDS = 8;
export const MAX_VOICE_SECONDS = 60;

export type RecorderState = "idle" | "starting" | "recording" | "recorded" | "denied" | "unavailable";

/** A frame the dev preview freezes the recorder in; the real recorder never starts from one. */
export interface RecorderPreview {
  state: Extract<RecorderState, "recording" | "recorded" | "denied">;
  seconds: number;
  url?: string;
}

const TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/**
 * Records the microphone with MediaRecorder: a level (0 to 1) and the elapsed seconds while it runs, stopping by itself at
 * the maximum, and the recording as a blob with a URL to play it back. A refused or missing microphone is a state, not an error.
 */
export function useVoiceRecorder(preview?: RecorderPreview | null) {
  const [state, setState] = useState<RecorderState>(preview?.state ?? "idle");
  const [level, setLevel] = useState(preview?.state === "recording" ? 0.55 : 0);
  const [seconds, setSeconds] = useState(preview?.seconds ?? 0);
  const [recording, setRecording] = useState<{ blob: Blob | null; url: string | null }>({ blob: null, url: preview?.url ?? null });
  const objectUrl = useRef<string | null>(null);
  const live = useRef<{ recorder: MediaRecorder; stream: MediaStream; context: AudioContext; frame: number; startedAt: number } | null>(null);

  const release = useCallback(() => {
    const current = live.current;
    if (!current) return;
    live.current = null;
    cancelAnimationFrame(current.frame);
    current.stream.getTracks().forEach((track) => track.stop());
    void current.context.close();
  }, []);

  const finish = useCallback(() => {
    const current = live.current;
    if (current && current.recorder.state !== "inactive") current.recorder.stop();
  }, []);

  const start = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setState("unavailable");
    setState("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      return setState(name === "NotAllowedError" || name === "SecurityError" || name === "PermissionDeniedError" ? "denied" : "unavailable");
    }
    const type = TYPES.find((candidate) => MediaRecorder.isTypeSupported(candidate));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(stream).connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    const startedAt = performance.now();
    let shown = 0;
    let smooth = 0;
    let drawn = 0;

    const tick = () => {
      analyser.getFloatTimeDomainData(data);
      const rms = Math.sqrt(data.reduce((sum, sample) => sum + sample * sample, 0) / data.length);
      const elapsed = (performance.now() - startedAt) / 1000;
      smooth = Math.max(Math.min(1, rms * 5), smooth * 0.85);
      if (Math.abs(smooth - drawn) > 0.03) setLevel((drawn = smooth));
      if (Math.floor(elapsed * 10) !== shown) {
        shown = Math.floor(elapsed * 10);
        setSeconds(elapsed);
      }
      if (elapsed >= MAX_VOICE_SECONDS) return finish();
      if (live.current) live.current.frame = requestAnimationFrame(tick);
    };

    recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      const elapsed = (performance.now() - startedAt) / 1000;
      release();
      const blob = new Blob(chunks, { type: recorder.mimeType || type || "audio/webm" });
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(blob);
      setRecording({ blob, url: objectUrl.current });
      setSeconds(Math.min(elapsed, MAX_VOICE_SECONDS));
      setLevel(0);
      setState("recorded");
    };
    live.current = { recorder, stream, context, frame: 0, startedAt };
    recorder.start(250);
    setSeconds(0);
    setState("recording");
    live.current.frame = requestAnimationFrame(tick);
  }, [finish, release]);

  /** Stops and keeps the recording; too early a stop is ignored. */
  const stop = useCallback(() => {
    if (live.current && (performance.now() - live.current.startedAt) / 1000 >= MIN_VOICE_SECONDS) finish();
  }, [finish]);

  const reset = useCallback(() => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = null;
    setRecording({ blob: null, url: null });
    setSeconds(0);
    setLevel(0);
    setState("idle");
  }, []);

  useEffect(() => () => {
    const current = live.current;
    if (current) current.recorder.onstop = null;
    release();
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, [release]);

  return { state, level, seconds, blob: recording.blob, url: recording.url, start, stop, reset };
}
