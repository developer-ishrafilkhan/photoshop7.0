import React from 'react';
import {
  CropRect,
  Layer,
  SelectionMode,
  ShapeType,
  ToolId,
  ToolOptions,
} from '../../types/editor';

interface OptionsBarProps {
  activeTool: ToolId;
  options: ToolOptions;
  onUpdateOptions: (partial: Partial<ToolOptions>) => void;
  activeLayer: Layer | undefined;
  onUpdateTextLayer: (partial: Partial<NonNullable<Layer['textData']>>) => void;
  onUpdateShapeLayer: (partial: Partial<NonNullable<Layer['shapeData']>>) => void;
  cropRect: CropRect | null;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onOpenResizeDialog: () => void;
  onRotate90CW: () => void;
  onRotate90CCW: () => void;
  onRotate180: () => void;
  onOpenRotateDialog: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoom100: () => void;
  onZoomFit: () => void;
}

const FONT_FAMILIES = [
  'Plus Jakarta Sans',
  'Arial',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Verdana',
  'Impact',
];

export const OptionsBar: React.FC<OptionsBarProps> = ({
  activeTool,
  options,
  onUpdateOptions,
  activeLayer,
  onUpdateTextLayer,
  onUpdateShapeLayer,
  cropRect,
  onApplyCrop,
  onCancelCrop,
  onOpenResizeDialog,
  onRotate90CW,
  onRotate90CCW,
  onRotate180,
  onOpenRotateDialog,
  onFlipHorizontal,
  onFlipVertical,
  onZoomIn,
  onZoomOut,
  onZoom100,
  onZoomFit,
}) => {
  const renderSelectionModeButtons = () => {
    const modes: { id: SelectionMode; label: string }[] = [
      { id: 'new', label: 'New' },
      { id: 'add', label: 'Add (+)' },
      { id: 'subtract', label: 'Subtract (-)' },
    ];
    return (
      <div className="flex items-center gap-1">
        <span className="text-[11px] text-[#404040]">Mode:</span>
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onUpdateOptions({ selectionMode: m.id })}
            className={`px-2 py-0.5 text-[10px] ${
              options.selectionMode === m.id ? 'ps-btn-active font-semibold' : 'ps-btn'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="h-[32px] ps-bevel-out px-2 flex items-center gap-3 overflow-x-auto select-none shrink-0 z-20">
      {/* Tool Label */}
      <div className="flex items-center gap-1.5 pr-2 border-r border-[#808080] shrink-0">
        <span className="font-bold text-[11px] uppercase tracking-wider text-[#0A246A]">
          {activeTool.replace('-', ' ')}
        </span>
      </div>

      {/* Move / Transform */}
      {(activeTool === 'move' || activeTool === 'transform') && (
        <div className="flex items-center gap-3 text-[11px]">
          <span className="text-[#404040]">
            Drag canvas to move active layer. Use corner handles to resize or rotate.
          </span>
          {activeLayer && (
            <div className="flex items-center gap-2 font-mono-num">
              <span>X: {Math.round(activeLayer.x)}px</span>
              <span>Y: {Math.round(activeLayer.y)}px</span>
              <span>W: {Math.round(activeLayer.width)}px</span>
              <span>H: {Math.round(activeLayer.height)}px</span>
              <span>Angle: {Math.round(activeLayer.rotation)}°</span>
            </div>
          )}
        </div>
      )}

      {/* Marquee & Lasso */}
      {(activeTool === 'marquee-rect' ||
        activeTool === 'marquee-ellipse' ||
        activeTool === 'lasso') && (
        <div className="flex items-center gap-3">
          {renderSelectionModeButtons()}
          <span className="text-[10px] text-[#505050]">
            Tip: Hold Shift to add, Alt to subtract from selection.
          </span>
        </div>
      )}

      {/* Magic Wand */}
      {activeTool === 'magic-wand' && (
        <div className="flex items-center gap-3">
          {renderSelectionModeButtons()}
          <div className="flex items-center gap-1.5">
            <label className="text-[11px]">Tolerance:</label>
            <input
              type="range"
              min={0}
              max={100}
              value={options.wandTolerance}
              onChange={(e) => onUpdateOptions({ wandTolerance: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-7 text-right font-mono-num">{options.wandTolerance}</span>
          </div>
          <label className="flex items-center gap-1 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              checked={options.wandContiguous}
              onChange={(e) => onUpdateOptions({ wandContiguous: e.target.checked })}
            />
            Contiguous
          </label>
        </div>
      )}

      {/* Crop Tool */}
      {activeTool === 'crop' && (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className="text-[11px]">Aspect Ratio:</span>
            {(['free', '1:1', '4:3', '16:9', '3:2'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onUpdateOptions({ cropAspectRatio: ratio })}
                className={`px-2 py-0.5 text-[10px] ${
                  options.cropAspectRatio === ratio ? 'ps-btn-active font-semibold' : 'ps-btn'
                }`}
              >
                {ratio === 'free' ? 'Free' : ratio}
              </button>
            ))}
          </div>

          {cropRect && (
            <div className="flex items-center gap-2 font-mono-num text-[11px]">
              <span>
                Crop Area: {Math.round(cropRect.width)} × {Math.round(cropRect.height)} px
              </span>
              <button
                type="button"
                onClick={onApplyCrop}
                className="ps-btn px-2.5 py-0.5 font-semibold text-[#0A246A]"
              >
                ✓ Apply Crop
              </button>
              <button
                type="button"
                onClick={onCancelCrop}
                className="ps-btn px-2 py-0.5 text-red-700"
              >
                ✕ Cancel
              </button>
            </div>
          )}
          {!cropRect && (
            <span className="text-[11px] text-[#505050]">
              Drag on the canvas to define crop boundaries.
            </span>
          )}
        </div>
      )}

      {/* Resize Tool Quick Bar */}
      {activeTool === 'resize' && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenResizeDialog}
            className="ps-btn px-3 py-0.5 font-semibold"
          >
            Open Resize Image Dialog...
          </button>
        </div>
      )}

      {/* Rotate Tool Quick Bar */}
      {activeTool === 'rotate' && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={onRotate90CW} className="ps-btn px-2 py-0.5">
            Rotate 90° CW
          </button>
          <button type="button" onClick={onRotate90CCW} className="ps-btn px-2 py-0.5">
            Rotate 90° CCW
          </button>
          <button type="button" onClick={onRotate180} className="ps-btn px-2 py-0.5">
            Rotate 180°
          </button>
          <button type="button" onClick={onOpenRotateDialog} className="ps-btn px-2 py-0.5">
            Custom Angle...
          </button>
        </div>
      )}

      {/* Flip Tool Quick Bar */}
      {activeTool === 'flip' && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={onFlipHorizontal} className="ps-btn px-2.5 py-0.5">
            Flip Horizontal
          </button>
          <button type="button" onClick={onFlipVertical} className="ps-btn px-2.5 py-0.5">
            Flip Vertical
          </button>
        </div>
      )}

      {/* Brush Tool */}
      {activeTool === 'brush' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Size:</label>
            <input
              type="range"
              min={1}
              max={150}
              value={options.brushSize}
              onChange={(e) => onUpdateOptions({ brushSize: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.brushSize}px</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Hardness:</label>
            <input
              type="range"
              min={0}
              max={100}
              value={options.brushHardness}
              onChange={(e) => onUpdateOptions({ brushHardness: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.brushHardness}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Opacity:</label>
            <input
              type="range"
              min={1}
              max={100}
              value={options.brushOpacity}
              onChange={(e) => onUpdateOptions({ brushOpacity: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.brushOpacity}%</span>
          </div>
        </div>
      )}

      {/* Pencil Tool */}
      {activeTool === 'pencil' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Size:</label>
            <input
              type="range"
              min={1}
              max={64}
              value={options.pencilSize}
              onChange={(e) => onUpdateOptions({ pencilSize: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.pencilSize}px</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Opacity:</label>
            <input
              type="range"
              min={1}
              max={100}
              value={options.pencilOpacity}
              onChange={(e) => onUpdateOptions({ pencilOpacity: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.pencilOpacity}%</span>
          </div>
        </div>
      )}

      {/* Eraser Tool */}
      {activeTool === 'eraser' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Size:</label>
            <input
              type="range"
              min={1}
              max={150}
              value={options.eraserSize}
              onChange={(e) => onUpdateOptions({ eraserSize: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.eraserSize}px</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Hardness:</label>
            <input
              type="range"
              min={0}
              max={100}
              value={options.eraserHardness}
              onChange={(e) => onUpdateOptions({ eraserHardness: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.eraserHardness}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Opacity:</label>
            <input
              type="range"
              min={1}
              max={100}
              value={options.eraserOpacity}
              onChange={(e) => onUpdateOptions({ eraserOpacity: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.eraserOpacity}%</span>
          </div>
        </div>
      )}

      {/* Paint Bucket */}
      {activeTool === 'bucket' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Tolerance:</label>
            <input
              type="range"
              min={0}
              max={100}
              value={options.bucketTolerance}
              onChange={(e) => onUpdateOptions({ bucketTolerance: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-8 font-mono-num">{options.bucketTolerance}</span>
          </div>
          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={options.bucketContiguous}
              onChange={(e) => onUpdateOptions({ bucketContiguous: e.target.checked })}
            />
            Contiguous
          </label>
        </div>
      )}

      {/* Gradient Tool */}
      {activeTool === 'gradient' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1">
            <span>Type:</span>
            {(['linear', 'radial'] as const).map((gt) => (
              <button
                key={gt}
                type="button"
                onClick={() => onUpdateOptions({ gradientType: gt })}
                className={`px-2 py-0.5 capitalize ${
                  options.gradientType === gt ? 'ps-btn-active font-semibold' : 'ps-btn'
                }`}
              >
                {gt}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <label>Opacity:</label>
            <input
              type="range"
              min={1}
              max={100}
              value={options.gradientOpacity}
              onChange={(e) => onUpdateOptions({ gradientOpacity: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.gradientOpacity}%</span>
          </div>
          <span className="text-[10px] text-[#505050]">
            Drag across canvas to draw Foreground → Background gradient.
          </span>
        </div>
      )}

      {/* Clone Stamp */}
      {activeTool === 'clone-stamp' && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Size:</label>
            <input
              type="range"
              min={2}
              max={120}
              value={options.brushSize}
              onChange={(e) => onUpdateOptions({ brushSize: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-8 font-mono-num">{options.brushSize}px</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Opacity:</label>
            <input
              type="range"
              min={5}
              max={100}
              value={options.brushOpacity}
              onChange={(e) => onUpdateOptions({ brushOpacity: Number(e.target.value) })}
              className="w-20 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.brushOpacity}%</span>
          </div>
          <span className="text-[11px] font-medium text-[#0A246A]">
            {options.cloneSource
              ? `Source Set: (${Math.round(options.cloneSource.x)}, ${Math.round(options.cloneSource.y)})`
              : 'Alt+Click on canvas to set clone source point'}
          </span>
        </div>
      )}

      {/* Blur / Sharpen Tool */}
      {(activeTool === 'blur-tool' || activeTool === 'sharpen-tool') && (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <label>Brush Size:</label>
            <input
              type="range"
              min={4}
              max={100}
              value={options.brushSize}
              onChange={(e) => onUpdateOptions({ brushSize: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-8 font-mono-num">{options.brushSize}px</span>
          </div>
          <div className="flex items-center gap-1.5">
            <label>Strength:</label>
            <input
              type="range"
              min={5}
              max={100}
              value={options.retouchStrength}
              onChange={(e) => onUpdateOptions({ retouchStrength: Number(e.target.value) })}
              className="w-24 accent-[#0A246A]"
            />
            <span className="w-9 font-mono-num">{options.retouchStrength}%</span>
          </div>
        </div>
      )}

      {/* Text Tool */}
      {activeTool === 'text' && (
        <div className="flex items-center gap-2.5">
          <select
            value={activeLayer?.textData?.fontFamily || options.fontFamily}
            onChange={(e) => {
              onUpdateOptions({ fontFamily: e.target.value });
              onUpdateTextLayer({ fontFamily: e.target.value });
            }}
            className="ps-bevel-in px-1.5 py-0.5 text-[11px]"
          >
            {FONT_FAMILIES.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1">
            <span>Size:</span>
            <input
              type="number"
              min={8}
              max={240}
              value={activeLayer?.textData?.fontSize || options.fontSize}
              onChange={(e) => {
                const v = Math.max(8, Number(e.target.value) || 24);
                onUpdateOptions({ fontSize: v });
                onUpdateTextLayer({ fontSize: v });
              }}
              className="ps-bevel-in w-14 px-1 py-0.5 font-mono-num"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const curr = activeLayer?.textData?.fontWeight || options.fontWeight;
              const next = curr === 'bold' ? 'normal' : 'bold';
              onUpdateOptions({ fontWeight: next });
              onUpdateTextLayer({ fontWeight: next });
            }}
            className={`px-2 py-0.5 font-bold ${
              (activeLayer?.textData?.fontWeight || options.fontWeight) === 'bold'
                ? 'ps-btn-active'
                : 'ps-btn'
            }`}
          >
            B
          </button>

          <button
            type="button"
            onClick={() => {
              const curr = activeLayer?.textData?.fontStyle || options.fontStyle;
              const next = curr === 'italic' ? 'normal' : 'italic';
              onUpdateOptions({ fontStyle: next });
              onUpdateTextLayer({ fontStyle: next });
            }}
            className={`px-2 py-0.5 italic ${
              (activeLayer?.textData?.fontStyle || options.fontStyle) === 'italic'
                ? 'ps-btn-active'
                : 'ps-btn'
            }`}
          >
            I
          </button>

          {(['left', 'center', 'right'] as const).map((align) => (
            <button
              key={align}
              type="button"
              onClick={() => {
                onUpdateOptions({ textAlign: align });
                onUpdateTextLayer({ textAlign: align });
              }}
              className={`px-2 py-0.5 capitalize ${
                (activeLayer?.textData?.textAlign || options.textAlign) === align
                  ? 'ps-btn-active font-semibold'
                  : 'ps-btn'
              }`}
            >
              {align}
            </button>
          ))}
        </div>
      )}

      {/* Shape Tool */}
      {activeTool === 'shape' && (
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span>Shape:</span>
            {(
              [
                { id: 'rect', label: 'Rect' },
                { id: 'rounded-rect', label: 'Rounded' },
                { id: 'circle', label: 'Circle/Ellipse' },
                { id: 'line', label: 'Line' },
              ] as { id: ShapeType; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  onUpdateOptions({ shapeType: s.id });
                  onUpdateShapeLayer({ shapeType: s.id });
                }}
                className={`px-2 py-0.5 ${
                  (activeLayer?.shapeData?.shapeType || options.shapeType) === s.id
                    ? 'ps-btn-active font-semibold'
                    : 'ps-btn'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={activeLayer?.shapeData?.fillEnabled ?? options.shapeFillEnabled}
              onChange={(e) => {
                onUpdateOptions({ shapeFillEnabled: e.target.checked });
                onUpdateShapeLayer({ fillEnabled: e.target.checked });
              }}
            />
            Fill
          </label>

          <input
            type="color"
            value={activeLayer?.shapeData?.fill || options.shapeFill}
            onChange={(e) => {
              onUpdateOptions({ shapeFill: e.target.value });
              onUpdateShapeLayer({ fill: e.target.value });
            }}
            className="w-5 h-5 cursor-pointer"
          />

          <div className="flex items-center gap-1">
            <span>Stroke:</span>
            <input
              type="color"
              value={activeLayer?.shapeData?.stroke || options.shapeStroke}
              onChange={(e) => {
                onUpdateOptions({ shapeStroke: e.target.value });
                onUpdateShapeLayer({ stroke: e.target.value });
              }}
              className="w-5 h-5 cursor-pointer"
            />
            <input
              type="number"
              min={0}
              max={40}
              value={activeLayer?.shapeData?.strokeWidth ?? options.shapeStrokeWidth}
              onChange={(e) => {
                const v = Math.max(0, Number(e.target.value));
                onUpdateOptions({ shapeStrokeWidth: v });
                onUpdateShapeLayer({ strokeWidth: v });
              }}
              className="ps-bevel-in w-12 px-1 py-0.5 font-mono-num"
            />
            <span>px</span>
          </div>
        </div>
      )}

      {/* Zoom & Hand */}
      {(activeTool === 'zoom' || activeTool === 'hand') && (
        <div className="flex items-center gap-2">
          <button type="button" onClick={onZoomIn} className="ps-btn px-2 py-0.5">
            Zoom In (+)
          </button>
          <button type="button" onClick={onZoomOut} className="ps-btn px-2 py-0.5">
            Zoom Out (-)
          </button>
          <button type="button" onClick={onZoom100} className="ps-btn px-2 py-0.5">
            100%
          </button>
          <button type="button" onClick={onZoomFit} className="ps-btn px-2 py-0.5">
            Fit to Screen
          </button>
        </div>
      )}
    </div>
  );
};
