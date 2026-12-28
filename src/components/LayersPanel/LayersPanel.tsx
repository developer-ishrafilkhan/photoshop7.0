import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Unlock,
  PlusSquare,
  ImagePlus,
  Copy,
  Trash2,
  ArrowDownToLine,
  Layers,
  Edit2,
} from 'lucide-react';
import { Layer } from '../../types/editor';

interface LayersPanelProps {
  docId: string;
  layers: Layer[];
  activeLayerId: string;
  onSelectLayer: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onToggleLock: (id: string) => void;
  onChangeOpacity: (id: string, opacity: number) => void;
  onCommitOpacity: (id: string) => void;
  onRenameLayer: (id: string, newName: string) => void;
  onReorderLayers: (fromIndex: number, toIndex: number) => void;
  onNewLayer: () => void;
  onAddImageAsLayer: () => void;
  onDuplicateLayer: () => void;
  onDeleteLayer: () => void;
  onMergeDown: () => void;
  onFlattenImage: () => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  docId,
  layers,
  activeLayerId,
  onSelectLayer,
  onToggleVisibility,
  onToggleLock,
  onChangeOpacity,
  onCommitOpacity,
  onRenameLayer,
  onReorderLayers,
  onNewLayer,
  onAddImageAsLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMergeDown,
  onFlattenImage,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const activeLayer = layers.find((l) => l.id === activeLayerId);

  // Display top-to-bottom in UI (reverse of render order)
  const displayLayers = [...layers].map((layer, index) => ({ layer, index })).reverse();

  const startRename = (layer: Layer) => {
    setEditingId(layer.id);
    setEditName(layer.name);
  };

  const commitRename = (id: string) => {
    const name = editName.trim();
    if (name && name !== layers.find((l) => l.id === id)?.name) {
      onRenameLayer(id, name);
    }
    setEditingId(null);
  };

  return (
    <section className="ps-bevel-out flex flex-col flex-1 min-h-[210px] overflow-hidden">
      {/* Palette Header */}
      <div className="h-[20px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold shrink-0">
        <span>Layers</span>
        <span className="font-mono-num text-[10px] opacity-90">{layers.length}</span>
      </div>

      {/* Opacity & Lock Bar */}
      <div className="px-2 py-1.5 border-b border-[#808080] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px]">Opacity:</span>
          <input
            type="range"
            min={0}
            max={100}
            disabled={!activeLayer || activeLayer.locked}
            value={activeLayer ? activeLayer.opacity : 100}
            onChange={(e) => {
              if (activeLayer) onChangeOpacity(activeLayer.id, Number(e.target.value));
            }}
            onPointerUp={() => activeLayer && onCommitOpacity(activeLayer.id)}
            onKeyUp={() => activeLayer && onCommitOpacity(activeLayer.id)}
            onBlur={() => activeLayer && onCommitOpacity(activeLayer.id)}
            className="w-20 accent-[#0A246A]"
          />
          <span className="w-8 text-right font-mono-num text-[10px]">
            {activeLayer ? activeLayer.opacity : 100}%
          </span>
        </div>

        {activeLayer && (
          <button
            type="button"
            title={activeLayer.locked ? 'Unlock Layer (/)' : 'Lock Layer (/)'}
            onClick={() => onToggleLock(activeLayer.id)}
            className={`px-1.5 py-0.5 text-[10px] flex items-center gap-1 ${
              activeLayer.locked ? 'ps-btn-active text-[#0A246A]' : 'ps-btn'
            }`}
          >
            {activeLayer.locked ? (
              <Lock className="w-3 h-3" />
            ) : (
              <Unlock className="w-3 h-3" />
            )}
          </button>
        )}
      </div>

      {/* Layer Stack List */}
      <div className="flex-1 ps-panel-well m-1 overflow-y-auto divide-y divide-[#808080]">
        {displayLayers.map(({ layer, index }) => {
          const isSelected = layer.id === activeLayerId;
          return (
            <div
              key={layer.id}
              draggable
              title="Drag up/down to reorder layers, or drag onto another Document Tab / Split Canvas to copy layer there"
              onDragStart={(e) => {
                setDraggedIdx(index);
                e.dataTransfer.setData(
                  'application/x-pixelforge-layer',
                  JSON.stringify({ docId, layerId: layer.id })
                );
                e.dataTransfer.effectAllowed = 'copyMove';
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.stopPropagation();
                if (draggedIdx !== null && draggedIdx !== index) {
                  onReorderLayers(draggedIdx, index);
                }
                setDraggedIdx(null);
              }}
              onClick={() => onSelectLayer(layer.id)}
              className={`h-[36px] px-1.5 flex items-center gap-1.5 cursor-pointer select-none ${
                isSelected
                  ? 'bg-[#0A246A] text-white'
                  : 'bg-[#ECE9D8] text-[#111111] hover:bg-[#DFDCD5]'
              }`}
            >
              {/* Visibility Eye Button */}
              <button
                type="button"
                title="Toggle Layer Visibility"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisibility(layer.id);
                }}
                className="w-5 h-5 ps-btn flex items-center justify-center shrink-0"
              >
                {layer.visible ? (
                  <Eye className="w-3 h-3 text-[#111111]" />
                ) : (
                  <EyeOff className="w-3 h-3 text-[#808080]" />
                )}
              </button>

              {/* Layer Thumbnail */}
              <div className="w-9 h-7 ps-checkerboard border border-[#404040] flex items-center justify-center overflow-hidden shrink-0">
                {layer.thumbnailUrl && (
                  <img
                    src={layer.thumbnailUrl}
                    alt={layer.name}
                    referrerPolicy="no-referrer"
                    className="max-w-full max-h-full object-contain"
                  />
                )}
              </div>

              {/* Layer Name / Inline Edit */}
              <div
                className="flex-1 min-w-0 flex flex-col justify-center"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  startRename(layer);
                }}
              >
                {editingId === layer.id ? (
                  <input
                    type="text"
                    autoFocus
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    onBlur={() => commitRename(layer.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(layer.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="ps-bevel-in px-1 py-0 text-[11px] text-[#111111] w-full"
                  />
                ) : (
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-medium">
                      {layer.name}
                    </span>
                    <span
                      className={`text-[9px] uppercase font-mono-num shrink-0 ${
                        isSelected ? 'text-white/80' : 'text-[#505050]'
                      }`}
                    >
                      {layer.type === 'background' ? 'BG' : layer.type}
                    </span>
                  </div>
                )}
              </div>

              {/* Rename & Lock Quick Icons */}
              <button
                type="button"
                title="Rename Layer"
                onClick={(e) => {
                  e.stopPropagation();
                  startRename(layer);
                }}
                className={`p-0.5 hover:opacity-100 opacity-70 ${
                  isSelected ? 'text-white' : 'text-[#333333]'
                }`}
              >
                <Edit2 className="w-2.5 h-2.5" />
              </button>

              {layer.locked && (
                <Lock
                  className={`w-3 h-3 shrink-0 ${
                    isSelected ? 'text-white' : 'text-[#404040]'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom Action Bar */}
      <div className="h-[26px] px-1.5 border-t border-[#808080] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="New Blank Raster Layer (Ctrl+Shift+N)"
            onClick={onNewLayer}
            className="ps-btn p-1"
          >
            <PlusSquare className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Add Image File as New Layer in Current Canvas (Ctrl+Shift+O)"
            onClick={onAddImageAsLayer}
            className="ps-btn p-1 text-[#0A246A]"
          >
            <ImagePlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Duplicate Layer / Selection via Copy (Ctrl+J)"
            onClick={onDuplicateLayer}
            className="ps-btn p-1"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Merge Selected Layer Down (Ctrl+E)"
            onClick={onMergeDown}
            disabled={layers.findIndex((l) => l.id === activeLayerId) <= 0}
            className="ps-btn p-1 disabled:opacity-40"
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title="Flatten Image (Ctrl+Shift+E)"
            onClick={onFlattenImage}
            disabled={layers.length <= 1}
            className="ps-btn p-1 disabled:opacity-40"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          title="Delete Layer (Del)"
          onClick={onDeleteLayer}
          disabled={layers.length <= 1}
          className="ps-btn p-1 text-red-800 disabled:opacity-40"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </section>
  );
};
