import { CropRect, EditorDocument, Layer } from '../types/editor';
import { LayerManager } from '../engine/LayerManager';

/** Largest canvas side we create; browsers fail or run out of memory far beyond this. */
export const MAX_DOCUMENT_SIDE = 8192;

/**
 * Pixels as they were when a stroke began, plus the strongest brush coverage each pixel
 * has received since. Blending from these keeps overlapping dabs from exceeding the
 * chosen opacity.
 */
export interface StrokeBuffer {
  base: ImageData;
  coverage: Float32Array;
}

export class DrawingTools {
  static beginStroke(layer: Layer): StrokeBuffer | null {
    if (!layer.canvas) return null;
    const { width, height } = layer.canvas;
    return {
      base: layer.canvas.getContext('2d')!.getImageData(0, 0, width, height),
      coverage: new Float32Array(width * height),
    };
  }

  static hexToRgba(hex: string, alpha = 255): [number, number, number, number] {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16) || 0;
    const g = parseInt(clean.substring(2, 4), 16) || 0;
    const b = parseInt(clean.substring(4, 6), 16) || 0;
    return [r, g, b, alpha];
  }

  /**
   * Draws a smooth interpolated brush, pencil, or eraser segment onto a raster layer's canvas,
   * strictly respecting the document selection mask if active.
   */
  static drawStrokeSegment(
    layer: Layer,
    stroke: StrokeBuffer,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    options: {
      mode: 'brush' | 'pencil' | 'eraser';
      size: number;
      hardness: number; // 0 to 100
      opacity: number;  // 1 to 100
      color: string;
    },
    selectionMask: Uint8Array | null,
    docWidth: number,
    docHeight: number
  ) {
    if (!layer.canvas) return;

    const radius = Math.max(0.5, options.size / 2);
    const localFromX = fromX - layer.x;
    const localFromY = fromY - layer.y;
    const localToX = toX - layer.x;
    const localToY = toY - layer.y;

    const dx = localToX - localFromX;
    const dy = localToY - localFromY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const step = options.mode === 'pencil' ? 0.5 : Math.max(1, radius * 0.22);
    const steps = Math.max(1, Math.ceil(dist / step));

    // If selectionMask exists, draw onto a temporary clip canvas or apply pixel-by-pixel mask check
    const ctx = layer.canvas.getContext('2d')!;
    const [r, g, b] = this.hexToRgba(options.color);
    const alpha = Math.max(0.01, Math.min(1, options.opacity / 100));

    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const cx = localFromX + dx * t;
      const cy = localFromY + dy * t;
      this.stampDab(
        ctx,
        stroke,
        cx,
        cy,
        radius,
        options.mode,
        options.hardness,
        r,
        g,
        b,
        alpha,
        selectionMask,
        layer.x,
        layer.y,
        docWidth,
        docHeight
      );
    }
  }

  static stampDab(
    ctx: CanvasRenderingContext2D,
    stroke: StrokeBuffer,
    cx: number,
    cy: number,
    radius: number,
    mode: 'brush' | 'pencil' | 'eraser',
    hardness: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
    selectionMask: Uint8Array | null,
    layerOffsetX: number,
    layerOffsetY: number,
    docWidth: number,
    docHeight: number
  ) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const pad = Math.ceil(radius + 1);
    const minX = Math.max(0, Math.floor(cx - pad));
    const minY = Math.max(0, Math.floor(cy - pad));
    const maxX = Math.min(w - 1, Math.ceil(cx + pad));
    const maxY = Math.min(h - 1, Math.ceil(cy + pad));
    const pw = maxX - minX + 1;
    const ph = maxY - minY + 1;
    if (pw <= 0 || ph <= 0) return;

    const imgData = ctx.getImageData(minX, minY, pw, ph);
    const data = imgData.data;
    const hardRatio = mode === 'pencil' ? 1.0 : Math.max(0.05, Math.min(1, hardness / 100));

    const base = stroke.base.data;

    for (let py = 0; py < ph; py++) {
      const canvasY = minY + py;
      const docY = Math.floor(canvasY + layerOffsetY);
      for (let px = 0; px < pw; px++) {
        const canvasX = minX + px;
        const docX = Math.floor(canvasX + layerOffsetX);

        if (selectionMask) {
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

        const dist = Math.sqrt((canvasX + 0.5 - cx) ** 2 + (canvasY + 0.5 - cy) ** 2);
        if (dist > radius) continue;

        let coverage = 1.0;
        if (mode !== 'pencil' && dist > radius * hardRatio) {
          coverage = 1 - (dist - radius * hardRatio) / Math.max(0.001, radius * (1 - hardRatio));
          coverage = Math.max(0, Math.min(1, coverage));
        }

        const layerIdx = canvasY * w + canvasX;
        if (coverage <= stroke.coverage[layerIdx]) continue;
        stroke.coverage[layerIdx] = coverage;

        const effAlpha = coverage * alpha;
        const idx = (py * pw + px) * 4;
        const b0 = layerIdx * 4;
        if (mode === 'eraser') {
          data[idx + 3] = Math.max(0, Math.round(base[b0 + 3] * (1 - effAlpha)));
        } else {
          // Alpha composite source-over
          const dstA = base[b0 + 3] / 255;
          const outA = effAlpha + dstA * (1 - effAlpha);
          if (outA > 0) {
            data[idx] = Math.round((r * effAlpha + base[b0] * dstA * (1 - effAlpha)) / outA);
            data[idx + 1] = Math.round((g * effAlpha + base[b0 + 1] * dstA * (1 - effAlpha)) / outA);
            data[idx + 2] = Math.round((b * effAlpha + base[b0 + 2] * dstA * (1 - effAlpha)) / outA);
            data[idx + 3] = Math.round(outA * 255);
          }
        }
      }
    }

    ctx.putImageData(imgData, minX, minY);
  }

  /**
   * Calls `stamp` at evenly spaced points so fast pointer movement leaves no gaps.
   */
  static forEachDab(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    spacing: number,
    stamp: (x: number, y: number) => void
  ) {
    const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / spacing));
    for (let i = 1; i <= steps; i++) {
      stamp(fromX + ((toX - fromX) * i) / steps, fromY + ((toY - fromY) * i) / steps);
    }
  }

  /**
   * Clone Stamp dab: copies pixels from the source image at (srcX, srcY) onto target layer at (dstX, dstY).
   */
  static stampCloneDab(
    targetLayer: Layer,
    stroke: StrokeBuffer,
    source: ImageData,
    srcCenterX: number,
    srcCenterY: number,
    dstCenterX: number,
    dstCenterY: number,
    size: number,
    hardness: number,
    opacity: number,
    selectionMask: Uint8Array | null,
    docWidth: number,
    docHeight: number
  ) {
    if (!targetLayer.canvas) return;
    const dstCtx = targetLayer.canvas.getContext('2d')!;

    const radius = Math.max(1, size / 2);
    const localDstX = dstCenterX - targetLayer.x;
    const localDstY = dstCenterY - targetLayer.y;

    const pad = Math.ceil(radius + 1);
    const minX = Math.max(0, Math.floor(localDstX - pad));
    const minY = Math.max(0, Math.floor(localDstY - pad));
    const maxX = Math.min(targetLayer.canvas.width - 1, Math.ceil(localDstX + pad));
    const maxY = Math.min(targetLayer.canvas.height - 1, Math.ceil(localDstY + pad));
    const pw = maxX - minX + 1;
    const ph = maxY - minY + 1;
    if (pw <= 0 || ph <= 0) return;

    const dstDataObj = dstCtx.getImageData(minX, minY, pw, ph);
    const dstData = dstDataObj.data;
    const base = stroke.base.data;
    const srcFullData = source.data;
    const sw = source.width;
    const sh = source.height;

    const hardRatio = Math.max(0.05, Math.min(1, hardness / 100));
    const alpha = Math.max(0.01, Math.min(1, opacity / 100));

    for (let py = 0; py < ph; py++) {
      const canvasY = minY + py;
      const docY = Math.floor(canvasY + targetLayer.y);
      const offsetY = canvasY - localDstY;
      const sampleY = Math.round(srcCenterY + offsetY);
      if (sampleY < 0 || sampleY >= sh) continue;

      for (let px = 0; px < pw; px++) {
        const canvasX = minX + px;
        const docX = Math.floor(canvasX + targetLayer.x);
        const offsetX = canvasX - localDstX;
        const sampleX = Math.round(srcCenterX + offsetX);
        if (sampleX < 0 || sampleX >= sw) continue;

        if (selectionMask) {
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

        const dist = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
        if (dist > radius) continue;

        let coverage = 1.0;
        if (dist > radius * hardRatio) {
          coverage = 1 - (dist - radius * hardRatio) / Math.max(0.001, radius * (1 - hardRatio));
        }

        const layerIdx = canvasY * targetLayer.canvas.width + canvasX;
        if (coverage <= stroke.coverage[layerIdx]) continue;
        stroke.coverage[layerIdx] = coverage;

        const sIdx = (sampleY * sw + sampleX) * 4;
        const sr = srcFullData[sIdx];
        const sg = srcFullData[sIdx + 1];
        const sb = srcFullData[sIdx + 2];
        const sa = (srcFullData[sIdx + 3] / 255) * coverage * alpha;
        if (sa <= 0) continue;

        const dIdx = (py * pw + px) * 4;
        const b0 = layerIdx * 4;
        const dstA = base[b0 + 3] / 255;
        const outA = sa + dstA * (1 - sa);
        if (outA > 0) {
          dstData[dIdx] = Math.round((sr * sa + base[b0] * dstA * (1 - sa)) / outA);
          dstData[dIdx + 1] = Math.round((sg * sa + base[b0 + 1] * dstA * (1 - sa)) / outA);
          dstData[dIdx + 2] = Math.round((sb * sa + base[b0 + 2] * dstA * (1 - sa)) / outA);
          dstData[dIdx + 3] = Math.round(outA * 255);
        }
      }
    }

    dstCtx.putImageData(dstDataObj, minX, minY);
  }

  /**
   * Paint Bucket flood-fill on a raster layer, respecting active selection mask and tolerance.
   */
  static paintBucketFill(
    layer: Layer,
    clickDocX: number,
    clickDocY: number,
    fillColorHex: string,
    tolerance: number,
    contiguous: boolean,
    selectionMask: Uint8Array | null,
    docWidth: number,
    docHeight: number
  ) {
    if (!layer.canvas) return;
    const ctx = layer.canvas.getContext('2d')!;
    const w = layer.canvas.width;
    const h = layer.canvas.height;
    const startX = Math.floor(clickDocX - layer.x);
    const startY = Math.floor(clickDocY - layer.y);
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const [fillR, fillG, fillB, fillA] = this.hexToRgba(fillColorHex, 255);

    const startIdx = (startY * w + startX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];

    if (
      targetR === fillR &&
      targetG === fillG &&
      targetB === fillB &&
      targetA === fillA &&
      tolerance === 0
    ) {
      return;
    }

    const maxDiff = tolerance * 2.55;

    const isAllowedByMask = (lx: number, ly: number) => {
      if (!selectionMask) return true;
      const dx = Math.floor(lx + layer.x);
      const dy = Math.floor(ly + layer.y);
      if (dx < 0 || dx >= docWidth || dy < 0 || dy >= docHeight) return false;
      return selectionMask[dy * docWidth + dx] > 0;
    };

    if (!isAllowedByMask(startX, startY)) return;

    const matches = (pixelIndex: number) => {
      const p = pixelIndex * 4;
      return (
        Math.abs(data[p] - targetR) <= maxDiff &&
        Math.abs(data[p + 1] - targetG) <= maxDiff &&
        Math.abs(data[p + 2] - targetB) <= maxDiff &&
        Math.abs(data[p + 3] - targetA) <= maxDiff
      );
    };

    if (!contiguous) {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (isAllowedByMask(x, y) && matches(idx)) {
            const p = idx * 4;
            data[p] = fillR;
            data[p + 1] = fillG;
            data[p + 2] = fillB;
            data[p + 3] = fillA;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
      return;
    }

    const visited = new Uint8Array(w * h);
    const stack = new Int32Array(w * h);
    let ptr = 0;

    const seed = startY * w + startX;
    stack[ptr++] = seed;
    visited[seed] = 1;

    while (ptr > 0) {
      const curr = stack[--ptr];
      const cx = curr % w;
      const cy = (curr - cx) / w;

      const p = curr * 4;
      data[p] = fillR;
      data[p + 1] = fillG;
      data[p + 2] = fillB;
      data[p + 3] = fillA;

      if (cx > 0) {
        const left = curr - 1;
        if (!visited[left] && isAllowedByMask(cx - 1, cy) && matches(left)) {
          visited[left] = 1;
          stack[ptr++] = left;
        }
      }
      if (cx < w - 1) {
        const right = curr + 1;
        if (!visited[right] && isAllowedByMask(cx + 1, cy) && matches(right)) {
          visited[right] = 1;
          stack[ptr++] = right;
        }
      }
      if (cy > 0) {
        const up = curr - w;
        if (!visited[up] && isAllowedByMask(cx, cy - 1) && matches(up)) {
          visited[up] = 1;
          stack[ptr++] = up;
        }
      }
      if (cy < h - 1) {
        const down = curr + w;
        if (!visited[down] && isAllowedByMask(cx, cy + 1) && matches(down)) {
          visited[down] = 1;
          stack[ptr++] = down;
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Renders a linear or radial gradient between foreground and background colors onto a raster layer,
   * clipped to the active selection mask if present.
   */
  static applyGradient(
    layer: Layer,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    type: 'linear' | 'radial',
    fgColor: string,
    bgColor: string,
    opacity: number,
    selectionMask: Uint8Array | null,
    docWidth: number,
    docHeight: number
  ) {
    if (!layer.canvas) return;
    const w = layer.canvas.width;
    const h = layer.canvas.height;

    const temp = document.createElement('canvas');
    temp.width = w;
    temp.height = h;
    const tCtx = temp.getContext('2d')!;

    const lx1 = x1 - layer.x;
    const ly1 = y1 - layer.y;
    const lx2 = x2 - layer.x;
    const ly2 = y2 - layer.y;

    let grad: CanvasGradient;
    if (type === 'radial') {
      const r = Math.max(1, Math.hypot(lx2 - lx1, ly2 - ly1));
      grad = tCtx.createRadialGradient(lx1, ly1, 0, lx1, ly1, r);
    } else {
      grad = tCtx.createLinearGradient(lx1, ly1, lx2, ly2);
    }
    grad.addColorStop(0, fgColor);
    grad.addColorStop(1, bgColor);

    tCtx.fillStyle = grad;
    tCtx.fillRect(0, 0, w, h);

    if (selectionMask) {
      const tData = tCtx.getImageData(0, 0, w, h);
      const d = tData.data;
      for (let y = 0; y < h; y++) {
        const docY = Math.floor(y + layer.y);
        for (let x = 0; x < w; x++) {
          const docX = Math.floor(x + layer.x);
          if (
            docX < 0 ||
            docX >= docWidth ||
            docY < 0 ||
            docY >= docHeight ||
            selectionMask[docY * docWidth + docX] === 0
          ) {
            d[(y * w + x) * 4 + 3] = 0;
          }
        }
      }
      tCtx.putImageData(tData, 0, 0);
    }

    const ctx = layer.canvas.getContext('2d')!;
    ctx.save();
    ctx.globalAlpha = Math.max(0.01, Math.min(1, opacity / 100));
    ctx.drawImage(temp, 0, 0);
    ctx.restore();
  }

  /**
   * Crops the entire document to the specified rectangle, updating all layers and dimensions.
   */
  static cropDocument(doc: EditorDocument, rect: CropRect): EditorDocument {
    const cx = Math.max(0, Math.round(rect.x));
    const cy = Math.max(0, Math.round(rect.y));
    const cw = Math.max(1, Math.min(doc.width - cx, Math.round(rect.width)));
    const ch = Math.max(1, Math.min(doc.height - cy, Math.round(rect.height)));

    const newLayers: Layer[] = doc.layers.map((layer) => {
      if ((layer.type === 'background' || layer.type === 'raster') && layer.canvas) {
        const newCanvas = document.createElement('canvas');
        newCanvas.width = cw;
        newCanvas.height = ch;
        const ctx = newCanvas.getContext('2d')!;
        ctx.drawImage(layer.canvas, layer.x - cx, layer.y - cy);
        const updated: Layer = {
          ...layer,
          x: 0,
          y: 0,
          width: cw,
          height: ch,
          canvas: newCanvas,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, cw, ch);
        return updated;
      } else {
        const updated: Layer = {
          ...layer,
          x: layer.x - cx,
          y: layer.y - cy,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, cw, ch);
        return updated;
      }
    });

    return {
      ...doc,
      width: cw,
      height: ch,
      layers: newLayers,
      selectionMask: null,
    };
  }

  /**
   * Resizes the entire document and scales all layers proportionally.
   */
  static resizeDocument(
    doc: EditorDocument,
    newWidth: number,
    newHeight: number
  ): EditorDocument {
    const limit = Math.min(1, MAX_DOCUMENT_SIDE / Math.max(newWidth, newHeight));
    const nw = Math.max(1, Math.round(newWidth * limit));
    const nh = Math.max(1, Math.round(newHeight * limit));
    const scaleX = nw / doc.width;
    const scaleY = nh / doc.height;

    const newLayers: Layer[] = doc.layers.map((layer) => {
      if ((layer.type === 'background' || layer.type === 'raster') && layer.canvas) {
        const lw = Math.max(1, Math.round(layer.width * scaleX));
        const lh = Math.max(1, Math.round(layer.height * scaleY));
        const newCanvas = document.createElement('canvas');
        newCanvas.width = lw;
        newCanvas.height = lh;
        newCanvas.getContext('2d')!.drawImage(layer.canvas, 0, 0, lw, lh);
        const updated: Layer = {
          ...layer,
          x: Math.round(layer.x * scaleX),
          y: Math.round(layer.y * scaleY),
          width: lw,
          height: lh,
          canvas: newCanvas,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, nw, nh);
        return updated;
      } else if (layer.type === 'text' && layer.textData) {
        const newFontSize = Math.max(6, Math.round(layer.textData.fontSize * ((scaleX + scaleY) / 2)));
        const nextTd = { ...layer.textData, fontSize: newFontSize };
        const bounds = LayerManager.measureTextBounds(nextTd);
        const updated: Layer = {
          ...layer,
          x: Math.round(layer.x * scaleX),
          y: Math.round(layer.y * scaleY),
          width: bounds.width,
          height: bounds.height,
          textData: nextTd,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, nw, nh);
        return updated;
      } else {
        const minSize = layer.shapeData?.shapeType === 'line' ? 0 : 4;
        const updated: Layer = {
          ...layer,
          x: Math.round(layer.x * scaleX),
          y: Math.round(layer.y * scaleY),
          width: Math.max(minSize, Math.round(layer.width * scaleX)),
          height: Math.max(minSize, Math.round(layer.height * scaleY)),
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, nw, nh);
        return updated;
      }
    });

    return {
      ...doc,
      width: nw,
      height: nh,
      layers: newLayers,
      selectionMask: null,
    };
  }

  /**
   * Rotates the entire document (90 CW, 90 CCW, 180, or custom angle).
   */
  static rotateDocument(doc: EditorDocument, angleDegrees: number): EditorDocument {
    // Grow the canvas to the rotated bounds so no corner is cut off
    const rad = (angleDegrees * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const nw = Math.max(1, Math.round(Math.abs(doc.width * cos) + Math.abs(doc.height * sin)));
    const nh = Math.max(1, Math.round(Math.abs(doc.width * sin) + Math.abs(doc.height * cos)));

    const newLayers: Layer[] = doc.layers.map((layer) => {
      if ((layer.type === 'background' || layer.type === 'raster') && layer.canvas) {
        // Render layer into full-doc canvas, rotate it
        const full = document.createElement('canvas');
        full.width = nw;
        full.height = nh;
        const ctx = full.getContext('2d')!;
        ctx.save();
        ctx.translate(nw / 2, nh / 2);
        ctx.rotate((angleDegrees * Math.PI) / 180);
        ctx.translate(-doc.width / 2, -doc.height / 2);
        ctx.drawImage(layer.canvas, layer.x, layer.y, layer.width, layer.height);
        ctx.restore();

        const updated: Layer = {
          ...layer,
          x: 0,
          y: 0,
          width: nw,
          height: nh,
          rotation: 0,
          canvas: full,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, nw, nh);
        return updated;
      } else {
        // Orbit the layer center around the document center
        const dx = layer.x + layer.width / 2 - doc.width / 2;
        const dy = layer.y + layer.height / 2 - doc.height / 2;
        const updated: Layer = {
          ...layer,
          x: Math.round(nw / 2 + dx * cos - dy * sin - layer.width / 2),
          y: Math.round(nh / 2 + dx * sin + dy * cos - layer.height / 2),
          rotation: (layer.rotation + angleDegrees) % 360,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, nw, nh);
        return updated;
      }
    });

    return {
      ...doc,
      width: nw,
      height: nh,
      layers: newLayers,
      selectionMask: null,
    };
  }

  /**
   * Flips the entire document or active layer horizontally or vertically.
   */
  static flipDocument(doc: EditorDocument, direction: 'horizontal' | 'vertical'): EditorDocument {
    const newLayers: Layer[] = doc.layers.map((layer) => {
      if ((layer.type === 'background' || layer.type === 'raster') && layer.canvas) {
        const c = document.createElement('canvas');
        c.width = layer.canvas.width;
        c.height = layer.canvas.height;
        const ctx = c.getContext('2d')!;
        ctx.save();
        if (direction === 'horizontal') {
          ctx.translate(c.width, 0);
          ctx.scale(-1, 1);
        } else {
          ctx.translate(0, c.height);
          ctx.scale(1, -1);
        }
        ctx.drawImage(layer.canvas, 0, 0);
        ctx.restore();

        const nextX =
          direction === 'horizontal' ? doc.width - (layer.x + layer.width) : layer.x;
        const nextY =
          direction === 'vertical' ? doc.height - (layer.y + layer.height) : layer.y;

        const updated: Layer = {
          ...layer,
          x: nextX,
          y: nextY,
          canvas: c,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, doc.width, doc.height);
        return updated;
      } else {
        const nextX =
          direction === 'horizontal' ? doc.width - (layer.x + layer.width) : layer.x;
        const nextY =
          direction === 'vertical' ? doc.height - (layer.y + layer.height) : layer.y;
        const updated: Layer = {
          ...layer,
          x: nextX,
          y: nextY,
          rotation: -layer.rotation,
          shapeData:
            layer.shapeData?.shapeType === 'line'
              ? { ...layer.shapeData, lineRising: !layer.shapeData.lineRising }
              : layer.shapeData,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(updated, doc.width, doc.height);
        return updated;
      }
    });

    return {
      ...doc,
      layers: newLayers,
    };
  }
}
