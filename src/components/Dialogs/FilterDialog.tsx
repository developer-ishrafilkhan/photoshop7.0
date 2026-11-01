import React, { useState, useEffect } from 'react';
import { FilterType } from '../../types/editor';

interface FilterDialogProps {
  filterType: FilterType;
  onPreviewChange: (filterType: FilterType, intensity: number, enabled: boolean) => void;
  onApply: (filterType: FilterType, intensity: number) => void;
  onCancel: () => void;
}

const FILTER_TITLES: Record<FilterType, string> = {
  'gaussian-blur': 'Gaussian Blur',
  'motion-blur': 'Motion Blur',
  sharpen: 'Sharpen',
  pixelate: 'Pixelate',
  grayscale: 'Grayscale Filter',
  sepia: 'Sepia Tone',
};

export const FilterDialog: React.FC<FilterDialogProps> = ({
  filterType,
  onPreviewChange,
  onApply,
  onCancel,
}) => {
  const [intensity, setIntensity] = useState(40);
  const [preview, setPreview] = useState(true);

  useEffect(() => {
    onPreviewChange(filterType, intensity, preview);
  }, [filterType, intensity, preview, onPreviewChange]);

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[360px] ps-bevel-out shadow-xl">
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Filter: {FILTER_TITLES[filterType]}</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-3 text-[11px]">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="font-medium">Intensity / Amount:</label>
              <span className="font-mono-num">{intensity}%</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={intensity}
              onChange={(e) => setIntensity(Number(e.target.value))}
              className="w-full accent-[#0A246A]"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-[#0A246A]">
              <input
                type="checkbox"
                checked={preview}
                onChange={(e) => setPreview(e.target.checked)}
              />
              <span>Live Canvas Preview</span>
            </label>
          </div>

          <div className="pt-2 border-t border-[#808080] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="ps-btn px-4 py-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onApply(filterType, intensity)}
              className="ps-btn px-4 py-1 font-bold text-[#0A246A]"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
