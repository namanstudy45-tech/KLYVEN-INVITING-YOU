import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type VideoFormat = 'reel' | 'landscape' | 'square';
export type VideoFps = 30 | 60;

export interface FormatConfig {
  id: VideoFormat;
  label: string;
  ratio: string;
  width: number;
  height: number;
  description: string;
}

export const VIDEO_FORMATS: FormatConfig[] = [
  {
    id: 'reel',
    label: 'Instagram Reel',
    ratio: '9:16',
    width: 1080,
    height: 1920,
    description: 'Reels, Stories, Shorts, TikTok',
  },
  {
    id: 'landscape',
    label: 'Widescreen',
    ratio: '16:9',
    width: 1920,
    height: 1080,
    description: 'YouTube, LinkedIn, Presentations',
  },
  {
    id: 'square',
    label: 'Square Post',
    ratio: '1:1',
    width: 1080,
    height: 1080,
    description: 'Instagram Feed, X, LinkedIn',
  },
];

export interface ExportController {
  beginExport: (width: number, height: number) => void;
  renderExportFrame: (elapsed: number, dt: number, slideIndex: number, isIntro: boolean) => void;
  endExport: () => void;
  getCanvas: () => HTMLCanvasElement | null;
}

export interface ExportCallbacks {
  controller: ExportController;
  ambientBgUrl: string;
  fps: VideoFps;
  onProgress: (progress: number, statusText: string, frameInfo: string) => void;
  signal: AbortSignal;
}

export interface ExportResult {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  blobUrl: string;
  codecLabel: string;
}

const INTRO_SECONDS = 9.8;
const SLIDE_SECONDS = 3.2;
const TOTAL_SLIDES = 6;
export const TOTAL_VIDEO_SECONDS = INTRO_SECONDS + SLIDE_SECONDS * TOTAL_SLIDES;

function loadCorsSafeImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = url;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawKlyvenMark(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  const s = h / 64;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = '#54C8FF';
  ctx.beginPath();
  ctx.moveTo(8, 12.5);
  ctx.lineTo(21, 2);
  ctx.lineTo(21, 40);
  ctx.lineTo(8, 55);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1769E8';
  ctx.beginPath();
  ctx.moveTo(21, 31.5);
  ctx.lineTo(31, 24.5);
  ctx.lineTo(51, 58.5);
  ctx.lineTo(39.5, 58.5);
  ctx.quadraticCurveTo(36, 58.5, 34, 55.6);
  ctx.lineTo(21, 38.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#54C8FF';
  ctx.beginPath();
  ctx.moveTo(8, 55);
  ctx.lineTo(36.5, 14);
  ctx.lineTo(51, 14);
  ctx.lineTo(17.5, 49.5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawKlyvenWordmark(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  const s = h / 40;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  ctx.fillStyle = '#F5F8FF';
  // K vertical + legs
  ctx.fillRect(0, 4, 5.2, 32);
  ctx.beginPath();
  ctx.moveTo(5.2, 21.5);
  ctx.lineTo(22.5, 4);
  ctx.lineTo(29.5, 4);
  ctx.lineTo(11.2, 22.2);
  ctx.lineTo(30, 36);
  ctx.lineTo(22.8, 36);
  ctx.lineTo(5.2, 22.5);
  ctx.closePath();
  ctx.fill();

  // K cyan accent tip
  ctx.fillStyle = '#54C8FF';
  ctx.beginPath();
  ctx.moveTo(18.6, 7.9);
  ctx.lineTo(22.5, 4);
  ctx.lineTo(29.5, 4);
  ctx.lineTo(23.1, 10.4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#F5F8FF';
  // L
  ctx.beginPath();
  ctx.moveTo(46, 4);
  ctx.lineTo(51.2, 4);
  ctx.lineTo(51.2, 31.2);
  ctx.lineTo(73, 31.2);
  ctx.lineTo(73, 36);
  ctx.lineTo(46, 36);
  ctx.closePath();
  ctx.fill();

  // Y
  ctx.beginPath();
  ctx.moveTo(87, 4);
  ctx.lineTo(93.2, 4);
  ctx.lineTo(103.5, 19.6);
  ctx.lineTo(113.8, 4);
  ctx.lineTo(120, 4);
  ctx.lineTo(106.1, 24.2);
  ctx.lineTo(106.1, 36);
  ctx.lineTo(100.9, 36);
  ctx.lineTo(100.9, 24.2);
  ctx.closePath();
  ctx.fill();

  // V
  ctx.beginPath();
  ctx.moveTo(134, 4);
  ctx.lineTo(139.8, 4);
  ctx.lineTo(150.5, 29.8);
  ctx.lineTo(161.2, 4);
  ctx.lineTo(167, 4);
  ctx.lineTo(153.1, 36);
  ctx.lineTo(147.9, 36);
  ctx.closePath();
  ctx.fill();

  // E
  ctx.fillRect(184, 4, 28, 4.8);
  ctx.fillRect(184, 17.6, 24.5, 4.8);
  ctx.fillRect(184, 31.2, 28, 4.8);

  // N
  ctx.beginPath();
  ctx.moveTo(230, 4);
  ctx.lineTo(235.5, 4);
  ctx.lineTo(257.8, 28.4);
  ctx.lineTo(257.8, 4);
  ctx.lineTo(263, 4);
  ctx.lineTo(263, 36);
  ctx.lineTo(257.5, 36);
  ctx.lineTo(235.2, 11.6);
  ctx.lineTo(235.2, 36);
  ctx.lineTo(230, 36);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
  align: CanvasTextAlign = 'left'
) {
  const chars = text.split('');
  let totalW = 0;
  for (let i = 0; i < chars.length; i++) {
    totalW += ctx.measureText(chars[i]).width;
    if (i < chars.length - 1) totalW += tracking;
  }
  let cx = x;
  if (align === 'center') cx = x - totalW / 2;
  else if (align === 'right') cx = x - totalW;

  ctx.save();
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cx, y);
    cx += ctx.measureText(chars[i]).width + tracking;
  }
  ctx.restore();
  return totalW;
}

function drawEyebrow(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  barProgress: number,
  centered = false
) {
  ctx.save();
  ctx.font = '700 12px "Manrope", sans-serif';
  ctx.textBaseline = 'middle';
  const tracking = 3.2;
  let textW = 0;
  for (let i = 0; i < text.length; i++) {
    textW += ctx.measureText(text[i]).width;
    if (i < text.length - 1) textW += tracking;
  }
  const totalW = 28 + 12 + textW;
  const startX = centered ? x - totalW / 2 : x;

  const grad = ctx.createLinearGradient(startX, y, startX + 28, y);
  grad.addColorStop(0, '#1769E8');
  grad.addColorStop(0.65, '#54C8FF');
  grad.addColorStop(1, '#A5E8D1');
  ctx.fillStyle = grad;
  ctx.fillRect(startX, y - 1, 28 * barProgress, 2.2);

  ctx.fillStyle = '#54C8FF';
  drawSpacedText(ctx, text, startX + 40, y, tracking, 'left');
  ctx.restore();
}

function drawIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'compass' | 'users' | 'layers' | 'clock' | 'cube' | 'share' | 'trend',
  cx: number,
  cy: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx - 9, cy - 9);
  ctx.scale(0.75, 0.75);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'compass') {
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(19, 21);
    ctx.lineTo(12, 17);
    ctx.lineTo(5, 21);
    ctx.closePath();
    ctx.stroke();
  } else if (kind === 'users') {
    ctx.beginPath();
    ctx.arc(9, 7, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(1, 21);
    ctx.lineTo(1, 19);
    ctx.arc(5, 19, 4, Math.PI, -Math.PI / 2, false);
    ctx.lineTo(13, 15);
    ctx.arc(13, 19, 4, -Math.PI / 2, 0, false);
    ctx.lineTo(17, 21);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(16, 7, 3.2, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (kind === 'layers') {
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(2, 7);
    ctx.lineTo(12, 12);
    ctx.lineTo(22, 7);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, 12);
    ctx.lineTo(12, 17);
    ctx.lineTo(22, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, 17);
    ctx.lineTo(12, 22);
    ctx.lineTo(22, 17);
    ctx.stroke();
  } else if (kind === 'clock') {
    ctx.beginPath();
    ctx.arc(12, 12, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, 6);
    ctx.lineTo(12, 12);
    ctx.lineTo(16, 14);
    ctx.stroke();
  } else if (kind === 'cube') {
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.lineTo(21, 7);
    ctx.lineTo(21, 17);
    ctx.lineTo(12, 22);
    ctx.lineTo(3, 17);
    ctx.lineTo(3, 7);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(3, 7);
    ctx.lineTo(12, 12);
    ctx.lineTo(21, 7);
    ctx.moveTo(12, 12);
    ctx.lineTo(12, 22);
    ctx.stroke();
  } else if (kind === 'share') {
    ctx.beginPath();
    ctx.arc(18, 5, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 12, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(18, 19, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8.6, 13.5);
    ctx.lineTo(15.4, 17.5);
    ctx.moveTo(15.4, 6.5);
    ctx.lineTo(8.6, 10.5);
    ctx.stroke();
  } else if (kind === 'trend') {
    ctx.beginPath();
    ctx.moveTo(23, 6);
    ctx.lineTo(13.5, 15.5);
    ctx.lineTo(8.5, 10.5);
    ctx.lineTo(1, 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(17, 6);
    ctx.lineTo(23, 6);
    ctx.lineTo(23, 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = words[i];
      cy += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawGlassCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  elite = false,
  sheenProgress = -1
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, r);

  // Soft outer drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;

  const bg = ctx.createLinearGradient(x, y, x + w, y + h);
  bg.addColorStop(0, 'rgba(17, 23, 34, 0.86)');
  bg.addColorStop(1, elite ? 'rgba(18, 58, 120, 0.48)' : 'rgba(18, 58, 120, 0.30)');
  ctx.fillStyle = bg;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  if (elite) {
    const glow = ctx.createRadialGradient(
      x + w * 0.88,
      y + h * 0.18,
      4,
      x + w * 0.88,
      y + h * 0.18,
      w * 0.55
    );
    glow.addColorStop(0, 'rgba(165, 232, 209, 0.16)');
    glow.addColorStop(1, 'rgba(165, 232, 209, 0)');
    ctx.fillStyle = glow;
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(
      x + w * 0.86,
      y + h * 0.16,
      4,
      x + w * 0.86,
      y + h * 0.16,
      w * 0.55
    );
    glow.addColorStop(0, 'rgba(84, 200, 255, 0.12)');
    glow.addColorStop(1, 'rgba(84, 200, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fill();
  }

  // Diagonal specular sheen sweep during entrance
  if (sheenProgress >= 0 && sheenProgress <= 1) {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, r);
    ctx.clip();
    const sx = x - w * 0.6 + sheenProgress * w * 2.2;
    const sheen = ctx.createLinearGradient(sx, y, sx + w * 0.45, y + h * 0.4);
    sheen.addColorStop(0, 'rgba(184, 233, 255, 0)');
    sheen.addColorStop(0.5, 'rgba(184, 233, 255, 0.16)');
    sheen.addColorStop(1, 'rgba(184, 233, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  ctx.lineWidth = 1.25;
  ctx.strokeStyle = elite ? 'rgba(165, 232, 209, 0.38)' : 'rgba(84, 200, 255, 0.26)';
  ctx.stroke();

  // Inner top highlight edge
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1);
  ctx.lineTo(x + w - r, y + 1);
  ctx.strokeStyle = elite ? 'rgba(245, 248, 255, 0.26)' : 'rgba(184, 233, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function stagger(localT: number, delay: number, duration = 0.55): number {
  return easeOutCubic((localT - delay) / duration);
}

function drawSlideContent(
  ctx: CanvasRenderingContext2D,
  slideIdx: number,
  localT: number,
  timeNow: number
) {
  const fadeOut = localT > SLIDE_SECONDS - 0.32 ? easeOutCubic((SLIDE_SECONDS - localT) / 0.32) : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // Persistent Top Chrome
  drawKlyvenMark(ctx, 64, 40, 28);
  drawKlyvenWordmark(ctx, 100, 46, 16);

  ctx.textBaseline = 'middle';
  ctx.font = '700 11px "Manrope", sans-serif';
  ctx.fillStyle = '#A8B2C3';
  const rightDateW = 104;
  drawSpacedText(ctx, 'ANNUAL MEETING', 1216 - rightDateW - 14, 54, 2.5, 'right');
  ctx.fillStyle = '#54C8FF';
  drawSpacedText(ctx, '30 DEC 2026', 1216, 54, 2.4, 'right');

  // Persistent Bottom Chrome
  ctx.fillStyle = 'rgba(168, 178, 195, 0.72)';
  ctx.font = '600 10px "Manrope", sans-serif';
  drawSpacedText(ctx, 'CREATE • CONNECT • ELEVATE', 64, 678, 2.8, 'left');

  ctx.fillStyle = '#A8B2C3';
  ctx.font = '700 11px "Manrope", sans-serif';
  drawSpacedText(ctx, `0${slideIdx + 1} / 06`, 1216, 678, 2.0, 'right');

  // Progress bar track + fill
  ctx.fillStyle = 'rgba(84, 200, 255, 0.1)';
  ctx.fillRect(0, 717, 1280, 3);
  const pGrad = ctx.createLinearGradient(0, 717, 1280, 717);
  pGrad.addColorStop(0, '#1769E8');
  pGrad.addColorStop(0.75, '#54C8FF');
  pGrad.addColorStop(1, '#A5E8D1');
  ctx.fillStyle = pGrad;
  const smoothProg =
    slideIdx === 0
      ? (1 / TOTAL_SLIDES) * easeOutCubic(Math.min(1, localT / 0.5))
      : ((slideIdx + easeOutCubic(Math.min(1, localT / 0.55))) / TOTAL_SLIDES);
  ctx.fillRect(0, 717, smoothProg * 1280, 3);

  ctx.strokeStyle = 'rgba(84, 200, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 1279, 719);

  if (slideIdx === 0) {
    // Slide 1: Hero Title
    const eb = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * eb;
    ctx.translate(0, (1 - eb) * 20);
    drawEyebrow(ctx, 'KLYVEN', 64, 236, eb);
    ctx.restore();

    const ht = stagger(localT, 0.12);
    ctx.save();
    ctx.globalAlpha = fadeOut * ht;
    ctx.translate(0, (1 - ht) * 24);
    const shift = Math.sin(timeNow * 0.9) * 140;
    const titleGrad = ctx.createLinearGradient(64 + shift, 260, 620 + shift, 340);
    titleGrad.addColorStop(0, '#FFFFFF');
    titleGrad.addColorStop(0.4, '#D6E6FF');
    titleGrad.addColorStop(0.55, '#54C8FF');
    titleGrad.addColorStop(0.7, '#FFFFFF');
    titleGrad.addColorStop(1, '#D6E6FF');
    ctx.fillStyle = titleGrad;
    ctx.font = '700 74px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Annual Meeting', 64, 258);
    ctx.restore();

    const hs = stagger(localT, 0.22);
    ctx.save();
    ctx.globalAlpha = fadeOut * hs;
    ctx.translate(0, (1 - hs) * 20);
    ctx.fillStyle = '#A8B2C3';
    ctx.font = '400 20px "Manrope", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Technology with clarity. Innovation without noise.', 64, 360);
    ctx.restore();

    const hd = stagger(localT, 0.32);
    ctx.save();
    ctx.globalAlpha = fadeOut * hd;
    ctx.translate(0, (1 - hd) * 18);
    drawRoundedRect(ctx, 64, 418, 254, 42, 21);
    const pillBg = ctx.createLinearGradient(64, 418, 318, 460);
    pillBg.addColorStop(0, 'rgba(18, 58, 120, 0.52)');
    pillBg.addColorStop(1, 'rgba(17, 23, 34, 0.84)');
    ctx.fillStyle = pillBg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.35)';
    ctx.stroke();

    // Pulsing mint dot
    const pulsePhase = (timeNow % 2.2) / 2.2;
    ctx.strokeStyle = `rgba(165, 232, 209, ${(1 - pulsePhase) * 0.7})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(88, 439, 4 + pulsePhase * 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#A5E8D1';
    ctx.beginPath();
    ctx.arc(88, 439, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F5F8FF';
    ctx.font = '600 13px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    drawSpacedText(ctx, '30 DECEMBER 2026', 106, 439, 1.8, 'left');
    ctx.restore();

    // Right orbital crest
    const hc = stagger(localT, 0.18, 0.7);
    const cx = 980;
    const cy = 358;
    ctx.save();
    ctx.globalAlpha = fadeOut * hc;
    ctx.translate(cx, cy);
    ctx.scale(0.9 + hc * 0.1, 0.9 + hc * 0.1);

    ctx.save();
    ctx.rotate(timeNow * 0.26);
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 170, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-timeNow * 0.39);
    ctx.strokeStyle = 'rgba(165, 232, 209, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 142, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(-0.104 + Math.sin(timeNow * 0.7) * 0.025);
    drawGlassCard(ctx, -110, -110, 220, 220, 32, false, (localT - 0.4) / 1.1);
    drawKlyvenMark(ctx, -32, -48, 74);
    ctx.fillStyle = '#A5E8D1';
    ctx.font = '700 10px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    drawSpacedText(ctx, 'KLYVEN · 2026', 0, 62, 3.0, 'center');
    ctx.restore();
  } else if (slideIdx === 1) {
    // Slide 2: Meeting Agenda
    const eb = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * eb;
    drawEyebrow(ctx, '01 · OVERVIEW', 64, 152, eb);
    ctx.restore();

    const ht = stagger(localT, 0.1);
    ctx.save();
    ctx.globalAlpha = fadeOut * ht;
    ctx.translate(0, (1 - ht) * 20);
    ctx.fillStyle = '#F5F8FF';
    ctx.font = '700 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Meeting Agenda', 64, 174);
    ctx.restore();

    const items = [
      {
        num: '01 · OPENING',
        title: 'Opening & Vision',
        desc: 'Reflecting on our foundation and aligning on KLYVEN’s direction.',
        icon: 'compass' as const,
        elite: true,
      },
      {
        num: '02 · PEOPLE',
        title: 'Leadership & Team',
        desc: 'Recognizing the founders and core leads driving execution.',
        icon: 'users' as const,
        elite: false,
      },
      {
        num: '03 · STRATEGY',
        title: '2027 Strategic Priorities',
        desc: 'Product architecture, brand growth, and operational focus.',
        icon: 'layers' as const,
        elite: false,
      },
      {
        num: '04 · CLOSING',
        title: 'Open Discussion & Closing',
        desc: 'Team Q&A, next milestones, and key commitments.',
        icon: 'clock' as const,
        elite: false,
      },
    ];

    const cw = 566;
    const ch = 158;
    const gap = 20;
    items.forEach((it, i) => {
      const cp = stagger(localT, 0.18 + i * 0.1, 0.55);
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 64 + col * (cw + gap);
      const y = 266 + row * (ch + gap) + (1 - cp) * 24;

      ctx.save();
      ctx.globalAlpha = fadeOut * cp;
      drawGlassCard(ctx, x, y, cw, ch, 18, it.elite, (localT - (0.45 + i * 0.08)) / 1.1);

      drawRoundedRect(ctx, x + 28, y + 24, 38, 38, 10);
      ctx.fillStyle = 'rgba(23, 105, 232, 0.22)';
      ctx.fill();
      ctx.strokeStyle = it.elite ? 'rgba(165, 232, 209, 0.4)' : 'rgba(84, 200, 255, 0.32)';
      ctx.stroke();
      drawIcon(ctx, it.icon, x + 47, y + 43, it.elite ? '#A5E8D1' : '#54C8FF');

      drawRoundedRect(ctx, x + cw - 156, y + 28, 128, 26, 13);
      ctx.fillStyle = 'rgba(84, 200, 255, 0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(84, 200, 255, 0.22)';
      ctx.stroke();
      ctx.fillStyle = '#54C8FF';
      ctx.font = '700 10px "Manrope", sans-serif';
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, it.num, x + cw - 92, y + 41, 1.8, 'center');

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#F5F8FF';
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(it.title, x + 28, y + 82);

      ctx.fillStyle = '#A8B2C3';
      ctx.font = '400 14px "Manrope", sans-serif';
      drawWrappedText(ctx, it.desc, x + 28, y + 114, cw - 56, 20);
      ctx.restore();
    });
  } else if (slideIdx === 2) {
    // Slide 3: Founding Leadership
    const eb = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * eb;
    drawEyebrow(ctx, '02 · LEADERSHIP', 64, 168, eb);
    ctx.restore();

    const ht = stagger(localT, 0.1);
    ctx.save();
    ctx.globalAlpha = fadeOut * ht;
    ctx.translate(0, (1 - ht) * 20);
    ctx.fillStyle = '#F5F8FF';
    ctx.font = '700 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Founding Leadership', 64, 190);
    ctx.restore();

    const founders = [
      { initials: 'NS', name: 'Naman Sharma', role: 'FOUNDER' },
      { initials: 'AM', name: 'Ayush Mishra', role: 'FOUNDER' },
    ];
    const cw = 562;
    const ch = 296;
    founders.forEach((f, i) => {
      const cp = stagger(localT, 0.18 + i * 0.12, 0.6);
      const x = 64 + i * (cw + 28);
      const y = 286 + (1 - cp) * 24;

      ctx.save();
      ctx.globalAlpha = fadeOut * cp;
      drawGlassCard(ctx, x, y, cw, ch, 22, true, (localT - (0.45 + i * 0.1)) / 1.1);

      drawRoundedRect(ctx, x + 36, y + 34, 52, 52, 14);
      const mg = ctx.createLinearGradient(x + 36, y + 34, x + 88, y + 86);
      mg.addColorStop(0, 'rgba(23, 105, 232, 0.45)');
      mg.addColorStop(1, 'rgba(165, 232, 209, 0.22)');
      ctx.fillStyle = mg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(165, 232, 209, 0.45)';
      ctx.stroke();

      ctx.fillStyle = '#F5F8FF';
      ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.initials, x + 62, y + 61);

      drawRoundedRect(ctx, x + cw - 66, y + 58, 30, 5, 2.5);
      const ng = ctx.createLinearGradient(x + cw - 66, y, x + cw - 36, y);
      ng.addColorStop(0, 'rgba(84, 200, 255, 0.65)');
      ng.addColorStop(1, 'rgba(165, 232, 209, 0.85)');
      ctx.fillStyle = ng;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#F5F8FF';
      ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(f.name, x + 36, y + 184);

      const rg = ctx.createLinearGradient(x + 36, y, x + 64, y);
      rg.addColorStop(0, '#1769E8');
      rg.addColorStop(0.65, '#54C8FF');
      rg.addColorStop(1, '#A5E8D1');
      ctx.fillStyle = rg;
      ctx.fillRect(x + 36, y + 245, 28, 2.2);

      ctx.fillStyle = '#A5E8D1';
      ctx.font = '700 12px "Manrope", sans-serif';
      ctx.textBaseline = 'middle';
      drawSpacedText(ctx, f.role, x + 76, y + 246, 3.6, 'left');
      ctx.restore();
    });
  } else if (slideIdx === 3) {
    // Slide 4: Core Team
    const eb = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * eb;
    drawEyebrow(ctx, '03 · CORE TEAM', 64, 174, eb);
    ctx.restore();

    const ht = stagger(localT, 0.1);
    ctx.save();
    ctx.globalAlpha = fadeOut * ht;
    ctx.translate(0, (1 - ht) * 20);
    ctx.fillStyle = '#F5F8FF';
    ctx.font = '700 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('People & Growth', 64, 196);
    ctx.restore();

    const team = [
      { initials: 'AF', name: 'Alina Farooqui', role: 'HR' },
      { initials: 'VP', name: 'Vinayak Pandey', role: 'MARKETING LEADER' },
      { initials: 'KK', name: 'Kritarth Kesarwani', role: 'MARKETING & CREATIVE' },
    ];
    const cw = 369;
    const ch = 276;
    team.forEach((m, i) => {
      const cp = stagger(localT, 0.18 + i * 0.11, 0.58);
      const x = 64 + i * (cw + 22);
      const y = 294 + (1 - cp) * 24;

      ctx.save();
      ctx.globalAlpha = fadeOut * cp;
      drawGlassCard(ctx, x, y, cw, ch, 20, false, (localT - (0.45 + i * 0.1)) / 1.1);

      drawRoundedRect(ctx, x + 30, y + 30, 46, 46, 14);
      const mg = ctx.createLinearGradient(x + 30, y + 30, x + 76, y + 76);
      mg.addColorStop(0, 'rgba(23, 105, 232, 0.4)');
      mg.addColorStop(1, 'rgba(84, 200, 255, 0.18)');
      ctx.fillStyle = mg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(84, 200, 255, 0.4)';
      ctx.stroke();

      ctx.fillStyle = '#F5F8FF';
      ctx.font = '800 16px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.initials, x + 53, y + 54);

      drawRoundedRect(ctx, x + cw - 54, y + 51, 24, 4, 2);
      const ng = ctx.createLinearGradient(x + cw - 54, y, x + cw - 30, y);
      ng.addColorStop(0, 'rgba(23, 105, 232, 0.7)');
      ng.addColorStop(1, 'rgba(84, 200, 255, 0.85)');
      ctx.fillStyle = ng;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#F5F8FF';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(m.name, x + 30, y + 184);

      ctx.fillStyle = '#54C8FF';
      ctx.font = '700 11px "Manrope", sans-serif';
      drawSpacedText(ctx, m.role, x + 30, y + 228, 2.4, 'left');
      ctx.restore();
    });
  } else if (slideIdx === 4) {
    // Slide 5: Strategic Pillars
    const eb = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * eb;
    drawEyebrow(ctx, '04 · DIRECTION', 64, 170, eb);
    ctx.restore();

    const ht = stagger(localT, 0.1);
    ctx.save();
    ctx.globalAlpha = fadeOut * ht;
    ctx.translate(0, (1 - ht) * 20);
    ctx.fillStyle = '#F5F8FF';
    ctx.font = '700 52px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Looking Ahead to 2027', 64, 192);
    ctx.restore();

    const pillars = [
      {
        tag: 'CREATE',
        title: 'Product & AI Systems',
        copy: 'Build intentional technology with clear architecture and precision.',
        foot: 'SYSTEMS & ARCHITECTURE',
        icon: 'cube' as const,
      },
      {
        tag: 'CONNECT',
        title: 'Brand & Presence',
        copy: 'Grow KLYVEN’s voice through cohesive creative and market outreach.',
        foot: 'BRAND & MARKET VOICE',
        icon: 'share' as const,
      },
      {
        tag: 'ELEVATE',
        title: 'Team & Craft',
        copy: 'Raise the bar on execution, communication, and leadership.',
        foot: 'CRAFT & EXECUTION',
        icon: 'trend' as const,
      },
    ];
    const cw = 368;
    const ch = 290;
    pillars.forEach((p, i) => {
      const cp = stagger(localT, 0.18 + i * 0.11, 0.58);
      const x = 64 + i * (cw + 24);
      const y = 288 + (1 - cp) * 24;

      ctx.save();
      ctx.globalAlpha = fadeOut * cp;
      drawGlassCard(ctx, x, y, cw, ch, 20, false, (localT - (0.45 + i * 0.1)) / 1.1);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#54C8FF';
      ctx.font = '700 12px "Manrope", sans-serif';
      drawSpacedText(ctx, p.tag, x + 30, y + 44, 3.2, 'left');

      drawRoundedRect(ctx, x + cw - 68, y + 25, 38, 38, 10);
      ctx.fillStyle = 'rgba(23, 105, 232, 0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(84, 200, 255, 0.35)';
      ctx.stroke();
      drawIcon(ctx, p.icon, x + cw - 49, y + 44, '#54C8FF');

      ctx.textBaseline = 'top';
      ctx.fillStyle = '#F5F8FF';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(p.title, x + 30, y + 114);

      ctx.fillStyle = '#A8B2C3';
      ctx.font = '400 14px "Manrope", sans-serif';
      drawWrappedText(ctx, p.copy, x + 30, y + 152, cw - 60, 22);

      ctx.strokeStyle = 'rgba(84, 200, 255, 0.14)';
      ctx.beginPath();
      ctx.moveTo(x + 30, y + ch - 48);
      ctx.lineTo(x + cw - 30, y + ch - 48);
      ctx.stroke();

      ctx.fillStyle = '#B8E9FF';
      ctx.font = '700 10px "Manrope", sans-serif';
      drawSpacedText(ctx, p.foot, x + 30, y + ch - 30, 2.2, 'left');
      ctx.restore();
    });
  } else {
    // Slide 6: Thank You
    const ec = stagger(localT, 0.04);
    ctx.save();
    ctx.globalAlpha = fadeOut * ec;
    ctx.translate(0, (1 - ec) * 18);
    drawRoundedRect(ctx, 604, 190, 72, 72, 20);
    const eb = ctx.createLinearGradient(604, 190, 676, 262);
    eb.addColorStop(0, 'rgba(17, 23, 34, 0.9)');
    eb.addColorStop(1, 'rgba(18, 58, 120, 0.52)');
    ctx.fillStyle = eb;
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.4)';
    ctx.stroke();
    drawKlyvenMark(ctx, 624, 208, 36);
    ctx.restore();

    const ey = stagger(localT, 0.12);
    ctx.save();
    ctx.globalAlpha = fadeOut * ey;
    drawEyebrow(ctx, '30 DECEMBER 2026', 640, 298, ey, true);
    ctx.restore();

    const tt = stagger(localT, 0.2);
    ctx.save();
    ctx.globalAlpha = fadeOut * tt;
    ctx.translate(0, (1 - tt) * 22);
    const shift = Math.sin(timeNow * 0.9) * 110;
    const tg = ctx.createLinearGradient(420 + shift, 320, 860 + shift, 400);
    tg.addColorStop(0, '#FFFFFF');
    tg.addColorStop(0.5, '#54C8FF');
    tg.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = tg;
    ctx.font = '700 76px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Thank You', 640, 322);
    ctx.restore();

    const sub = stagger(localT, 0.28);
    ctx.save();
    ctx.globalAlpha = fadeOut * sub;
    ctx.fillStyle = '#A8B2C3';
    ctx.font = '400 20px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Join us as we shape what comes next.', 640, 422);
    ctx.restore();

    const cta = stagger(localT, 0.36);
    ctx.save();
    ctx.globalAlpha = fadeOut * cta;
    drawRoundedRect(ctx, 488, 478, 304, 44, 22);
    const cg = ctx.createLinearGradient(488, 478, 792, 522);
    cg.addColorStop(0, 'rgba(23, 105, 232, 0.4)');
    cg.addColorStop(1, 'rgba(84, 200, 255, 0.22)');
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.48)';
    ctx.stroke();
    ctx.fillStyle = '#F5F8FF';
    ctx.font = '700 12px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    drawSpacedText(ctx, 'CREATE • CONNECT • ELEVATE', 640, 500, 2.2, 'center');
    ctx.restore();
  }

  ctx.restore();
}

function drawCompositeFrame(
  ctx: CanvasRenderingContext2D,
  format: FormatConfig,
  corsBg: HTMLImageElement | null,
  webglCanvas: HTMLCanvasElement,
  elapsed: number
) {
  const w = format.width;
  const h = format.height;

  // Base obsidian
  ctx.fillStyle = '#080B12';
  ctx.fillRect(0, 0, w, h);

  // Ambient caustic background (or crisp multi-orb gradient fallback if CORS blocked)
  if (corsBg) {
    const imgAspect = corsBg.width / corsBg.height;
    const outAspect = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (imgAspect > outAspect) {
      dw = h * imgAspect;
      dx = (w - dw) / 2;
    } else {
      dh = w / imgAspect;
      dy = (h - dh) / 2;
    }
    const driftScale = 1.04 + Math.sin(elapsed * 0.2) * 0.025;
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.translate(w / 2, h / 2);
    ctx.scale(driftScale, driftScale);
    ctx.drawImage(corsBg, dx - w / 2, dy - h / 2, dw, dh);
    ctx.restore();
  } else {
    const ox1 = w * 0.8 + Math.sin(elapsed * 0.25) * w * 0.08;
    const oy1 = h * 0.16 + Math.cos(elapsed * 0.22) * h * 0.05;
    const g1 = ctx.createRadialGradient(ox1, oy1, 20, ox1, oy1, Math.max(w, h) * 0.6);
    g1.addColorStop(0, 'rgba(23, 105, 232, 0.36)');
    g1.addColorStop(0.45, 'rgba(84, 200, 255, 0.12)');
    g1.addColorStop(1, 'rgba(8, 11, 18, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    const ox2 = w * 0.18 + Math.cos(elapsed * 0.21) * w * 0.07;
    const oy2 = h * 0.84 + Math.sin(elapsed * 0.19) * h * 0.05;
    const g2 = ctx.createRadialGradient(ox2, oy2, 20, ox2, oy2, Math.max(w, h) * 0.52);
    g2.addColorStop(0, 'rgba(165, 232, 209, 0.16)');
    g2.addColorStop(0.45, 'rgba(84, 200, 255, 0.08)');
    g2.addColorStop(1, 'rgba(8, 11, 18, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);
  }

  // Exact 1:1 native-resolution WebGL 3D frame (ZERO blur / ZERO upscaling!)
  if (webglCanvas.width > 0 && webglCanvas.height > 0) {
    ctx.drawImage(webglCanvas, 0, 0, w, h);
  }

  // Ambient contrast scrim
  const scrim = ctx.createRadialGradient(w * 0.72, h * 0.35, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
  scrim.addColorStop(0, 'rgba(8, 11, 18, 0.12)');
  scrim.addColorStop(0.62, 'rgba(8, 11, 18, 0.48)');
  scrim.addColorStop(1, 'rgba(8, 11, 18, 0.74)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Intro overlay (0 - 9.8s)
  if (elapsed < INTRO_SECONDS) {
    let caption = 'ENTERING KLYVEN ORBIT';
    if (elapsed >= 2.6 && elapsed < 4.7) caption = 'DESCENDING INTO THE FOREST';
    else if (elapsed >= 4.7 && elapsed < 6.6) caption = 'A MESSENGER TAKES FLIGHT';
    else if (elapsed >= 6.6 && elapsed < 8.0) caption = 'IGNITING KLYVEN PORTAL';
    else if (elapsed >= 8.0) caption = 'ENTERING ANNUAL MEETING';

    const hudFade = elapsed > 8.8 ? easeOutCubic((INTRO_SECONDS - elapsed) / 1.0) : 1;
    const s = Math.min(w / 1280, h / 720);
    const padX = Math.max(52, w * 0.055);
    const padY = Math.max(64, h * 0.055);

    ctx.save();
    ctx.globalAlpha = hudFade;

    ctx.font = `700 ${Math.round(12 * Math.max(1, s))}px "Manrope", sans-serif`;
    const badgeText = 'KLYVEN · 3D CINEMATIC';
    const bw = ctx.measureText(badgeText).width + 92;
    const bh = 42;
    drawRoundedRect(ctx, padX, padY, bw, bh, 21);
    ctx.fillStyle = 'rgba(17, 23, 34, 0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(84, 200, 255, 0.35)';
    ctx.stroke();
    ctx.fillStyle = '#54C8FF';
    ctx.textBaseline = 'middle';
    drawSpacedText(ctx, badgeText, padX + bw / 2, padY + bh / 2, 2.6, 'center');

    const capY = h - padY - 34;
    ctx.fillStyle = '#B8E9FF';
    ctx.font = `700 ${Math.round(13 * Math.max(1, s))}px "Manrope", sans-serif`;
    drawSpacedText(ctx, caption, w / 2, capY, 3.6, 'center');

    const barW = Math.min(360, w * 0.42);
    const barX = (w - barW) / 2;
    ctx.fillStyle = 'rgba(84, 200, 255, 0.22)';
    ctx.fillRect(barX, capY + 22, barW, 3);
    const lg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    lg.addColorStop(0, '#1769E8');
    lg.addColorStop(0.5, '#54C8FF');
    lg.addColorStop(1, '#A5E8D1');
    ctx.fillStyle = lg;
    ctx.fillRect(barX, capY + 22, barW * Math.min(1, elapsed / INTRO_SECONDS), 3);
    ctx.restore();
    return;
  }

  // Presentation slides (9.8s -> end)
  const deckT = elapsed - INTRO_SECONDS;
  const slideIdx = Math.min(TOTAL_SLIDES - 1, Math.floor(deckT / SLIDE_SECONDS));
  const localT = deckT - slideIdx * SLIDE_SECONDS;

  const stageScale = Math.min(w / 1280, h / 720);
  const drawW = 1280 * stageScale;
  const drawH = 720 * stageScale;
  const offsetX = (w - drawW) / 2;
  const offsetY = (h - drawH) / 2;

  // Social framing header/footer for Reel (9:16) & Square (1:1)
  if (format.id !== 'landscape') {
    const headerAlpha = easeOutCubic(Math.min(1, deckT / 0.6));
    ctx.save();
    ctx.globalAlpha = headerAlpha;
    const topCenterY = offsetY * 0.54;
    drawKlyvenMark(ctx, w / 2 - 86, topCenterY - 19, 38);
    drawKlyvenWordmark(ctx, w / 2 - 38, topCenterY - 11, 22);

    ctx.fillStyle = '#54C8FF';
    ctx.font = '700 13px "Manrope", sans-serif';
    ctx.textBaseline = 'middle';
    drawSpacedText(ctx, 'ANNUAL MEETING · 30 DEC 2026', w / 2, topCenterY + 46, 3.0, 'center');

    const bottomCenterY = offsetY + drawH + (h - (offsetY + drawH)) * 0.48;
    ctx.fillStyle = 'rgba(168, 178, 195, 0.78)';
    ctx.font = '700 14px "Manrope", sans-serif';
    drawSpacedText(ctx, 'CREATE • CONNECT • ELEVATE', w / 2, bottomCenterY, 3.8, 'center');
    ctx.restore();
  }

  // Portal luminous sweep sheen on deck opening
  if (deckT < 1.25) {
    const sp = deckT / 1.25;
    ctx.save();
    const sx = -w * 0.5 + sp * w * 2.0;
    const sweep = ctx.createLinearGradient(sx, 0, sx + w * 0.35, h * 0.3);
    sweep.addColorStop(0, 'rgba(84, 200, 255, 0)');
    sweep.addColorStop(0.5, `rgba(165, 232, 209, ${(1 - sp) * 0.22})`);
    sweep.addColorStop(1, 'rgba(84, 200, 255, 0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(stageScale, stageScale);
  drawSlideContent(ctx, slideIdx, localT, elapsed);
  ctx.restore();
}

async function pickH264Config(
  width: number,
  height: number,
  fps: VideoFps
): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined') return null;
  const bitrate = fps === 60 ? 14_000_000 : 10_000_000;
  const codecs =
    fps === 60
      ? ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a', 'avc1.640028', 'avc1.4d0028', 'avc1.42001f']
      : ['avc1.640028', 'avc1.4d0028', 'avc1.420028', 'avc1.42001f'];

  for (const codec of codecs) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: 'prefer-hardware',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return config;
    } catch {
      // Try next codec
    }
  }
  return null;
}

export async function exportDeckVideo(
  format: FormatConfig,
  callbacks: ExportCallbacks
): Promise<ExportResult> {
  const { controller, fps, signal, onProgress } = callbacks;
  const webglCanvas = controller.getCanvas();
  if (!webglCanvas) throw new Error('3D WebGL canvas is not ready.');

  try {
    await document.fonts.ready;
  } catch {
    // Continue safely
  }

  const corsBg = await loadCorsSafeImage(callbacks.ambientBgUrl);

  const outCanvas = document.createElement('canvas');
  outCanvas.width = format.width;
  outCanvas.height = format.height;
  const ctx = outCanvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Unable to initialize export canvas.');

  const totalFrames = Math.round(TOTAL_VIDEO_SECONDS * fps);
  const dt = 1 / fps;
  const frameDurationUs = Math.round(1_000_000 / fps);

  const h264Config = await pickH264Config(format.width, format.height, fps);

  // Switch live Three.js renderer to deterministic native full HD resolution!
  controller.beginExport(format.width, format.height);

  try {
    // PRIMARY PATH: Ultra-sharp locked-FPS H.264 MP4 via WebCodecs + mp4-muxer (ZERO lag!)
    if (h264Config) {
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: {
          codec: 'avc',
          width: format.width,
          height: format.height,
        },
        fastStart: 'in-memory',
        firstTimestampBehavior: 'offset',
      });

      let encoderError: Error | null = null;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      encoder.configure(h264Config);

      const startedAt = performance.now();

      for (let i = 0; i < totalFrames; i++) {
        if (signal.aborted) {
          encoder.close();
          throw new DOMException('Export canceled', 'AbortError');
        }
        if (encoderError) throw encoderError;

        const elapsed = i * dt;
        const isIntro = elapsed < INTRO_SECONDS;
        const slideIndex = isIntro
          ? 0
          : Math.min(TOTAL_SLIDES - 1, Math.floor((elapsed - INTRO_SECONDS) / SLIDE_SECONDS));

        // 1. Render exact deterministic 3D frame at native HD resolution
        controller.renderExportFrame(elapsed, dt, slideIndex, isIntro);

        // 2. Composite sharp 2D typography, glass cards, icons, and ambient orbs
        drawCompositeFrame(ctx, format, corsBg, webglCanvas, elapsed);

        // 3. Encode frame with exact presentation timestamp (guaranteed zero stutter!)
        const frame = new VideoFrame(outCanvas, {
          timestamp: i * frameDurationUs,
          duration: frameDurationUs,
        });
        const keyFrame = i % (fps * 2) === 0;
        encoder.encode(frame, { keyFrame });
        frame.close();

        // Backpressure control keeps memory low
        while (encoder.encodeQueueSize > 8) {
          await new Promise((r) => window.setTimeout(r, 4));
        }

        // Yield every 2 frames so progress UI & Cancel stay responsive
        if (i % 2 === 0 || i === totalFrames - 1) {
          const pct = (i + 1) / totalFrames;
          const wallSec = (performance.now() - startedAt) / 1000;
          const eta = i > 8 ? Math.max(0, Math.round((wallSec / (i + 1)) * (totalFrames - i - 1))) : null;
          const label = isIntro
            ? 'Rendering 3D cinematic intro...'
            : `Rendering slide ${slideIndex + 1} of 6...`;
          const info = `Frame ${i + 1} / ${totalFrames} · ${fps} FPS HD${
            eta !== null ? ` · ~${eta}s left` : ''
          }`;
          onProgress(pct, label, info);
          await new Promise((r) => window.setTimeout(r, 0));
        }
      }

      onProgress(0.99, 'Finalizing MP4 file...', 'Writing fast-start container...');
      await encoder.flush();
      encoder.close();
      muxer.finalize();

      const blob = new Blob([target.buffer], { type: 'video/mp4' });
      const filename = `klyven-annual-meeting-${format.id}-${fps}fps.mp4`;
      const blobUrl = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();

      return {
        filename,
        mimeType: 'video/mp4',
        sizeBytes: blob.size,
        blobUrl,
        codecLabel: `H.264 MP4 · ${format.width}×${format.height} · ${fps} FPS`,
      };
    }

    // FALLBACK PATH: Manual frame-by-frame captureStream(0) + MediaRecorder (WebM)
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('Video export is not supported in this browser. Please use Chrome, Edge, or Safari.');
    }

    const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
    const stream = outCanvas.captureStream(0);
    const track = stream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 12_000_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    const donePromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
    });

    recorder.start();

    for (let i = 0; i < totalFrames; i++) {
      if (signal.aborted) {
        if (recorder.state !== 'inactive') recorder.stop();
        stream.getTracks().forEach((t) => t.stop());
        throw new DOMException('Export canceled', 'AbortError');
      }

      const elapsed = i * dt;
      const isIntro = elapsed < INTRO_SECONDS;
      const slideIndex = isIntro
        ? 0
        : Math.min(TOTAL_SLIDES - 1, Math.floor((elapsed - INTRO_SECONDS) / SLIDE_SECONDS));

      controller.renderExportFrame(elapsed, dt, slideIndex, isIntro);
      drawCompositeFrame(ctx, format, corsBg, webglCanvas, elapsed);
      track.requestFrame?.();

      if (i % 3 === 0 || i === totalFrames - 1) {
        onProgress(
          (i + 1) / totalFrames,
          isIntro ? 'Rendering 3D cinematic intro...' : `Rendering slide ${slideIndex + 1} of 6...`,
          `Frame ${i + 1} / ${totalFrames} · ${fps} FPS WebM`
        );
      }
      await new Promise((r) => window.setTimeout(r, Math.round(1000 / fps)));
    }

    if (recorder.state !== 'inactive') recorder.stop();
    const blob = await donePromise;
    stream.getTracks().forEach((t) => t.stop());

    const filename = `klyven-annual-meeting-${format.id}-${fps}fps.webm`;
    const blobUrl = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    return {
      filename,
      mimeType,
      sizeBytes: blob.size,
      blobUrl,
      codecLabel: `WebM · ${format.width}×${format.height} · ${fps} FPS`,
    };
  } finally {
    // Always restore live preview canvas cleanly even if canceled or errored
    controller.endExport();
  }
}
