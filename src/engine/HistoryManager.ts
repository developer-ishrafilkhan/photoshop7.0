import { EditorDocument, HistoryEntry, Layer } from '../types/editor';
import { LayerManager } from './LayerManager';

const MAX_HISTORY_STEPS = 30;

export class HistoryManager {
  static createEntry(
    label: string,
    width: number,
    height: number,
    layers: Layer[],
    activeLayerId: string,
    selectionMask: Uint8Array | null
  ): HistoryEntry {
    return {
      id: 'hist_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now(),
      label,
      timestamp: Date.now(),
      width,
      height,
      layers: layers.map((l) => LayerManager.serializeLayer(l)),
      activeLayerId,
      selectionMask: selectionMask ? new Uint8Array(selectionMask) : null,
    };
  }

  static pushHistory(
    doc: EditorDocument,
    label: string,
    nextWidth = doc.width,
    nextHeight = doc.height,
    nextLayers = doc.layers,
    nextActiveLayerId = doc.activeLayerId,
    nextSelectionMask = doc.selectionMask
  ): { history: HistoryEntry[]; historyIndex: number } {
    const sliced = doc.history.slice(0, doc.historyIndex + 1);
    const entry = this.createEntry(
      label,
      nextWidth,
      nextHeight,
      nextLayers,
      nextActiveLayerId,
      nextSelectionMask
    );
    const combined = [...sliced, entry];
    if (combined.length > MAX_HISTORY_STEPS) {
      combined.shift();
    }
    return {
      history: combined,
      historyIndex: combined.length - 1,
    };
  }

  static async restoreEntry(
    doc: EditorDocument,
    targetIndex: number
  ): Promise<EditorDocument | null> {
    if (targetIndex < 0 || targetIndex >= doc.history.length) return null;
    const entry = doc.history[targetIndex];
    const restoredLayers: Layer[] = [];
    for (const sLayer of entry.layers) {
      const layer = await LayerManager.deserializeLayer(sLayer, entry.width, entry.height);
      restoredLayers.push(layer);
    }

    return {
      ...doc,
      width: entry.width,
      height: entry.height,
      layers: restoredLayers,
      activeLayerId: entry.activeLayerId,
      selectionMask: entry.selectionMask ? new Uint8Array(entry.selectionMask) : null,
      historyIndex: targetIndex,
      isDirty: true,
      updatedAt: Date.now(),
    };
  }
}
