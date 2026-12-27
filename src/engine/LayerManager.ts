import { Layer, SerializedLayer, ShapeLayerData, TextLayerData } from '../types/editor';

export class LayerManager {
  static createId(): string {
    return 'layer_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
  }

  static createBackgroundLayer(width: number, height: number, fillColor = '#FFFFFF'): Layer {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    if (fillColor !== 'transparent') {
      ctx.fillStyle = fillColor;
      ctx.fillRect(0, 0, width, height);
    }
    const layer: Layer = {
      id: this.createId(),
      name: 'Background',
      type: 'background',
      visible: true,
      locked: false,
      opacity: 100,
      x: 0,
      y: 0,
      width,
      height,
      rotation: 0,
      canvas,
    };
    layer.thumbnailUrl = this.generateThumbnail(layer, width, height);
    return layer;
  }

  static createRasterLayer(name: string, width: number, height: number, x = 0, y = 0): Layer {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const layer: Layer = {
      id: this.createId(),
      name,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: 100,
      x,
      y,
      width,
      height,
      rotation: 0,
      canvas,
    };
    layer.thumbnailUrl = this.generateThumbnail(layer, width, height);
    return layer;
  }

  /**
   * Ensures a raster layer's internal canvas dimensions match its logical width/height
   * before pixel-level drawing/erasing/bucket operations.
   */
  static ensureCanvasMatchesBounds(layer: Layer) {
    if (!layer.canvas) return;
    const targetW = Math.max(1, Math.round(layer.width));
    const targetH = Math.max(1, Math.round(layer.height));
    if (layer.canvas.width !== targetW || layer.canvas.height !== targetH) {
      const nextCanvas = document.createElement('canvas');
      nextCanvas.width = targetW;
      nextCanvas.height = targetH;
      const ctx = nextCanvas.getContext('2d')!;
      ctx.drawImage(layer.canvas, 0, 0, targetW, targetH);
      layer.canvas = nextCanvas;
      layer.width = targetW;
      layer.height = targetH;
    }
  }

  static createTextLayer(
    name: string,
    x: number,
    y: number,
    textData: TextLayerData,
    docWidth: number,
    docHeight: number
  ): Layer {
    const metrics = this.measureTextBounds(textData);
    const layer: Layer = {
      id: this.createId(),
      name: name || textData.text.slice(0, 20) || 'Text Layer',
      type: 'text',
      visible: true,
      locked: false,
      opacity: 100,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(40, Math.ceil(metrics.width)),
      height: Math.max(24, Math.ceil(metrics.height)),
      rotation: 0,
      textData: { ...textData },
    };
    layer.thumbnailUrl = this.generateThumbnail(layer, docWidth, docHeight);
    return layer;
  }

  static createShapeLayer(
    name: string,
    x: number,
    y: number,
    width: number,
    height: number,
    shapeData: ShapeLayerData,
    docWidth: number,
    docHeight: number
  ): Layer {
    // A line may be perfectly horizontal or vertical; padding its box would slant it
    const minSize = shapeData.shapeType === 'line' ? 0 : 8;
    const layer: Layer = {
      id: this.createId(),
      name,
      type: 'shape',
      visible: true,
      locked: false,
      opacity: 100,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.max(minSize, Math.round(width)),
      height: Math.max(minSize, Math.round(height)),
      rotation: 0,
      shapeData: { ...shapeData },
    };
    layer.thumbnailUrl = this.generateThumbnail(layer, docWidth, docHeight);
    return layer;
  }

  static measureTextBounds(textData: TextLayerData): { width: number; height: number } {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    ctx.font = `${textData.fontStyle} ${textData.fontWeight} ${textData.fontSize}px ${textData.fontFamily}`;
    const lines = (textData.text || 'Text').split('\n');
    let maxW = 40;
    for (const line of lines) {
      const m = ctx.measureText(line || ' ');
      if (m.width > maxW) maxW = m.width;
    }
    const lineHeight = textData.fontSize * 1.25;
    return {
      width: maxW + 16,
      height: Math.max(lineHeight, lines.length * lineHeight + 8),
    };
  }

  static renderLayerToContext(
    ctx: CanvasRenderingContext2D,
    layer: Layer,
    overrideCanvas?: HTMLCanvasElement | null
  ) {
    if (!layer.visible || layer.opacity <= 0) return;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));

    // Previews of text/shape layers are rasterized at document size with rotation already applied
    if (overrideCanvas && (layer.type === 'text' || layer.type === 'shape')) {
      ctx.drawImage(overrideCanvas, 0, 0);
      ctx.restore();
      return;
    }

    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    if (layer.rotation !== 0) {
      ctx.translate(cx, cy);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }

    if (layer.type === 'background' || layer.type === 'raster') {
      const src = overrideCanvas || layer.canvas;
      if (src) {
        ctx.drawImage(src, layer.x, layer.y, layer.width, layer.height);
      }
    } else if (layer.type === 'text' && layer.textData) {
      const td = layer.textData;
      ctx.font = `${td.fontStyle} ${td.fontWeight} ${td.fontSize}px ${td.fontFamily}`;
      ctx.fillStyle = td.color;
      ctx.textBaseline = 'top';
      const lines = td.text.split('\n');
      const lineHeight = td.fontSize * 1.25;
      lines.forEach((line, idx) => {
        let drawX = layer.x + 4;
        if (td.textAlign === 'center') {
          const w = ctx.measureText(line).width;
          drawX = layer.x + (layer.width - w) / 2;
        } else if (td.textAlign === 'right') {
          const w = ctx.measureText(line).width;
          drawX = layer.x + layer.width - w - 4;
        }
        ctx.fillText(line, drawX, layer.y + 4 + idx * lineHeight);
      });
    } else if (layer.type === 'shape' && layer.shapeData) {
      const sd = layer.shapeData;
      ctx.beginPath();
      const x = layer.x;
      const y = layer.y;
      const w = layer.width;
      const h = layer.height;

      if (sd.shapeType === 'rect') {
        ctx.rect(x, y, w, h);
      } else if (sd.shapeType === 'rounded-rect') {
        const r = Math.min(sd.cornerRadius || 12, w / 2, h / 2);
        ctx.roundRect(x, y, w, h, r);
      } else if (sd.shapeType === 'circle') {
        ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      } else if (sd.shapeType === 'line') {
        ctx.moveTo(x, sd.lineRising ? y + h : y);
        ctx.lineTo(x + w, sd.lineRising ? y : y + h);
      }

      if (sd.fillEnabled && sd.shapeType !== 'line') {
        ctx.fillStyle = sd.fill;
        ctx.fill();
      }
      if (sd.strokeWidth > 0) {
        ctx.strokeStyle = sd.stroke;
        ctx.lineWidth = sd.strokeWidth;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  static rasterizeLayer(layer: Layer, docWidth: number, docHeight: number): Layer {
    const canvas = document.createElement('canvas');
    canvas.width = docWidth;
    canvas.height = docHeight;
    const ctx = canvas.getContext('2d')!;
    this.renderLayerToContext(ctx, { ...layer, visible: true, opacity: 100 });
    const rasterized: Layer = {
      id: layer.id,
      name: layer.name,
      type: layer.type === 'background' ? 'background' : 'raster',
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      x: 0,
      y: 0,
      width: docWidth,
      height: docHeight,
      rotation: 0,
      canvas,
    };
    rasterized.thumbnailUrl = this.generateThumbnail(rasterized, docWidth, docHeight);
    return rasterized;
  }

  /**
   * Duplicates a layer. Applies an optional (dx, dy) offset so the user can immediately
   * see and drag the newly created duplicate.
   */
  static duplicateLayer(
    layer: Layer,
    docWidth: number,
    docHeight: number,
    offsetX = 14,
    offsetY = 14
  ): Layer {
    let copiedCanvas: HTMLCanvasElement | undefined;
    if (layer.canvas) {
      copiedCanvas = document.createElement('canvas');
      copiedCanvas.width = layer.canvas.width;
      copiedCanvas.height = layer.canvas.height;
      copiedCanvas.getContext('2d')!.drawImage(layer.canvas, 0, 0);
    }

    const dup: Layer = {
      ...layer,
      id: this.createId(),
      name: `${layer.name} copy`,
      type: layer.type === 'background' ? 'raster' : layer.type,
      locked: false,
      x: layer.x + offsetX,
      y: layer.y + offsetY,
      canvas: copiedCanvas,
      textData: layer.textData ? { ...layer.textData } : undefined,
      shapeData: layer.shapeData ? { ...layer.shapeData } : undefined,
    };
    dup.thumbnailUrl = this.generateThumbnail(dup, docWidth, docHeight);
    return dup;
  }

  /**
   * Extracts the currently selected pixels from `layer` into a new tight-bounded Raster Layer.
   */
  static duplicateSelectionToNewLayer(
    layer: Layer,
    selectionMask: Uint8Array,
    docWidth: number,
    docHeight: number,
    offsetX = 12,
    offsetY = 12
  ): Layer | null {
    // Find selection bounding box
    let minX = docWidth;
    let minY = docHeight;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < docHeight; y++) {
      const row = y * docWidth;
      for (let x = 0; x < docWidth; x++) {
        if (selectionMask[row + x] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return null;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;

    // Render source layer onto a doc-sized temporary canvas
    const docCanvas = document.createElement('canvas');
    docCanvas.width = docWidth;
    docCanvas.height = docHeight;
    const docCtx = docCanvas.getContext('2d')!;
    this.renderLayerToContext(docCtx, { ...layer, visible: true, opacity: 100 });

    const docImgData = docCtx.getImageData(0, 0, docWidth, docHeight);
    const d = docImgData.data;
    for (let i = 0; i < selectionMask.length; i++) {
      if (selectionMask[i] === 0) {
        d[i * 4 + 3] = 0;
      }
    }
    docCtx.putImageData(docImgData, 0, 0);

    // Slice to tight bounding box
    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = bw;
    croppedCanvas.height = bh;
    const cCtx = croppedCanvas.getContext('2d')!;
    cCtx.drawImage(docCanvas, minX, minY, bw, bh, 0, 0, bw, bh);

    const newLayer: Layer = {
      id: this.createId(),
      name: `${layer.name} Selection Copy`,
      type: 'raster',
      visible: true,
      locked: false,
      opacity: layer.opacity,
      x: minX + offsetX,
      y: minY + offsetY,
      width: bw,
      height: bh,
      rotation: 0,
      canvas: croppedCanvas,
    };
    newLayer.thumbnailUrl = this.generateThumbnail(newLayer, docWidth, docHeight);
    return newLayer;
  }

  static generateThumbnail(layer: Layer, docWidth: number, docHeight: number): string {
    const thumbW = 36;
    const thumbH = 28;
    const c = document.createElement('canvas');
    c.width = thumbW;
    c.height = thumbH;
    const ctx = c.getContext('2d')!;

    const scale = Math.min(thumbW / Math.max(1, docWidth), thumbH / Math.max(1, docHeight));
    const offsetX = (thumbW - docWidth * scale) / 2;
    const offsetY = (thumbH - docHeight * scale) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    this.renderLayerToContext(ctx, { ...layer, visible: true, opacity: 100 });
    ctx.restore();

    return c.toDataURL('image/png');
  }

  static serializeLayer(layer: Layer): SerializedLayer {
    return {
      id: layer.id,
      name: layer.name,
      type: layer.type,
      visible: layer.visible,
      locked: layer.locked,
      opacity: layer.opacity,
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height,
      rotation: layer.rotation,
      dataUrl: layer.canvas ? layer.canvas.toDataURL('image/png') : undefined,
      textData: layer.textData ? { ...layer.textData } : undefined,
      shapeData: layer.shapeData ? { ...layer.shapeData } : undefined,
    };
  }

  static async deserializeLayer(
    s: SerializedLayer,
    docWidth: number,
    docHeight: number
  ): Promise<Layer> {
    let canvas: HTMLCanvasElement | undefined;
    if (s.dataUrl) {
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(s.width || docWidth));
      canvas.height = Math.max(1, Math.round(s.height || docHeight));
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          canvas!.getContext('2d')!.drawImage(img, 0, 0, canvas!.width, canvas!.height);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = s.dataUrl!;
      });
    } else if (s.type === 'background' || s.type === 'raster') {
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(s.width || docWidth));
      canvas.height = Math.max(1, Math.round(s.height || docHeight));
    }

    const layer: Layer = {
      id: s.id,
      name: s.name,
      type: s.type,
      visible: s.visible,
      locked: s.locked,
      opacity: s.opacity,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
      rotation: s.rotation,
      canvas,
      textData: s.textData ? { ...s.textData } : undefined,
      shapeData: s.shapeData ? { ...s.shapeData } : undefined,
    };
    layer.thumbnailUrl = this.generateThumbnail(layer, docWidth, docHeight);
    return layer;
  }
}
