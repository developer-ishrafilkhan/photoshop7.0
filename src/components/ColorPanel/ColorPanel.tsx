import React, { useState } from 'react';

interface ColorPanelProps {
  foregroundColor: string;
  backgroundColor: string;
  onChangeForeground: (hex: string) => void;
  onChangeBackground: (hex: string) => void;
}

const CLASSIC_SWATCHES = [
  '#000000', '#333333', '#666666', '#999999', '#CCCCCC', '#FFFFFF',
  '#FF0000', '#FF6600', '#FFCC00', '#FFFF00', '#99FF00', '#00FF00',
  '#00FF99', '#00FFFF', '#0099FF', '#0000FF', '#6600FF', '#CC00FF',
  '#FF00FF', '#FF0066', '#990000', '#993300', '#996600', '#666600',
  '#006600', '#006666', '#003366', '#000066', '#330066', '#660066',
  '#F4A261', '#E76F51', '#2A9D8F', '#264653', '#E9C46A', '#8ECAE6',
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) || 0;
  const g = parseInt(clean.substring(2, 4), 16) || 0;
  const b = parseInt(clean.substring(4, 6), 16) || 0;
  return { r, g, b };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export const ColorPanel: React.FC<ColorPanelProps> = ({
  foregroundColor,
  backgroundColor,
  onChangeForeground,
  onChangeBackground,
}) => {
  const [target, setTarget] = useState<'fg' | 'bg'>('fg');
  const activeHex = target === 'fg' ? foregroundColor : backgroundColor;
  const setActiveHex = target === 'fg' ? onChangeForeground : onChangeBackground;
  const rgb = hexToRgb(activeHex);
  // Partial text while typing; null shows the current color
  const [hexDraft, setHexDraft] = useState<string | null>(null);

  return (
    <section className="ps-bevel-out flex flex-col shrink-0">
      {/* Classic Palette Header */}
      <div className="h-[20px] ps-titlebar px-2 flex items-center justify-between text-[11px] font-bold">
        <span>Color & Swatches</span>
        <span className="font-mono-num text-[10px] opacity-90">{activeHex}</span>
      </div>

      <div className="p-2 space-y-2">
        {/* FG / BG Target Selector + RGB Sliders */}
        <div className="flex items-center gap-2">
          <div className="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setTarget('fg')}
              className={`px-1.5 py-0.5 text-[10px] flex items-center gap-1.5 ${
                target === 'fg' ? 'ps-btn-active font-bold' : 'ps-btn'
              }`}
            >
              <span
                className="w-3 h-3 border border-[#404040] inline-block"
                style={{ backgroundColor: foregroundColor }}
              />
              <span>FG</span>
            </button>
            <button
              type="button"
              onClick={() => setTarget('bg')}
              className={`px-1.5 py-0.5 text-[10px] flex items-center gap-1.5 ${
                target === 'bg' ? 'ps-btn-active font-bold' : 'ps-btn'
              }`}
            >
              <span
                className="w-3 h-3 border border-[#404040] inline-block"
                style={{ backgroundColor }}
              />
              <span>BG</span>
            </button>
          </div>

          {/* RGB Sliders */}
          <div className="flex-1 space-y-1 text-[10px] font-mono-num">
            {(['r', 'g', 'b'] as const).map((channel) => (
              <div key={channel} className="flex items-center gap-1.5">
                <span className="w-3 uppercase font-bold">{channel}</span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb[channel]}
                  onChange={(e) => {
                    const next = { ...rgb, [channel]: Number(e.target.value) };
                    setActiveHex(rgbToHex(next.r, next.g, next.b));
                  }}
                  className="flex-1 h-2.5 accent-[#0A246A]"
                />
                <span className="w-6 text-right">{rgb[channel]}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Hex Input + Native Color Picker */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#808080]">
          <div className="flex items-center gap-1">
            <span className="text-[10px] text-[#404040]">Hex:</span>
            <input
              type="text"
              value={hexDraft ?? activeHex}
              maxLength={7}
              onChange={(e) => {
                const val = e.target.value.toUpperCase();
                setHexDraft(val);
                if (/^#?[0-9A-F]{6}$/.test(val)) {
                  setActiveHex(val.startsWith('#') ? val : `#${val}`);
                }
              }}
              onBlur={() => setHexDraft(null)}
              className="ps-bevel-in w-20 px-1.5 py-0.5 text-[10px] font-mono-num"
            />
          </div>
          <label className="ps-btn px-2 py-0.5 text-[10px] cursor-pointer">
            Picker...
            <input
              type="color"
              value={activeHex}
              onChange={(e) => setActiveHex(e.target.value.toUpperCase())}
              className="sr-only"
            />
          </label>
        </div>

        {/* Classic Swatch Grid */}
        <div className="ps-panel-well p-1 grid grid-cols-12 gap-0.5">
          {CLASSIC_SWATCHES.map((swatch, idx) => (
            <button
              key={idx}
              type="button"
              title={`Left-click: Foreground (${swatch}) | Alt+Click: Background`}
              onClick={(e) => {
                if (e.altKey) {
                  onChangeBackground(swatch);
                } else {
                  setActiveHex(swatch);
                }
              }}
              className="h-3.5 w-full border border-[#404040] hover:scale-110 transition-transform"
              style={{ backgroundColor: swatch }}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
