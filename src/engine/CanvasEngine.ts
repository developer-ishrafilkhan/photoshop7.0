import * as fabric from 'fabric';
import { EditorDocument, Layer } from '../types/editor';
import { LayerManager } from './LayerManager';

export class CanvasEngine {
  /**
   * Composites all visible layers of a document onto a target 2D context.
   * Supports an optional live-preview canvas override for the active layer.
   */
  static compositeDocument(
    ctx: CanvasRenderingContext2D,
    doc: EditorDocument,
    previewOverride?: { layerId: string; canvas: HTMLCanvasElement } | null,
    backgroundColor?: string | null
  ) {
    ctx.clearRect(0, 0, doc.width, doc.height);

    if (backgroundColor) {
      ctx.save();
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, doc.width, doc.height);
      ctx.restore();
    }

    // Layers array is stored bottom-to-top (index 0 = bottom / Background, last = top)
    for (const layer of doc.layers) {
      const override =
        previewOverride && previewOverride.layerId === layer.id
          ? previewOverride.canvas
          : null;
      LayerManager.renderLayerToContext(ctx, layer, override);
    }
  }

  /**
   * Renders a full offscreen flattened canvas of the current document (for Eyedropper, Magic Wand sample all, or Export).
   */
  static getCompositedCanvas(
    doc: EditorDocument,
    previewOverride?: { layerId: string; canvas: HTMLCanvasElement } | null,
    backgroundColor?: string | null
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = doc.width;
    c.height = doc.height;
    const ctx = c.getContext('2d')!;
    this.compositeDocument(ctx, doc, previewOverride, backgroundColor);
    return c;
  }

  /**
   * Uses Fabric.js StaticCanvas to render high-precision vector/text objects when rasterizing or exporting if needed.
   */
  static renderVectorLayerWithFabric(
    layer: Layer,
    docWidth: number,
    docHeight: number
  ): HTMLCanvasElement {
    const el = document.createElement('canvas');
    el.width = docWidth;
    el.height = docHeight;
    const fCanvas = new fabric.StaticCanvas(el, {
      width: docWidth,
      height: docHeight,
      renderOnAddRemove: false,
    });

    if (layer.type === 'text' && layer.textData) {
      const td = layer.textData;
      const textObj = new fabric.FabricText(td.text || 'Text', {
        left: layer.x,
        top: layer.y,
        fontFamily: td.fontFamily,
        fontSize: td.fontSize,
        fontWeight: td.fontWeight,
        fontStyle: td.fontStyle,
        fill: td.color,
        textAlign: td.textAlign,
        angle: layer.rotation,
      });
      fCanvas.add(textObj);
    } else if (layer.type === 'shape' && layer.shapeData) {
      const sd = layer.shapeData;
      if (sd.shapeType === 'rect' || sd.shapeType === 'rounded-rect') {
        const rect = new fabric.Rect({
          left: layer.x,
          top: layer.y,
          width: layer.width,
          height: layer.height,
          fill: sd.fillEnabled ? sd.fill : 'transparent',
          stroke: sd.stroke,
          strokeWidth: sd.strokeWidth,
          rx: sd.shapeType === 'rounded-rect' ? sd.cornerRadius : 0,
          ry: sd.shapeType === 'rounded-rect' ? sd.cornerRadius : 0,
          angle: layer.rotation,
        });
        fCanvas.add(rect);
      } else if (sd.shapeType === 'circle') {
        const ellipse = new fabric.Ellipse({
          left: layer.x,
          top: layer.y,
          rx: layer.width / 2,
          ry: layer.height / 2,
          fill: sd.fillEnabled ? sd.fill : 'transparent',
          stroke: sd.stroke,
          strokeWidth: sd.strokeWidth,
          angle: layer.rotation,
        });
        fCanvas.add(ellipse);
      }
    }

    fCanvas.renderAll();
    fCanvas.dispose();
    return el;
  }

  /**
   * Samples the RGBA color at (x, y) on the composited document and returns a Hex color string.
   */
  static sampleColorHex(doc: EditorDocument, x: number, y: number): string | null {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= doc.width || iy < 0 || iy >= doc.height) return null;

    const comp = this.getCompositedCanvas(doc);
    const pixel = comp.getContext('2d')!.getImageData(ix, iy, 1, 1).data;
    if (pixel[3] === 0) return '#FFFFFF';
    const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(pixel[0])}${toHex(pixel[1])}${toHex(pixel[2])}`;
  }
}
