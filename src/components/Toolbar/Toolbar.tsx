import React from 'react';
import {
  Move,
  SquareDashedMousePointer,
  CircleDashed,
  Lasso,
  Wand2,
  Crop,
  Maximize2,
  RotateCw,
  FlipHorizontal2,
  Scaling,
  Brush,
  Pencil,
  Eraser,
  PaintBucket,
  Blend,
  Stamp,
  Droplet,
  Triangle,
  Type,
  Shapes,
  Pipette,
  Hand,
  ZoomIn,
  ArrowLeftRight,
  RotateCcw,
} from 'lucide-react';
import { ToolId } from '../../types/editor';

interface ToolbarProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  foregroundColor: string;
  backgroundColor: string;
  onChangeForeground: (color: string) => void;
  onChangeBackground: (color: string) => void;
  onSwapColors: () => void;
  onResetColors: () => void;
  onTriggerResizeDialog: () => void;
  onTriggerRotateDialog: () => void;
  onTriggerFlipHorizontal: () => void;
}

interface ToolButtonDef {
  id: ToolId;
  name: string;
  shortcut: string;
  icon: React.ReactNode;
  group: string;
  immediateAction?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  onSelectTool,
  foregroundColor,
  backgroundColor,
  onChangeForeground,
  onChangeBackground,
  onSwapColors,
  onResetColors,
}) => {
  const tools: ToolButtonDef[] = [
    // A. Selection & Movement
    { id: 'move', name: 'Move Tool', shortcut: 'V', icon: <Move className="w-3.5 h-3.5" />, group: 'select' },
    { id: 'marquee-rect', name: 'Rectangular Marquee', shortcut: 'M', icon: <SquareDashedMousePointer className="w-3.5 h-3.5" />, group: 'select' },
    { id: 'marquee-ellipse', name: 'Elliptical Marquee', shortcut: 'M', icon: <CircleDashed className="w-3.5 h-3.5" />, group: 'select' },
    { id: 'lasso', name: 'Lasso Tool', shortcut: 'L', icon: <Lasso className="w-3.5 h-3.5" />, group: 'select' },
    { id: 'magic-wand', name: 'Magic Wand', shortcut: 'W', icon: <Wand2 className="w-3.5 h-3.5" />, group: 'select' },
    { id: 'crop', name: 'Crop Tool', shortcut: 'C', icon: <Crop className="w-3.5 h-3.5" />, group: 'transform' },

    // B. Crop & Transformation
    { id: 'transform', name: 'Transform Layer/Object', shortcut: 'Ctrl+T', icon: <Scaling className="w-3.5 h-3.5" />, group: 'transform' },
    { id: 'resize', name: 'Resize Image', shortcut: '', icon: <Maximize2 className="w-3.5 h-3.5" />, group: 'transform' },
    { id: 'rotate', name: 'Rotate Image/Layer', shortcut: '', icon: <RotateCw className="w-3.5 h-3.5" />, group: 'transform' },
    { id: 'flip', name: 'Flip Horizontal/Vertical', shortcut: '', icon: <FlipHorizontal2 className="w-3.5 h-3.5" />, group: 'transform' },

    // C. Painting & Erasing
    { id: 'brush', name: 'Brush Tool', shortcut: 'B', icon: <Brush className="w-3.5 h-3.5" />, group: 'paint' },
    { id: 'pencil', name: 'Pencil Tool', shortcut: 'B', icon: <Pencil className="w-3.5 h-3.5" />, group: 'paint' },
    { id: 'eraser', name: 'Eraser Tool', shortcut: 'E', icon: <Eraser className="w-3.5 h-3.5" />, group: 'paint' },
    { id: 'bucket', name: 'Paint Bucket', shortcut: 'G', icon: <PaintBucket className="w-3.5 h-3.5" />, group: 'paint' },
    { id: 'gradient', name: 'Gradient Tool', shortcut: 'G', icon: <Blend className="w-3.5 h-3.5" />, group: 'paint' },

    // D. Basic Retouching
    { id: 'clone-stamp', name: 'Clone Stamp (Alt+Click source)', shortcut: 'S', icon: <Stamp className="w-3.5 h-3.5" />, group: 'retouch' },
    { id: 'blur-tool', name: 'Blur Tool', shortcut: '', icon: <Droplet className="w-3.5 h-3.5" />, group: 'retouch' },
    { id: 'sharpen-tool', name: 'Sharpen Tool', shortcut: '', icon: <Triangle className="w-3.5 h-3.5" />, group: 'retouch' },

    // E. Text & Shapes
    { id: 'text', name: 'Text Tool', shortcut: 'T', icon: <Type className="w-3.5 h-3.5" />, group: 'vector' },
    { id: 'shape', name: 'Shape Tool', shortcut: 'U', icon: <Shapes className="w-3.5 h-3.5" />, group: 'vector' },

    // F. Color & Navigation
    { id: 'eyedropper', name: 'Eyedropper Tool', shortcut: 'I', icon: <Pipette className="w-3.5 h-3.5" />, group: 'color' },
    { id: 'hand', name: 'Hand Tool (Pan)', shortcut: 'Space', icon: <Hand className="w-3.5 h-3.5" />, group: 'color' },
    { id: 'zoom', name: 'Zoom Tool', shortcut: 'Z', icon: <ZoomIn className="w-3.5 h-3.5" />, group: 'color' },
  ];

  return (
    <aside className="w-[58px] ps-bevel-out flex flex-col items-center py-1 px-1 select-none shrink-0 z-30">
      {/* Classic PS 7.0 Mini Palette Title Gripper */}
      <div className="w-full h-3 ps-titlebar mb-1 flex items-center justify-center">
        <div className="w-8 h-[2px] bg-white/60" />
      </div>

      {/* 2-Column Tool Grid */}
      <div className="grid grid-cols-2 gap-0.5 w-full">
        {tools.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              title={`${tool.name}${tool.shortcut ? ` (${tool.shortcut})` : ''}`}
              onClick={() => onSelectTool(tool.id)}
              className={`h-[24px] flex items-center justify-center relative ${
                isActive ? 'ps-btn-active text-[#0A246A]' : 'ps-btn text-[#111111]'
              }`}
            >
              {tool.icon}
              {/* Classic tiny corner triangle indicator */}
              <span className="absolute bottom-0.5 right-0.5 w-0 h-0 border-l-[3px] border-l-transparent border-b-[3px] border-b-[#404040]" />
            </button>
          );
        })}
      </div>

      <div className="w-full my-1.5 border-t border-[#808080] border-b border-b-white" />

      {/* Classic Overlapping Foreground & Background Color Swatches */}
      <div className="w-full flex flex-col items-center">
        <div className="relative w-11 h-11">
          {/* Default Black/White Reset Button (Bottom-Left) */}
          <button
            type="button"
            title="Default Foreground and Background Colors (D)"
            onClick={onResetColors}
            className="absolute bottom-0 left-0 w-3.5 h-3.5 flex items-center justify-center hover:opacity-80"
          >
            <RotateCcw className="w-2.5 h-2.5 text-[#111111]" />
          </button>

          {/* Swap Foreground/Background Button (Top-Right) */}
          <button
            type="button"
            title="Switch Foreground and Background Colors (X)"
            onClick={onSwapColors}
            className="absolute top-0 right-0 w-3.5 h-3.5 flex items-center justify-center hover:opacity-80"
          >
            <ArrowLeftRight className="w-2.5 h-2.5 text-[#111111]" />
          </button>

          {/* Background Color Swatch (Bottom-Right) */}
          <label
            title={`Set Background Color (${backgroundColor})`}
            className="absolute bottom-0.5 right-0.5 w-6 h-6 ps-bevel-out p-0.5 cursor-pointer"
          >
            <div
              className="w-full h-full border border-[#404040]"
              style={{ backgroundColor }}
            />
            <input
              type="color"
              value={backgroundColor}
              onChange={(e) => onChangeBackground(e.target.value.toUpperCase())}
              className="sr-only"
            />
          </label>

          {/* Foreground Color Swatch (Top-Left, Overlapping) */}
          <label
            title={`Set Foreground Color (${foregroundColor})`}
            className="absolute top-0.5 left-0.5 w-6 h-6 ps-bevel-out p-0.5 cursor-pointer z-10"
          >
            <div
              className="w-full h-full border border-[#404040]"
              style={{ backgroundColor: foregroundColor }}
            />
            <input
              type="color"
              value={foregroundColor}
              onChange={(e) => onChangeForeground(e.target.value.toUpperCase())}
              className="sr-only"
            />
          </label>
        </div>
      </div>
    </aside>
  );
};
