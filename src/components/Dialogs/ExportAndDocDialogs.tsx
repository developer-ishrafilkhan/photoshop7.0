import React, { useState } from 'react';
import { ExportImageOptions } from '../../engine/ExportManager';
import { SavedProjectRecord } from '../../types/editor';

/* 1. NEW DOCUMENT DIALOG */
interface NewDocumentDialogProps {
  onCreate: (name: string, width: number, height: number, bg: string) => void;
  onCancel: () => void;
}

const PRESETS = [
  { label: 'Default (800 × 600)', w: 800, h: 600 },
  { label: 'XGA (1024 × 768)', w: 1024, h: 768 },
  { label: 'HD 720p (1280 × 720)', w: 1280, h: 720 },
  { label: 'Full HD (1920 × 1080)', w: 1920, h: 1080 },
  { label: 'Square Social (1080 × 1080)', w: 1080, h: 1080 },
];

export const NewDocumentDialog: React.FC<NewDocumentDialogProps> = ({
  onCreate,
  onCancel,
}) => {
  const [name, setName] = useState('Untitled');
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [bgMode, setBgMode] = useState<'white' | 'transparent' | 'custom'>('white');
  const [customColor, setCustomColor] = useState('#FFFFFF');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const bg =
      bgMode === 'white'
        ? '#FFFFFF'
        : bgMode === 'transparent'
          ? 'transparent'
          : customColor;
    onCreate(
      name.trim() || 'Untitled',
      Math.max(16, Math.min(4096, width)),
      Math.max(16, Math.min(4096, height)),
      bg
    );
  };

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <form onSubmit={handleSubmit} className="w-[360px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>New Document</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <label className="w-20">Name:</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ps-bevel-in flex-1 px-2 py-1"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="w-20">Preset:</label>
            <select
              onChange={(e) => {
                const p = PRESETS[Number(e.target.value)];
                if (p) {
                  setWidth(p.w);
                  setHeight(p.h);
                }
              }}
              className="ps-bevel-in flex-1 px-1.5 py-1"
            >
              {PRESETS.map((p, idx) => (
                <option key={idx} value={idx}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5">
              <label className="w-14">Width:</label>
              <input
                type="number"
                min={16}
                max={4096}
                value={width}
                onChange={(e) => setWidth(Number(e.target.value))}
                className="ps-bevel-in w-full px-1.5 py-1 font-mono-num"
              />
              <span>px</span>
            </div>
            <div className="flex items-center gap-1.5">
              <label className="w-14">Height:</label>
              <input
                type="number"
                min={16}
                max={4096}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="ps-bevel-in w-full px-1.5 py-1 font-mono-num"
              />
              <span>px</span>
            </div>
          </div>

          <div className="pt-1 border-t border-[#808080] space-y-1.5">
            <span className="font-semibold block">Contents:</span>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  checked={bgMode === 'white'}
                  onChange={() => setBgMode('white')}
                />
                <span>White</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  checked={bgMode === 'transparent'}
                  onChange={() => setBgMode('transparent')}
                />
                <span>Transparent</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  checked={bgMode === 'custom'}
                  onChange={() => setBgMode('custom')}
                />
                <span>Custom</span>
              </label>
              {bgMode === 'custom' && (
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="w-6 h-5 cursor-pointer"
                />
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[#808080] flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="ps-btn px-4 py-1">
              Cancel
            </button>
            <button type="submit" className="ps-btn px-4 py-1 font-bold text-[#0A246A]">
              OK
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

/* 2. RESIZE IMAGE DIALOG */
interface ResizeImageDialogProps {
  currentWidth: number;
  currentHeight: number;
  onApply: (width: number, height: number) => void;
  onCancel: () => void;
}

export const ResizeImageDialog: React.FC<ResizeImageDialogProps> = ({
  currentWidth,
  currentHeight,
  onApply,
  onCancel,
}) => {
  const [width, setWidth] = useState(currentWidth);
  const [height, setHeight] = useState(currentHeight);
  const [constrain, setConstrain] = useState(true);
  const ratio = currentWidth / Math.max(1, currentHeight);

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[330px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Resize Image</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between">
            <label>Width (px):</label>
            <input
              type="number"
              min={1}
              max={4096}
              value={width}
              onChange={(e) => {
                const nw = Math.max(1, Number(e.target.value));
                setWidth(nw);
                if (constrain) setHeight(Math.max(1, Math.round(nw / ratio)));
              }}
              className="ps-bevel-in w-28 px-2 py-1 font-mono-num"
            />
          </div>

          <div className="flex items-center justify-between">
            <label>Height (px):</label>
            <input
              type="number"
              min={1}
              max={4096}
              value={height}
              onChange={(e) => {
                const nh = Math.max(1, Number(e.target.value));
                setHeight(nh);
                if (constrain) setWidth(Math.max(1, Math.round(nh * ratio)));
              }}
              className="ps-bevel-in w-28 px-2 py-1 font-mono-num"
            />
          </div>

          <label className="flex items-center gap-1.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={constrain}
              onChange={(e) => setConstrain(e.target.checked)}
            />
            <span>Maintain Aspect Ratio (Constrain Proportions)</span>
          </label>

          <div className="pt-2 border-t border-[#808080] flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="ps-btn px-4 py-1">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onApply(width, height)}
              className="ps-btn px-4 py-1 font-bold text-[#0A246A]"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 3. CUSTOM ROTATE DIALOG */
interface CustomRotateDialogProps {
  onApply: (angle: number) => void;
  onCancel: () => void;
}

export const CustomRotateDialog: React.FC<CustomRotateDialogProps> = ({
  onApply,
  onCancel,
}) => {
  const [angle, setAngle] = useState(45);
  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[300px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Rotate Canvas</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-3 text-[11px]">
          <div className="flex items-center justify-between">
            <label>Angle (°):</label>
            <input
              type="number"
              min={-360}
              max={360}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              className="ps-bevel-in w-24 px-2 py-1 font-mono-num"
            />
          </div>

          <div className="flex items-center gap-1.5">
            {[90, -90, 180, 45, -45].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAngle(preset)}
                className="ps-btn px-2 py-0.5 text-[10px] font-mono-num"
              >
                {preset > 0 ? `+${preset}°` : `${preset}°`}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-[#808080] flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="ps-btn px-4 py-1">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onApply(angle)}
              className="ps-btn px-4 py-1 font-bold text-[#0A246A]"
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 4. EXPORT IMAGE DIALOG */
interface ExportImageDialogProps {
  docName: string;
  docWidth: number;
  docHeight: number;
  onExport: (options: ExportImageOptions) => void;
  onCancel: () => void;
}

export const ExportImageDialog: React.FC<ExportImageDialogProps> = ({
  docName,
  docWidth,
  docHeight,
  onExport,
  onCancel,
}) => {
  const [fileName, setFileName] = useState(docName);
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp'>('png');
  const [quality, setQuality] = useState(92);
  const [width, setWidth] = useState(docWidth);
  const [height, setHeight] = useState(docHeight);
  const [transparentBackground, setTransparentBackground] = useState(true);
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const ratio = docWidth / Math.max(1, docHeight);

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[380px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Export Image</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <label className="w-24">File Name:</label>
            <input
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="ps-bevel-in flex-1 px-2 py-1"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="w-24">Format:</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
              className="ps-bevel-in flex-1 px-2 py-1"
            >
              <option value="png">PNG (Lossless / Supports Transparency)</option>
              <option value="jpeg">JPG / JPEG (Compressed Photo)</option>
              <option value="webp">WebP (Modern Web Format)</option>
            </select>
          </div>

          {format !== 'png' && (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label>Image Quality:</label>
                <span className="font-mono-num">{quality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full accent-[#0A246A]"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="flex items-center gap-1.5">
              <label className="w-14">Width:</label>
              <input
                type="number"
                min={1}
                max={4096}
                value={width}
                onChange={(e) => {
                  const nw = Math.max(1, Number(e.target.value));
                  setWidth(nw);
                  setHeight(Math.max(1, Math.round(nw / ratio)));
                }}
                className="ps-bevel-in w-full px-1.5 py-1 font-mono-num"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <label className="w-14">Height:</label>
              <input
                type="number"
                min={1}
                max={4096}
                value={height}
                onChange={(e) => {
                  const nh = Math.max(1, Number(e.target.value));
                  setHeight(nh);
                  setWidth(Math.max(1, Math.round(nh * ratio)));
                }}
                className="ps-bevel-in w-full px-1.5 py-1 font-mono-num"
              />
            </div>
          </div>

          {format !== 'jpeg' && (
            <label className="flex items-center gap-1.5 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={transparentBackground}
                onChange={(e) => setTransparentBackground(e.target.checked)}
              />
              <span>Preserve Transparent Background</span>
            </label>
          )}

          {(format === 'jpeg' || !transparentBackground) && (
            <div className="flex items-center justify-between pt-1">
              <label>Matte Background Color:</label>
              <input
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="w-8 h-6 cursor-pointer"
              />
            </div>
          )}

          <div className="pt-2 border-t border-[#808080] flex justify-end gap-2">
            <button type="button" onClick={onCancel} className="ps-btn px-4 py-1">
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                onExport({
                  fileName,
                  format,
                  quality: quality / 100,
                  width,
                  height,
                  transparentBackground: format !== 'jpeg' && transparentBackground,
                  backgroundColor,
                })
              }
              className="ps-btn px-4 py-1 font-bold text-[#0A246A]"
            >
              Export File
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 5. RECENT PROJECTS (INDEXEDDB) DIALOG */
interface RecentProjectsDialogProps {
  projects: SavedProjectRecord[];
  onLoadProject: (record: SavedProjectRecord) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

export const RecentProjectsDialog: React.FC<RecentProjectsDialogProps> = ({
  projects,
  onLoadProject,
  onDeleteProject,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[480px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Saved Local Projects (IndexedDB)</span>
          <button
            type="button"
            onClick={onClose}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-[11px]">
          {projects.length === 0 ? (
            <div className="ps-panel-well p-6 text-center text-[#505050]">
              No saved projects in IndexedDB yet. Active documents automatically save in the background or when you press Ctrl+S.
            </div>
          ) : (
            <div className="ps-panel-well max-h-[300px] overflow-y-auto divide-y divide-[#808080]">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="p-2 bg-[#ECE9D8] hover:bg-[#DFDCD5] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={p.thumbnailUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-10 object-contain bg-white border border-[#404040] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold truncate">{p.name}</div>
                      <div className="text-[10px] text-[#505050] font-mono-num">
                        {p.width} × {p.height} px · {p.layers.length} layer(s) ·{' '}
                        {new Date(p.updatedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadProject(p)}
                      className="ps-btn px-2.5 py-1 font-bold text-[#0A246A]"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(p.id)}
                      className="ps-btn px-2 py-1 text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-[#808080] flex justify-end">
            <button type="button" onClick={onClose} className="ps-btn px-4 py-1">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 6. HELP & SHORTCUTS DIALOG */
export const HelpShortcutsDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const shortcuts = [
    ['V', 'Move Tool (Drag selection or layer; Alt+Drag duplicates)'],
    ['M / Shift+M', 'Rectangular / Elliptical Marquee Tool'],
    ['L', 'Freehand Lasso Tool'],
    ['W', 'Magic Wand Selection Tool'],
    ['C', 'Crop Tool (Enter to Apply, Esc to Cancel)'],
    ['B / Shift+B', 'Brush / Pencil Tool'],
    ['E', 'Eraser Tool'],
    ['G / Shift+G', 'Paint Bucket / Gradient Tool'],
    ['S', 'Clone Stamp Tool (Alt+Click source)'],
    ['R', 'Blur / Sharpen Retouch Tool'],
    ['T', 'Text Tool (Editable Text Layer)'],
    ['U / Shift+U', 'Shape Tool (Cycles Rect, Rounded, Circle, Line)'],
    ['I', 'Eyedropper Color Picker (Alt+Click sets BG)'],
    ['H / Space+Drag', 'Hand Tool (Pan Canvas)'],
    ['Z', 'Zoom Tool (Click Zoom In, Alt+Click Zoom Out)'],
    ['[ / ]', 'Decrease / Increase Brush, Eraser, or Stamp Size'],
    ['Shift+[ / Shift+]', 'Decrease / Increase Brush Hardness'],
    ['1–9, 0', 'Set Tool Opacity or Layer Opacity (10%–100%)'],
    ['D / X', 'Default Black & White Colors / Swap FG & BG Colors'],
    ['Arrow Keys', 'Nudge Layer or Selection 1px (Shift+Arrows = 10px)'],
    ['Tab', 'Show / Hide Toolbar & Side Palettes'],
    ['Ctrl + N', 'New Document Canvas'],
    ['Ctrl + O', 'Open Image in New Document Tab'],
    ['Ctrl + Shift + O', 'Place / Add Image File as Layer in Current Canvas'],
    ['Ctrl + W / Ctrl + Tab', 'Close Active Tab / Switch Next Document Tab'],
    ['Ctrl + S / Ctrl + Shift + S', 'Save to IndexedDB / Export .pxf Project File'],
    ['Ctrl + Alt + S', 'Export Image (PNG, JPG, WebP)'],
    ['Ctrl + Z / Ctrl + Shift + Z', 'Undo / Step Forward (Redo)'],
    ['Ctrl + C / Ctrl + Shift + C', 'Copy Active Layer / Copy Merged All Layers'],
    ['Ctrl + X / Ctrl + V', 'Cut / Paste as New Layer'],
    ['Ctrl + Shift + V', 'Paste in Place (Exact Original Coordinates)'],
    ['Ctrl + T', 'Free Transform Active Layer'],
    ['Ctrl + A / Ctrl + D', 'Select All / Deselect'],
    ['Ctrl + Shift + D / Ctrl + Shift + I', 'Reselect Last Selection / Invert Selection'],
    ['Ctrl + J / Ctrl + Shift + J', 'Layer via Copy (Duplicate) / Layer via Cut'],
    ['Ctrl + Shift + N', 'New Blank Raster Layer'],
    ['Ctrl + ] / Ctrl + [', 'Bring Layer Forward / Send Layer Backward'],
    ['Ctrl + Shift + ] / [', 'Bring Layer to Front / Send Layer to Back'],
    ['Ctrl + E / Ctrl + Shift + E', 'Merge Layer Down / Flatten Image'],
    ['Alt + Backspace / Ctrl + Backspace', 'Fill with Foreground / Background Color'],
    ['Ctrl + M / Ctrl + U', 'Image Adjustments Dialog (Brightness, Contrast, HSL)'],
    ['Ctrl + I / Ctrl + Shift + U', 'Invert Colors / Desaturate (Grayscale)'],
    ['Ctrl + F', 'Repeat Last Filter'],
    ['Ctrl + Scroll / 2-Finger Pinch', 'Zoom In / Out Centered on Pointer'],
    ['Touchpad 2-Finger Scroll', 'Pan / Scroll Zoomed Canvas Up, Down, Left, Right'],
    ['Ctrl + 0 / Ctrl + 1 / Ctrl + R', 'Fit on Screen / 100% Zoom / Toggle Rulers'],
  ];

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[520px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>PixelForge 7.0 – Complete Photoshop 7.0 Keyboard Shortcuts</span>
          <button
            type="button"
            onClick={onClose}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-2.5 text-[11px]">
          <div className="ps-panel-well max-h-[380px] overflow-y-auto divide-y divide-[#808080]">
            {shortcuts.map(([key, desc], i) => (
              <div
                key={i}
                className="px-2.5 py-1.5 bg-[#ECE9D8] flex items-center justify-between gap-4"
              >
                <span className="font-mono-num font-bold text-[#0A246A] shrink-0">{key}</span>
                <span className="text-right">{desc}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={onClose} className="ps-btn px-4 py-1 font-bold">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
