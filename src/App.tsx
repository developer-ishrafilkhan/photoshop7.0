import React, { useState, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  AdjustmentValues,
  ClipboardData,
  CropRect,
  EditorDocument,
  FilterType,
  Layer,
  SavedProjectRecord,
  ShapeType,
  ToolId,
  ToolOptions,
} from './types/editor';
import { LayerManager } from './engine/LayerManager';
import { HistoryManager } from './engine/HistoryManager';
import { SelectionEngine } from './engine/SelectionEngine';
import { ImageProcessor } from './engine/ImageProcessor';
import { ExportImageOptions, ExportManager } from './engine/ExportManager';
import { CanvasEngine } from './engine/CanvasEngine';
import { DrawingTools } from './tools/DrawingTools';
import { MenuBar } from './components/MenuBar/MenuBar';
import { OptionsBar } from './components/OptionsBar/OptionsBar';
import { DocumentTabs } from './components/DocumentTabs/DocumentTabs';
import { Toolbar } from './components/Toolbar/Toolbar';
import { WorkspaceCanvas } from './components/Canvas/WorkspaceCanvas';
import { ColorPanel } from './components/ColorPanel/ColorPanel';
import { LayersPanel } from './components/LayersPanel/LayersPanel';
import { HistoryPanel } from './components/HistoryPanel/HistoryPanel';
import { AdjustmentsDialog } from './components/Dialogs/AdjustmentsDialog';
import { FilterDialog } from './components/Dialogs/FilterDialog';
import {
  CustomRotateDialog,
  ExportImageDialog,
  HelpShortcutsDialog,
  NewDocumentDialog,
  RecentProjectsDialog,
  ResizeImageDialog,
} from './components/Dialogs/ExportAndDocDialogs';

function createInitialBlankDocument(
  name = 'Untitled-1',
  width = 800,
  height = 600,
  bgColor = '#FFFFFF'
): EditorDocument {
  const bgLayer = LayerManager.createBackgroundLayer(width, height, bgColor);
  const initialHistory = HistoryManager.createEntry(
    'New Document',
    width,
    height,
    [bgLayer],
    bgLayer.id,
    null
  );
  return {
    id: 'doc_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now(),
    name,
    width,
    height,
    layers: [bgLayer],
    activeLayerId: bgLayer.id,
    selectionMask: null,
    history: [initialHistory],
    historyIndex: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
    isDirty: false,
    updatedAt: Date.now(),
  };
}

const DEFAULT_TOOL_OPTIONS: ToolOptions = {
  selectionMode: 'new',
  wandTolerance: 32,
  wandContiguous: true,
  cropAspectRatio: 'free',
  cropCustomWidth: 800,
  cropCustomHeight: 600,
  brushSize: 24,
  brushHardness: 80,
  brushOpacity: 100,
  eraserSize: 24,
  eraserHardness: 85,
  eraserOpacity: 100,
  pencilSize: 4,
  pencilOpacity: 100,
  bucketTolerance: 32,
  bucketContiguous: true,
  gradientType: 'linear',
  gradientOpacity: 100,
  cloneSource: null,
  cloneAligned: true,
  retouchStrength: 50,
  fontFamily: 'Plus Jakarta Sans',
  fontSize: 36,
  fontWeight: 'bold',
  fontStyle: 'normal',
  textAlign: 'left',
  shapeType: 'rect',
  shapeFill: '#3A6EA5',
  shapeFillEnabled: true,
  shapeStroke: '#111111',
  shapeStrokeWidth: 2,
  shapeCornerRadius: 12,
};

export default function App() {
  const [documents, setDocuments] = useState<EditorDocument[]>(() => [
    createInitialBlankDocument('Untitled-1', 800, 600, '#FFFFFF'),
  ]);
  const [activeDocId, setActiveDocId] = useState<string>(() => documents[0].id);

  const [activeTool, setActiveTool] = useState<ToolId>('brush');
  const [toolOptions, setToolOptions] = useState<ToolOptions>(DEFAULT_TOOL_OPTIONS);
  const [foregroundColor, setForegroundColor] = useState('#000000');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');

  const [clipboard, setClipboard] = useState<ClipboardData | null>(null);
  const [lastDeselectedMask, setLastDeselectedMask] = useState<Uint8Array | null>(null);
  const [lastFilter, setLastFilter] = useState<{
    type: FilterType;
    intensity: number;
  } | null>(null);

  const [cropRect, setCropRect] = useState<CropRect | null>(null);
  const [showRulers, setShowRulers] = useState(true);
  const [isSplitView, setIsSplitView] = useState(false);
  const [showPanels, setShowPanels] = useState(true);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [statusMessage, setStatusMessage] = useState('Ready');
  const [autosaveStatus, setAutosaveStatus] = useState('Autosave Ready');

  // Preview override for live Adjustments / Filters
  const [previewOverride, setPreviewOverride] = useState<{
    layerId: string;
    canvas: HTMLCanvasElement;
  } | null>(null);

  // Dialog states
  const [showNewDocDialog, setShowNewDocDialog] = useState(false);
  const [showResizeDialog, setShowResizeDialog] = useState(false);
  const [showRotateDialog, setShowRotateDialog] = useState(false);
  const [showAdjustmentsDialog, setShowAdjustmentsDialog] = useState(false);
  const [activeFilterDialog, setActiveFilterDialog] = useState<FilterType | null>(null);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showRecentProjectsDialog, setShowRecentProjectsDialog] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SavedProjectRecord[]>([]);
  const [showHelpDialog, setShowHelpDialog] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const placeLayerInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const activeDoc =
    documents.find((d) => d.id === activeDocId) || documents[0];
  const activeLayer = activeDoc.layers.find(
    (l) => l.id === activeDoc.activeLayerId
  );

  const activeDocRef = useRef(activeDoc);
  activeDocRef.current = activeDoc;
  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  // Update a specific document by ID without pushing history
  const updateDocumentByIdLive = useCallback(
    (docId: string, updater: (prev: EditorDocument) => EditorDocument) => {
      setDocuments((prevDocs) =>
        prevDocs.map((d) => (d.id === docId ? updater(d) : d))
      );
    },
    []
  );

  const updateActiveDocumentLive = useCallback(
    (updater: (prev: EditorDocument) => EditorDocument) => {
      updateDocumentByIdLive(activeDocRef.current.id, updater);
    },
    [updateDocumentByIdLive]
  );

  // Commit change to a specific document by ID and push a named History entry
  const commitDocumentByIdChange = useCallback(
    (docId: string, label: string, updater: (prev: EditorDocument) => EditorDocument) => {
      setDocuments((prevDocs) =>
        prevDocs.map((d) => {
          if (d.id !== docId) return d;
          const updated = updater(d);
          const { history, historyIndex } = HistoryManager.pushHistory(
            d,
            label,
            updated.width,
            updated.height,
            updated.layers,
            updated.activeLayerId,
            updated.selectionMask
          );
          return {
            ...updated,
            history,
            historyIndex,
            isDirty: true,
            updatedAt: Date.now(),
          };
        })
      );
      setStatusMessage(label);
    },
    []
  );

  const commitDocumentChange = useCallback(
    (label: string, updater: (prev: EditorDocument) => EditorDocument) => {
      commitDocumentByIdChange(activeDocRef.current.id, label, updater);
    },
    [commitDocumentByIdChange]
  );

  const saveDocument = useCallback(async (doc: EditorDocument) => {
    await ExportManager.saveProjectToIndexedDB(doc);
    // Edits made while saving keep the document marked as unsaved
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === doc.id && d.updatedAt === doc.updatedAt ? { ...d, isDirty: false } : d
      )
    );
  }, []);

  const handleSaveProject = useCallback(async () => {
    try {
      await saveDocument(activeDocRef.current);
      setAutosaveStatus('Saved to IndexedDB');
      setStatusMessage('Project saved locally to IndexedDB');
    } catch {
      setAutosaveStatus('Save failed');
      setStatusMessage('Could not save: browser storage is full or blocked');
    }
  }, [saveDocument]);

  // Background autosave of every edited document, 2.5s after the last committed change
  const unsavedKey = documents
    .filter((d) => d.isDirty)
    .map((d) => `${d.id}:${d.updatedAt}`)
    .join('|');
  useEffect(() => {
    if (!unsavedKey) return;
    const timer = setTimeout(async () => {
      try {
        for (const doc of documentsRef.current.filter((d) => d.isDirty)) {
          await saveDocument(doc);
        }
        const timeStr = new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setAutosaveStatus(`Autosaved ${timeStr}`);
      } catch {
        setAutosaveStatus('Autosave failed');
      }
    }, 2500);
    return () => clearTimeout(timer);
  }, [unsavedKey, saveDocument]);

  // Undo / Redo / History Jump. Restoring is async, so steps run one after another.
  const historyQueueRef = useRef<Promise<void>>(Promise.resolve());
  const goToHistory = useCallback(
    (getIndex: (doc: EditorDocument) => number, describe: (doc: EditorDocument, index: number) => string) => {
      const docId = activeDocRef.current.id;
      historyQueueRef.current = historyQueueRef.current
        .then(async () => {
          const cur = documentsRef.current.find((d) => d.id === docId);
          if (!cur) return;
          const index = getIndex(cur);
          const restored = await HistoryManager.restoreEntry(cur, index);
          if (!restored) return;
          flushSync(() => {
            setDocuments((prev) =>
              prev.map((d) =>
                d.id === docId ? { ...restored, zoom: d.zoom, panX: d.panX, panY: d.panY } : d
              )
            );
            setStatusMessage(describe(cur, index));
          });
        })
        .catch(() => setStatusMessage('Could not restore history step'));
    },
    []
  );

  const handleUndo = useCallback(() => {
    goToHistory(
      (d) => d.historyIndex - 1,
      (d) => `Undo: ${d.history[d.historyIndex].label}`
    );
  }, [goToHistory]);

  const handleRedo = useCallback(() => {
    goToHistory(
      (d) => d.historyIndex + 1,
      (d, i) => `Redo: ${d.history[i].label}`
    );
  }, [goToHistory]);

  const handleJumpToHistory = useCallback(
    (index: number) => {
      goToHistory(
        () => index,
        (d, i) => `History: ${d.history[i].label}`
      );
    },
    [goToHistory]
  );

  // Opacity changes live while dragging; record one history step when the drag ends
  const handleCommitOpacity = useCallback(
    (id: string) => {
      const cur = activeDocRef.current;
      const before = cur.history[cur.historyIndex]?.layers.find((l) => l.id === id);
      const now = cur.layers.find((l) => l.id === id);
      if (!before || !now || before.opacity === now.opacity) return;
      commitDocumentChange('Layer Opacity', (prev) => prev);
    },
    [commitDocumentChange]
  );

  // A crop box belongs to the document it was drawn on
  useEffect(() => setCropRect(null), [activeDocId]);

  // Dropping a file outside the canvas must not make the browser leave the editor
  useEffect(() => {
    const keepPage = (e: DragEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
    };
    window.addEventListener('dragover', keepPage, true);
    window.addEventListener('drop', keepPage, true);
    return () => {
      window.removeEventListener('dragover', keepPage, true);
      window.removeEventListener('drop', keepPage, true);
    };
  }, []);

  // Selection Operations
  const handleSelectAll = useCallback(() => {
    const full = SelectionEngine.createFullMask(activeDoc.width, activeDoc.height);
    commitDocumentChange('Select All', (prev) => ({
      ...prev,
      selectionMask: full,
    }));
  }, [activeDoc.width, activeDoc.height, commitDocumentChange]);

  const handleDeselect = useCallback(() => {
    if (!activeDoc.selectionMask) return;
    setLastDeselectedMask(new Uint8Array(activeDoc.selectionMask));
    commitDocumentChange('Deselect', (prev) => ({
      ...prev,
      selectionMask: null,
    }));
  }, [activeDoc.selectionMask, commitDocumentChange]);

  const handleReselect = useCallback(() => {
    if (!lastDeselectedMask || lastDeselectedMask.length !== activeDoc.width * activeDoc.height) {
      return;
    }
    commitDocumentChange('Reselect', (prev) => ({
      ...prev,
      selectionMask: new Uint8Array(lastDeselectedMask),
    }));
  }, [lastDeselectedMask, activeDoc.width, activeDoc.height, commitDocumentChange]);

  const handleInvertSelection = useCallback(() => {
    const inverted = SelectionEngine.invertMask(
      activeDoc.selectionMask,
      activeDoc.width,
      activeDoc.height
    );
    commitDocumentChange('Invert Selection', (prev) => ({
      ...prev,
      selectionMask: inverted,
    }));
  }, [activeDoc.selectionMask, activeDoc.width, activeDoc.height, commitDocumentChange]);

  // Copy, Copy Merged, Cut, Paste, Paste in Place, Delete Selection
  const handleCopyInternal = useCallback(
    (merged: boolean) => {
      if (!activeLayer && !merged) return;

      if (!merged && activeLayer?.type === 'text' && activeLayer.textData && !activeDoc.selectionMask) {
        setClipboard({
          width: activeLayer.width,
          height: activeLayer.height,
          x: activeLayer.x,
          y: activeLayer.y,
          type: 'text',
          textData: { ...activeLayer.textData },
          name: `${activeLayer.name} copy`,
        });
        setStatusMessage('Copied Text Layer to Clipboard');
        return;
      }

      if (!merged && activeLayer?.type === 'shape' && activeLayer.shapeData && !activeDoc.selectionMask) {
        setClipboard({
          width: activeLayer.width,
          height: activeLayer.height,
          x: activeLayer.x,
          y: activeLayer.y,
          type: 'shape',
          shapeData: { ...activeLayer.shapeData },
          name: `${activeLayer.name} copy`,
        });
        setStatusMessage('Copied Shape Layer to Clipboard');
        return;
      }

      const mask = activeDoc.selectionMask;
      const bounds = mask
        ? SelectionEngine.getSelectionBounds(mask, activeDoc.width, activeDoc.height)
        : merged || !activeLayer
          ? { x: 0, y: 0, width: activeDoc.width, height: activeDoc.height }
          : (() => {
              const x = Math.max(0, Math.floor(activeLayer.x));
              const y = Math.max(0, Math.floor(activeLayer.y));
              return {
                x,
                y,
                width: Math.min(activeDoc.width, Math.ceil(activeLayer.x + activeLayer.width)) - x,
                height: Math.min(activeDoc.height, Math.ceil(activeLayer.y + activeLayer.height)) - y,
              };
            })();

      if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;

      const copyCanvas = document.createElement('canvas');
      copyCanvas.width = bounds.width;
      copyCanvas.height = bounds.height;
      const copyCtx = copyCanvas.getContext('2d')!;

      const docTemp = merged
        ? CanvasEngine.getCompositedCanvas(activeDoc)
        : (() => {
            const c = document.createElement('canvas');
            c.width = activeDoc.width;
            c.height = activeDoc.height;
            if (activeLayer) {
              LayerManager.renderLayerToContext(c.getContext('2d')!, {
                ...activeLayer,
                visible: true,
                opacity: 100,
              });
            }
            return c;
          })();

      const dtCtx = docTemp.getContext('2d')!;
      if (mask) {
        const imgData = dtCtx.getImageData(0, 0, activeDoc.width, activeDoc.height);
        const d = imgData.data;
        for (let i = 0; i < mask.length; i++) {
          if (mask[i] === 0) {
            d[i * 4 + 3] = 0;
          }
        }
        dtCtx.putImageData(imgData, 0, 0);
      }

      copyCtx.drawImage(
        docTemp,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        0,
        0,
        bounds.width,
        bounds.height
      );

      setClipboard({
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
        type: 'raster',
        dataUrl: copyCanvas.toDataURL('image/png'),
        name: merged ? 'Merged Copy' : 'Pasted Selection',
      });
      setStatusMessage(merged ? 'Copied Merged Layers to Clipboard' : 'Copied selection to clipboard');
    },
    [activeLayer, activeDoc]
  );

  const handleCopy = useCallback(() => handleCopyInternal(false), [handleCopyInternal]);
  const handleCopyMerged = useCallback(() => handleCopyInternal(true), [handleCopyInternal]);

  const handleDeleteSelection = useCallback(() => {
    if (!activeLayer || activeLayer.locked) return;

    if ((activeLayer.type === 'text' || activeLayer.type === 'shape') && !activeDoc.selectionMask) {
      if (activeDoc.layers.length <= 1) return;
      commitDocumentChange('Delete Layer', (prev) => {
        const remaining = prev.layers.filter((l) => l.id !== activeLayer.id);
        return {
          ...prev,
          layers: remaining,
          activeLayerId: remaining[remaining.length - 1].id,
        };
      });
      return;
    }

    LayerManager.ensureCanvasMatchesBounds(activeLayer);
    if (!activeLayer.canvas) return;
    const ctx = activeLayer.canvas.getContext('2d')!;
    const w = activeLayer.canvas.width;
    const h = activeLayer.canvas.height;
    const mask = activeDoc.selectionMask;

    if (!mask) {
      if (activeLayer.type === 'background') {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    } else {
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const [bgR, bgG, bgB] = DrawingTools.hexToRgba(backgroundColor);

      for (let y = 0; y < h; y++) {
        const docY = Math.floor(y + activeLayer.y);
        for (let x = 0; x < w; x++) {
          const docX = Math.floor(x + activeLayer.x);
          if (
            docX >= 0 &&
            docX < activeDoc.width &&
            docY >= 0 &&
            docY < activeDoc.height &&
            mask[docY * activeDoc.width + docX] > 0
          ) {
            const p = (y * w + x) * 4;
            if (activeLayer.type === 'background') {
              data[p] = bgR;
              data[p + 1] = bgG;
              data[p + 2] = bgB;
              data[p + 3] = 255;
            } else {
              data[p + 3] = 0;
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    }

    activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
      activeLayer,
      activeDoc.width,
      activeDoc.height
    );
    commitDocumentChange('Clear Selection', (prev) => ({
      ...prev,
      layers: [...prev.layers],
    }));
  }, [activeLayer, activeDoc, backgroundColor, commitDocumentChange]);

  const handleCut = useCallback(() => {
    handleCopy();
    handleDeleteSelection();
    setStatusMessage('Cut selection to clipboard');
  }, [handleCopy, handleDeleteSelection]);

  const handlePasteInternal = useCallback(
    (inPlace: boolean) => {
      if (!clipboard) return;
      const offset = inPlace ? 0 : 14;

      if (clipboard.type === 'text' && clipboard.textData) {
        const newLayer = LayerManager.createTextLayer(
          clipboard.name,
          clipboard.x + offset,
          clipboard.y + offset,
          clipboard.textData,
          activeDoc.width,
          activeDoc.height
        );
        commitDocumentChange(inPlace ? 'Paste Text in Place' : 'Paste Text Layer', (prev) => ({
          ...prev,
          layers: [...prev.layers, newLayer],
          activeLayerId: newLayer.id,
          selectionMask: null,
        }));
        setActiveTool('move');
        return;
      }

      if (clipboard.type === 'shape' && clipboard.shapeData) {
        const newLayer = LayerManager.createShapeLayer(
          clipboard.name,
          clipboard.x + offset,
          clipboard.y + offset,
          clipboard.width,
          clipboard.height,
          clipboard.shapeData,
          activeDoc.width,
          activeDoc.height
        );
        commitDocumentChange(inPlace ? 'Paste Shape in Place' : 'Paste Shape Layer', (prev) => ({
          ...prev,
          layers: [...prev.layers, newLayer],
          activeLayerId: newLayer.id,
          selectionMask: null,
        }));
        setActiveTool('move');
        return;
      }

      if (clipboard.dataUrl) {
        const img = new Image();
        img.onload = () => {
          const bw = Math.max(1, clipboard.width);
          const bh = Math.max(1, clipboard.height);
          const canvas = document.createElement('canvas');
          canvas.width = bw;
          canvas.height = bh;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0, bw, bh);

          const pasteX = inPlace
            ? clipboard.x
            : Math.min(activeDoc.width - 10, Math.max(0, clipboard.x + offset));
          const pasteY = inPlace
            ? clipboard.y
            : Math.min(activeDoc.height - 10, Math.max(0, clipboard.y + offset));

          const newLayer: Layer = {
            id: LayerManager.createId(),
            name: `Layer ${activeDoc.layers.length + 1}`,
            type: 'raster',
            visible: true,
            locked: false,
            opacity: 100,
            x: pasteX,
            y: pasteY,
            width: bw,
            height: bh,
            rotation: 0,
            canvas,
          };
          newLayer.thumbnailUrl = LayerManager.generateThumbnail(
            newLayer,
            activeDoc.width,
            activeDoc.height
          );

          commitDocumentChange(inPlace ? 'Paste in Place' : 'Paste Layer', (prev) => ({
            ...prev,
            layers: [...prev.layers, newLayer],
            activeLayerId: newLayer.id,
            selectionMask: null,
          }));
          setActiveTool('move');
        };
        img.src = clipboard.dataUrl;
      }
    },
    [clipboard, activeDoc.width, activeDoc.height, activeDoc.layers.length, commitDocumentChange]
  );

  const handlePaste = useCallback(() => handlePasteInternal(false), [handlePasteInternal]);
  const handlePasteInPlace = useCallback(() => handlePasteInternal(true), [handlePasteInternal]);

  const handleFillSelection = useCallback(
    (useForeground: boolean) => {
      if (!activeLayer || activeLayer.locked) return;
      const color = useForeground ? foregroundColor : backgroundColor;

      if (activeLayer.type === 'shape' && activeLayer.shapeData) {
        commitDocumentChange('Fill Shape Color', (prev) => ({
          ...prev,
          layers: prev.layers.map((l) =>
            l.id === activeLayer.id && l.shapeData
              ? { ...l, shapeData: { ...l.shapeData, fill: color, fillEnabled: true } }
              : l
          ),
        }));
        return;
      }

      LayerManager.ensureCanvasMatchesBounds(activeLayer);
      if (!activeLayer.canvas) return;
      const ctx = activeLayer.canvas.getContext('2d')!;
      const w = activeLayer.canvas.width;
      const h = activeLayer.canvas.height;
      const mask = activeDoc.selectionMask;

      if (!mask) {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
      } else {
        const [r, g, b] = DrawingTools.hexToRgba(color);
        const imgData = ctx.getImageData(0, 0, w, h);
        const d = imgData.data;
        for (let y = 0; y < h; y++) {
          const docY = Math.floor(y + activeLayer.y);
          for (let x = 0; x < w; x++) {
            const docX = Math.floor(x + activeLayer.x);
            if (
              docX >= 0 &&
              docX < activeDoc.width &&
              docY >= 0 &&
              docY < activeDoc.height &&
              mask[docY * activeDoc.width + docX] > 0
            ) {
              const idx = (y * w + x) * 4;
              d[idx] = r;
              d[idx + 1] = g;
              d[idx + 2] = b;
              d[idx + 3] = 255;
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
        activeLayer,
        activeDoc.width,
        activeDoc.height
      );
      commitDocumentChange('Fill with Color', (prev) => ({
        ...prev,
        layers: [...prev.layers],
      }));
    },
    [activeLayer, foregroundColor, backgroundColor, activeDoc, commitDocumentChange]
  );

  // Layer Panel & Photoshop 7.0 Layer Actions
  const handleNewLayer = useCallback(() => {
    const newLayer = LayerManager.createRasterLayer(
      `Layer ${activeDoc.layers.length + 1}`,
      activeDoc.width,
      activeDoc.height
    );
    commitDocumentChange('New Layer', (prev) => ({
      ...prev,
      layers: [...prev.layers, newLayer],
      activeLayerId: newLayer.id,
    }));
  }, [activeDoc.layers.length, activeDoc.width, activeDoc.height, commitDocumentChange]);

  const handleDuplicateLayer = useCallback(() => {
    if (!activeLayer) return;

    if (activeDoc.selectionMask) {
      const selLayer = LayerManager.duplicateSelectionToNewLayer(
        activeLayer,
        activeDoc.selectionMask,
        activeDoc.width,
        activeDoc.height,
        14,
        14
      );
      if (selLayer) {
        commitDocumentChange('Layer via Copy (Ctrl+J)', (prev) => {
          const idx = prev.layers.findIndex((l) => l.id === activeLayer.id);
          const next = [...prev.layers];
          next.splice(idx + 1, 0, selLayer);
          return {
            ...prev,
            layers: next,
            activeLayerId: selLayer.id,
            selectionMask: null,
          };
        });
        setActiveTool('move');
        return;
      }
    }

    const dup = LayerManager.duplicateLayer(
      activeLayer,
      activeDoc.width,
      activeDoc.height,
      14,
      14
    );
    commitDocumentChange('Duplicate Layer', (prev) => {
      const idx = prev.layers.findIndex((l) => l.id === activeLayer.id);
      const next = [...prev.layers];
      next.splice(idx + 1, 0, dup);
      return {
        ...prev,
        layers: next,
        activeLayerId: dup.id,
      };
    });
    setActiveTool('move');
  }, [activeLayer, activeDoc.selectionMask, activeDoc.width, activeDoc.height, commitDocumentChange]);

  const handleLayerViaCut = useCallback(() => {
    if (!activeLayer || activeLayer.locked || !activeDoc.selectionMask) return;
    const selLayer = LayerManager.duplicateSelectionToNewLayer(
      activeLayer,
      activeDoc.selectionMask,
      activeDoc.width,
      activeDoc.height,
      0,
      0
    );
    if (!selLayer) return;

    // Clear selected pixels from activeLayer
    LayerManager.ensureCanvasMatchesBounds(activeLayer);
    if (activeLayer.canvas) {
      const ctx = activeLayer.canvas.getContext('2d')!;
      const w = activeLayer.canvas.width;
      const h = activeLayer.canvas.height;
      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const [bgR, bgG, bgB] = DrawingTools.hexToRgba(backgroundColor);
      const mask = activeDoc.selectionMask;

      for (let y = 0; y < h; y++) {
        const docY = Math.floor(y + activeLayer.y);
        for (let x = 0; x < w; x++) {
          const docX = Math.floor(x + activeLayer.x);
          if (
            docX >= 0 &&
            docX < activeDoc.width &&
            docY >= 0 &&
            docY < activeDoc.height &&
            mask[docY * activeDoc.width + docX] > 0
          ) {
            const p = (y * w + x) * 4;
            if (activeLayer.type === 'background') {
              data[p] = bgR;
              data[p + 1] = bgG;
              data[p + 2] = bgB;
              data[p + 3] = 255;
            } else {
              data[p + 3] = 0;
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
      activeLayer.thumbnailUrl = LayerManager.generateThumbnail(
        activeLayer,
        activeDoc.width,
        activeDoc.height
      );
    }

    commitDocumentChange('Layer via Cut (Ctrl+Shift+J)', (prev) => {
      const idx = prev.layers.findIndex((l) => l.id === activeLayer.id);
      const next = [...prev.layers];
      next.splice(idx + 1, 0, selLayer);
      return {
        ...prev,
        layers: next,
        activeLayerId: selLayer.id,
        selectionMask: null,
      };
    });
    setActiveTool('move');
  }, [activeLayer, activeDoc, backgroundColor, commitDocumentChange]);

  const handleMoveLayerOrder = useCallback(
    (mode: 'forward' | 'backward' | 'front' | 'back') => {
      const idx = activeDoc.layers.findIndex((l) => l.id === activeDoc.activeLayerId);
      if (idx < 0 || activeDoc.layers.length <= 1) return;

      let targetIdx = idx;
      if (mode === 'forward') targetIdx = Math.min(activeDoc.layers.length - 1, idx + 1);
      else if (mode === 'backward') targetIdx = Math.max(0, idx - 1);
      else if (mode === 'front') targetIdx = activeDoc.layers.length - 1;
      else if (mode === 'back') targetIdx = 0;

      if (targetIdx === idx) return;

      commitDocumentChange(`Layer Order (${mode})`, (prev) => {
        const next = [...prev.layers];
        const [moved] = next.splice(idx, 1);
        next.splice(targetIdx, 0, moved);
        return { ...prev, layers: next };
      });
    },
    [activeDoc.layers, activeDoc.activeLayerId, commitDocumentChange]
  );

  const handleDeleteLayer = useCallback(() => {
    if (activeDoc.layers.length <= 1) return;
    commitDocumentChange('Delete Layer', (prev) => {
      const next = prev.layers.filter((l) => l.id !== prev.activeLayerId);
      return {
        ...prev,
        layers: next,
        activeLayerId: next[next.length - 1].id,
      };
    });
  }, [activeDoc.layers.length, commitDocumentChange]);

  const handleMergeDown = useCallback(() => {
    const idx = activeDoc.layers.findIndex((l) => l.id === activeDoc.activeLayerId);
    if (idx <= 0) return;
    if (!activeDoc.layers[idx].visible || !activeDoc.layers[idx - 1].visible) {
      setStatusMessage('Merge Down needs both layers visible');
      return;
    }

    commitDocumentChange('Merge Down', (prev) => {
      const topLayer = prev.layers[idx];
      const bottomLayer = prev.layers[idx - 1];

      const mergedCanvas = document.createElement('canvas');
      mergedCanvas.width = prev.width;
      mergedCanvas.height = prev.height;
      const ctx = mergedCanvas.getContext('2d')!;

      LayerManager.renderLayerToContext(ctx, bottomLayer);
      LayerManager.renderLayerToContext(ctx, topLayer);

      const mergedLayer: Layer = {
        id: bottomLayer.id,
        name: bottomLayer.name,
        type: bottomLayer.type === 'background' ? 'background' : 'raster',
        visible: true,
        locked: false,
        opacity: 100,
        x: 0,
        y: 0,
        width: prev.width,
        height: prev.height,
        rotation: 0,
        canvas: mergedCanvas,
      };
      mergedLayer.thumbnailUrl = LayerManager.generateThumbnail(
        mergedLayer,
        prev.width,
        prev.height
      );

      const nextLayers = [...prev.layers];
      nextLayers.splice(idx - 1, 2, mergedLayer);

      return {
        ...prev,
        layers: nextLayers,
        activeLayerId: mergedLayer.id,
      };
    });
  }, [activeDoc.layers, activeDoc.activeLayerId, commitDocumentChange]);

  const handleFlattenImage = useCallback(() => {
    if (activeDoc.layers.length <= 1) return;
    commitDocumentChange('Flatten Image', (prev) => {
      const flatCanvas = CanvasEngine.getCompositedCanvas(prev, null, '#FFFFFF');
      const flatLayer: Layer = {
        id: LayerManager.createId(),
        name: 'Background',
        type: 'background',
        visible: true,
        locked: false,
        opacity: 100,
        x: 0,
        y: 0,
        width: prev.width,
        height: prev.height,
        rotation: 0,
        canvas: flatCanvas,
      };
      flatLayer.thumbnailUrl = LayerManager.generateThumbnail(
        flatLayer,
        prev.width,
        prev.height
      );
      return {
        ...prev,
        layers: [flatLayer],
        activeLayerId: flatLayer.id,
      };
    });
  }, [activeDoc.layers.length, commitDocumentChange]);

  // Cross-Tab Layer Drag & Drop: Copy any layer from sourceDocId into targetDocId!
  const handleDropCrossTabLayer = useCallback(
    (
      sourceDocId: string,
      sourceLayerId: string,
      targetDocId: string,
      dropDocX?: number,
      dropDocY?: number
    ) => {
      const srcDoc = documents.find((d) => d.id === sourceDocId);
      const dstDoc = documents.find((d) => d.id === targetDocId);
      if (!srcDoc || !dstDoc) return;
      const srcLayer = srcDoc.layers.find((l) => l.id === sourceLayerId);
      if (!srcLayer) return;

      const cloned = LayerManager.duplicateLayer(srcLayer, dstDoc.width, dstDoc.height, 0, 0);
      cloned.name = `${srcLayer.name} (${srcDoc.name})`;

      if (typeof dropDocX === 'number' && typeof dropDocY === 'number') {
        cloned.x = Math.round(dropDocX - cloned.width / 2);
        cloned.y = Math.round(dropDocY - cloned.height / 2);
      } else {
        cloned.x = Math.round((dstDoc.width - cloned.width) / 2);
        cloned.y = Math.round((dstDoc.height - cloned.height) / 2);
      }
      cloned.thumbnailUrl = LayerManager.generateThumbnail(cloned, dstDoc.width, dstDoc.height);

      commitDocumentByIdChange(
        targetDocId,
        `Dropped Layer "${srcLayer.name}" from ${srcDoc.name}`,
        (prev) => ({
          ...prev,
          layers: [...prev.layers, cloned],
          activeLayerId: cloned.id,
        })
      );
      setActiveDocId(targetDocId);
      setActiveTool('move');
    },
    [documents, commitDocumentByIdChange]
  );

  // Add / Place Image Files as Editable Layers in a Target Document!
  const importFilesAsLayersInDoc = useCallback(
    (targetDocId: string, files: FileList, dropDocX?: number, dropDocY?: number) => {
      Array.from(files).forEach((file) => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            setDocuments((prevDocs) =>
              prevDocs.map((d) => {
                if (d.id !== targetDocId) return d;

                let w = img.naturalWidth || 400;
                let h = img.naturalHeight || 300;
                // If uploaded image is larger than the document canvas, scale it down proportionally to 85% of canvas so handles are easy to reach
                if (w > d.width || h > d.height) {
                  const scale = Math.min((d.width * 0.85) / w, (d.height * 0.85) / h);
                  w = Math.max(16, Math.round(w * scale));
                  h = Math.max(16, Math.round(h * scale));
                }

                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);

                const x =
                  typeof dropDocX === 'number'
                    ? Math.round(dropDocX - w / 2)
                    : Math.round((d.width - w) / 2);
                const y =
                  typeof dropDocY === 'number'
                    ? Math.round(dropDocY - h / 2)
                    : Math.round((d.height - h) / 2);

                const cleanName = file.name.replace(/\.[^/.]+$/, '');
                const newLayer: Layer = {
                  id: LayerManager.createId(),
                  name: cleanName,
                  type: 'raster',
                  visible: true,
                  locked: false,
                  opacity: 100,
                  x,
                  y,
                  width: w,
                  height: h,
                  rotation: 0,
                  canvas,
                };
                newLayer.thumbnailUrl = LayerManager.generateThumbnail(newLayer, d.width, d.height);

                const nextLayers = [...d.layers, newLayer];
                const { history, historyIndex } = HistoryManager.pushHistory(
                  d,
                  `Add Image Layer "${cleanName}"`,
                  d.width,
                  d.height,
                  nextLayers,
                  newLayer.id,
                  d.selectionMask
                );

                return {
                  ...d,
                  layers: nextLayers,
                  activeLayerId: newLayer.id,
                  history,
                  historyIndex,
                  isDirty: true,
                  updatedAt: Date.now(),
                };
              })
            );
            setActiveDocId(targetDocId);
            setActiveTool('move');
            setStatusMessage(`Added "${file.name}" as a new editable layer`);
          };
          img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
      });
    },
    []
  );

  // Open Image Files as New Document Tabs (File > Open Ctrl+O)
  const importImageFilesAsNewTabs = useCallback((files: FileList) => {
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const w = img.naturalWidth || 800;
          const h = img.naturalHeight || 600;
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          canvas.getContext('2d')!.drawImage(img, 0, 0);

          const bgLayer: Layer = {
            id: LayerManager.createId(),
            name: 'Background',
            type: 'background',
            visible: true,
            locked: false,
            opacity: 100,
            x: 0,
            y: 0,
            width: w,
            height: h,
            rotation: 0,
            canvas,
          };
          bgLayer.thumbnailUrl = LayerManager.generateThumbnail(bgLayer, w, h);

          const cleanName = file.name.replace(/\.[^/.]+$/, '');
          const initialHist = HistoryManager.createEntry(
            'Open Image',
            w,
            h,
            [bgLayer],
            bgLayer.id,
            null
          );

          const fitZoom = Number(
            Math.min(
              1,
              Math.min((window.innerWidth - 380) / w, (window.innerHeight - 160) / h)
            ).toFixed(2)
          );

          const newDoc: EditorDocument = {
            id: 'doc_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now(),
            name: cleanName,
            width: w,
            height: h,
            layers: [bgLayer],
            activeLayerId: bgLayer.id,
            selectionMask: null,
            history: [initialHist],
            historyIndex: 0,
            zoom: Math.max(0.1, fitZoom),
            panX: 0,
            panY: 0,
            isDirty: false,
            updatedAt: Date.now(),
          };

          setDocuments((prev) => [...prev, newDoc]);
          setActiveDocId(newDoc.id);
          setStatusMessage(`Opened ${file.name} in new tab (${w} × ${h} px)`);
        };
        img.src = reader.result as string;
      };
      reader.readAsDataURL(file);
    });
  }, []);

  // Import .pxf.json Project File
  const handleImportProjectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const record = JSON.parse(reader.result as string) as SavedProjectRecord;
        await loadSavedProjectRecord(record);
      } catch {
        setStatusMessage('Invalid project file format');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const loadSavedProjectRecord = async (record: SavedProjectRecord) => {
    const deserializedLayers: Layer[] = [];
    for (const s of record.layers) {
      const l = await LayerManager.deserializeLayer(s, record.width, record.height);
      deserializedLayers.push(l);
    }
    if (deserializedLayers.length === 0) return;

    const firstLayerId = deserializedLayers[deserializedLayers.length - 1].id;
    const hist = HistoryManager.createEntry(
      'Load Project',
      record.width,
      record.height,
      deserializedLayers,
      firstLayerId,
      null
    );

    const loadedDoc: EditorDocument = {
      id: record.id || 'doc_' + Date.now(),
      name: record.name,
      width: record.width,
      height: record.height,
      layers: deserializedLayers,
      activeLayerId: firstLayerId,
      selectionMask: null,
      history: [hist],
      historyIndex: 0,
      zoom: 1,
      panX: 0,
      panY: 0,
      isDirty: false,
      updatedAt: Date.now(),
    };

    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === loadedDoc.id);
      return exists
        ? prev.map((d) => (d.id === loadedDoc.id ? loadedDoc : d))
        : [...prev, loadedDoc];
    });
    setActiveDocId(loadedDoc.id);
    setShowRecentProjectsDialog(false);
    setStatusMessage(`Loaded project "${record.name}"`);
  };

  // Live Preview & Apply for Adjustments
  const handlePreviewAdjustments = useCallback(
    (values: AdjustmentValues | null) => {
      if (!values || !activeLayer) {
        setPreviewOverride(null);
        return;
      }
      const base = activeLayer.canvas
        ? activeLayer
        : LayerManager.rasterizeLayer(activeLayer, activeDoc.width, activeDoc.height);
      const previewCanvas = ImageProcessor.applyAdjustments(
        base.canvas!,
        values,
        activeDoc.selectionMask,
        base.x,
        base.y,
        activeDoc.width,
        activeDoc.height
      );
      setPreviewOverride({ layerId: activeLayer.id, canvas: previewCanvas });
    },
    [activeLayer, activeDoc.selectionMask, activeDoc.width, activeDoc.height]
  );

  const handleApplyAdjustments = useCallback(
    (values: AdjustmentValues) => {
      setShowAdjustmentsDialog(false);
      setPreviewOverride(null);
      if (!activeLayer || activeLayer.locked) return;

      commitDocumentChange('Image Adjustments', (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== activeLayer.id) return l;
          const baseLayer =
            l.canvas ? l : LayerManager.rasterizeLayer(l, prev.width, prev.height);
          const nextCanvas = ImageProcessor.applyAdjustments(
            baseLayer.canvas!,
            values,
            prev.selectionMask,
            baseLayer.x,
            baseLayer.y,
            prev.width,
            prev.height
          );
          const updated: Layer = {
            ...baseLayer,
            canvas: nextCanvas,
          };
          updated.thumbnailUrl = LayerManager.generateThumbnail(
            updated,
            prev.width,
            prev.height
          );
          return updated;
        }),
      }));
    },
    [activeLayer, commitDocumentChange]
  );

  // Live Preview & Apply for Filters
  const handlePreviewFilter = useCallback(
    (filterType: FilterType, intensity: number, enabled: boolean) => {
      if (!enabled || !activeLayer) {
        setPreviewOverride(null);
        return;
      }
      const base = activeLayer.canvas
        ? activeLayer
        : LayerManager.rasterizeLayer(activeLayer, activeDoc.width, activeDoc.height);
      const previewCanvas = ImageProcessor.applyFilter(
        base.canvas!,
        filterType,
        intensity,
        activeDoc.selectionMask,
        base.x,
        base.y,
        activeDoc.width,
        activeDoc.height
      );
      setPreviewOverride({ layerId: activeLayer.id, canvas: previewCanvas });
    },
    [activeLayer, activeDoc.selectionMask, activeDoc.width, activeDoc.height]
  );

  const handleApplyFilter = useCallback(
    (filterType: FilterType, intensity: number) => {
      setActiveFilterDialog(null);
      setPreviewOverride(null);
      setLastFilter({ type: filterType, intensity });
      if (!activeLayer || activeLayer.locked) return;

      commitDocumentChange(`Filter: ${filterType}`, (prev) => ({
        ...prev,
        layers: prev.layers.map((l) => {
          if (l.id !== activeLayer.id) return l;
          const baseLayer =
            l.canvas ? l : LayerManager.rasterizeLayer(l, prev.width, prev.height);
          const nextCanvas = ImageProcessor.applyFilter(
            baseLayer.canvas!,
            filterType,
            intensity,
            prev.selectionMask,
            baseLayer.x,
            baseLayer.y,
            prev.width,
            prev.height
          );
          const updated: Layer = {
            ...baseLayer,
            canvas: nextCanvas,
          };
          updated.thumbnailUrl = LayerManager.generateThumbnail(
            updated,
            prev.width,
            prev.height
          );
          return updated;
        }),
      }));
    },
    [activeLayer, commitDocumentChange]
  );

  const handleRepeatLastFilter = useCallback(() => {
    if (!lastFilter) return;
    handleApplyFilter(lastFilter.type, lastFilter.intensity);
  }, [lastFilter, handleApplyFilter]);

  const handleZoomIn = useCallback(() => {
    updateActiveDocumentLive((prev) => ({
      ...prev,
      zoom: Math.min(8, Number((prev.zoom * 1.25).toFixed(3))),
    }));
  }, [updateActiveDocumentLive]);

  const handleZoomOut = useCallback(() => {
    updateActiveDocumentLive((prev) => ({
      ...prev,
      zoom: Math.max(0.1, Number((prev.zoom / 1.25).toFixed(3))),
    }));
  }, [updateActiveDocumentLive]);

  const handleZoom100 = useCallback(() => {
    updateActiveDocumentLive((prev) => ({
      ...prev,
      zoom: 1,
      panX: 0,
      panY: 0,
    }));
  }, [updateActiveDocumentLive]);

  const handleZoomFit = useCallback(() => {
    updateActiveDocumentLive((prev) => {
      const availW = Math.max(200, window.innerWidth - (showPanels ? 360 : 60));
      const availH = Math.max(200, window.innerHeight - 150);
      const fit = Number(Math.min(4, Math.min(availW / prev.width, availH / prev.height)).toFixed(3));
      return {
        ...prev,
        zoom: Math.max(0.1, fit),
        panX: 0,
        panY: 0,
      };
    });
  }, [updateActiveDocumentLive, showPanels]);

  const handleCloseActiveTab = useCallback(() => {
    if (documents.length <= 1) return;
    const remaining = documents.filter((d) => d.id !== activeDoc.id);
    setDocuments(remaining);
    setActiveDocId(remaining[remaining.length - 1].id);
    if (remaining.length <= 1) setIsSplitView(false);
  }, [documents, activeDoc.id]);

  const isDialogOpen =
    showNewDocDialog ||
    showResizeDialog ||
    showRotateDialog ||
    showAdjustmentsDialog ||
    activeFilterDialog !== null ||
    showExportDialog ||
    showRecentProjectsDialog ||
    showHelpDialog;

  const closeDialogs = useCallback(() => {
    setShowNewDocDialog(false);
    setShowResizeDialog(false);
    setShowRotateDialog(false);
    setShowAdjustmentsDialog(false);
    setActiveFilterDialog(null);
    setShowExportDialog(false);
    setShowRecentProjectsDialog(false);
    setShowHelpDialog(false);
    setPreviewOverride(null);
  }, []);

  // Complete Adobe Photoshop 7.0 Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // An open dialog owns the keyboard; shortcuts must not edit the document behind it
      if (isDialogOpen) {
        if (e.key === 'Escape') closeDialogs();
        return;
      }

      const target = e.target as HTMLElement;
      // Sliders, checkboxes and color wells keep focus after use but take no typed text
      const isNonTextInput =
        target instanceof HTMLInputElement &&
        ['range', 'checkbox', 'radio', 'color'].includes(target.type);
      if (isNonTextInput && e.key.startsWith('Arrow')) return;
      if (
        target &&
        ((target.tagName === 'INPUT' && !isNonTextInput) ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // 1. Enter / Escape for Crop & Selection
      if (e.key === 'Enter' && activeTool === 'crop' && cropRect) {
        e.preventDefault();
        commitDocumentChange('Crop Image', (prev) =>
          DrawingTools.cropDocument(prev, cropRect)
        );
        setCropRect(null);
        return;
      }
      if (e.key === 'Escape') {
        if (cropRect) {
          setCropRect(null);
          return;
        }
        if (activeDocRef.current.selectionMask) {
          handleDeselect();
          return;
        }
      }

      // 2. Tab toggles Toolbar & Side Palettes (Classic Photoshop shortcut!)
      if (e.key === 'Tab' && !ctrl && !e.altKey) {
        e.preventDefault();
        setShowPanels((v) => !v);
        return;
      }

      // 3. Ctrl + Tab cycles open document tabs
      if (e.key === 'Tab' && ctrl) {
        e.preventDefault();
        if (documents.length > 1) {
          const idx = documents.findIndex((d) => d.id === activeDocRef.current.id);
          const nextIdx = (idx + 1) % documents.length;
          setActiveDocId(documents[nextIdx].id);
        }
        return;
      }

      // 4. Alt+Backspace (Fill Foreground) & Ctrl+Backspace (Fill Background) & Shift+F5
      if (
        (e.key === 'Backspace' || e.key === 'Delete') &&
        (e.altKey || ctrl)
      ) {
        e.preventDefault();
        handleFillSelection(e.altKey);
        return;
      }
      if (e.key === 'F5' && e.shiftKey) {
        e.preventDefault();
        handleFillSelection(true);
        return;
      }

      // 5. Arrow keys: Nudge Active Layer or Selection by 1px (Shift = 10px)
      if (
        !ctrl &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        if (
          activeDocRef.current.selectionMask &&
          (activeTool === 'marquee-rect' ||
            activeTool === 'marquee-ellipse' ||
            activeTool === 'lasso' ||
            activeTool === 'magic-wand')
        ) {
          commitDocumentChange('Nudge Selection', (prev) => ({
            ...prev,
            selectionMask: prev.selectionMask
              ? SelectionEngine.shiftMask(prev.selectionMask, prev.width, prev.height, dx, dy)
              : null,
          }));
        } else if (activeLayer && !activeLayer.locked) {
          commitDocumentChange('Nudge Layer', (prev) => ({
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === activeLayer.id ? { ...l, x: l.x + dx, y: l.y + dy } : l
            ),
          }));
        }
        return;
      }

      // 6. Ctrl / Cmd Combinations
      if (ctrl) {
        if (key === 'n' && e.shiftKey) {
          e.preventDefault();
          handleNewLayer();
        } else if (key === 'n') {
          e.preventDefault();
          setShowNewDocDialog(true);
        } else if (key === 'o' && e.shiftKey) {
          e.preventDefault();
          placeLayerInputRef.current?.click();
        } else if (key === 'o') {
          e.preventDefault();
          fileInputRef.current?.click();
        } else if (key === 'w') {
          e.preventDefault();
          handleCloseActiveTab();
        } else if ((key === 's' || e.code === 'KeyS') && e.altKey) {
          e.preventDefault();
          setShowExportDialog(true);
        } else if (key === 's' && e.shiftKey) {
          e.preventDefault();
          ExportManager.exportProjectFile(activeDocRef.current);
          setStatusMessage('Exported .pxf project file');
        } else if (key === 's') {
          e.preventDefault();
          handleSaveProject();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          handleRedo();
        } else if (key === 'z') {
          e.preventDefault();
          handleUndo();
        } else if (key === 'a') {
          e.preventDefault();
          handleSelectAll();
        } else if (key === 'd' && e.shiftKey) {
          e.preventDefault();
          handleReselect();
        } else if (key === 'd') {
          e.preventDefault();
          handleDeselect();
        } else if (key === 'i' && e.shiftKey) {
          e.preventDefault();
          handleInvertSelection();
        } else if (key === 'i') {
          e.preventDefault();
          handleApplyAdjustments({
            brightness: 0,
            contrast: 0,
            saturation: 0,
            hue: 0,
            exposure: 0,
            grayscale: false,
            invert: true,
          });
        } else if (key === 'u' && e.shiftKey) {
          e.preventDefault();
          handleApplyAdjustments({
            brightness: 0,
            contrast: 0,
            saturation: 0,
            hue: 0,
            exposure: 0,
            grayscale: true,
            invert: false,
          });
        } else if (key === 'm' || key === 'l' || key === 'u') {
          e.preventDefault();
          setShowAdjustmentsDialog(true);
        } else if (key === 'f') {
          e.preventDefault();
          handleRepeatLastFilter();
        } else if (key === 'c' && e.shiftKey) {
          e.preventDefault();
          handleCopyMerged();
        } else if (key === 'c') {
          e.preventDefault();
          handleCopy();
        } else if (key === 'x') {
          e.preventDefault();
          handleCut();
        } else if (key === 'v' && e.shiftKey) {
          e.preventDefault();
          handlePasteInPlace();
        } else if (key === 'v') {
          e.preventDefault();
          handlePaste();
        } else if (key === 'j' && e.shiftKey) {
          e.preventDefault();
          handleLayerViaCut();
        } else if (key === 'j') {
          e.preventDefault();
          handleDuplicateLayer();
        } else if (key === 'e' && e.shiftKey) {
          e.preventDefault();
          handleFlattenImage();
        } else if (key === 'e') {
          e.preventDefault();
          handleMergeDown();
        } else if (e.key === ']' || e.key === '}') {
          e.preventDefault();
          handleMoveLayerOrder(e.shiftKey ? 'front' : 'forward');
        } else if (e.key === '[' || e.key === '{') {
          e.preventDefault();
          handleMoveLayerOrder(e.shiftKey ? 'back' : 'backward');
        } else if (key === 't') {
          e.preventDefault();
          setActiveTool('transform');
        } else if (key === 'r') {
          e.preventDefault();
          setShowRulers((v) => !v);
        } else if (key === '=' || key === '+') {
          e.preventDefault();
          handleZoomIn();
        } else if (key === '-') {
          e.preventDefault();
          handleZoomOut();
        } else if (key === '0') {
          e.preventDefault();
          handleZoomFit();
        } else if (key === '1') {
          e.preventDefault();
          handleZoom100();
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelection();
        return;
      }

      // 7. Brush / Eraser / Stamp Size & Hardness Shortcuts ([ and ], Shift+[ and Shift+])
      if (e.key === '[' || e.key === '{') {
        e.preventDefault();
        if (e.shiftKey) {
          setToolOptions((prev) => ({
            ...prev,
            brushHardness: Math.max(0, prev.brushHardness - 20),
            eraserHardness: Math.max(0, prev.eraserHardness - 20),
          }));
          setStatusMessage('Decreased Brush Hardness');
        } else {
          setToolOptions((prev) => {
            const step = prev.brushSize > 30 ? 6 : 2;
            return {
              ...prev,
              brushSize: Math.max(1, prev.brushSize - step),
              eraserSize: Math.max(1, prev.eraserSize - step),
              pencilSize: Math.max(1, prev.pencilSize - 1),
            };
          });
        }
        return;
      }

      if (e.key === ']' || e.key === '}') {
        e.preventDefault();
        if (e.shiftKey) {
          setToolOptions((prev) => ({
            ...prev,
            brushHardness: Math.min(100, prev.brushHardness + 20),
            eraserHardness: Math.min(100, prev.eraserHardness + 20),
          }));
          setStatusMessage('Increased Brush Hardness');
        } else {
          setToolOptions((prev) => {
            const step = prev.brushSize >= 30 ? 6 : 2;
            return {
              ...prev,
              brushSize: Math.min(150, prev.brushSize + step),
              eraserSize: Math.min(150, prev.eraserSize + step),
              pencilSize: Math.min(64, prev.pencilSize + 1),
            };
          });
        }
        return;
      }

      // 8. Number keys 0-9: Set Tool Opacity (on paint tools) or Layer Opacity (on Move/Select tools)
      if (/^[0-9]$/.test(e.key) && !e.altKey) {
        const digit = Number(e.key);
        const pct = digit === 0 ? 100 : digit * 10;
        if (
          activeTool === 'brush' ||
          activeTool === 'pencil' ||
          activeTool === 'eraser' ||
          activeTool === 'gradient' ||
          activeTool === 'clone-stamp'
        ) {
          setToolOptions((prev) => ({
            ...prev,
            brushOpacity: pct,
            pencilOpacity: pct,
            eraserOpacity: pct,
            gradientOpacity: pct,
          }));
          setStatusMessage(`Tool Opacity: ${pct}%`);
        } else if (activeLayer && !activeLayer.locked) {
          commitDocumentChange('Layer Opacity', (prev) => ({
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === activeLayer.id ? { ...l, opacity: pct } : l
            ),
          }));
          setStatusMessage(`Layer Opacity: ${pct}%`);
        }
        return;
      }

      // 9. Forward slash '/' toggles active layer lock
      if (e.key === '/') {
        e.preventDefault();
        if (activeLayer) {
          commitDocumentChange('Toggle Layer Lock', (prev) => ({
            ...prev,
            layers: prev.layers.map((l) =>
              l.id === activeLayer.id ? { ...l, locked: !l.locked } : l
            ),
          }));
        }
        return;
      }

      // 10. Single-key Photoshop 7.0 Tool Shortcuts
      switch (key) {
        case 'v':
          setActiveTool('move');
          break;
        case 'm':
          setActiveTool((prev) =>
            prev === 'marquee-rect' ? 'marquee-ellipse' : 'marquee-rect'
          );
          break;
        case 'l':
          setActiveTool('lasso');
          break;
        case 'w':
          setActiveTool('magic-wand');
          break;
        case 'c':
          setActiveTool('crop');
          break;
        case 'b':
          setActiveTool((prev) => (prev === 'brush' ? 'pencil' : 'brush'));
          break;
        case 'e':
          setActiveTool('eraser');
          break;
        case 'g':
          setActiveTool((prev) => (prev === 'bucket' ? 'gradient' : 'bucket'));
          break;
        case 's':
          setActiveTool('clone-stamp');
          break;
        case 'r':
          setActiveTool((prev) =>
            prev === 'blur-tool' ? 'sharpen-tool' : 'blur-tool'
          );
          break;
        case 't':
          setActiveTool('text');
          break;
        case 'u': {
          if (e.shiftKey && activeTool === 'shape') {
            const order: ShapeType[] = ['rect', 'rounded-rect', 'circle', 'line'];
            setToolOptions((prev) => {
              const nextShape =
                order[(order.indexOf(prev.shapeType) + 1) % order.length];
              return { ...prev, shapeType: nextShape };
            });
          } else {
            setActiveTool('shape');
          }
          break;
        }
        case 'i':
          setActiveTool('eyedropper');
          break;
        case 'h':
          setActiveTool('hand');
          break;
        case 'z':
          setActiveTool('zoom');
          break;
        case 'x': {
          const fg = foregroundColor;
          setForegroundColor(backgroundColor);
          setBackgroundColor(fg);
          break;
        }
        case 'd':
          setForegroundColor('#000000');
          setBackgroundColor('#FFFFFF');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    documents,
    activeTool,
    activeLayer,
    cropRect,
    isDialogOpen,
    closeDialogs,
    handleSaveProject,
    foregroundColor,
    backgroundColor,
    commitDocumentChange,
    handleUndo,
    handleRedo,
    handleSelectAll,
    handleDeselect,
    handleReselect,
    handleInvertSelection,
    handleCopy,
    handleCopyMerged,
    handleCut,
    handlePaste,
    handlePasteInPlace,
    handleDeleteSelection,
    handleFillSelection,
    handleNewLayer,
    handleDuplicateLayer,
    handleLayerViaCut,
    handleFlattenImage,
    handleMergeDown,
    handleMoveLayerOrder,
    handleApplyAdjustments,
    handleRepeatLastFilter,
    handleCloseActiveTab,
    handleZoomIn,
    handleZoomOut,
    handleZoomFit,
    handleZoom100,
  ]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#808080] select-none">
      {/* Hidden File Input: Open as New Document Tab (Ctrl+O) */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/bmp"
        multiple
        onChange={(e) => {
          if (e.target.files) importImageFilesAsNewTabs(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Hidden File Input: Place / Add Image as Layer in Current Canvas (Ctrl+Shift+O) */}
      <input
        ref={placeLayerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/bmp"
        multiple
        onChange={(e) => {
          if (e.target.files) {
            importFilesAsLayersInDoc(activeDoc.id, e.target.files);
          }
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Hidden File Input: Open .pxf Project */}
      <input
        ref={projectInputRef}
        type="file"
        accept=".json,.pxf"
        onChange={handleImportProjectFile}
        className="hidden"
      />

      {/* TOP: Classic Photoshop 7.0 Menu Bar */}
      <MenuBar
        onNewDocument={() => setShowNewDocDialog(true)}
        onOpenImage={() => fileInputRef.current?.click()}
        onPlaceImageAsLayer={() => placeLayerInputRef.current?.click()}
        onOpenRecentProjects={async () => {
          const list = await ExportManager.listSavedProjects();
          setSavedProjects(list);
          setShowRecentProjectsDialog(true);
        }}
        onImportProjectFile={() => projectInputRef.current?.click()}
        onSaveProject={handleSaveProject}
        onExportProjectFile={() => ExportManager.exportProjectFile(activeDoc)}
        onExportImage={() => setShowExportDialog(true)}
        onCloseActiveTab={handleCloseActiveTab}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={activeDoc.historyIndex > 0}
        canRedo={activeDoc.historyIndex < activeDoc.history.length - 1}
        onCut={handleCut}
        onCopy={handleCopy}
        onCopyMerged={handleCopyMerged}
        onPaste={handlePaste}
        onPasteInPlace={handlePasteInPlace}
        onDeleteSelection={handleDeleteSelection}
        onFillSelection={handleFillSelection}
        onFreeTransform={() => setActiveTool('transform')}
        onResizeDialog={() => setShowResizeDialog(true)}
        onRotateDialog={() => setShowRotateDialog(true)}
        onRotate90CW={() =>
          commitDocumentChange('Rotate 90° CW', (prev) =>
            DrawingTools.rotateDocument(prev, 90)
          )
        }
        onRotate90CCW={() =>
          commitDocumentChange('Rotate 90° CCW', (prev) =>
            DrawingTools.rotateDocument(prev, -90)
          )
        }
        onRotate180={() =>
          commitDocumentChange('Rotate 180°', (prev) =>
            DrawingTools.rotateDocument(prev, 180)
          )
        }
        onFlipHorizontal={() =>
          commitDocumentChange('Flip Horizontal', (prev) =>
            DrawingTools.flipDocument(prev, 'horizontal')
          )
        }
        onFlipVertical={() =>
          commitDocumentChange('Flip Vertical', (prev) =>
            DrawingTools.flipDocument(prev, 'vertical')
          )
        }
        onAdjustmentsDialog={() => setShowAdjustmentsDialog(true)}
        onQuickGrayscale={() =>
          handleApplyAdjustments({
            brightness: 0,
            contrast: 0,
            saturation: 0,
            hue: 0,
            exposure: 0,
            grayscale: true,
            invert: false,
          })
        }
        onQuickInvert={() =>
          handleApplyAdjustments({
            brightness: 0,
            contrast: 0,
            saturation: 0,
            hue: 0,
            exposure: 0,
            grayscale: false,
            invert: true,
          })
        }
        onNewLayer={handleNewLayer}
        onDuplicateLayer={handleDuplicateLayer}
        onLayerViaCut={handleLayerViaCut}
        onBringLayerForward={() => handleMoveLayerOrder('forward')}
        onSendLayerBackward={() => handleMoveLayerOrder('backward')}
        onBringLayerToFront={() => handleMoveLayerOrder('front')}
        onSendLayerToBack={() => handleMoveLayerOrder('back')}
        onDeleteLayer={handleDeleteLayer}
        onMergeDown={handleMergeDown}
        onFlattenImage={handleFlattenImage}
        onSelectAll={handleSelectAll}
        onDeselect={handleDeselect}
        onReselect={handleReselect}
        onInvertSelection={handleInvertSelection}
        onRepeatLastFilter={handleRepeatLastFilter}
        lastFilterName={lastFilter?.type || null}
        onOpenFilterDialog={(f) => setActiveFilterDialog(f)}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoom100={handleZoom100}
        onZoomFit={handleZoomFit}
        showRulers={showRulers}
        onToggleRulers={() => setShowRulers((v) => !v)}
        isSplitView={isSplitView}
        onToggleSplitView={() => setIsSplitView((v) => !v)}
        showPanels={showPanels}
        onTogglePanels={() => setShowPanels((v) => !v)}
        onOpenHelp={() => setShowHelpDialog(true)}
        autosaveStatus={autosaveStatus}
      />

      {/* CONTEXTUAL TOOL OPTIONS BAR */}
      <OptionsBar
        activeTool={activeTool}
        options={toolOptions}
        onUpdateOptions={(partial) =>
          setToolOptions((prev) => ({ ...prev, ...partial }))
        }
        activeLayer={activeLayer}
        onUpdateTextLayer={(partial) => {
          if (!activeLayer || activeLayer.type !== 'text') return;
          commitDocumentChange('Update Text Options', (prev) => ({
            ...prev,
            layers: prev.layers.map((l) => {
              if (l.id !== activeLayer.id || !l.textData) return l;
              const nextTd = { ...l.textData, ...partial };
              const bounds = LayerManager.measureTextBounds(nextTd);
              const updated: Layer = {
                ...l,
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
        }}
        onUpdateShapeLayer={(partial) => {
          if (!activeLayer || activeLayer.type !== 'shape') return;
          commitDocumentChange('Update Shape Options', (prev) => ({
            ...prev,
            layers: prev.layers.map((l) => {
              if (l.id !== activeLayer.id || !l.shapeData) return l;
              const updated: Layer = {
                ...l,
                shapeData: { ...l.shapeData, ...partial },
              };
              updated.thumbnailUrl = LayerManager.generateThumbnail(
                updated,
                prev.width,
                prev.height
              );
              return updated;
            }),
          }));
        }}
        cropRect={cropRect}
        onApplyCrop={() => {
          if (!cropRect) return;
          commitDocumentChange('Crop Image', (prev) =>
            DrawingTools.cropDocument(prev, cropRect)
          );
          setCropRect(null);
        }}
        onCancelCrop={() => setCropRect(null)}
        onOpenResizeDialog={() => setShowResizeDialog(true)}
        onRotate90CW={() =>
          commitDocumentChange('Rotate 90° CW', (prev) =>
            DrawingTools.rotateDocument(prev, 90)
          )
        }
        onRotate90CCW={() =>
          commitDocumentChange('Rotate 90° CCW', (prev) =>
            DrawingTools.rotateDocument(prev, -90)
          )
        }
        onRotate180={() =>
          commitDocumentChange('Rotate 180°', (prev) =>
            DrawingTools.rotateDocument(prev, 180)
          )
        }
        onOpenRotateDialog={() => setShowRotateDialog(true)}
        onFlipHorizontal={() =>
          commitDocumentChange('Flip Horizontal', (prev) =>
            DrawingTools.flipDocument(prev, 'horizontal')
          )
        }
        onFlipVertical={() =>
          commitDocumentChange('Flip Vertical', (prev) =>
            DrawingTools.flipDocument(prev, 'vertical')
          )
        }
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoom100={handleZoom100}
        onZoomFit={handleZoomFit}
      />

      {/* DOCUMENT TABS BAR */}
      <DocumentTabs
        documents={documents}
        activeDocId={activeDoc.id}
        onSelectDoc={(id) => {
          setActiveDocId(id);
          setCropRect(null);
        }}
        onCloseDoc={(id, e) => {
          e.stopPropagation();
          if (documents.length <= 1) return;
          const remaining = documents.filter((d) => d.id !== id);
          setDocuments(remaining);
          if (activeDoc.id === id) {
            setActiveDocId(remaining[remaining.length - 1].id);
          }
          if (remaining.length <= 1) setIsSplitView(false);
        }}
        onNewDoc={() => setShowNewDocDialog(true)}
        onAddImageAsLayer={() => placeLayerInputRef.current?.click()}
        isSplitView={isSplitView}
        onToggleSplitView={() => setIsSplitView((v) => !v)}
        onDropLayerOnTab={(srcDocId, srcLayerId, dstDocId) =>
          handleDropCrossTabLayer(srcDocId, srcLayerId, dstDocId)
        }
        onDropFilesNewTab={importImageFilesAsNewTabs}
      />

      {/* MAIN WORKSPACE ROW: LEFT TOOLBAR + CENTER CANVAS (SINGLE OR SPLIT-TAB) + RIGHT PALETTES */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT: Essential Tools Palette */}
        {showPanels && (
          <Toolbar
            activeTool={activeTool}
            onSelectTool={(t) => {
              setActiveTool(t);
              if (t !== 'crop') setCropRect(null);
              if (t === 'resize') setShowResizeDialog(true);
            }}
            foregroundColor={foregroundColor}
            backgroundColor={backgroundColor}
            onChangeForeground={(c) => {
              setForegroundColor(c);
              if (activeLayer?.type === 'text') {
                commitDocumentChange('Change Text Color', (prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === activeLayer.id && l.textData
                      ? { ...l, textData: { ...l.textData, color: c } }
                      : l
                  ),
                }));
              }
            }}
            onChangeBackground={setBackgroundColor}
            onSwapColors={() => {
              const fg = foregroundColor;
              setForegroundColor(backgroundColor);
              setBackgroundColor(fg);
            }}
            onResetColors={() => {
              setForegroundColor('#000000');
              setBackgroundColor('#FFFFFF');
            }}
            onTriggerResizeDialog={() => setShowResizeDialog(true)}
            onTriggerRotateDialog={() => setShowRotateDialog(true)}
            onTriggerFlipHorizontal={() =>
              commitDocumentChange('Flip Horizontal', (prev) =>
                DrawingTools.flipDocument(prev, 'horizontal')
              )
            }
          />
        )}

        {/* CENTER: Single Document Viewport OR Side-by-Side Split Multi-Tab Workspace */}
        {isSplitView && documents.length > 1 ? (
          <div className="flex-1 grid grid-cols-2 gap-1 bg-[#404040] p-1 min-h-0 overflow-hidden">
            {documents.map((d) => {
              const isFocused = d.id === activeDoc.id;
              return (
                <div
                  key={d.id}
                  onMouseDown={() => {
                    if (activeDoc.id !== d.id) setActiveDocId(d.id);
                  }}
                  className="flex flex-col min-h-0 overflow-hidden border border-[#222222]"
                >
                  {/* Classic PS 7.0 Child Window Titlebar */}
                  <div
                    className={`h-[20px] px-2 flex items-center justify-between text-[10px] font-bold shrink-0 ${
                      isFocused
                        ? 'ps-titlebar text-white'
                        : 'bg-[#B8B4AC] text-[#333333] border-b border-[#808080]'
                    }`}
                  >
                    <span className="truncate">
                      {d.name} ({d.width}×{d.height}px) @ {Math.round(d.zoom * 100)}%
                    </span>
                    <span className="text-[9px] opacity-85">
                      {isFocused ? 'Active Canvas' : 'Click or Drop Layer Here'}
                    </span>
                  </div>

                  <WorkspaceCanvas
                    doc={d}
                    isActiveDoc={isFocused}
                    onActivateDoc={() => {
                      if (activeDoc.id !== d.id) setActiveDocId(d.id);
                    }}
                    activeTool={activeTool}
                    options={toolOptions}
                    onUpdateOptions={(partial) =>
                      setToolOptions((prev) => ({ ...prev, ...partial }))
                    }
                    foregroundColor={foregroundColor}
                    backgroundColor={backgroundColor}
                    onChangeForeground={setForegroundColor}
                    onChangeBackground={setBackgroundColor}
                    onCommitDocumentChange={(label, updater) =>
                      commitDocumentByIdChange(d.id, label, updater)
                    }
                    onUpdateDocumentLive={(updater) =>
                      updateDocumentByIdLive(d.id, updater)
                    }
                    previewOverride={isFocused ? previewOverride : null}
                    cropRect={isFocused ? cropRect : null}
                    onChangeCropRect={setCropRect}
                    showRulers={showRulers}
                    onCursorMove={setCursorCoords}
                    onDropFilesAsLayers={(files, dx, dy) =>
                      importFilesAsLayersInDoc(d.id, files, dx, dy)
                    }
                    onDropCrossTabLayer={handleDropCrossTabLayer}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <WorkspaceCanvas
            doc={activeDoc}
            isActiveDoc={true}
            activeTool={activeTool}
            options={toolOptions}
            onUpdateOptions={(partial) =>
              setToolOptions((prev) => ({ ...prev, ...partial }))
            }
            foregroundColor={foregroundColor}
            backgroundColor={backgroundColor}
            onChangeForeground={setForegroundColor}
            onChangeBackground={setBackgroundColor}
            onCommitDocumentChange={commitDocumentChange}
            onUpdateDocumentLive={updateActiveDocumentLive}
            previewOverride={previewOverride}
            cropRect={cropRect}
            onChangeCropRect={setCropRect}
            showRulers={showRulers}
            onCursorMove={setCursorCoords}
            onDropFilesAsLayers={(files, dx, dy) =>
              importFilesAsLayersInDoc(activeDoc.id, files, dx, dy)
            }
            onDropCrossTabLayer={handleDropCrossTabLayer}
          />
        )}

        {/* RIGHT: Docked Palettes (Color, History, Layers) */}
        {showPanels && (
          <aside className="w-[264px] bg-[#C4C0B8] border-l border-[#404040] p-1 flex flex-col gap-1 shrink-0 overflow-hidden z-20">
            <ColorPanel
              foregroundColor={foregroundColor}
              backgroundColor={backgroundColor}
              onChangeForeground={(c) => {
                setForegroundColor(c);
                setToolOptions((prev) => ({ ...prev, shapeFill: c }));
              }}
              onChangeBackground={setBackgroundColor}
            />

            <HistoryPanel
              history={activeDoc.history}
              historyIndex={activeDoc.historyIndex}
              onJumpToHistory={handleJumpToHistory}
              onUndo={handleUndo}
              onRedo={handleRedo}
            />

            <LayersPanel
              docId={activeDoc.id}
              layers={activeDoc.layers}
              activeLayerId={activeDoc.activeLayerId}
              onSelectLayer={(id) =>
                updateActiveDocumentLive((prev) => ({ ...prev, activeLayerId: id }))
              }
              onToggleVisibility={(id) =>
                commitDocumentChange('Toggle Layer Visibility', (prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, visible: !l.visible } : l
                  ),
                }))
              }
              onToggleLock={(id) =>
                commitDocumentChange('Toggle Layer Lock', (prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, locked: !l.locked } : l
                  ),
                }))
              }
              onChangeOpacity={(id, opacity) =>
                updateActiveDocumentLive((prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, opacity } : l
                  ),
                }))
              }
              onCommitOpacity={handleCommitOpacity}
              onRenameLayer={(id, newName) =>
                commitDocumentChange('Rename Layer', (prev) => ({
                  ...prev,
                  layers: prev.layers.map((l) =>
                    l.id === id ? { ...l, name: newName } : l
                  ),
                }))
              }
              onReorderLayers={(fromIdx, toIdx) =>
                commitDocumentChange('Reorder Layers', (prev) => {
                  const next = [...prev.layers];
                  const [moved] = next.splice(fromIdx, 1);
                  next.splice(toIdx, 0, moved);
                  return { ...prev, layers: next };
                })
              }
              onNewLayer={handleNewLayer}
              onAddImageAsLayer={() => placeLayerInputRef.current?.click()}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onMergeDown={handleMergeDown}
              onFlattenImage={handleFlattenImage}
            />
          </aside>
        )}
      </div>

      {/* BOTTOM: Classic Status Bar */}
      <footer className="h-[22px] ps-bevel-out px-2 flex items-center justify-between text-[11px] shrink-0 z-30">
        <div className="flex items-center gap-3">
          {/* Zoom Percentage Controls */}
          <div className="flex items-center gap-1 font-mono-num">
            <span>Zoom:</span>
            <button
              type="button"
              onClick={handleZoomOut}
              className="ps-btn px-1.5 leading-none"
            >
              -
            </button>
            <span className="w-12 text-center font-bold text-[#0A246A]">
              {Math.round(activeDoc.zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              className="ps-btn px-1.5 leading-none"
            >
              +
            </button>
            <button
              type="button"
              onClick={handleZoomFit}
              className="ps-btn px-1.5 text-[10px] ml-0.5"
            >
              Fit
            </button>
            <button
              type="button"
              onClick={handleZoom100}
              className="ps-btn px-1.5 text-[10px]"
            >
              100%
            </button>
          </div>

          <span className="text-[#808080]">·</span>

          <span className="font-mono-num">
            Doc: {activeDoc.width} × {activeDoc.height} px
          </span>

          <span className="text-[#808080]">·</span>

          <span className="font-mono-num w-28">
            {cursorCoords
              ? `X: ${cursorCoords.x}  Y: ${cursorCoords.y}`
              : 'X: --  Y: --'}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span>
            Active Layer:{' '}
            <strong className="text-[#0A246A]">
              {activeLayer?.name || 'None'}
            </strong>
          </span>
          <span className="text-[#808080]">·</span>
          <span className="text-[#404040]">{statusMessage}</span>
          <span className="text-[#808080]">·</span>
          <a
            href="https://larwell.com/"
            target="_blank"
            rel="noopener"
            className="text-[#0A246A] underline whitespace-nowrap"
          >
            Made by Larwell
          </a>
        </div>
      </footer>

      {/* MODAL DIALOGS */}
      {showNewDocDialog && (
        <NewDocumentDialog
          onCreate={(name, w, h, bg) => {
            const newDoc = createInitialBlankDocument(name, w, h, bg);
            setDocuments((prev) => [...prev, newDoc]);
            setActiveDocId(newDoc.id);
            setShowNewDocDialog(false);
            setStatusMessage(`Created new canvas "${name}" (${w} × ${h} px)`);
          }}
          onCancel={() => setShowNewDocDialog(false)}
        />
      )}

      {showResizeDialog && (
        <ResizeImageDialog
          currentWidth={activeDoc.width}
          currentHeight={activeDoc.height}
          onApply={(w, h) => {
            commitDocumentChange(`Resize Image (${w}×${h})`, (prev) =>
              DrawingTools.resizeDocument(prev, w, h)
            );
            setShowResizeDialog(false);
          }}
          onCancel={() => setShowResizeDialog(false)}
        />
      )}

      {showRotateDialog && (
        <CustomRotateDialog
          onApply={(angle) => {
            commitDocumentChange(`Rotate ${angle}°`, (prev) =>
              DrawingTools.rotateDocument(prev, angle)
            );
            setShowRotateDialog(false);
          }}
          onCancel={() => setShowRotateDialog(false)}
        />
      )}

      {showAdjustmentsDialog && (
        <AdjustmentsDialog
          onPreviewChange={handlePreviewAdjustments}
          onApply={handleApplyAdjustments}
          onCancel={() => {
            setShowAdjustmentsDialog(false);
            setPreviewOverride(null);
          }}
        />
      )}

      {activeFilterDialog && (
        <FilterDialog
          filterType={activeFilterDialog}
          onPreviewChange={handlePreviewFilter}
          onApply={handleApplyFilter}
          onCancel={() => {
            setActiveFilterDialog(null);
            setPreviewOverride(null);
          }}
        />
      )}

      {showExportDialog && (
        <ExportImageDialog
          docName={activeDoc.name}
          docWidth={activeDoc.width}
          docHeight={activeDoc.height}
          onExport={(opts: ExportImageOptions) => {
            ExportManager.exportImage(activeDoc, opts);
            setShowExportDialog(false);
            setStatusMessage(`Exported ${opts.fileName}.${opts.format}`);
          }}
          onCancel={() => setShowExportDialog(false)}
        />
      )}

      {showRecentProjectsDialog && (
        <RecentProjectsDialog
          projects={savedProjects}
          onLoadProject={loadSavedProjectRecord}
          onDeleteProject={async (id) => {
            await ExportManager.deleteSavedProject(id);
            const list = await ExportManager.listSavedProjects();
            setSavedProjects(list);
          }}
          onClose={() => setShowRecentProjectsDialog(false)}
        />
      )}

      {showHelpDialog && (
        <HelpShortcutsDialog onClose={() => setShowHelpDialog(false)} />
      )}
    </div>
  );
}
