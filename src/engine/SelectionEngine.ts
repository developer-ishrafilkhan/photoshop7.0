import { SelectionMode } from '../types/editor';

interface Point {
  x: number;
  y: number;
}

const contourCache = new WeakMap<Uint8Array, Point[][]>();

export class SelectionEngine {
  static createEmptyMask(width: number, height: number): Uint8Array {
    return new Uint8Array(width * height);
  }

  static createFullMask(width: number, height: number): Uint8Array {
    const mask = new Uint8Array(width * height);
    mask.fill(255);
    return mask;
  }

  static hasSelection(mask: Uint8Array | null): boolean {
    if (!mask) return false;
    for (let i = 0; i < mask.length; i++) {
      if (mask[i] > 0) return true;
    }
    return false;
  }

  static isPointSelected(
    mask: Uint8Array | null,
    width: number,
    height: number,
    x: number,
    y: number
  ): boolean {
    if (!mask) return false;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= width || iy < 0 || iy >= height) return false;
    return mask[iy * width + ix] > 0;
  }

  static shiftMask(
    mask: Uint8Array,
    width: number,
    height: number,
    dx: number,
    dy: number
  ): Uint8Array {
    const idX = Math.round(dx);
    const idY = Math.round(dy);
    const out = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      const ny = y + idY;
      if (ny < 0 || ny >= height) continue;
      const srcRow = y * width;
      const dstRow = ny * width;
      for (let x = 0; x < width; x++) {
        if (mask[srcRow + x] > 0) {
          const nx = x + idX;
          if (nx >= 0 && nx < width) {
            out[dstRow + nx] = 255;
          }
        }
      }
    }
    return out;
  }

  static invertMask(mask: Uint8Array | null, width: number, height: number): Uint8Array {
    if (!mask) {
      return this.createFullMask(width, height);
    }
    const next = new Uint8Array(width * height);
    for (let i = 0; i < mask.length; i++) {
      next[i] = mask[i] > 0 ? 0 : 255;
    }
    return next;
  }

  static combineMasks(
    current: Uint8Array | null,
    incoming: Uint8Array,
    mode: SelectionMode,
    width: number,
    height: number
  ): Uint8Array | null {
    if (mode === 'new' || !current) {
      return this.hasSelection(incoming) ? incoming : null;
    }
    const result = new Uint8Array(width * height);
    if (mode === 'add') {
      for (let i = 0; i < result.length; i++) {
        result[i] = current[i] > 0 || incoming[i] > 0 ? 255 : 0;
      }
    } else if (mode === 'subtract') {
      for (let i = 0; i < result.length; i++) {
        result[i] = current[i] > 0 && incoming[i] === 0 ? 255 : 0;
      }
    }
    return this.hasSelection(result) ? result : null;
  }

  static createRectMask(
    width: number,
    height: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): Uint8Array {
    const mask = new Uint8Array(width * height);
    const minX = Math.max(0, Math.min(width, Math.floor(Math.min(x1, x2))));
    const maxX = Math.max(0, Math.min(width, Math.ceil(Math.max(x1, x2))));
    const minY = Math.max(0, Math.min(height, Math.floor(Math.min(y1, y2))));
    const maxY = Math.max(0, Math.min(height, Math.ceil(Math.max(y1, y2))));

    for (let y = minY; y < maxY; y++) {
      const rowOffset = y * width;
      for (let x = minX; x < maxX; x++) {
        mask[rowOffset + x] = 255;
      }
    }
    return mask;
  }

  static createEllipseMask(
    width: number,
    height: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): Uint8Array {
    const mask = new Uint8Array(width * height);
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    if (rx < 0.5 || ry < 0.5) return mask;

    const minX = Math.max(0, Math.floor(cx - rx));
    const maxX = Math.min(width - 1, Math.ceil(cx + rx));
    const minY = Math.max(0, Math.floor(cy - ry));
    const maxY = Math.min(height - 1, Math.ceil(cy + ry));

    const rxSq = rx * rx;
    const rySq = ry * ry;

    for (let y = minY; y <= maxY; y++) {
      const dy = y + 0.5 - cy;
      const dyTerm = (dy * dy) / rySq;
      for (let x = minX; x <= maxX; x++) {
        const dx = x + 0.5 - cx;
        if ((dx * dx) / rxSq + dyTerm <= 1.0) {
          mask[y * width + x] = 255;
        }
      }
    }
    return mask;
  }

  static createLassoMask(
    width: number,
    height: number,
    points: { x: number; y: number }[]
  ): Uint8Array {
    const mask = new Uint8Array(width * height);
    if (points.length < 3) return mask;

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const ctx = offscreen.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.fill();

    const imgData = ctx.getImageData(0, 0, width, height).data;
    for (let i = 0; i < mask.length; i++) {
      mask[i] = imgData[i * 4 + 3] >= 128 ? 255 : 0;
    }
    return mask;
  }

  static createMagicWandMask(
    imageData: ImageData,
    startX: number,
    startY: number,
    tolerance: number,
    contiguous: boolean = true
  ): Uint8Array {
    const { width, height, data } = imageData;
    const mask = new Uint8Array(width * height);
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    if (sx < 0 || sx >= width || sy < 0 || sy >= height) return mask;

    const startIdx = (sy * width + sx) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];

    const maxDiff = tolerance * 2.55;

    const matches = (idx: number) => {
      const p = idx * 4;
      const dr = Math.abs(data[p] - targetR);
      const dg = Math.abs(data[p + 1] - targetG);
      const db = Math.abs(data[p + 2] - targetB);
      const da = Math.abs(data[p + 3] - targetA);
      const dist = Math.max(dr, dg, db, da);
      return dist <= maxDiff;
    };

    if (!contiguous) {
      for (let i = 0; i < width * height; i++) {
        if (matches(i)) {
          mask[i] = 255;
        }
      }
      return mask;
    }

    const visited = new Uint8Array(width * height);
    const stack = new Int32Array(width * height);
    let ptr = 0;

    const seed = sy * width + sx;
    stack[ptr++] = seed;
    visited[seed] = 1;

    while (ptr > 0) {
      const curr = stack[--ptr];
      mask[curr] = 255;
      const cx = curr % width;
      const cy = (curr - cx) / width;

      if (cx > 0) {
        const left = curr - 1;
        if (!visited[left] && matches(left)) {
          visited[left] = 1;
          stack[ptr++] = left;
        }
      }
      if (cx < width - 1) {
        const right = curr + 1;
        if (!visited[right] && matches(right)) {
          visited[right] = 1;
          stack[ptr++] = right;
        }
      }
      if (cy > 0) {
        const up = curr - width;
        if (!visited[up] && matches(up)) {
          visited[up] = 1;
          stack[ptr++] = up;
        }
      }
      if (cy < height - 1) {
        const down = curr + width;
        if (!visited[down] && matches(down)) {
          visited[down] = 1;
          stack[ptr++] = down;
        }
      }
    }

    return mask;
  }

  static getSelectionBounds(
    mask: Uint8Array | null,
    width: number,
    height: number
  ): { x: number; y: number; width: number; height: number } | null {
    if (!mask) return null;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        if (mask[row + x] > 0) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return null;
    return {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
  }

  /**
   * Traces connected boundary contours of a selection mask into continuous polylines
   * so that Canvas 2D line dashes march smoothly along the selection perimeter like
   * Adobe Photoshop 7.0 instead of blinking on 1px segments.
   */
  private static getContours(mask: Uint8Array, width: number, height: number): Point[][] {
    const cached = contourCache.get(mask);
    if (cached) return cached;

    // Collect directed boundary edges on the pixel grid (0..width, 0..height)
    // Encode grid vertex (x, y) as integer key: y * (width + 1) + x
    const stride = width + 1;
    const adj = new Map<number, number[]>();

    const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
      const u = y1 * stride + x1;
      const v = y2 * stride + x2;
      let list = adj.get(u);
      if (!list) {
        list = [];
        adj.set(u, list);
      }
      list.push(v);
    };

    // Merge horizontal runs and vertical runs first, or add directed boundary edges clockwise
    for (let y = 0; y < height; y++) {
      const row = y * width;
      for (let x = 0; x < width; x++) {
        if (mask[row + x] > 0) {
          // Top edge: (x, y) -> (x + 1, y)
          if (y === 0 || mask[(y - 1) * width + x] === 0) {
            addEdge(x, y, x + 1, y);
          }
          // Right edge: (x + 1, y) -> (x + 1, y + 1)
          if (x === width - 1 || mask[row + x + 1] === 0) {
            addEdge(x + 1, y, x + 1, y + 1);
          }
          // Bottom edge: (x + 1, y + 1) -> (x, y + 1)
          if (y === height - 1 || mask[(y + 1) * width + x] === 0) {
            addEdge(x + 1, y + 1, x, y + 1);
          }
          // Left edge: (x, y + 1) -> (x, y)
          if (x === 0 || mask[row + x - 1] === 0) {
            addEdge(x, y + 1, x, y);
          }
        }
      }
    }

    const contours: Point[][] = [];
    for (const [startVertex, neighbors] of adj.entries()) {
      while (neighbors.length > 0) {
        const poly: Point[] = [];
        let curr = startVertex;
        while (true) {
          const cx = curr % stride;
          const cy = (curr - cx) / stride;

          // Simplify collinear intermediate vertices so straight lines are a single segment
          if (poly.length >= 2) {
            const p1 = poly[poly.length - 2];
            const p2 = poly[poly.length - 1];
            if ((p1.x === p2.x && p2.x === cx) || (p1.y === p2.y && p2.y === cy)) {
              poly[poly.length - 1] = { x: cx, y: cy };
            } else {
              poly.push({ x: cx, y: cy });
            }
          } else {
            poly.push({ x: cx, y: cy });
          }

          const nextList = adj.get(curr);
          if (!nextList || nextList.length === 0) break;
          const nextVertex = nextList.pop()!;
          curr = nextVertex;
          if (curr === startVertex) {
            poly.push({ x: startVertex % stride, y: Math.floor(startVertex / stride) });
            break;
          }
        }
        if (poly.length >= 2) {
          contours.push(poly);
        }
      }
    }

    contourCache.set(mask, contours);
    return contours;
  }

  static renderMarchingAnts(
    ctx: CanvasRenderingContext2D,
    mask: Uint8Array | null,
    width: number,
    height: number,
    dashOffset: number,
    zoom: number
  ) {
    if (!mask) return;
    const contours = this.getContours(mask, width, height);
    if (contours.length === 0) return;

    ctx.save();
    ctx.lineWidth = 1 / zoom;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    ctx.beginPath();
    for (const poly of contours) {
      ctx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) {
        ctx.lineTo(poly[i].x, poly[i].y);
      }
    }

    // Pass 1: Crisp white base line (Photoshop 7.0 style)
    ctx.strokeStyle = '#FFFFFF';
    ctx.setLineDash([]);
    ctx.stroke();

    // Pass 2: Animated black marching ants (4 screen pixels on, 4 screen pixels off)
    const dashLen = 4 / zoom;
    ctx.strokeStyle = '#000000';
    ctx.setLineDash([dashLen, dashLen]);
    ctx.lineDashOffset = -dashOffset / zoom;
    ctx.stroke();

    ctx.restore();
  }
}
