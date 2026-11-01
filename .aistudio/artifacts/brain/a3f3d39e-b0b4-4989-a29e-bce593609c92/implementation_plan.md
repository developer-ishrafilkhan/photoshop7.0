# PixelForge – Classic Photoshop 7.0-Style Browser Image Editor

PixelForge is a fast, lightweight, browser-based raster and vector-object image editor inspired by the iconic Adobe Photoshop 7.0 desktop interface. It delivers genuine pixel-level manipulation, independent editable layers (background, raster, text, and shape), live image adjustments, classic filters, multi-document tabs, and automatic local project persistence without unnecessary bloat.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following core product and design decisions incorporate your preferences from our initial clarification alongside the complete functional specification.

- **Confirmed Initial Workspace State**: PixelForge opens directly into an active **empty blank white canvas** (default `800 × 600 px` with a locked/unlockable white Background layer) so you can start drawing, pasting, or dropping images immediately without modal friction.
- **Confirmed Interface Aesthetic**: **Classic Retro Photoshop 7.0 Silver-Gray UI** featuring authentic platinum/silver-gray chrome (`#D4D0C8` / `#ECE9D8`), crisp 3D bevelled outset/inset borders (`#FFFFFF` highlight / `#808080` shadow), a neutral mid-gray (`#808080`) application workspace backdrop, and classic navy/blue active selection highlights (`#0A246A`).
- **Confirmed Project Persistence Strategy**: **IndexedDB Background Autosave + Manual Save & Recent Projects**. Active documents automatically checkpoint to IndexedDB in the background while also supporting explicit `File > Save Project (Ctrl+S)`, `File > Open Recent`, and portable `.pxf` project file export/import.

---

## 1. Overview & Core Concept

- **What It Does**: Provides a tactile, responsive desktop-class image editing studio in the browser. Users can paint, erase, clone, select regions (marquee, lasso, magic wand), crop, transform layers, add editable typography and vector shapes, run live color adjustments and convolution filters, and export in PNG, JPG, or WebP formats.
- **Target Audience / Persona**: Designers, content creators, developers, and nostalgia enthusiasts who want immediate, real pixel-editing tools and non-destructive multi-layer composition in a familiar, zero-clutter Photoshop 7.0 workspace.
- **Key Value**: Combines the speed of a native HTML5 2D raster pipeline with interactive object manipulation (for editable text and vector shapes) inside a compact, high-density interface where every button, menu item, and shortcut performs a real operation.

---

## 2. User Experience & Visual Design

### Key User Flows
1. **Immediate Launch & Multi-Document Workflow**: Launching the app initializes `"Untitled-1"` with a clean `800 × 600 px` white canvas. Users can create new documents (`File > New`), drag-and-drop images directly onto the workspace (opening as a new tab or layer), switch between open documents via top Document Tabs, and copy/paste selections across tabs.
2. **Selection-Constrained Pixel Editing**: Drawing a Rectangular, Elliptical, Lasso, or Magic Wand selection renders an animated "marching ants" boundary. Subsequent Brush, Pencil, Eraser, Paint Bucket, Gradient, Clone Stamp, Delete, Copy, Cut, Adjustments, or Filters operate strictly within the active selection mask (or across the full active layer when no selection is active).
3. **Non-Destructive Object & Layer Management**: Adding text with the Text Tool (`T`) or drawing shapes with the Shape Tool (`U`) creates dedicated **Text** or **Shape** layers in the Layers Palette. Selecting those layers with the Move/Transform Tool (`V`) exposes bounding-box handles for resizing, rotating, repositioning, or double-clicking text to edit font family, size, weight, style, color, and alignment at any time.
4. **Live Adjustments & Filter Previews**: Opening an Adjustment (`Brightness/Contrast`, `Hue/Saturation`, `Exposure`, `Grayscale`, `Invert`) or Filter (`Gaussian Blur`, `Motion Blur`, `Sharpen`, `Pixelate`, `Sepia`) displays a classic modal dialog with real-time on-canvas preview, intensity sliders, and `Apply` / `Cancel` buttons.
5. **Save, Autosave & Export**: Changes automatically checkpoint to IndexedDB. Pressing `Ctrl+S` saves the project snapshot immediately, while `File > Export Image` opens an export dialog with format selection (`PNG`, `JPG`, `WebP`), quality slider, output dimension scaling, transparency toggle, and custom matte background color.

### Visual Identity & Theme
- **Aesthetic Direction**: Authentic early-2000s professional desktop software (Adobe Photoshop 7.0 Classic Platinum/Silver-Gray theme) engineered with crisp modern layout reliability.
- **Color Palette & Mood**:
  - `--background` (Workspace Backdrop): `#808080` (Classic neutral 50% studio gray surrounding the canvas)
  - `--surface` (Palettes, Menu & Options Bar): `#D4D0C8` (Classic Windows 2000 / PS 7.0 warm silver-gray)
  - `--surface-elevated` (Bevel Light / Input Fields): `#FFFFFF` highlight edges and crisp white numeric/text inputs
  - `--border-shadow` (Bevel Dark): `#808080` inner shadow and `#404040` outer dark edge
  - `--primary` (Active Titlebar & Selection Highlight): `#0A246A` to `#3A6EA5` classic titlebar gradient and active tool/layer highlight
  - `--text-primary`: `#111111` high-contrast crisp UI text; `--text-muted`: `#555555`
- **Typography & Hierarchy**:
  - *UI & Menus*: `Plus Jakarta Sans` / crisp geometric sans at compact desktop sizes (`11px`–`12px`) for menus, palette headers, and tool options.
  - *Numeric Readouts & Rulers*: `JetBrains Mono` (`tabular-nums`) for X/Y coordinates, dimensions, zoom percentages, opacity readouts, and ruler ticks so numbers never jitter during live dragging.
- **Component Styling & Layout**:
  - **Top Menu Bar (`24px` height)**: `File`, `Edit`, `Image`, `Layer`, `Select`, `Filter`, `View`, `Help` with classic cascading dropdown menus and keyboard shortcut hints aligned right.
  - **Contextual Options Bar (`32px` height)**: Dynamically adapts to the active tool (e.g., Brush size/hardness/opacity; Magic Wand tolerance & contiguous toggle; Crop preset ratios, custom W×H, and Apply/Cancel buttons; Text font family, size, B/I, alignment, color; Shape type, fill, stroke width).
  - **Document Tabs Bar (`26px` height)**: Switch between open canvases, view unsaved status indicator, or click `+` to create a new document.
  - **Left Vertical Toolbar (`48px` two-column classic tool palette)**: Compact 2-column bevelled tool buttons with tooltips, shortcut badges, and the classic overlapping Foreground/Background color swatches with quick-swap (`X`) and reset (`D`) mini-icons at the bottom.
  - **Center Viewport**: Scrollable/pannable workspace with top and left pixel Rulers (`20px`), checkerboard transparency grid, composited layer stack, interactive object/crop handles, and marching-ants selection overlay.
  - **Right Docked Palettes (`260px` width)**:
    - *Color & Swatches Palette*: RGB/HSL sliders, interactive spectrum picker, hex input, and quick color swatches.
    - *History Palette*: Chronological list of action states allowing one-click time-travel backward or forward, plus Undo/Redo/Clear buttons.
    - *Layers Palette*: Visibility eye toggle, lock toggle, layer type badge (Background, Raster, Text, Shape), inline double-click rename, opacity slider, drag-and-drop row reordering, and bottom action bar (New Layer, Duplicate, Merge Down, Flatten, Delete).
  - **Bottom Status Bar (`22px` height)**: Live cursor coordinates, document pixel dimensions, active layer summary, zoom percentage stepper/presets (`Fit`, `50%`, `100%`, `200%`), and autosave status.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Hybrid Multi-Layer Rendering Engine (Per-Layer Offscreen Canvas + Interactive Vector/Object Overlay)**
  - *Chosen Approach*: Each layer maintains its own authoritative backing store—Raster and Background layers own an offscreen `HTMLCanvasElement` (`ImageData`), while Text and Shape layers store structured vector/object properties (rendered via Fabric.js / interactive object handles when selected, and composited cleanly in exact Z-order onto the main display canvas).
  - *Why*: Ensures every Text and Shape layer remains 100% editable at any point in the project lifecycle without flattening, while pixel tools (Brush, Eraser, Clone Stamp, Bucket, Magic Wand, Filters) operate at full native speed on raster layers.
  - *Alternatives Considered*: Using a single flat HTML5 canvas (rejected because adding text or shapes would immediately flatten them into pixels) or pure SVG/DOM layers (rejected because pixel-level Magic Wand, Clone Stamp, and Convolution Filters require fast `Uint8ClampedArray` pixel buffers).

- **Decision 2: Selection Mask Architecture (`Uint8Array` Alpha Mask + Marching Ants Contour)**
  - *Chosen Approach*: Store the active document selection as an `width × height` `Uint8Array` mask (`0` = unselected, `255` = selected) paired with a fast boundary contour tracer that renders animated marching ants on a dedicated top overlay canvas.
  - *Why*: Unifies Rectangular Marquee, Elliptical Marquee, Freehand Lasso, and Magic Wand (flood-fill / global tolerance) under a single mathematical structure. Boolean operations (`Add to selection`, `Subtract from selection`, `Invert Selection`, `Select All`, `Deselect`) and pixel clipping become exact, fast, and composable.

- **Decision 3: Snapshot + Delta History Manager with IndexedDB Persistence**
  - *Chosen Approach*: Record named history states (e.g., `"Brush Stroke"`, `"Magic Wand"`, `"Gaussian Blur"`, `"Move Layer"`) storing serialized layer stack snapshots in memory (up to 30 steps per document) and debounced background persistence of the active workspace to IndexedDB.
  - *Why*: Allows instantaneous `Ctrl+Z` / `Ctrl+Shift+Z` and clicking any step in the History panel without lag, while keeping projects safe across browser refreshes.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        PixelForge Application State                          │
│         (Documents[], ActiveDocId, ActiveTool, ToolOptions, Colors)          │
└──────────────────────┬───────────────────────────────────┬───────────────────┘
                       │                                   │
        ┌──────────────▼──────────────┐     ┌──────────────▼──────────────┐
        │   UI Shell & Classic Chrome │     │   Core Image Editing Engine │
        ├─────────────────────────────┤     ├─────────────────────────────┤
        │ • MenuBar (File..Help)      │     │ • CanvasEngine (Compositor) │
        │ • OptionsBar (Tool Params)  │     │ • LayerManager (Z-Stack)    │
        │ • DocumentTabs (Multi-Doc)  │     │   ├─ Background / Raster    │
        │ • Toolbar (23 Classic Tools)│     │   └─ Text / Shape (Fabric)  │
        │ • Center Workspace + Rulers │     │ • SelectionEngine (Mask)    │
        │ • Right Palettes:           │     │ • ImageProcessor (Filters & │
        │   ├─ ColorPanel             │     │   Live Color Adjustments)   │
        │   ├─ LayersPanel (DnD)      │     │ • HistoryManager (Undo/Redo)│
        │   └─ HistoryPanel           │     │ • Storage & ExportManager   │
        │ • StatusBar & Modal Dialogs │     │   (IndexedDB + PNG/JPG/WebP)│
        └─────────────────────────────┘     └─────────────────────────────┘
```

### Data Model & State
- **Document**: `{ id, name, width, height, layers: Layer[], activeLayerId, selectionMask: Uint8Array | null, history: HistoryEntry[], historyIndex, zoom, panX, panY, isDirty, updatedAt }`
- **Layer**:
  - Common fields: `{ id, name, type: 'background' | 'raster' | 'text' | 'shape', visible, locked, opacity, x, y, width, height, rotation, scaleX, scaleY }`
  - Raster/Background payload: Offscreen `HTMLCanvasElement` & serialized DataURL/ImageData for storage.
  - Text payload: `{ text, fontFamily, fontSize, fontWeight, fontStyle, color, textAlign }`
  - Shape payload: `{ shapeType: 'rect' | 'rounded-rect' | 'circle' | 'line', fill, stroke, strokeWidth, cornerRadius }`
- **Tool Options State**: Central store holding live parameters for Brush/Pencil/Eraser (`size`, `hardness`, `opacity`), Magic Wand & Bucket (`tolerance`, `contiguous`), Gradient (`type: 'linear' | 'radial'`), Clone Stamp (`sourcePoint`, `aligned`), Crop (`aspectRatio`, `customWidth`, `customHeight`, `cropRect`), Text, and Shape tools.

### Interactive Component & State Mapping
- **Selection Tools (Marquee, Elliptical, Lasso, Magic Wand)**: Pointer events calculate geometry or flood-fill matching pixels within `tolerance`, updating `selectionMask` in `New`, `Add (Shift)`, or `Subtract (Alt)` mode and starting the marching-ants animation loop.
- **Crop, Resize, Rotate & Flip**:
  - *Crop Tool*: Renders an adjustable 8-handle crop overlay with dimmed exterior shield; clicking `Apply` slices all layers to the bounding rectangle and updates document dimensions.
  - *Resize / Rotate / Flip*: Mutates either the entire document canvas (`Image > Image Size / Rotate Canvas`) or the active layer/object (`Edit > Transform`).
- **Painting, Retouching & Color Tools**:
  - *Brush / Pencil / Eraser*: Interpolates pointer coordinates along smooth stamps with radial hardness gradients and alpha compositing (`source-over` for Brush/Pencil, `destination-out` for Eraser), clipped by `selectionMask`.
  - *Paint Bucket & Gradient*: Fills contiguous matching pixels (or selection) with Foreground color, or renders linear/radial foreground-to-background gradients.
  - *Clone Stamp (`S`), Blur & Sharpen Brushes*: `Alt+Click` sets the clone source crosshair; dragging copies offset source pixels or applies localized 3×3 blur/sharpen kernels under the brush tip.
  - *Eyedropper (`I`)*: Samples the composited pixel under the cursor and updates Foreground (Click) or Background (`Alt+Click`) color.
- **Adjustments & Filters**:
  - Non-destructively previews pixel transformations on a temporary buffer over the active raster layer (respecting any active selection mask) and commits to `HistoryManager` on `Apply`.
