import { EditorDocument, SavedProjectRecord } from '../types/editor';
import { CanvasEngine } from './CanvasEngine';
import { LayerManager } from './LayerManager';

const DB_NAME = 'PixelForgeDB';
const DB_VERSION = 1;
const STORE_NAME = 'projects';

export interface ExportImageOptions {
  format: 'png' | 'jpeg' | 'webp';
  quality: number; // 0.1 to 1.0
  width: number;
  height: number;
  transparentBackground: boolean;
  backgroundColor: string;
  fileName: string;
}

export class ExportManager {
  static exportImage(doc: EditorDocument, options: ExportImageOptions) {
    const bg =
      options.format === 'jpeg'
        ? options.backgroundColor || '#FFFFFF'
        : options.transparentBackground
          ? null
          : options.backgroundColor || '#FFFFFF';

    // Temporarily hide background layer if user explicitly asks for transparent PNG/WebP and background layer is default untouched white
    const docForExport: EditorDocument = {
      ...doc,
      layers: doc.layers.map((l) => {
        if (
          options.transparentBackground &&
          options.format !== 'jpeg' &&
          l.type === 'background' &&
          bg === null
        ) {
          return l;
        }
        return l;
      }),
    };

    const fullCanvas = CanvasEngine.getCompositedCanvas(docForExport, null, bg);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.max(1, Math.round(options.width));
    outCanvas.height = Math.max(1, Math.round(options.height));
    const outCtx = outCanvas.getContext('2d')!;

    if (bg) {
      outCtx.fillStyle = bg;
      outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }

    outCtx.drawImage(fullCanvas, 0, 0, outCanvas.width, outCanvas.height);

    const mimeType =
      options.format === 'png'
        ? 'image/png'
        : options.format === 'webp'
          ? 'image/webp'
          : 'image/jpeg';

    const dataUrl = outCanvas.toDataURL(mimeType, options.quality);
    const ext = options.format === 'jpeg' ? 'jpg' : options.format;
    const cleanName = (options.fileName || doc.name || 'image').replace(/\.[^/.]+$/, '');

    const link = document.createElement('a');
    link.download = `${cleanName}.${ext}`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  static exportProjectFile(doc: EditorDocument) {
    const record: SavedProjectRecord = {
      id: doc.id,
      name: doc.name,
      width: doc.width,
      height: doc.height,
      updatedAt: Date.now(),
      thumbnailUrl: this.generateDocumentThumbnail(doc),
      layers: doc.layers.map((l) => LayerManager.serializeLayer(l)),
    };

    const blob = new Blob([JSON.stringify(record, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const cleanName = (doc.name || 'project').replace(/\.[^/.]+$/, '');
    link.download = `${cleanName}.pxf.json`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  static generateDocumentThumbnail(doc: EditorDocument): string {
    const comp = CanvasEngine.getCompositedCanvas(doc);
    const thumb = document.createElement('canvas');
    thumb.width = 120;
    thumb.height = 90;
    const ctx = thumb.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 120, 90);
    const scale = Math.min(120 / doc.width, 90 / doc.height);
    const w = doc.width * scale;
    const h = doc.height * scale;
    ctx.drawImage(comp, (120 - w) / 2, (90 - h) / 2, w, h);
    return thumb.toDataURL('image/jpeg', 0.75);
  }

  private static openDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  static async saveProjectToIndexedDB(doc: EditorDocument): Promise<SavedProjectRecord> {
    const record: SavedProjectRecord = {
      id: doc.id,
      name: doc.name,
      width: doc.width,
      height: doc.height,
      updatedAt: Date.now(),
      thumbnailUrl: this.generateDocumentThumbnail(doc),
      layers: doc.layers.map((l) => LayerManager.serializeLayer(l)),
    };

    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(record);
      tx.oncomplete = () => {
        db.close();
        resolve(record);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  static async listSavedProjects(): Promise<SavedProjectRecord[]> {
    try {
      const db = await this.openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          db.close();
          const list = (req.result as SavedProjectRecord[]) || [];
          list.sort((a, b) => b.updatedAt - a.updatedAt);
          resolve(list);
        };
        req.onerror = () => {
          db.close();
          reject(req.error);
        };
      });
    } catch {
      return [];
    }
  }

  static async deleteSavedProject(id: string): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }
}
