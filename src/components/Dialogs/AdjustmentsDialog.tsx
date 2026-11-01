import React, { useState, useEffect } from 'react';
import { AdjustmentValues } from '../../types/editor';

interface AdjustmentsDialogProps {
  onPreviewChange: (values: AdjustmentValues | null) => void;
  onApply: (values: AdjustmentValues) => void;
  onCancel: () => void;
}

const DEFAULT_ADJUSTMENTS: AdjustmentValues = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  grayscale: false,
  invert: false,
};

export const AdjustmentsDialog: React.FC<AdjustmentsDialogProps> = ({
  onPreviewChange,
  onApply,
  onCancel,
}) => {
  const [values, setValues] = useState<AdjustmentValues>(DEFAULT_ADJUSTMENTS);
  const [livePreview, setLivePreview] = useState(true);

  useEffect(() => {
    if (livePreview) {
      onPreviewChange(values);
    } else {
      onPreviewChange(null);
    }
  }, [values, livePreview, onPreviewChange]);

  const updateField = <K extends keyof AdjustmentValues>(
    key: K,
    val: AdjustmentValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="fixed inset-0 bg-black/35 flex items-center justify-center z-50">
      <div className="w-[410px] ps-bevel-out shadow-xl">
        {/* Classic Titlebar */}
        <div className="h-[22px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
          <span>Image Adjustments</span>
          <button
            type="button"
            onClick={onCancel}
            className="ps-btn w-4 h-4 flex items-center justify-center text-[10px] text-black leading-none"
          >
            ✕
          </button>
        </div>

        <div className="p-3 space-y-3 text-[11px]">
          {/* Sliders */}
          {(
            [
              { key: 'brightness', label: 'Brightness', min: -100, max: 100 },
              { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
              { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
              { key: 'hue', label: 'Hue Shift (°)', min: -180, max: 180 },
              { key: 'exposure', label: 'Exposure', min: -100, max: 100 },
            ] as const
          ).map((slider) => (
            <div key={slider.key} className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-medium">{slider.label}:</label>
                <span className="font-mono-num">
                  {values[slider.key] > 0 ? `+${values[slider.key]}` : values[slider.key]}
                </span>
              </div>
              <input
                type="range"
                min={slider.min}
                max={slider.max}
                value={values[slider.key]}
                onChange={(e) => updateField(slider.key, Number(e.target.value))}
                className="w-full accent-[#0A246A]"
              />
            </div>
          ))}

          {/* Checkboxes */}
          <div className="pt-2 border-t border-[#808080] flex items-center justify-between">
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={values.grayscale}
                  onChange={(e) => updateField('grayscale', e.target.checked)}
                />
                <span>Grayscale</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={values.invert}
                  onChange={(e) => updateField('invert', e.target.checked)}
                />
                <span>Invert Colors</span>
              </label>
            </div>

            <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-[#0A246A]">
              <input
                type="checkbox"
                checked={livePreview}
                onChange={(e) => setLivePreview(e.target.checked)}
              />
              <span>Preview</span>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 border-t border-[#808080] flex items-center justify-between">
            <button
              type="button"
              onClick={() => setValues(DEFAULT_ADJUSTMENTS)}
              className="ps-btn px-3 py-1"
            >
              Reset
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="ps-btn px-4 py-1"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onApply(values)}
                className="ps-btn px-4 py-1 font-bold text-[#0A246A]"
              >
                OK / Apply
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
