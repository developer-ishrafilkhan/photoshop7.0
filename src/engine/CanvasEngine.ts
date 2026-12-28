import { EditorDocument } from '../types/editor';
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
