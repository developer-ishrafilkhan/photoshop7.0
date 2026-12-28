import React, { useState } from 'react';
import { Columns2, ImagePlus, Plus, X } from 'lucide-react';
import { EditorDocument } from '../../types/editor';

interface DocumentTabsProps {
  documents: EditorDocument[];
  activeDocId: string;
  onSelectDoc: (id: string) => void;
  onCloseDoc: (id: string, e: React.MouseEvent) => void;
  onNewDoc: () => void;
  onAddImageAsLayer: () => void;
  isSplitView: boolean;
  onToggleSplitView: () => void;
  onDropLayerOnTab: (sourceDocId: string, sourceLayerId: string, targetDocId: string) => void;
  onDropFilesNewTab: (files: FileList) => void;
}

export const DocumentTabs: React.FC<DocumentTabsProps> = ({
  documents,
  activeDocId,
  onSelectDoc,
  onCloseDoc,
  onNewDoc,
  onAddImageAsLayer,
  isSplitView,
  onToggleSplitView,
  onDropLayerOnTab,
  onDropFilesNewTab,
}) => {
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0 && !dragOverTabId) {
          e.preventDefault();
          onDropFilesNewTab(e.dataTransfer.files);
        }
      }}
      className="h-[27px] bg-[#A8A49C] border-b border-[#404040] flex items-center justify-between px-1 gap-1 overflow-x-auto select-none shrink-0"
    >
      {/* Left: Open Document Tabs */}
      <div className="flex items-end h-full gap-1 overflow-x-auto">
        {documents.map((doc) => {
          const isActive = doc.id === activeDocId;
          const isDropTarget = dragOverTabId === doc.id;
          return (
            <div
              key={doc.id}
              onClick={() => onSelectDoc(doc.id)}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dragOverTabId !== doc.id) setDragOverTabId(doc.id);
              }}
              onDragLeave={() => {
                if (dragOverTabId === doc.id) setDragOverTabId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragOverTabId(null);
                const payload = e.dataTransfer.getData('application/x-pixelforge-layer');
                if (payload) {
                  try {
                    const parsed = JSON.parse(payload) as { docId: string; layerId: string };
                    if (parsed.docId && parsed.layerId && parsed.docId !== doc.id) {
                      onDropLayerOnTab(parsed.docId, parsed.layerId, doc.id);
                      return;
                    }
                  } catch {
                    // ignore
                  }
                }
                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                  onDropFilesNewTab(e.dataTransfer.files);
                }
              }}
              title="Click to switch tab, or drag & drop any layer here from another tab"
              className={`h-[24px] px-2.5 flex items-center gap-2 cursor-pointer text-[11px] shrink-0 transition-colors ${
                isDropTarget
                  ? 'bg-[#0A246A] text-white font-bold ring-1 ring-white'
                  : isActive
                    ? 'ps-bevel-out font-semibold text-[#0A246A]'
                    : 'bg-[#C4C0B8] text-[#333333] border-t border-l border-r border-[#808080] hover:bg-[#D0CCC4]'
              }`}
            >
              <span className="truncate max-w-[160px]">
                {doc.name}
                {doc.isDirty ? ' *' : ''}
              </span>
              <span className="text-[10px] opacity-70 font-mono-num">
                @ {Math.round(doc.zoom * 100)}%
              </span>
              {documents.length > 1 && (
                <button
                  type="button"
                  title="Close Document (Ctrl+W)"
                  onClick={(e) => onCloseDoc(doc.id, e)}
                  className="w-3.5 h-3.5 flex items-center justify-center hover:bg-red-700 hover:text-white rounded-xs"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          title="New Canvas Document (Ctrl+N)"
          onClick={onNewDoc}
          className="h-[21px] px-2 mb-0.5 ps-btn flex items-center gap-1 text-[10px] shrink-0"
        >
          <Plus className="w-3 h-3" />
          <span>New Tab</span>
        </button>
      </div>

      {/* Right: Multi-Layer Image Import & Multi-Tab Split View Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          title="Add Image(s) as New Editable Layer(s) in Current Canvas (Ctrl+Shift+O)"
          onClick={onAddImageAsLayer}
          className="h-[21px] px-2 ps-btn flex items-center gap-1 text-[10px] font-semibold text-[#0A246A] shrink-0"
        >
          <ImagePlus className="w-3 h-3" />
          <span>+ Add Image Layer</span>
        </button>

        {documents.length > 1 && (
          <button
            type="button"
            title="Show Multiple Tabs Side-by-Side in 1 Workspace so you can drag & drop layers directly between canvases"
            onClick={onToggleSplitView}
            className={`h-[21px] px-2 flex items-center gap-1 text-[10px] font-semibold shrink-0 ${
              isSplitView ? 'ps-btn-active text-[#0A246A]' : 'ps-btn'
            }`}
          >
            <Columns2 className="w-3 h-3" />
            <span>{isSplitView ? 'Single Tab View' : 'Split / Tile Tabs'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
