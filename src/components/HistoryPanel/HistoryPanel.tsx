import React from 'react';
import { Undo2, Redo2, History } from 'lucide-react';
import { HistoryEntry } from '../../types/editor';

interface HistoryPanelProps {
  history: HistoryEntry[];
  historyIndex: number;
  onJumpToHistory: (index: number) => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  history,
  historyIndex,
  onJumpToHistory,
  onUndo,
  onRedo,
}) => {
  return (
    <section className="ps-bevel-out flex flex-col h-[175px] shrink-0 overflow-hidden">
      {/* Header */}
      <div className="h-[20px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold shrink-0">
        <span className="flex items-center gap-1">
          <History className="w-3 h-3" />
          <span>History</span>
        </span>
        <span className="font-mono-num text-[10px] opacity-90">
          {historyIndex + 1}/{history.length}
        </span>
      </div>

      {/* History List */}
      <div className="flex-1 ps-panel-well m-1 overflow-y-auto divide-y divide-[#808080]">
        {history.map((entry, idx) => {
          const isCurrent = idx === historyIndex;
          const isFuture = idx > historyIndex;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => onJumpToHistory(idx)}
              className={`w-full px-2 py-1 text-left text-[11px] flex items-center justify-between ${
                isCurrent
                  ? 'bg-[#0A246A] text-white font-semibold'
                  : isFuture
                    ? 'bg-[#E2DFD7] text-[#808080] italic hover:bg-[#D8D5CD]'
                    : 'bg-[#ECE9D8] text-[#111111] hover:bg-[#DFDCD5]'
              }`}
            >
              <span className="truncate">{entry.label}</span>
              <span className="text-[9px] font-mono-num opacity-75 ml-2 shrink-0">
                #{idx + 1}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom Controls */}
      <div className="h-[24px] px-1.5 border-t border-[#808080] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={historyIndex <= 0}
          className="ps-btn px-2 py-0.5 text-[10px] flex items-center gap-1 disabled:opacity-40"
        >
          <Undo2 className="w-3 h-3" />
          <span>Step Back</span>
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={historyIndex >= history.length - 1}
          className="ps-btn px-2 py-0.5 text-[10px] flex items-center gap-1 disabled:opacity-40"
        >
          <span>Step Forward</span>
          <Redo2 className="w-3 h-3" />
        </button>
      </div>
    </section>
  );
};
