import {
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
  getFirstEncodableVideoCodec,
} from 'mediabunny';

export type ExportEntry = {
  name: string;
  detail: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
};
export type ExportOptions = {
  title: string;
  titleColor: string;
  entries: ExportEntry[];
  width: number;
  height: number;
  fps: 24 | 30 | 60;
  onProgress?: (progress: number) => void;
};
type LoadedVisual = { type: 'image'; element: HTMLImageElement; duration: number } | { type: 'video'; element: HTMLVideoElement; duration: number } | null;

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines: string[] = [];
  let line = words[0];
  for (const word of words.slice(1)) {
    const candidate = `${line} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) line = candidate;
    else { lines.push(line); line = word; }
  }
  lines.push(line);
  return lines;
}

function drawBlack(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
}

function drawFooter(ctx: CanvasRenderingContext2D, width: number, height: number, title: string) {
  const margin = width * 0.055;
  ctx.font = `600 ${Math.max(11, width * 0.012)}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.textAlign = 'left';
  ctx.fillText(title.toUpperCase().slice(0, 34), margin, height - margin * 0.55, width * 0.65);
  ctx.textAlign = 'right';
  ctx.fillText('RANKLAB', width - margin, height - margin * 0.55);
  ctx.textAlign = 'center';
}

function drawIntro(ctx: CanvasRenderingContext2D, width: number, height: number, title: string, titleColor: string, time: number) {
  drawBlack(ctx, width, height);
  const alpha = Math.min(1, time / 0.7);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.font = `700 ${Math.max(14, width * 0.016)}px Montserrat, Arial, sans-serif`;
  ctx.letterSpacing = `${Math.max(2, width * 0.0025)}px`;
  ctx.fillText('RANKLAB ORIGINALS', width / 2, height * 0.40);
  ctx.fillStyle = titleColor;
  ctx.font = `900 ${Math.max(38, width * 0.065)}px Montserrat, Arial, sans-serif`;
  const lines = wrapText(ctx, title, width * 0.82).slice(0, 3);
  const lineHeight = Math.max(46, width * 0.077);
  lines.forEach((line, index) => ctx.fillText(line, width / 2, height * 0.49 + index * lineHeight, width * 0.88));
  ctx.restore();
  drawFooter(ctx, width, height, title);
}

function drawContained(ctx: CanvasRenderingContext2D, source: CanvasImageSource, sourceWidth: number, sourceHeight: number, width: number, height: number) {
  if (!sourceWidth || !sourceHeight) return;
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  ctx.drawImage(source, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawRanking(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  title: string,
  titleColor: string,
  entry: ExportEntry,
  visual: LoadedVisual,
  index: number,
  count: number,
  time: number,
  duration: number,
) {
  drawBlack(ctx, width, height);
  if (visual?.type === 'image') {
    drawContained(ctx, visual.element, visual.element.naturalWidth, visual.element.naturalHeight, width, height);
  } else if (visual?.type === 'video') {
    drawContained(ctx, visual.element, visual.element.videoWidth, visual.element.videoHeight, width, height);
  }

  // A translucent black strip keeps the number and name readable over any uploaded clip.
  const overlayHeight = height * (width > height ? 0.30 : 0.25);
  const shade = ctx.createLinearGradient(0, 0, 0, overlayHeight * 1.45);
  shade.addColorStop(0, 'rgba(0,0,0,.90)');
  shade.addColorStop(0.72, 'rgba(0,0,0,.58)');
  shade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, overlayHeight * 1.45);

  const progress = Math.min(1, time / 0.45);
  ctx.save();
  ctx.globalAlpha = progress;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = titleColor;
  ctx.shadowColor = 'rgba(0,0,0,.85)';
  ctx.shadowBlur = Math.max(8, width * 0.012);
  ctx.font = `900 ${Math.max(34, width * (width > height ? 0.075 : 0.105))}px Montserrat, Arial, sans-serif`;
  ctx.fillText(`#${String(index + 1).padStart(2, '0')}`, width / 2, height * 0.082, width * 0.84);
  ctx.shadowBlur = Math.max(4, width * 0.006);
  ctx.font = `800 ${Math.max(20, width * (width > height ? 0.038 : 0.047))}px Montserrat, Arial, sans-serif`;
  const nameLines = wrapText(ctx, entry.name || `Ranking entry ${index + 1}`, width * 0.84).slice(0, 2);
  const nameY = height * 0.155;
  const lineHeight = Math.max(24, width * 0.052);
  nameLines.forEach((line, lineIndex) => ctx.fillText(line, width / 2, nameY + lineIndex * lineHeight, width * 0.88));

  if (entry.detail.trim()) {
    ctx.shadowBlur = Math.max(3, width * 0.003);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.font = `500 ${Math.max(12, width * 0.016)}px Montserrat, Arial, sans-serif`;
    ctx.fillText(entry.detail.slice(0, 90), width / 2, overlayHeight * 1.16, width * 0.84);
  }
  ctx.restore();

  // Small progress indicator near the bottom of each clip.
  const barWidth = width * 0.36;
  const barHeight = Math.max(3, width * 0.003);
  ctx.fillStyle = 'rgba(255,255,255,.60)';
  ctx.fillRect((width - barWidth) / 2, height - height * 0.045, barWidth, barHeight);
  ctx.fillStyle = titleColor;
  ctx.fillRect((width - barWidth) / 2, height - height * 0.045, barWidth * Math.min(1, time / Math.max(0.1, duration)), barHeight);
  if (!visual) drawFooter(ctx, width, height, title);
  void count;
}

function drawOutro(ctx: CanvasRenderingContext2D, width: number, height: number, title: string, titleColor: string, time: number) {
  drawBlack(ctx, width, height);
  ctx.save();
  ctx.globalAlpha = Math.min(1, time / 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.font = `700 ${Math.max(14, width * 0.016)}px Montserrat, Arial, sans-serif`;
  ctx.fillText('THAT IS THE LIST.', width / 2, height * 0.43);
  ctx.fillStyle = titleColor;
  ctx.font = `900 ${Math.max(32, width * 0.056)}px Montserrat, Arial, sans-serif`;
  ctx.fillText('WHAT WOULD YOU RANK?', width / 2, height * 0.52, width * 0.88);
  ctx.fillStyle = 'rgba(255,255,255,.74)';
  ctx.font = `600 ${Math.max(12, width * 0.014)}px Montserrat, Arial, sans-serif`;
  ctx.fillText(title.toUpperCase().slice(0, 44), width / 2, height * 0.59, width * 0.84);
  ctx.restore();
  drawFooter(ctx, width, height, 'Created with RANKLAB');
}

async function loadVisual(entry: ExportEntry): Promise<LoadedVisual> {
  if (!entry.mediaUrl || !entry.mediaType) return null;
  if (entry.mediaType === 'image') {
    const image = new Image();
    image.src = entry.mediaUrl;
    if (typeof image.decode === 'function') await image.decode();
    else await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error(`Could not load ${entry.name}'s image.`)); });
    return { type: 'image', element: image, duration: 4 };
  }
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = entry.mediaUrl;
  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error(`Timed out loading ${entry.name}'s clip. Try a smaller MP4 or WebM file.`)), 30000);
    video.onloadeddata = () => { window.clearTimeout(timeout); resolve(); };
    video.onerror = () => { window.clearTimeout(timeout); reject(new Error(`Could not read ${entry.name}'s clip. Use MP4 or WebM encoded with a browser-supported codec.`)); };
    video.load();
  });
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 4;
  return { type: 'video', element: video, duration };
}

async function seekVideo(video: HTMLVideoElement, time: number) {
  const safeTime = Math.max(0, Math.min(time, Math.max(0, video.duration - 0.04)));
  if (Math.abs(video.currentTime - safeTime) < 0.012 && !video.seeking) return;
  await new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('A video frame took too long to decode. Try a shorter clip or a lower export resolution.')), 8000);
    const done = () => { window.clearTimeout(timeout); video.removeEventListener('seeked', done); video.removeEventListener('error', failed); resolve(); };
    const failed = () => { window.clearTimeout(timeout); video.removeEventListener('seeked', done); video.removeEventListener('error', failed); reject(new Error('A frame in one of your uploaded clips could not be decoded.')); };
    video.addEventListener('seeked', done, { once: true });
    video.addEventListener('error', failed, { once: true });
    video.currentTime = safeTime;
  });
}

export async function renderRankingMp4(options: ExportOptions): Promise<Blob> {
  if (typeof window === 'undefined' || typeof document === 'undefined') throw new Error('MP4 export must run in a browser tab.');
  if (!options.entries.length) throw new Error('Upload at least one clip or add a ranking entry before exporting.');
  await document.fonts.load('900 48px Montserrat');

  const visuals = await Promise.all(options.entries.map(loadVisual));
  const durations = visuals.map((visual) => visual?.duration ?? 4);
  const introDuration = 1.8;
  const outroDuration = 1.8;
  const totalDuration = introDuration + durations.reduce((sum, duration) => sum + duration, 0) + outroDuration;
  const canvas = document.createElement('canvas');
  canvas.width = options.width;
  canvas.height = options.height;
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Your browser could not create a video canvas.');

  const format = new Mp4OutputFormat({ fastStart: 'in-memory' });
  const codec = await getFirstEncodableVideoCodec(format.getSupportedVideoCodecs(), { width: options.width, height: options.height });
  if (!codec) throw new Error('This browser does not expose an MP4-compatible video encoder. Try the latest desktop Chrome or Microsoft Edge.');

  const target = new BufferTarget();
  const output = new Output({ format, target });
  const bitrate = options.width >= 1920 ? 8_000_000 : options.width >= 1080 ? 5_000_000 : 2_500_000;
  const source = new CanvasSource(canvas, { codec, quality: new Quality({ bitrate }), latencyMode: 'quality', hardwareAcceleration: 'prefer-hardware' });
  output.addVideoTrack(source, { frameRate: options.fps });
  output.setMetadataTags({ title: options.title, artist: 'RANKLAB' });
  const totalFrames = Math.ceil(totalDuration * options.fps);
  const frameDuration = 1 / options.fps;
  const titleColor = /^#[0-9a-f]{6}$/i.test(options.titleColor) ? options.titleColor : '#ffffff';

  try {
    await output.start();
      for (let frame = 0; frame < totalFrames; frame += 1) {
      const timestamp = frame / options.fps;
      if (timestamp < introDuration) {
        drawIntro(context, options.width, options.height, options.title, titleColor, timestamp);
      } else if (timestamp < introDuration + durations.reduce((sum, duration) => sum + duration, 0)) {
        let elapsed = timestamp - introDuration;
        let index = 0;
        while (index < durations.length - 1 && elapsed >= durations[index]) { elapsed -= durations[index]; index += 1; }
        const visual = visuals[index];
        if (visual?.type === 'video') await seekVideo(visual.element, elapsed);
        drawRanking(context, options.width, options.height, options.title, titleColor, options.entries[index], visual, index, options.entries.length, elapsed, durations[index]);
      } else {
        drawOutro(context, options.width, options.height, options.title, titleColor, timestamp - introDuration - durations.reduce((sum, duration) => sum + duration, 0));
      }
      await source.add(timestamp, frameDuration);
      if (frame % Math.max(1, Math.round(options.fps / 2)) === 0 || frame === totalFrames - 1) {
        options.onProgress?.((frame + 1) / totalFrames);
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
    source.close();
    await output.finalize();
    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) throw new Error('The MP4 encoder produced an empty file.');
    return new Blob([buffer], { type: 'video/mp4' });
  } catch (error) {
    try { await output.cancel(); } catch { /* Preserve the original export error. */ }
    throw error instanceof Error ? error : new Error('MP4 export failed unexpectedly.');
  } finally {
    visuals.forEach((visual) => { if (visual?.type === 'video') { visual.element.pause(); visual.element.removeAttribute('src'); visual.element.load(); } });
  }
}
