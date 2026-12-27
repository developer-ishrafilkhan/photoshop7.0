import { AdjustmentValues, FilterType } from '../types/editor';

export class ImageProcessor {
  static rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return [h * 360, s, l];
  }

  static hslToRgb(h: number, s: number, l: number): [number, number, number] {
    h = ((h % 360) + 360) % 360;
    h /= 360;
    let r: number, g: number, b: number;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }

    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
  }

  static applyAdjustments(
    sourceCanvas: HTMLCanvasElement,
    values: AdjustmentValues,
    selectionMask: Uint8Array | null,
    layerOffsetX = 0,
    layerOffsetY = 0,
    docWidth = sourceCanvas.width,
    docHeight = sourceCanvas.height
  ): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = sourceCanvas.width;
    out.height = sourceCanvas.height;
    const ctx = out.getContext('2d')!;
    const srcCtx = sourceCanvas.getContext('2d')!;
    const imgData = srcCtx.getImageData(0, 0, out.width, out.height);
    const data = imgData.data;

    const brightnessOffset = (values.brightness / 100) * 255;
    const contrastFactor =
      (259 * (values.contrast * 2.55 + 255)) / (255 * (259 - values.contrast * 2.55));
    const exposureMult = Math.pow(2, values.exposure / 50);
    const satMult = 1 + values.saturation / 100;
    const hueShift = values.hue;
    const needHsl = values.saturation !== 0 || values.hue !== 0;

    const w = out.width;
    const h = out.height;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (selectionMask) {
          const docX = Math.floor(x + layerOffsetX);
          const docY = Math.floor(y + layerOffsetY);
          if (
            docX < 0 ||
            docX >= docWidth ||
            docY < 0 ||
            docY >= docHeight ||
            selectionMask[docY * docWidth + docX] === 0
          ) {
            continue;
          }
        }

        const i = (y * w + x) * 4;
        if (data[i + 3] === 0) continue;

        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        // Exposure
        if (values.exposure !== 0) {
          r *= exposureMult;
          g *= exposureMult;
          b *= exposureMult;
        }

        // Brightness
        if (values.brightness !== 0) {
          r += brightnessOffset;
          g += brightnessOffset;
          b += brightnessOffset;
        }

        // Contrast
        if (values.contrast !== 0) {
          r = contrastFactor * (r - 128) + 128;
          g = contrastFactor * (g - 128) + 128;
          b = contrastFactor * (b - 128) + 128;
        }

        r = Math.max(0, Math.min(255, r));
        g = Math.max(0, Math.min(255, g));
        b = Math.max(0, Math.min(255, b));

        // Hue & Saturation
        if (needHsl) {
          let [hue, sat, light] = this.rgbToHsl(r, g, b);
          hue += hueShift;
          sat = Math.max(0, Math.min(1, sat * satMult));
          [r, g, b] = this.hslToRgb(hue, sat, light);
        }

        // Grayscale
        if (values.grayscale) {
          const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
          r = g = b = lum;
        }

        // Invert
        if (values.invert) {
          r = 255 - r;
          g = 255 - g;
          b = 255 - b;
        }

        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return out;
  }

  static applyFilter(
    sourceCanvas: HTMLCanvasElement,
    filterType: FilterType,
    intensity: number, // 1 to 100
    selectionMask: Uint8Array | null,
    layerOffsetX = 0,
    layerOffsetY = 0,
    docWidth = sourceCanvas.width,
    docHeight = sourceCanvas.height
  ): HTMLCanvasElement {
    const w = sourceCanvas.width;
    const h = sourceCanvas.height;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d')!;
    const srcCtx = sourceCanvas.getContext('2d')!;
    const origData = srcCtx.getImageData(0, 0, w, h);
    const src = origData.data;
    const dstImg = ctx.createImageData(w, h);
    const dst = dstImg.data;
    dst.set(src);

    const isSelected = (x: number, y: number) => {
      if (!selectionMask) return true;
      const docX = Math.floor(x + layerOffsetX);
      const docY = Math.floor(y + layerOffsetY);
      if (docX < 0 || docX >= docWidth || docY < 0 || docY >= docHeight) return false;
      return selectionMask[docY * docWidth + docX] > 0;
    };

    if (filterType === 'grayscale') {
      const mix = intensity / 100;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isSelected(x, y)) continue;
          const i = (y * w + x) * 4;
          const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
          dst[i] = Math.round(src[i] * (1 - mix) + lum * mix);
          dst[i + 1] = Math.round(src[i + 1] * (1 - mix) + lum * mix);
          dst[i + 2] = Math.round(src[i + 2] * (1 - mix) + lum * mix);
        }
      }
    } else if (filterType === 'sepia') {
      const mix = intensity / 100;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isSelected(x, y)) continue;
          const i = (y * w + x) * 4;
          const r = src[i];
          const g = src[i + 1];
          const b = src[i + 2];
          const sr = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b);
          const sg = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b);
          const sb = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b);
          dst[i] = Math.round(r * (1 - mix) + sr * mix);
          dst[i + 1] = Math.round(g * (1 - mix) + sg * mix);
          dst[i + 2] = Math.round(b * (1 - mix) + sb * mix);
        }
      }
    } else if (filterType === 'pixelate') {
      const blockSize = Math.max(2, Math.round((intensity / 100) * 32));
      for (let by = 0; by < h; by += blockSize) {
        for (let bx = 0; bx < w; bx += blockSize) {
          let rSum = 0,
            gSum = 0,
            bSum = 0,
            aSum = 0,
            count = 0;
          const maxY = Math.min(h, by + blockSize);
          const maxX = Math.min(w, bx + blockSize);
          for (let y = by; y < maxY; y++) {
            for (let x = bx; x < maxX; x++) {
              const i = (y * w + x) * 4;
              const alpha = src[i + 3];
              rSum += src[i] * alpha;
              gSum += src[i + 1] * alpha;
              bSum += src[i + 2] * alpha;
              aSum += alpha;
              count++;
            }
          }
          const rAvg = aSum > 0 ? Math.round(rSum / aSum) : 0;
          const gAvg = aSum > 0 ? Math.round(gSum / aSum) : 0;
          const bAvg = aSum > 0 ? Math.round(bSum / aSum) : 0;
          const aAvg = Math.round(aSum / count);

          for (let y = by; y < maxY; y++) {
            for (let x = bx; x < maxX; x++) {
              if (!isSelected(x, y)) continue;
              const i = (y * w + x) * 4;
              dst[i] = rAvg;
              dst[i + 1] = gAvg;
              dst[i + 2] = bAvg;
              dst[i + 3] = aAvg;
            }
          }
        }
      }
    } else if (filterType === 'gaussian-blur') {
      const radius = Math.max(1, Math.round((intensity / 100) * 16));
      // Holds alpha-premultiplied color, so transparent pixels do not darken edges
      const temp = new Float32Array(src.length);

      // Horizontal pass
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let r = 0,
            g = 0,
            b = 0,
            a = 0,
            wSum = 0;
          for (let k = -radius; k <= radius; k++) {
            const nx = Math.min(w - 1, Math.max(0, x + k));
            const weight = radius + 1 - Math.abs(k);
            const idx = (y * w + nx) * 4;
            const alphaWeight = src[idx + 3] * weight;
            r += src[idx] * alphaWeight;
            g += src[idx + 1] * alphaWeight;
            b += src[idx + 2] * alphaWeight;
            a += alphaWeight;
            wSum += weight;
          }
          const outIdx = (y * w + x) * 4;
          temp[outIdx] = r / wSum;
          temp[outIdx + 1] = g / wSum;
          temp[outIdx + 2] = b / wSum;
          temp[outIdx + 3] = a / wSum;
        }
      }

      // Vertical pass
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isSelected(x, y)) continue;
          let r = 0,
            g = 0,
            b = 0,
            a = 0,
            wSum = 0;
          for (let k = -radius; k <= radius; k++) {
            const ny = Math.min(h - 1, Math.max(0, y + k));
            const weight = radius + 1 - Math.abs(k);
            const idx = (ny * w + x) * 4;
            r += temp[idx] * weight;
            g += temp[idx + 1] * weight;
            b += temp[idx + 2] * weight;
            a += temp[idx + 3] * weight;
            wSum += weight;
          }
          const outIdx = (y * w + x) * 4;
          dst[outIdx] = a > 0 ? r / a : 0;
          dst[outIdx + 1] = a > 0 ? g / a : 0;
          dst[outIdx + 2] = a > 0 ? b / a : 0;
          dst[outIdx + 3] = a / wSum;
        }
      }
    } else if (filterType === 'motion-blur') {
      const distance = Math.max(2, Math.round((intensity / 100) * 28));
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!isSelected(x, y)) continue;
          let r = 0,
            g = 0,
            b = 0,
            a = 0,
            count = 0;
          for (let d = -Math.floor(distance / 2); d <= Math.floor(distance / 2); d++) {
            const nx = Math.min(w - 1, Math.max(0, x + d));
            const ny = Math.min(h - 1, Math.max(0, y + Math.round(d * 0.35)));
            const idx = (ny * w + nx) * 4;
            const alpha = src[idx + 3];
            r += src[idx] * alpha;
            g += src[idx + 1] * alpha;
            b += src[idx + 2] * alpha;
            a += alpha;
            count++;
          }
          const outIdx = (y * w + x) * 4;
          dst[outIdx] = a > 0 ? r / a : 0;
          dst[outIdx + 1] = a > 0 ? g / a : 0;
          dst[outIdx + 2] = a > 0 ? b / a : 0;
          dst[outIdx + 3] = a / count;
        }
      }
    } else if (filterType === 'sharpen') {
      const amount = (intensity / 100) * 2.2;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          if (!isSelected(x, y)) continue;
          const idx = (y * w + x) * 4;
          const up = ((y - 1) * w + x) * 4;
          const down = ((y + 1) * w + x) * 4;
          const left = (y * w + (x - 1)) * 4;
          const right = (y * w + (x + 1)) * 4;

          for (let c = 0; c < 3; c++) {
            const laplacian =
              4 * src[idx + c] - src[up + c] - src[down + c] - src[left + c] - src[right + c];
            dst[idx + c] = Math.max(0, Math.min(255, Math.round(src[idx + c] + amount * laplacian)));
          }
        }
      }
    }

    ctx.putImageData(dstImg, 0, 0);
    return out;
  }

  static applyLocalBlurOrSharpenDab(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    radius: number,
    mode: 'blur' | 'sharpen',
    strength: number, // 1 to 100
    selectionMask: Uint8Array | null,
    layerOffsetX: number,
    layerOffsetY: number,
    docWidth: number,
    docHeight: number
  ) {
    const r = Math.max(2, Math.ceil(radius));
    const minX = Math.max(1, Math.floor(centerX - r));
    const minY = Math.max(1, Math.floor(centerY - r));
    const maxX = Math.min(ctx.canvas.width - 2, Math.ceil(centerX + r));
    const maxY = Math.min(ctx.canvas.height - 2, Math.ceil(centerY + r));
    const w = maxX - minX + 1;
    const h = maxY - minY + 1;
    if (w <= 2 || h <= 2) return;

    const patch = ctx.getImageData(minX - 1, minY - 1, w + 2, h + 2);
    const src = patch.data;
    const out = new Uint8ClampedArray(src);
    const pw = w + 2;
    const factor = (strength / 100) * 0.45;

    for (let y = 1; y <= h; y++) {
      for (let x = 1; x <= w; x++) {
        const canvasX = minX - 1 + x;
        const canvasY = minY - 1 + y;
        const dx = canvasX - centerX;
        const dy = canvasY - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > r) continue;

        if (selectionMask) {
          const docX = Math.floor(canvasX + layerOffsetX);
          const docY = Math.floor(canvasY + layerOffsetY);
          if (
            docX < 0 ||
            docX >= docWidth ||
            docY < 0 ||
            docY >= docHeight ||
            selectionMask[docY * docWidth + docX] === 0
          ) {
            continue;
          }
        }

        const falloff = (1 - dist / r) * factor;
        const idx = (y * pw + x) * 4;
        const up = ((y - 1) * pw + x) * 4;
        const down = ((y + 1) * pw + x) * 4;
        const left = (y * pw + (x - 1)) * 4;
        const right = (y * pw + (x + 1)) * 4;

        for (let c = 0; c < 3; c++) {
          const avg = (src[idx + c] + src[up + c] + src[down + c] + src[left + c] + src[right + c]) / 5;
          if (mode === 'blur') {
            out[idx + c] = Math.round(src[idx + c] * (1 - falloff) + avg * falloff);
          } else {
            const diff = src[idx + c] - avg;
            out[idx + c] = Math.max(0, Math.min(255, Math.round(src[idx + c] + diff * falloff * 3.5)));
          }
        }
      }
    }

    patch.data.set(out);
    ctx.putImageData(patch, minX - 1, minY - 1);
  }
}
