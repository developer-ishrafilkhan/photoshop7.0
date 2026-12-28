import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  CropRect,
  EditorDocument,
  Layer,
  ToolId,
  ToolOptions,
} from '../../types/editor';
import { CanvasEngine } from '../../engine/CanvasEngine';
import { SelectionEngine } from '../../engine/SelectionEngine';
import { DrawingTools, StrokeBuffer } from '../../tools/DrawingTools';
import { ImageProcessor } from '../../engine/ImageProcessor';
import { LayerManager } from '../../engine/LayerManager';

interface WorkspaceCanvasProps {
  doc: EditorDocument;
  isActiveDoc?: boolean;
  onActivateDoc?: () => void;
  activeTool: ToolId;
  options: ToolOptions;
  onUpdateOptions: (partial: Partial<ToolOptions>) => void;
  foregroundColor: string;
  backgroundColor: string;
  onChangeForeground: (color: string) => void;
  onChangeBackground: (color: string) => void;
  onCommitDocumentChange: (
    label: string,
    updater: (prev: EditorDocument) => EditorDocument
  ) => void;
  onUpdateDocumentLive: (updater: (prev: EditorDocument) => EditorDocument) => void;
  previewOverride: { layerId: string; canvas: HTMLCanvasElement } | null;
  cropRect: CropRect | null;
  onChangeCropRect: (rect: CropRect | null) => void;
  showRulers: boolean;
  onCursorMove: (coords: { x: number; y: number } | null) => void;
  onDropFilesAsLayers: (files: FileList, dropDocX?: number, dropDocY?: number) => void;
  onDropCrossTabLayer?: (
    sourceDocId: string,
    sourceLayerId: string,
    targetDocId: string,
    dropDocX: number,
    dropDocY: number
  ) => void;
}

type DragHandle =
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w'
  | null;

export const WorkspaceCanvas: React.FC<WorkspaceCanvasProps> = ({
  doc,
  isActiveDoc = true,
  onActivateDoc,
  activeTool,
  options,
  onUpdateOptions,
  foregroundColor,
  backgroundColor,
  onChangeForeground,
  onChangeBackground,
  onCommitDocumentChange,
  onUpdateDocumentLive,
  previewOverride,
  cropRect,
  onChangeCropRect,
  showRulers,
  onCursorMove,
  onDropFilesAsLayers,
  onDropCrossTabLayer,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const topRulerRef = useRef<HTMLCanvasElement>(null);
  const leftRulerRef = useRef<HTMLCanvasElement>(null);

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 640,
  });
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [inlineTextEdit, setInlineTextEdit] = useState<{
    layerId: string;
    x: number;
    y: number;
    text: string;
  } | null>(null);

  // Refs to avoid re-renders and blinking on mouse move
  const mouseDocPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastCursorReportRef = useRef<number>(0);

  const activeLayer = doc.layers.find((l) => l.id === doc.activeLayerId);

  // Keep latest props in a ref for the persistent requestAnimationFrame overlay loop
  const liveStateRef = useRef({
    doc,
    activeTool,
    activeLayer,
    options,
    cropRect,
  });
  liveStateRef.current = {
    doc,
    activeTool,
    activeLayer,
    options,
    cropRect,
  };

  // Observe workspace container size so zoom centering & Fit to Screen are always exact
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setViewportSize({ width: r.width, height: r.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute exact stage left/top in container coordinates
  const rulerOffset = showRulers ? 20 : 0;
  const availW = Math.max(60, viewportSize.width - rulerOffset);
  const availH = Math.max(60, viewportSize.height - rulerOffset);
  const scaledW = doc.width * doc.zoom;
  const scaledH = doc.height * doc.zoom;
  const stageLeft = Math.round(rulerOffset + (availW - scaledW) / 2 + doc.panX);
  const stageTop = Math.round(rulerOffset + (availH - scaledH) / 2 + doc.panY);

  // Convert client mouse coordinates to exact Document pixel coordinates
  const screenToDocCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } => {
      const container = containerRef.current;
      if (!container) return { x: 0, y: 0 };
      const rect = container.getBoundingClientRect();
      const docX = (clientX - rect.left - stageLeft) / doc.zoom;
      const docY = (clientY - rect.top - stageTop) / doc.zoom;
      return { x: docX, y: docY };
    },
    [stageLeft, stageTop, doc.zoom]
  );

  // Pointer interaction state ref
  const interactionRef = useRef<{
    active: boolean;
    mode:
      | 'pan'
      | 'paint'
      | 'clone'
      | 'retouch'
      | 'marquee-rect'
      | 'marquee-ellipse'
      | 'lasso'
      | 'gradient'
      | 'shape'
      | 'crop-create'
      | 'layer-transform'
      | 'selection-move'
      | null;
    startScreenX: number;
    startScreenY: number;
    startDocX: number;
    startDocY: number;
    lastDocX: number;
    lastDocY: number;
    startPanX: number;
    startPanY: number;
    lassoPoints: { x: number; y: number }[];
    cloneOffset: { dx: number; dy: number } | null;
    cloneSnapshot: ImageData | null;
    stroke: StrokeBuffer | null;
    changed: boolean;
    transformHandle: DragHandle;
    targetLayerId: string | null;
    initialLayerState: {
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      fontSize?: number;
    } | null;
    selectionMoveBaseCanvas: HTMLCanvasElement | null;
    selectionMoveFloatingCanvas: HTMLCanvasElement | null;
    selectionMoveInitialMask: Uint8Array | null;
    selectionMoveIsCopy: boolean;
  }>({
    active: false,
    mode: null,
    startScreenX: 0,
    startScreenY: 0,
    startDocX: 0,
    startDocY: 0,
    lastDocX: 0,
    lastDocY: 0,
    startPanX: 0,
    startPanY: 0,
    lassoPoints: [],
    cloneOffset: null,
    cloneSnapshot: null,
    stroke: null,
    changed: false,
    transformHandle: null,
    targetLayerId: null,
    initialLayerState: null,
    selectionMoveBaseCanvas: null,
    selectionMoveFloatingCanvas: null,
    selectionMoveInitialMask: null,
    selectionMoveIsCopy: false,
  });

  // Aligned clone stamping keeps one source offset until a new source point is picked
  const cloneAlignRef = useRef<{
    source: ToolOptions['cloneSource'];
    offset: { dx: number; dy: number };
  } | null>(null);

  // Track Spacebar for panning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Non-passive wheel listener:
  // - Regular touchpad scroll (up/down/left/right) pans/scrolls the zoomed canvas!
  // - Ctrl + Wheel OR Laptop Touchpad two-finger pinch-to-zoom (which sets e.ctrlKey = true) zooms!
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      onActivateDoc?.();

      // Zoom ONLY when Ctrl (or Cmd) is held, or when using two-finger pinch on laptop touchpad (which browsers report as e.ctrlKey === true)
      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        onUpdateDocumentLive((prev) => {
          // Smooth proportional zoom factor for both trackpad pinch and Ctrl+wheel
          const delta = -e.deltaY;
          const zoomStep = Math.abs(delta) < 15 ? 1 + delta * 0.015 : delta > 0 ? 1.15 : 1 / 1.15;
          const nextZoom = Math.max(0.1, Math.min(8, Number((prev.zoom * zoomStep).toFixed(3))));
          if (nextZoom === prev.zoom) return prev;

          const rOff = showRulers ? 20 : 0;
          const avW = Math.max(60, rect.width - rOff);
          const avH = Math.max(60, rect.height - rOff);

          const oldLeft = rOff + (avW - prev.width * prev.zoom) / 2 + prev.panX;
          const oldTop = rOff + (avH - prev.height * prev.zoom) / 2 + prev.panY;

          const docX = (mouseX - oldLeft) / prev.zoom;
          const docY = (mouseY - oldTop) / prev.zoom;

          const newCenteredLeft = rOff + (avW - prev.width * nextZoom) / 2;
          const newCenteredTop = rOff + (avH - prev.height * nextZoom) / 2;

          const nextPanX = Math.round(mouseX - docX * nextZoom - newCenteredLeft);
          const nextPanY = Math.round(mouseY - docY * nextZoom - newCenteredTop);

          return {
            ...prev,
            zoom: nextZoom,
            panX: nextPanX,
            panY: nextPanY,
          };
        });
      } else {
        // Regular touchpad two-finger scroll left/right/up/down or mouse wheel pans the canvas
        const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
        const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
        onUpdateDocumentLive((prev) => ({
          ...prev,
          panX: Math.round(prev.panX - dx),
          panY: Math.round(prev.panY - dy),
        }));
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [showRulers, onUpdateDocumentLive, onActivateDoc]);

  // Composite main display canvas ONLY when document layers/dimensions, previewOverride or the edited text layer change
  const editingLayerId = inlineTextEdit?.layerId;
  useEffect(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    if (canvas.width !== doc.width || canvas.height !== doc.height) {
      canvas.width = doc.width;
      canvas.height = doc.height;
    }
    const ctx = canvas.getContext('2d')!;
    // The inline editor shows the text being edited, so don't also draw its layer underneath
    const visibleDoc = editingLayerId
      ? { ...doc, layers: doc.layers.filter((l) => l.id !== editingLayerId) }
      : doc;
    CanvasEngine.compositeDocument(ctx, visibleDoc, previewOverride);
  }, [doc.width, doc.height, doc.layers, previewOverride, editingLayerId]);

  // Draw Rulers
  const drawRulers = useCallback(() => {
    if (!showRulers) return;
    const originX = stageLeft - rulerOffset;
    const originY = stageTop - rulerOffset;
    const step = doc.zoom >= 2 ? 10 : doc.zoom >= 0.75 ? 50 : 100;
    const mPos = mouseDocPosRef.current;

    if (topRulerRef.current) {
      const tc = topRulerRef.current;
      if (tc.width !== availW || tc.height !== 20) {
        tc.width = availW;
        tc.height = 20;
      }
      const ctx = tc.getContext('2d')!;
      ctx.fillStyle = '#D4D0C8';
      ctx.fillRect(0, 0, tc.width, 20);
      ctx.strokeStyle = '#404040';
      ctx.fillStyle = '#111111';
      ctx.font = '9px JetBrains Mono, monospace';

      const startDocX = Math.floor(-originX / doc.zoom / step) * step;
      const endDocX = Math.ceil((tc.width - originX) / doc.zoom / step) * step;

      ctx.beginPath();
      for (let x = startDocX; x <= endDocX; x += step / 5) {
        const sx = Math.round(originX + x * doc.zoom) + 0.5;
        if (sx < 0 || sx > tc.width) continue;
        const isMajor = Math.abs(x % step) < 0.001;
        ctx.moveTo(sx, isMajor ? 4 : 13);
        ctx.lineTo(sx, 19);
        if (isMajor) {
          ctx.fillText(String(Math.round(x)), sx + 2, 11);
        }
      }
      ctx.stroke();

      if (mPos) {
        const mx = Math.round(originX + mPos.x * doc.zoom) + 0.5;
        ctx.strokeStyle = '#0A246A';
        ctx.beginPath();
        ctx.moveTo(mx, 0);
        ctx.lineTo(mx, 20);
        ctx.stroke();
      }
    }

    if (leftRulerRef.current) {
      const lc = leftRulerRef.current;
      if (lc.width !== 20 || lc.height !== availH) {
        lc.width = 20;
        lc.height = availH;
      }
      const ctx = lc.getContext('2d')!;
      ctx.fillStyle = '#D4D0C8';
      ctx.fillRect(0, 0, 20, lc.height);
      ctx.strokeStyle = '#404040';
      ctx.fillStyle = '#111111';
      ctx.font = '8px JetBrains Mono, monospace';

      const startDocY = Math.floor(-originY / doc.zoom / step) * step;
      const endDocY = Math.ceil((lc.height - originY) / doc.zoom / step) * step;

      ctx.beginPath();
      for (let y = startDocY; y <= endDocY; y += step / 5) {
        const sy = Math.round(originY + y * doc.zoom) + 0.5;
        if (sy < 0 || sy > lc.height) continue;
        const isMajor = Math.abs(y % step) < 0.001;
        ctx.moveTo(isMajor ? 4 : 13, sy);
        ctx.lineTo(19, sy);
        if (isMajor) {
          ctx.save();
          ctx.translate(10, sy + 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillText(String(Math.round(y)), 0, 0);
          ctx.restore();
        }
      }
      ctx.stroke();

      if (mPos) {
        const my = Math.round(originY + mPos.y * doc.zoom) + 0.5;
        ctx.strokeStyle = '#0A246A';
        ctx.beginPath();
        ctx.moveTo(0, my);
        ctx.lineTo(20, my);
        ctx.stroke();
      }
    }
  }, [showRulers, stageLeft, stageTop, rulerOffset, availW, availH, doc.zoom]);

  useEffect(() => {
    drawRulers();
  }, [drawRulers]);

  // Single persistent Animation loop for Overlay Canvas
  useEffect(() => {
    let animId: number;
    let dashOffset = 0;

    const renderOverlay = () => {
      dashOffset = (dashOffset + 0.35) % 16;
      const overlay = overlayCanvasRef.current;
      const {
        doc: curDoc,
        activeTool: curTool,
        activeLayer: curLayer,
        options: curOpts,
        cropRect: curCrop,
      } = liveStateRef.current;
      const mPos = mouseDocPosRef.current;

      if (overlay) {
        if (overlay.width !== curDoc.width || overlay.height !== curDoc.height) {
          overlay.width = curDoc.width;
          overlay.height = curDoc.height;
        }
        const ctx = overlay.getContext('2d')!;
        ctx.clearRect(0, 0, curDoc.width, curDoc.height);

        // 1. Marching Ants for Active Selection
        if (curDoc.selectionMask) {
          SelectionEngine.renderMarchingAnts(
            ctx,
            curDoc.selectionMask,
            curDoc.width,
            curDoc.height,
            dashOffset,
            curDoc.zoom
          );
        }

        // 2. Active Drag Preview (Marquee, Lasso, Gradient, Shape)
        const inter = interactionRef.current;
        if (inter.active) {
          ctx.save();
          ctx.lineWidth = 1 / curDoc.zoom;
          const dashLen = 4 / curDoc.zoom;
          if (inter.mode === 'marquee-rect') {
            const x = Math.min(inter.startDocX, inter.lastDocX);
            const y = Math.min(inter.startDocY, inter.lastDocY);
            const w = Math.abs(inter.lastDocX - inter.startDocX);
            const h = Math.abs(inter.lastDocY - inter.startDocY);
            ctx.strokeStyle = '#FFFFFF';
            ctx.setLineDash([]);
            ctx.strokeRect(x, y, w, h);
            ctx.strokeStyle = '#000000';
            ctx.setLineDash([dashLen, dashLen]);
            ctx.lineDashOffset = -dashOffset / curDoc.zoom;
            ctx.strokeRect(x, y, w, h);
          } else if (inter.mode === 'marquee-ellipse') {
            const cx = (inter.startDocX + inter.lastDocX) / 2;
            const cy = (inter.startDocY + inter.lastDocY) / 2;
            const rx = Math.abs(inter.lastDocX - inter.startDocX) / 2;
            const ry = Math.abs(inter.lastDocY - inter.startDocY) / 2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.strokeStyle = '#FFFFFF';
            ctx.setLineDash([]);
            ctx.stroke();
            ctx.strokeStyle = '#000000';
            ctx.setLineDash([dashLen, dashLen]);
            ctx.lineDashOffset = -dashOffset / curDoc.zoom;
            ctx.stroke();
          } else if (inter.mode === 'lasso' && inter.lassoPoints.length > 1) {
            ctx.beginPath();
            ctx.moveTo(inter.lassoPoints[0].x, inter.lassoPoints[0].y);
            for (let i = 1; i < inter.lassoPoints.length; i++) {
              ctx.lineTo(inter.lassoPoints[i].x, inter.lassoPoints[i].y);
            }
            ctx.strokeStyle = '#FFFFFF';
            ctx.setLineDash([]);
            ctx.stroke();
            ctx.strokeStyle = '#000000';
            ctx.setLineDash([dashLen, dashLen]);
            ctx.lineDashOffset = -dashOffset / curDoc.zoom;
            ctx.stroke();
          } else if (inter.mode === 'gradient') {
            ctx.beginPath();
            ctx.moveTo(inter.startDocX, inter.startDocY);
            ctx.lineTo(inter.lastDocX, inter.lastDocY);
            ctx.strokeStyle = '#0A246A';
            ctx.lineWidth = 1.5 / curDoc.zoom;
            ctx.stroke();
          } else if (inter.mode === 'shape') {
            const x = Math.min(inter.startDocX, inter.lastDocX);
            const y = Math.min(inter.startDocY, inter.lastDocY);
            const w = Math.abs(inter.lastDocX - inter.startDocX);
            const h = Math.abs(inter.lastDocY - inter.startDocY);
            ctx.strokeStyle = curOpts.shapeStroke || '#000000';
            ctx.lineWidth = Math.max(1 / curDoc.zoom, curOpts.shapeStrokeWidth);
            if (curOpts.shapeFillEnabled && curOpts.shapeType !== 'line') {
              ctx.fillStyle = curOpts.shapeFill;
            }
            ctx.beginPath();
            if (curOpts.shapeType === 'rect') {
              ctx.rect(x, y, w, h);
            } else if (curOpts.shapeType === 'rounded-rect') {
              ctx.roundRect(x, y, w, h, curOpts.shapeCornerRadius || 12);
            } else if (curOpts.shapeType === 'circle') {
              ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
            } else if (curOpts.shapeType === 'line') {
              ctx.moveTo(inter.startDocX, inter.startDocY);
              ctx.lineTo(inter.lastDocX, inter.lastDocY);
            }
            if (curOpts.shapeFillEnabled && curOpts.shapeType !== 'line') ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // 3. Transform / Move Bounding Box Handles for Active Layer
        if (
          (curTool === 'move' || curTool === 'transform' || curTool === 'text' || curTool === 'shape') &&
          curLayer &&
          !curDoc.selectionMask
        ) {
          ctx.save();
          const handleSize = 7 / curDoc.zoom;
          ctx.strokeStyle = '#0A246A';
          ctx.lineWidth = 1.25 / curDoc.zoom;
          ctx.strokeRect(curLayer.x, curLayer.y, curLayer.width, curLayer.height);

          const handles = [
            { x: curLayer.x, y: curLayer.y },
            { x: curLayer.x + curLayer.width / 2, y: curLayer.y },
            { x: curLayer.x + curLayer.width, y: curLayer.y },
            { x: curLayer.x + curLayer.width, y: curLayer.y + curLayer.height / 2 },
            { x: curLayer.x + curLayer.width, y: curLayer.y + curLayer.height },
            { x: curLayer.x + curLayer.width / 2, y: curLayer.y + curLayer.height },
            { x: curLayer.x, y: curLayer.y + curLayer.height },
            { x: curLayer.x, y: curLayer.y + curLayer.height / 2 },
          ];
          ctx.fillStyle = '#FFFFFF';
          for (const hPt of handles) {
            ctx.fillRect(
              hPt.x - handleSize / 2,
              hPt.y - handleSize / 2,
              handleSize,
              handleSize
            );
            ctx.strokeRect(
              hPt.x - handleSize / 2,
              hPt.y - handleSize / 2,
              handleSize,
              handleSize
            );
          }
          ctx.restore();
        }

        // 4. Crop Overlay & Handles
        if (curTool === 'crop' && curCrop) {
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.fillRect(0, 0, curDoc.width, curCrop.y);
          ctx.fillRect(
            0,
            curCrop.y + curCrop.height,
            curDoc.width,
            curDoc.height - (curCrop.y + curCrop.height)
          );
          ctx.fillRect(0, curCrop.y, curCrop.x, curCrop.height);
          ctx.fillRect(
            curCrop.x + curCrop.width,
            curCrop.y,
            curDoc.width - (curCrop.x + curCrop.width),
            curCrop.height
          );

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.5 / curDoc.zoom;
          ctx.setLineDash([5 / curDoc.zoom, 5 / curDoc.zoom]);
          ctx.strokeRect(curCrop.x, curCrop.y, curCrop.width, curCrop.height);
          ctx.restore();
        }

        // 5. Clone Source Crosshair & Brush Ring Cursor
        if (curTool === 'clone-stamp' && curOpts.cloneSource) {
          ctx.save();
          const sx = curOpts.cloneSource.x;
          const sy = curOpts.cloneSource.y;
          const r = 6 / curDoc.zoom;
          ctx.strokeStyle = '#0A246A';
          ctx.lineWidth = 1.5 / curDoc.zoom;
          ctx.beginPath();
          ctx.moveTo(sx - r, sy);
          ctx.lineTo(sx + r, sy);
          ctx.moveTo(sx, sy - r);
          ctx.lineTo(sx, sy + r);
          ctx.stroke();
          ctx.restore();
        }

        if (
          mPos &&
          (curTool === 'brush' ||
            curTool === 'pencil' ||
            curTool === 'eraser' ||
            curTool === 'clone-stamp' ||
            curTool === 'blur-tool' ||
            curTool === 'sharpen-tool')
        ) {
          const diam =
            curTool === 'pencil'
              ? curOpts.pencilSize
              : curTool === 'eraser'
                ? curOpts.eraserSize
                : curOpts.brushSize;
          ctx.save();
          ctx.beginPath();
          ctx.arc(mPos.x, mPos.y, Math.max(1, diam / 2), 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 1.5 / curDoc.zoom;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.lineWidth = 1 / curDoc.zoom;
          ctx.stroke();
          ctx.restore();
        }
      }

      animId = requestAnimationFrame(renderOverlay);
    };

    animId = requestAnimationFrame(renderOverlay);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Detect 8 resize handles or body hit for Transform/Move
  const getTransformHandleAt = (docX: number, docY: number, layer: Layer): DragHandle => {
    const tol = 9 / doc.zoom;
    const x1 = layer.x;
    const y1 = layer.y;
    const x2 = layer.x + layer.width;
    const y2 = layer.y + layer.height;
    const mx = layer.x + layer.width / 2;
    const my = layer.y + layer.height / 2;

    if (Math.abs(docX - x1) <= tol && Math.abs(docY - y1) <= tol) return 'nw';
    if (Math.abs(docX - x2) <= tol && Math.abs(docY - y1) <= tol) return 'ne';
    if (Math.abs(docX - x2) <= tol && Math.abs(docY - y2) <= tol) return 'se';
    if (Math.abs(docX - x1) <= tol && Math.abs(docY - y2) <= tol) return 'sw';
    if (Math.abs(docX - mx) <= tol && Math.abs(docY - y1) <= tol) return 'n';
    if (Math.abs(docX - x2) <= tol && Math.abs(docY - my) <= tol) return 'e';
    if (Math.abs(docX - mx) <= tol && Math.abs(docY - y2) <= tol) return 's';
    if (Math.abs(docX - x1) <= tol && Math.abs(docY - my) <= tol) return 'w';

    if (docX >= x1 && docX <= x2 && docY >= y1 && docY <= y2) {
      return 'move';
    }
    return null;
  };

  // Hit-test topmost visible unlocked layer at (docX, docY)
  const findTopmostHitLayer = (docX: number, docY: number): Layer | undefined => {
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const l = doc.layers[i];
      if (!l.visible || l.locked) continue;
      if (docX >= l.x && docX <= l.x + l.width && docY >= l.y && docY <= l.y + l.height) {
        if (l.type === 'text' || l.type === 'shape') {
          return l;
        }
        if (l.canvas) {
          const lx = Math.floor(((docX - l.x) / Math.max(1, l.width)) * l.canvas.width);
          const ly = Math.floor(((docY - l.y) / Math.max(1, l.height)) * l.canvas.height);
          if (lx >= 0 && lx < l.canvas.width && ly >= 0 && ly < l.canvas.height) {
            const alpha = l.canvas.getContext('2d')!.getImageData(lx, ly, 1, 1).data[3];
            if (alpha > 10) return l;
          }
        }
      }
    }
    return activeLayer;
  };

  // Start moving selected pixels on active raster/background layer
  const startSelectionPixelMove = (
    layer: Layer,
    startX: number,
    startY: number,
    isCopy: boolean
  ) => {
    if (!doc.selectionMask) return false;
    LayerManager.ensureCanvasMatchesBounds(layer);
    if (!layer.canvas) return false;

    const mask = doc.selectionMask;
    const w = doc.width;
    const h = doc.height;

    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = w;
    baseCanvas.height = h;
    const baseCtx = baseCanvas.getContext('2d')!;
    baseCtx.drawImage(layer.canvas, layer.x, layer.y, layer.width, layer.height);

    const floatCanvas = document.createElement('canvas');
    floatCanvas.width = w;
    floatCanvas.height = h;
    const floatCtx = floatCanvas.getContext('2d')!;

    const baseData = baseCtx.getImageData(0, 0, w, h);
    const floatData = floatCtx.createImageData(w, h);
    const bd = baseData.data;
    const fd = floatData.data;

    const [bgR, bgG, bgB] = DrawingTools.hexToRgba(backgroundColor);

    for (let i = 0; i < mask.length; i++) {
      if (mask[i] > 0) {
        const p = i * 4;
        fd[p] = bd[p];
        fd[p + 1] = bd[p + 1];
        fd[p + 2] = bd[p + 2];
        fd[p + 3] = bd[p + 3];

        if (!isCopy) {
          if (layer.type === 'background') {
            bd[p] = bgR;
            bd[p + 1] = bgG;
            bd[p + 2] = bgB;
            bd[p + 3] = 255;
          } else {
            bd[p + 3] = 0;
          }
        }
      }
    }

    baseCtx.putImageData(baseData, 0, 0);
    floatCtx.putImageData(floatData, 0, 0);

    layer.x = 0;
    layer.y = 0;
    layer.width = w;
    layer.height = h;
    layer.canvas.width = w;
    layer.canvas.height = h;
    const lCtx = layer.canvas.getContext('2d')!;
    lCtx.clearRect(0, 0, w, h);
    lCtx.drawImage(baseCanvas, 0, 0);
    lCtx.drawImage(floatCanvas, 0, 0);

    const inter = interactionRef.current;
    inter.active = true;
    inter.mode = 'selection-move';
    inter.startDocX = startX;
    inter.startDocY = startY;
    inter.lastDocX = startX;
    inter.lastDocY = startY;
    inter.targetLayerId = layer.id;
    inter.selectionMoveBaseCanvas = baseCanvas;
    inter.selectionMoveFloatingCanvas = floatCanvas;
    inter.selectionMoveInitialMask = new Uint8Array(mask);
    inter.selectionMoveIsCopy = isCopy;
    inter.changed = false;
    return true;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    onActivateDoc?.();
    if (inlineTextEdit || e.button === 2) return;
    const coords = screenToDocCoords(e.clientX, e.clientY);
    const inter = interactionRef.current;

    // 1. Pan mode (Spacebar + Drag, Hand Tool, or Middle Mouse Button)
    if (isSpacePressed || activeTool === 'hand' || e.button === 1) {
      inter.active = true;
      inter.mode = 'pan';
      inter.startScreenX = e.clientX;
      inter.startScreenY = e.clientY;
      inter.startPanX = doc.panX;
      inter.startPanY = doc.panY;
      return;
    }

    // 2. Zoom Tool Click (Zoom centered on click point!)
    if (activeTool === 'zoom') {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      onUpdateDocumentLive((prev) => {
        const factor = e.altKey ? 1 / 1.25 : 1.25;
        const nextZoom = Math.max(0.1, Math.min(8, Number((prev.zoom * factor).toFixed(3))));
        const rOff = showRulers ? 20 : 0;
        const avW = Math.max(60, rect.width - rOff);
        const avH = Math.max(60, rect.height - rOff);
        const newCenteredLeft = rOff + (avW - prev.width * nextZoom) / 2;
        const newCenteredTop = rOff + (avH - prev.height * nextZoom) / 2;
        return {
          ...prev,
          zoom: nextZoom,
          panX: Math.round(mouseX - coords.x * nextZoom - newCenteredLeft),
          panY: Math.round(mouseY - coords.y * nextZoom - newCenteredTop),
        };
      });
      return;
    }

    // 3. Eyedropper Tool
    if (activeTool === 'eyedropper') {
      const sampled = CanvasEngine.sampleColorHex(doc, coords.x, coords.y);
      if (sampled) {
        if (e.altKey) {
          onChangeBackground(sampled);
        } else {
          onChangeForeground(sampled);
        }
      }
      return;
    }

    // 4. Move Tool (V) & Transform Tool (Ctrl+T)
    if (activeTool === 'move' || activeTool === 'transform') {
      if (
        doc.selectionMask &&
        activeTool === 'move' &&
        activeLayer &&
        !activeLayer.locked &&
        (activeLayer.type === 'raster' || activeLayer.type === 'background')
      ) {
        startSelectionPixelMove(activeLayer, coords.x, coords.y, e.altKey);
        return;
      }

      let targetLayer = activeLayer;
      let handle: DragHandle =
        targetLayer && !targetLayer.locked
          ? getTransformHandleAt(coords.x, coords.y, targetLayer)
          : null;

      if (!handle || handle === 'move') {
        const hitLayer = findTopmostHitLayer(coords.x, coords.y);
        if (hitLayer && !hitLayer.locked) {
          targetLayer = hitLayer;
          handle = getTransformHandleAt(coords.x, coords.y, targetLayer) || 'move';
        }
      }

      if (!targetLayer || targetLayer.locked) return;

      inter.changed = false;
      if (e.altKey && handle === 'move') {
        inter.changed = true;
        const dup = LayerManager.duplicateLayer(targetLayer, doc.width, doc.height, 0, 0);
        const targetId = targetLayer.id;
        onUpdateDocumentLive((prev) => {
          const idx = prev.layers.findIndex((l) => l.id === targetId);
          const next = [...prev.layers];
          next.splice(idx + 1, 0, dup);
          return {
            ...prev,
            layers: next,
            activeLayerId: dup.id,
          };
        });
        targetLayer = dup;
      } else if (targetLayer.id !== doc.activeLayerId) {
        const selId = targetLayer.id;
        onUpdateDocumentLive((prev) => ({ ...prev, activeLayerId: selId }));
      }

      inter.active = true;
      inter.mode = 'layer-transform';
      inter.transformHandle = handle || 'move';
      inter.targetLayerId = targetLayer.id;
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      inter.initialLayerState = {
        x: targetLayer.x,
        y: targetLayer.y,
        width: targetLayer.width,
        height: targetLayer.height,
        rotation: targetLayer.rotation,
        fontSize: targetLayer.textData?.fontSize,
      };
      return;
    }

    // 5. Magic Wand Tool
    if (activeTool === 'magic-wand') {
      const comp = CanvasEngine.getCompositedCanvas(doc);
      const imgData = comp.getContext('2d')!.getImageData(0, 0, doc.width, doc.height);
      const wandMask = SelectionEngine.createMagicWandMask(
        imgData,
        coords.x,
        coords.y,
        options.wandTolerance,
        options.wandContiguous
      );
      const effMode: ToolOptions['selectionMode'] = e.shiftKey
        ? 'add'
        : e.altKey
          ? 'subtract'
          : options.selectionMode;
      const combined = SelectionEngine.combineMasks(
        doc.selectionMask,
        wandMask,
        effMode,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Magic Wand Selection', (prev) => ({
        ...prev,
        selectionMask: combined,
      }));
      return;
    }

    // 6. Text Tool
    if (activeTool === 'text') {
      // Keep the browser from moving focus to the page, which would close the editor at once
      e.preventDefault();
      const clickedTextLayer = [...doc.layers]
        .reverse()
        .find(
          (l) =>
            l.visible &&
            !l.locked &&
            l.type === 'text' &&
            coords.x >= l.x &&
            coords.x <= l.x + l.width &&
            coords.y >= l.y &&
            coords.y <= l.y + l.height
        );

      if (clickedTextLayer && clickedTextLayer.textData) {
        onUpdateDocumentLive((prev) => ({ ...prev, activeLayerId: clickedTextLayer.id }));
        setInlineTextEdit({
          layerId: clickedTextLayer.id,
          x: clickedTextLayer.x,
          y: clickedTextLayer.y,
          text: clickedTextLayer.textData.text,
        });
        return;
      }

      const newLayer = LayerManager.createTextLayer(
        'Text Layer',
        coords.x,
        coords.y,
        {
          text: 'Text',
          fontFamily: options.fontFamily,
          fontSize: options.fontSize,
          fontWeight: options.fontWeight,
          fontStyle: options.fontStyle,
          color: foregroundColor,
          textAlign: options.textAlign,
        },
        doc.width,
        doc.height
      );

      onCommitDocumentChange('Add Text Layer', (prev) => ({
        ...prev,
        layers: [...prev.layers, newLayer],
        activeLayerId: newLayer.id,
      }));

      setInlineTextEdit({
        layerId: newLayer.id,
        x: newLayer.x,
        y: newLayer.y,
        text: 'Text',
      });
      return;
    }

    // 7. Rectangular / Elliptical Marquee & Lasso
    if (
      activeTool === 'marquee-rect' ||
      activeTool === 'marquee-ellipse' ||
      activeTool === 'lasso'
    ) {
      inter.active = true;
      inter.mode = activeTool;
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      inter.lassoPoints = [{ x: coords.x, y: coords.y }];
      return;
    }

    // 8. Crop Tool
    if (activeTool === 'crop') {
      inter.active = true;
      inter.mode = 'crop-create';
      inter.startDocX = Math.max(0, Math.min(doc.width, coords.x));
      inter.startDocY = Math.max(0, Math.min(doc.height, coords.y));
      inter.lastDocX = inter.startDocX;
      inter.lastDocY = inter.startDocY;
      return;
    }

    // 9. Shape Tool
    if (activeTool === 'shape') {
      inter.active = true;
      inter.mode = 'shape';
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      return;
    }

    // Check active layer for raster operations
    if (!activeLayer || activeLayer.locked) return;
    if (activeLayer.type !== 'raster' && activeLayer.type !== 'background') {
      return;
    }

    LayerManager.ensureCanvasMatchesBounds(activeLayer);

    // 10. Paint Bucket
    if (activeTool === 'bucket') {
      DrawingTools.paintBucketFill(
        activeLayer,
        coords.x,
        coords.y,
        foregroundColor,
        options.bucketTolerance,
        options.bucketContiguous,
        doc.selectionMask,
        doc.width,
        doc.height
      );
      activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
        activeLayer,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Paint Bucket Fill', (prev) => ({
        ...prev,
        layers: [...prev.layers],
      }));
      return;
    }

    // 11. Gradient Tool
    if (activeTool === 'gradient') {
      inter.active = true;
      inter.mode = 'gradient';
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      return;
    }

    // 12. Clone Stamp Tool
    if (activeTool === 'clone-stamp') {
      if (e.altKey) {
        onUpdateOptions({
          cloneSource: { x: coords.x, y: coords.y, layerId: activeLayer.id },
        });
        return;
      }
      if (!options.cloneSource) return;

      inter.active = true;
      inter.mode = 'clone';
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      const aligned = cloneAlignRef.current;
      inter.cloneOffset =
        options.cloneAligned && aligned?.source === options.cloneSource
          ? aligned.offset
          : {
              dx: options.cloneSource.x - coords.x,
              dy: options.cloneSource.y - coords.y,
            };
      cloneAlignRef.current = { source: options.cloneSource, offset: inter.cloneOffset };
      inter.cloneSnapshot = CanvasEngine.getCompositedCanvas(doc)
        .getContext('2d')!
        .getImageData(0, 0, doc.width, doc.height);
      inter.stroke = DrawingTools.beginStroke(activeLayer);
      if (!inter.stroke) return;

      DrawingTools.stampCloneDab(
        activeLayer,
        inter.stroke,
        inter.cloneSnapshot,
        coords.x + inter.cloneOffset.dx,
        coords.y + inter.cloneOffset.dy,
        coords.x,
        coords.y,
        options.brushSize,
        options.brushHardness,
        options.brushOpacity,
        doc.selectionMask,
        doc.width,
        doc.height
      );
      onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
      return;
    }

    // 13. Blur / Sharpen Brush Tool
    if (activeTool === 'blur-tool' || activeTool === 'sharpen-tool') {
      if (!activeLayer.canvas) return;
      inter.active = true;
      inter.mode = 'retouch';
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;

      ImageProcessor.applyLocalBlurOrSharpenDab(
        activeLayer.canvas.getContext('2d')!,
        coords.x - activeLayer.x,
        coords.y - activeLayer.y,
        options.brushSize / 2,
        activeTool === 'blur-tool' ? 'blur' : 'sharpen',
        options.retouchStrength,
        doc.selectionMask,
        activeLayer.x,
        activeLayer.y,
        doc.width,
        doc.height
      );
      onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
      return;
    }

    // 14. Brush, Pencil, Eraser
    if (activeTool === 'brush' || activeTool === 'pencil' || activeTool === 'eraser') {
      inter.active = true;
      inter.mode = 'paint';
      inter.startDocX = coords.x;
      inter.startDocY = coords.y;
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      inter.stroke = DrawingTools.beginStroke(activeLayer);
      if (!inter.stroke) return;

      DrawingTools.drawStrokeSegment(
        activeLayer,
        inter.stroke,
        coords.x,
        coords.y,
        coords.x,
        coords.y,
        {
          mode: activeTool,
          size:
            activeTool === 'pencil'
              ? options.pencilSize
              : activeTool === 'eraser'
                ? options.eraserSize
                : options.brushSize,
          hardness: activeTool === 'eraser' ? options.eraserHardness : options.brushHardness,
          opacity:
            activeTool === 'pencil'
              ? options.pencilOpacity
              : activeTool === 'eraser'
                ? options.eraserOpacity
                : options.brushOpacity,
          color: foregroundColor,
        },
        doc.selectionMask,
        doc.width,
        doc.height
      );
      onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
    }
  };

  const handleMouseMove = (e: Pick<MouseEvent, 'clientX' | 'clientY'>) => {
    const coords = screenToDocCoords(e.clientX, e.clientY);
    mouseDocPosRef.current = coords;
    drawRulers();

    const now = performance.now();
    if (now - lastCursorReportRef.current > 65) {
      lastCursorReportRef.current = now;
      onCursorMove({ x: Math.round(coords.x), y: Math.round(coords.y) });
    }

    const inter = interactionRef.current;
    if (!inter.active) return;

    if (inter.mode === 'pan') {
      const dx = e.clientX - inter.startScreenX;
      const dy = e.clientY - inter.startScreenY;
      onUpdateDocumentLive((prev) => ({
        ...prev,
        panX: inter.startPanX + dx,
        panY: inter.startPanY + dy,
      }));
      return;
    }

    if (
      inter.mode === 'selection-move' &&
      inter.selectionMoveBaseCanvas &&
      inter.selectionMoveFloatingCanvas &&
      inter.selectionMoveInitialMask
    ) {
      const dx = Math.round(coords.x - inter.startDocX);
      const dy = Math.round(coords.y - inter.startDocY);
      if (dx !== 0 || dy !== 0) inter.changed = true;
      const targetLayer = doc.layers.find((l) => l.id === inter.targetLayerId);
      if (targetLayer && targetLayer.canvas) {
        const ctx = targetLayer.canvas.getContext('2d')!;
        ctx.clearRect(0, 0, doc.width, doc.height);
        ctx.drawImage(inter.selectionMoveBaseCanvas, 0, 0);
        ctx.drawImage(inter.selectionMoveFloatingCanvas, dx, dy);
      }
      const shiftedMask = SelectionEngine.shiftMask(
        inter.selectionMoveInitialMask,
        doc.width,
        doc.height,
        dx,
        dy
      );
      onUpdateDocumentLive((prev) => ({
        ...prev,
        selectionMask: shiftedMask,
        layers: [...prev.layers],
      }));
      return;
    }

    if (inter.mode === 'paint' && activeLayer && inter.stroke) {
      if (activeTool === 'brush' || activeTool === 'pencil' || activeTool === 'eraser') {
        DrawingTools.drawStrokeSegment(
          activeLayer,
          inter.stroke,
          inter.lastDocX,
          inter.lastDocY,
          coords.x,
          coords.y,
          {
            mode: activeTool,
            size:
              activeTool === 'pencil'
                ? options.pencilSize
                : activeTool === 'eraser'
                  ? options.eraserSize
                  : options.brushSize,
            hardness: activeTool === 'eraser' ? options.eraserHardness : options.brushHardness,
            opacity:
              activeTool === 'pencil'
                ? options.pencilOpacity
                : activeTool === 'eraser'
                  ? options.eraserOpacity
                  : options.brushOpacity,
            color: foregroundColor,
          },
          doc.selectionMask,
          doc.width,
          doc.height
        );
        inter.lastDocX = coords.x;
        inter.lastDocY = coords.y;
        onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
      }
      return;
    }

    if (
      inter.mode === 'clone' &&
      activeLayer &&
      inter.cloneOffset &&
      inter.cloneSnapshot &&
      inter.stroke
    ) {
      const { cloneOffset, cloneSnapshot, stroke } = inter;
      DrawingTools.forEachDab(
        inter.lastDocX,
        inter.lastDocY,
        coords.x,
        coords.y,
        Math.max(1, options.brushSize * 0.12),
        (x, y) =>
          DrawingTools.stampCloneDab(
            activeLayer,
            stroke,
            cloneSnapshot,
            x + cloneOffset.dx,
            y + cloneOffset.dy,
            x,
            y,
            options.brushSize,
            options.brushHardness,
            options.brushOpacity,
            doc.selectionMask,
            doc.width,
            doc.height
          )
      );
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
      return;
    }

    if (inter.mode === 'retouch' && activeLayer?.canvas) {
      const ctx = activeLayer.canvas.getContext('2d')!;
      DrawingTools.forEachDab(
        inter.lastDocX,
        inter.lastDocY,
        coords.x,
        coords.y,
        Math.max(2, options.brushSize * 0.25),
        (x, y) =>
          ImageProcessor.applyLocalBlurOrSharpenDab(
            ctx,
            x - activeLayer.x,
            y - activeLayer.y,
            options.brushSize / 2,
            activeTool === 'blur-tool' ? 'blur' : 'sharpen',
            options.retouchStrength,
            doc.selectionMask,
            activeLayer.x,
            activeLayer.y,
            doc.width,
            doc.height
          )
      );
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      onUpdateDocumentLive((prev) => ({ ...prev, layers: [...prev.layers] }));
      return;
    }

    if (inter.mode === 'lasso') {
      inter.lassoPoints.push({ x: coords.x, y: coords.y });
      inter.lastDocX = coords.x;
      inter.lastDocY = coords.y;
      return;
    }

    if (inter.mode === 'crop-create') {
      const endX = Math.max(0, Math.min(doc.width, coords.x));
      const endY = Math.max(0, Math.min(doc.height, coords.y));
      const toLeft = endX < inter.startDocX;
      const toTop = endY < inter.startDocY;
      let w = Math.abs(endX - inter.startDocX);
      let h = Math.abs(endY - inter.startDocY);

      if (options.cropAspectRatio !== 'free' && w > 0) {
        const [rw, rh] = options.cropAspectRatio.split(':').map(Number);
        h = (w * rh) / rw;
        // Shrink both sides together when the box would leave the document
        const maxH = toTop ? inter.startDocY : doc.height - inter.startDocY;
        if (h > maxH) {
          h = maxH;
          w = (h * rw) / rh;
        }
      }
      w = Math.max(4, w);
      h = Math.max(4, h);
      onChangeCropRect({
        x: Math.max(0, toLeft ? inter.startDocX - w : inter.startDocX),
        y: Math.max(0, toTop ? inter.startDocY - h : inter.startDocY),
        width: w,
        height: h,
      });
      return;
    }

    if (inter.mode === 'layer-transform' && inter.targetLayerId && inter.initialLayerState) {
      const dx = coords.x - inter.startDocX;
      const dy = coords.y - inter.startDocY;
      const init = inter.initialLayerState;
      const tId = inter.targetLayerId;
      const h = inter.transformHandle;
      if (Math.round(dx) !== 0 || Math.round(dy) !== 0) inter.changed = true;

      onUpdateDocumentLive((prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== tId) return l;
          const minSize = l.shapeData?.shapeType === 'line' ? 0 : 8;

          // Text has no free width/height: scale the font and anchor the opposite edge
          if (l.textData && init.fontSize && h && h !== 'move') {
            const sx = (init.width + (h.includes('w') ? -dx : dx)) / init.width;
            const sy = (init.height + (h.includes('n') ? -dy : dy)) / init.height;
            const scale = h === 'e' || h === 'w' ? sx : h === 'n' || h === 's' ? sy : Math.max(sx, sy);
            const textData = {
              ...l.textData,
              fontSize: Math.max(6, Math.min(1000, Math.round(init.fontSize * scale))),
            };
            const bounds = LayerManager.measureTextBounds(textData);
            return {
              ...l,
              textData,
              x: h.includes('w') ? Math.round(init.x + init.width - bounds.width) : init.x,
              y: h.includes('n') ? Math.round(init.y + init.height - bounds.height) : init.y,
              width: bounds.width,
              height: bounds.height,
            };
          }

          if (h === 'move') {
            return {
              ...l,
              x: Math.round(init.x + dx),
              y: Math.round(init.y + dy),
            };
          } else if (h === 'se') {
            return {
              ...l,
              width: Math.max(minSize, Math.round(init.width + dx)),
              height: Math.max(minSize, Math.round(init.height + dy)),
            };
          } else if (h === 'nw') {
            const nw = Math.max(minSize, Math.round(init.width - dx));
            const nh = Math.max(minSize, Math.round(init.height - dy));
            return {
              ...l,
              x: Math.round(init.x + (init.width - nw)),
              y: Math.round(init.y + (init.height - nh)),
              width: nw,
              height: nh,
            };
          } else if (h === 'ne') {
            const nw = Math.max(minSize, Math.round(init.width + dx));
            const nh = Math.max(minSize, Math.round(init.height - dy));
            return {
              ...l,
              y: Math.round(init.y + (init.height - nh)),
              width: nw,
              height: nh,
            };
          } else if (h === 'sw') {
            const nw = Math.max(minSize, Math.round(init.width - dx));
            const nh = Math.max(minSize, Math.round(init.height + dy));
            return {
              ...l,
              x: Math.round(init.x + (init.width - nw)),
              width: nw,
              height: nh,
            };
          } else if (h === 'e') {
            return {
              ...l,
              width: Math.max(minSize, Math.round(init.width + dx)),
            };
          } else if (h === 'w') {
            const nw = Math.max(minSize, Math.round(init.width - dx));
            return {
              ...l,
              x: Math.round(init.x + (init.width - nw)),
              width: nw,
            };
          } else if (h === 's') {
            return {
              ...l,
              height: Math.max(minSize, Math.round(init.height + dy)),
            };
          } else if (h === 'n') {
            const nh = Math.max(minSize, Math.round(init.height - dy));
            return {
              ...l,
              y: Math.round(init.y + (init.height - nh)),
              height: nh,
            };
          }
          return l;
        }),
      }));
      return;
    }

    inter.lastDocX = coords.x;
    inter.lastDocY = coords.y;
  };

  const handleMouseUp = (e: Pick<MouseEvent, 'shiftKey' | 'altKey'>) => {
    const inter = interactionRef.current;
    if (!inter.active) return;
    const mode = inter.mode;
    inter.active = false;
    inter.mode = null;

    if (mode === 'pan') return;

    if (mode === 'selection-move') {
      const tLayer = doc.layers.find((l) => l.id === inter.targetLayerId);
      if (tLayer) {
        tLayer.thumbnailUrl = LayerManager.generateThumbnail(tLayer, doc.width, doc.height);
      }
      inter.selectionMoveBaseCanvas = null;
      inter.selectionMoveFloatingCanvas = null;
      inter.selectionMoveInitialMask = null;
      if (!inter.changed) return;
      onCommitDocumentChange(
        inter.selectionMoveIsCopy ? 'Duplicate & Move Selection' : 'Move Selection',
        (prev) => ({
          ...prev,
          layers: [...prev.layers],
        })
      );
      return;
    }

    if ((mode === 'paint' || mode === 'clone' || mode === 'retouch') && activeLayer) {
      activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
        activeLayer,
        doc.width,
        doc.height
      );
      const label =
        activeTool === 'brush'
          ? 'Brush Stroke'
          : activeTool === 'pencil'
            ? 'Pencil Stroke'
            : activeTool === 'eraser'
              ? 'Eraser'
              : activeTool === 'clone-stamp'
                ? 'Clone Stamp'
                : activeTool === 'blur-tool'
                  ? 'Blur Tool'
                  : 'Sharpen Tool';
      onCommitDocumentChange(label, (prev) => ({
        ...prev,
        layers: [...prev.layers],
      }));
      return;
    }

    if (mode === 'layer-transform' && inter.targetLayerId) {
      if (!inter.changed) return; // plain click only selects the layer
      const tLayer = doc.layers.find((l) => l.id === inter.targetLayerId);
      if (tLayer) {
        if (inter.transformHandle !== 'move') {
          LayerManager.ensureCanvasMatchesBounds(tLayer);
        }
        tLayer.thumbnailUrl = LayerManager.generateThumbnail(
          tLayer,
          doc.width,
          doc.height
        );
      }
      onCommitDocumentChange(
        inter.transformHandle === 'move' ? 'Move Layer' : 'Transform Layer',
        (prev) => ({
          ...prev,
          layers: [...prev.layers],
        })
      );
      return;
    }

    const effSelectionMode: ToolOptions['selectionMode'] = e.shiftKey
      ? 'add'
      : e.altKey
        ? 'subtract'
        : options.selectionMode;

    if (mode === 'marquee-rect') {
      const w = Math.abs(inter.lastDocX - inter.startDocX);
      const h = Math.abs(inter.lastDocY - inter.startDocY);
      if (w < 2 && h < 2) {
        if (doc.selectionMask) {
          onCommitDocumentChange('Deselect', (prev) => ({ ...prev, selectionMask: null }));
        }
        return;
      }
      const rectMask = SelectionEngine.createRectMask(
        doc.width,
        doc.height,
        inter.startDocX,
        inter.startDocY,
        inter.lastDocX,
        inter.lastDocY
      );
      const combined = SelectionEngine.combineMasks(
        doc.selectionMask,
        rectMask,
        effSelectionMode,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Rectangular Marquee', (prev) => ({
        ...prev,
        selectionMask: combined,
      }));
      return;
    }

    if (mode === 'marquee-ellipse') {
      const w = Math.abs(inter.lastDocX - inter.startDocX);
      const h = Math.abs(inter.lastDocY - inter.startDocY);
      if (w < 2 && h < 2) {
        if (doc.selectionMask) {
          onCommitDocumentChange('Deselect', (prev) => ({ ...prev, selectionMask: null }));
        }
        return;
      }
      const ellipseMask = SelectionEngine.createEllipseMask(
        doc.width,
        doc.height,
        inter.startDocX,
        inter.startDocY,
        inter.lastDocX,
        inter.lastDocY
      );
      const combined = SelectionEngine.combineMasks(
        doc.selectionMask,
        ellipseMask,
        effSelectionMode,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Elliptical Marquee', (prev) => ({
        ...prev,
        selectionMask: combined,
      }));
      return;
    }

    if (mode === 'lasso') {
      if (inter.lassoPoints.length < 3) {
        if (doc.selectionMask) {
          onCommitDocumentChange('Deselect', (prev) => ({ ...prev, selectionMask: null }));
        }
        return;
      }
      const lassoMask = SelectionEngine.createLassoMask(
        doc.width,
        doc.height,
        inter.lassoPoints
      );
      const combined = SelectionEngine.combineMasks(
        doc.selectionMask,
        lassoMask,
        effSelectionMode,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Lasso Selection', (prev) => ({
        ...prev,
        selectionMask: combined,
      }));
      return;
    }

    if (mode === 'gradient' && activeLayer) {
      DrawingTools.applyGradient(
        activeLayer,
        inter.startDocX,
        inter.startDocY,
        inter.lastDocX,
        inter.lastDocY,
        options.gradientType,
        foregroundColor,
        backgroundColor,
        options.gradientOpacity,
        doc.selectionMask,
        doc.width,
        doc.height
      );
      activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
        activeLayer,
        doc.width,
        doc.height
      );
      onCommitDocumentChange('Gradient Fill', (prev) => ({
        ...prev,
        layers: [...prev.layers],
      }));
      return;
    }

    if (mode === 'shape') {
      const isLine = options.shapeType === 'line';
      const dx = inter.lastDocX - inter.startDocX;
      const dy = inter.lastDocY - inter.startDocY;
      if (isLine && Math.hypot(dx, dy) < 2) return;
      const minSize = isLine ? 0 : 16;

      const shapeLayer = LayerManager.createShapeLayer(
        `${options.shapeType.toUpperCase()} Shape`,
        Math.min(inter.startDocX, inter.lastDocX),
        Math.min(inter.startDocY, inter.lastDocY),
        Math.max(minSize, Math.abs(dx)),
        Math.max(minSize, Math.abs(dy)),
        {
          shapeType: options.shapeType,
          fill: options.shapeFill || foregroundColor,
          fillEnabled: options.shapeFillEnabled,
          stroke: options.shapeStroke,
          strokeWidth: options.shapeStrokeWidth,
          cornerRadius: options.shapeCornerRadius,
          lineRising: isLine && dx * dy < 0,
        },
        doc.width,
        doc.height
      );

      onCommitDocumentChange('Add Shape Layer', (prev) => ({
        ...prev,
        layers: [...prev.layers, shapeLayer],
        activeLayerId: shapeLayer.id,
      }));
    }
  };

  // Keep following a drag that leaves the canvas, and finish it wherever the button is released
  const dragHandlersRef = useRef({ handleMouseMove, handleMouseUp });
  dragHandlersRef.current = { handleMouseMove, handleMouseUp };
  useEffect(() => {
    const isOutsideDrag = (e: MouseEvent) =>
      interactionRef.current.active && !containerRef.current?.contains(e.target as Node);
    const onMove = (e: MouseEvent) => {
      if (isOutsideDrag(e)) dragHandlersRef.current.handleMouseMove(e);
    };
    const onUp = (e: MouseEvent) => {
      if (isOutsideDrag(e)) dragHandlersRef.current.handleMouseUp(e);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const commitInlineText = () => {
    if (!inlineTextEdit) return;
    const { layerId, text } = inlineTextEdit;
    setInlineTextEdit(null);
    if (doc.layers.find((l) => l.id === layerId)?.textData?.text === text) return;

    onCommitDocumentChange('Edit Text Layer', (prev) => ({
      ...prev,
      layers: prev.layers.map((l) => {
        if (l.id !== layerId || !l.textData) return l;
        const nextTd = { ...l.textData, text: text || 'Text' };
        const bounds = LayerManager.measureTextBounds(nextTd);
        const updated: Layer = {
          ...l,
          name: (text || 'Text').slice(0, 22),
          width: bounds.width,
          height: bounds.height,
          textData: nextTd,
        };
        updated.thumbnailUrl = LayerManager.generateThumbnail(
          updated,
          prev.width,
          prev.height
        );
        return updated;
      }),
    }));
  };

  const getCursorStyle = () => {
    if (isSpacePressed || activeTool === 'hand') return 'cursor-grab active:cursor-grabbing';
    if (activeTool === 'move' || activeTool === 'transform') return 'cursor-move';
    if (activeTool === 'text') return 'cursor-text';
    if (activeTool === 'zoom') return 'cursor-zoom-in';
    return 'cursor-crosshair';
  };

  return (
    <main
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={() => {
        mouseDocPosRef.current = null;
        drawRulers();
        onCursorMove(null);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        const dropCoords = screenToDocCoords(e.clientX, e.clientY);

        // 1. Check if dropping a layer dragged from another Document Tab or Split View Canvas
        const layerPayload = e.dataTransfer.getData('application/x-pixelforge-layer');
        if (layerPayload && onDropCrossTabLayer) {
          try {
            const parsed = JSON.parse(layerPayload) as {
              docId: string;
              layerId: string;
            };
            if (parsed.docId && parsed.layerId && parsed.docId !== doc.id) {
              onDropCrossTabLayer(
                parsed.docId,
                parsed.layerId,
                doc.id,
                Math.round(dropCoords.x),
                Math.round(dropCoords.y)
              );
              return;
            }
          } catch {
            // ignore invalid JSON
          }
        }

        // 2. Otherwise check if dropping image files from desktop -> add as new layer(s) on this canvas!
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          onDropFilesAsLayers(
            e.dataTransfer.files,
            Math.round(dropCoords.x),
            Math.round(dropCoords.y)
          );
        }
      }}
      className={`flex-1 relative overflow-hidden bg-[#808080] select-none ${getCursorStyle()} ${
        !isActiveDoc ? 'ring-1 ring-inset ring-[#404040] opacity-95' : 'ring-2 ring-inset ring-[#0A246A]'
      }`}
    >
      {/* Rulers */}
      {showRulers && (
        <>
          <div className="absolute top-0 left-0 w-[20px] h-[20px] ps-bevel-out z-20 flex items-center justify-center text-[8px] font-mono-num">
            px
          </div>
          <canvas
            ref={topRulerRef}
            style={{ width: availW }}
            className="absolute top-0 left-[20px] h-[20px] border-b border-[#404040] z-10 pointer-events-none"
          />
          <canvas
            ref={leftRulerRef}
            style={{ height: availH }}
            className="absolute top-[20px] left-0 w-[20px] border-r border-[#404040] z-10 pointer-events-none"
          />
        </>
      )}

      {/* Draggable Cross-Tab Handle Pill (Top-Right of Canvas Viewport) */}
      {activeLayer && (
        <div
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.setData(
              'application/x-pixelforge-layer',
              JSON.stringify({ docId: doc.id, layerId: activeLayer.id })
            );
            e.dataTransfer.effectAllowed = 'copy';
          }}
          title="Drag this badge onto another Document Tab or Split-View Canvas to copy the active layer there"
          className="absolute top-[24px] right-2 z-30 ps-btn px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1.5 cursor-grab active:cursor-grabbing shadow-sm opacity-90 hover:opacity-100"
        >
          <span className="w-2 h-2 bg-[#0A246A] inline-block" />
          <span>Drag "{activeLayer.name}" to another Tab</span>
        </div>
      )}

      {/* Explicitly Positioned & Scaled Canvas Stage */}
      <div
        className="absolute shadow-[0_4px_16px_rgba(0,0,0,0.45)] border border-[#222222] ps-checkerboard pointer-events-none"
        style={{
          left: stageLeft,
          top: stageTop,
          width: scaledW,
          height: scaledH,
        }}
      >
        <canvas
          ref={displayCanvasRef}
          className="w-full h-full block"
          style={{
            imageRendering: doc.zoom >= 2 ? 'pixelated' : 'auto',
          }}
        />

        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {inlineTextEdit && (
          <textarea
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            value={inlineTextEdit.text}
            onChange={(e) =>
              setInlineTextEdit({ ...inlineTextEdit, text: e.target.value })
            }
            onBlur={commitInlineText}
            onKeyDown={(e) => {
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
                commitInlineText();
              }
            }}
            style={{
              left: inlineTextEdit.x * doc.zoom,
              top: inlineTextEdit.y * doc.zoom,
              fontSize: Math.max(12, (activeLayer?.textData?.fontSize || options.fontSize) * doc.zoom),
              fontFamily: activeLayer?.textData?.fontFamily || options.fontFamily,
              color: activeLayer?.textData?.color || foregroundColor,
            }}
            className="absolute min-w-[160px] min-h-[44px] p-1 bg-white/95 border-2 border-[#0A246A] text-[#111111] outline-none pointer-events-auto z-30 shadow-md"
          />
        )}
      </div>

      {/* Drag & Drop Overlay */}
      {isDraggingOver && (
        <div className="absolute inset-4 border-2 border-dashed border-white bg-[#0A246A]/70 text-white flex flex-col items-center justify-center z-40 pointer-events-none">
          <p className="text-base font-bold">
            Drop Image or Layer onto "{doc.name}" as a New Editable Layer
          </p>
          <p className="text-xs opacity-85 mt-1">
            Supports dragging layers from other tabs or dropping PNG, JPG, JPEG, WebP, and BMP files
          </p>
        </div>
      )}
    </main>
  );
};
