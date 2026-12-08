// Two ways to save the animation as a video.
// 1. Frame by frame (WebCodecs + mp4-muxer): each frame is drawn at an exact time and encoded to MP4,
//    so the video is always the right length, however fast the computer is. Chrome, Edge, Safari 16.4+, Firefox 130+.
// 2. Real time (MediaRecorder), for browsers without WebCodecs: records the canvas while it plays.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

const H264 = ['avc1.640028', 'avc1.4d0028', 'avc1.42e028'];

export async function frameEncoderConfig(width, height, fps) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of H264) {
    const config = { codec, width, height, bitrate: 14_000_000, framerate: fps };
    try { if ((await VideoEncoder.isConfigSupported(config)).supported) return config; } catch { /* try the next profile */ }
  }
  return null;
}

export async function encodeFrames(canvas, { duration, fps = 30, config, drawAt, onProgress, isCancelled }) {
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width: canvas.width, height: canvas.height, frameRate: fps }, fastStart: 'in-memory' });
  let failure = null;
  const encoder = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { failure = e; } });
  encoder.configure(config);
  const frames = Math.ceil(duration * fps);
  for (let i = 0; i <= frames; i++) {
    if (failure) throw failure;
    if (isCancelled()) { encoder.close(); return null; }
    drawAt(i / fps);
    const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
    encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
    frame.close();
    onProgress(i / frames);
    // Let the encoder catch up, and the page repaint, every few frames.
    if (encoder.encodeQueueSize > 6 || i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  await encoder.flush();
  encoder.close();
  muxer.finalize();
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

const TYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];

export function realtimeType() {
  if (typeof MediaRecorder === 'undefined') return null;
  return TYPES.find((t) => MediaRecorder.isTypeSupported(t)) || null;
}

export function startRealtime(canvas, fps = 30) {
  const mimeType = realtimeType();
  if (!mimeType) throw new Error('This browser cannot record video from the page.');
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(500);
  return {
    ext: mimeType.startsWith('video/mp4') ? 'mp4' : 'webm',
    stop: () => new Promise((resolve) => {
      rec.onstop = () => { stream.getTracks().forEach((t) => t.stop()); resolve(new Blob(chunks, { type: mimeType.split(';')[0] })); };
      rec.stop();
    }),
  };
}
