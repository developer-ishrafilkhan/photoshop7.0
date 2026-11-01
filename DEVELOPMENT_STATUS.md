# PixelForge – Development Status

## Completed Phases

### Phase 1 – Interface & Classic Photoshop 7.0 Chrome (Completed)
- Classic Adobe Photoshop 7.0 silver-gray (`#D4D0C8` / `#ECE9D8`) desktop interface with bevelled 3D borders and neutral `#808080` studio workspace backdrop.
- Top cascading Menu Bar (`File`, `Edit`, `Image`, `Layer`, `Select`, `Filter`, `View`, `Help`).
- Contextual Options Bar dynamically adapting to all active tools.
- Multi-Document Tabs bar supporting multiple simultaneous canvases and cross-document copy/paste.
- Left 2-column vertical Toolbar with tooltips, shortcuts, and overlapping Foreground/Background color pickers.
- Center Workspace with pixel Rulers, checkerboard transparency grid, drag-and-drop image upload, zoom controls, and Spacebar + drag panning.
- Right docked Color & Swatches Panel, History Panel, and Layers Panel.
- Bottom Status Bar displaying live coordinates, canvas dimensions, zoom controls, and autosave state.

### Phase 2 – Main Editing, Selection & Transformations (Completed)
- Move Tool (`V`) and Transform Tool (`Ctrl+T`) with interactive bounding box resize and position handles.
- Rectangular Marquee (`M`), Elliptical Marquee (`M`), Freehand Lasso (`L`), and Magic Wand (`W`) with tolerance and contiguous toggles, boolean selection modes (`New`, `Add`, `Subtract`), and animated Marching Ants overlay.
- Crop Tool (`C`) with aspect ratio presets, draggable crop region, dimmed exterior shield, and Apply/Cancel controls.
- Image Resize (with aspect ratio lock), Rotate (`90° CW`, `90° CCW`, `180°`, Custom Angle), and Flip (`Horizontal`, `Vertical`).
- Real pixel Copy (`Ctrl+C`), Cut (`Ctrl+X`), Paste as New Layer (`Ctrl+V`), Delete Selection (`Del`), Select All (`Ctrl+A`), Deselect (`Ctrl+D`), and Invert Selection (`Ctrl+Shift+I`).

### Phase 3 – Drawing & Color Tools (Completed)
- Brush Tool (`B`) with adjustable size, radial hardness, opacity, and foreground color.
- Pencil Tool for crisp hard-edged pixel drawing.
- Eraser Tool (`E`) modifying pixel alpha transparency with size, hardness, and opacity controls.
- Paint Bucket (`G`) flood-filling contiguous or global matching pixels within tolerance (clipped by active selection).
- Gradient Tool (`G`) rendering Linear and Radial foreground-to-background gradients.
- Eyedropper Tool (`I`) sampling composited canvas pixels to Foreground or Background (`Alt+Click`) color.

### Phase 4 – Non-Destructive Objects & Layer Management (Completed)
- Independent Background, Raster, Editable Text, and Editable Shape (`Rect`, `Rounded Rect`, `Circle/Ellipse`, `Line`) layers.
- Layers Panel supporting New Layer, Duplicate, Delete, Inline Rename, Visibility toggle, Lock toggle, Opacity slider, Drag-and-Drop reordering, Merge Down, and Flatten Image.

### Phase 5 – Image Adjustments, Filters & Retouching (Completed)
- Live Adjustments Dialog (`Brightness`, `Contrast`, `Saturation`, `Hue`, `Exposure`, `Grayscale`, `Invert Colors`) with real-time on-canvas preview.
- Filter Dialog (`Gaussian Blur`, `Motion Blur`, `Sharpen`, `Pixelate`, `Grayscale`, `Sepia`) with intensity slider and live preview.
- Clone Stamp Tool (`S` with `Alt+Click` source sampling), localized Blur Brush, and localized Sharpen Brush.

### Phase 6 – History, Persistence, Export & Keyboard Shortcuts (Completed)
- 30-step History Manager with step-by-step Undo/Redo and interactive History Panel time-travel.
- IndexedDB background autosave, manual `Ctrl+S` save, Recent Projects browser modal, and portable `.pxf.json` project file export/import.
- Export Image Dialog supporting `PNG`, `JPG`, and `WebP` with quality slider, custom dimensions, transparent background toggle, and custom matte color.
