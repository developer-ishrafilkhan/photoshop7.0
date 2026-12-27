export type ToolId =
  | 'move'
  | 'marquee-rect'
  | 'marquee-ellipse'
  | 'lasso'
  | 'magic-wand'
  | 'crop'
  | 'resize'
  | 'rotate'
  | 'flip'
  | 'transform'
  | 'brush'
  | 'pencil'
  | 'eraser'
  | 'bucket'
  | 'gradient'
  | 'clone-stamp'
  | 'blur-tool'
  | 'sharpen-tool'
  | 'text'
  | 'shape'
  | 'eyedropper'
  | 'hand'
  | 'zoom';

export type SelectionMode = 'new' | 'add' | 'subtract';

export type LayerType = 'background' | 'raster' | 'text' | 'shape';

export type ShapeType = 'rect' | 'rounded-rect' | 'circle' | 'line';

export interface TextLayerData {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  color: string;
  textAlign: 'left' | 'center' | 'right';
}

export interface ShapeLayerData {
  shapeType: ShapeType;
  fill: string;
  fillEnabled: boolean;
  stroke: string;
  strokeWidth: number;
  cornerRadius: number;
  /** Lines only: true when the line runs bottom-left to top-right inside its bounds. */
  lineRising?: boolean;
}

export interface Layer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0 to 100
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  canvas?: HTMLCanvasElement; // For 'background' and 'raster' layers
  textData?: TextLayerData;   // For 'text' layers
  shapeData?: ShapeLayerData; // For 'shape' layers
  thumbnailUrl?: string;
}

export interface SerializedLayer {
  id: string;
  name: string;
  type: LayerType;
  visible: boolean;
  locked: boolean;
  opacity: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  dataUrl?: string;
  textData?: TextLayerData;
  shapeData?: ShapeLayerData;
}

export interface HistoryEntry {
  id: string;
  label: string;
  timestamp: number;
  width: number;
  height: number;
  layers: SerializedLayer[];
  activeLayerId: string;
  selectionMask: Uint8Array | null;
}

export interface EditorDocument {
  id: string;
  name: string;
  width: number;
  height: number;
  layers: Layer[];
  activeLayerId: string;
  selectionMask: Uint8Array | null; // length = width * height, 255 = selected, 0 = unselected
  history: HistoryEntry[];
  historyIndex: number;
  zoom: number; // 1 = 100%
  panX: number;
  panY: number;
  isDirty: boolean;
  updatedAt: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ToolOptions {
  // Selection
  selectionMode: SelectionMode;
  wandTolerance: number;
  wandContiguous: boolean;

  // Crop
  cropAspectRatio: 'free' | '1:1' | '4:3' | '16:9' | '3:2';
  cropCustomWidth: number;
  cropCustomHeight: number;

  // Brush / Pencil / Eraser / Retouch
  brushSize: number;
  brushHardness: number; // 0 to 100
  brushOpacity: number;  // 1 to 100
  eraserSize: number;
  eraserHardness: number;
  eraserOpacity: number;
  pencilSize: number;
  pencilOpacity: number;
  bucketTolerance: number;
  bucketContiguous: boolean;

  // Gradient
  gradientType: 'linear' | 'radial';
  gradientOpacity: number;

  // Clone Stamp / Blur / Sharpen
  cloneSource: { x: number; y: number; layerId: string } | null;
  cloneAligned: boolean;
  retouchStrength: number; // 1 to 100

  // Text
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  textAlign: 'left' | 'center' | 'right';

  // Shapes
  shapeType: ShapeType;
  shapeFill: string;
  shapeFillEnabled: boolean;
  shapeStroke: string;
  shapeStrokeWidth: number;
  shapeCornerRadius: number;
}

export interface AdjustmentValues {
  brightness: number; // -100 to 100
  contrast: number;   // -100 to 100
  saturation: number; // -100 to 100
  hue: number;        // -180 to 180
  exposure: number;   // -100 to 100
  grayscale: boolean;
  invert: boolean;
}

export type FilterType =
  | 'gaussian-blur'
  | 'motion-blur'
  | 'sharpen'
  | 'pixelate'
  | 'grayscale'
  | 'sepia';

export interface ClipboardData {
  width: number;
  height: number;
  x: number;
  y: number;
  type: LayerType;
  dataUrl?: string;
  textData?: TextLayerData;
  shapeData?: ShapeLayerData;
  name: string;
}

export interface SavedProjectRecord {
  id: string;
  name: string;
  width: number;
  height: number;
  updatedAt: number;
  thumbnailUrl: string;
  layers: SerializedLayer[];
}
