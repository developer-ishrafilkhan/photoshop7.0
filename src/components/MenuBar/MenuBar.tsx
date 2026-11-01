import React, { useState, useEffect, useRef } from 'react';
import { FilterType } from '../../types/editor';

interface MenuBarProps {
  onNewDocument: () => void;
  onOpenImage: () => void;
  onPlaceImageAsLayer: () => void;
  onOpenRecentProjects: () => void;
  onImportProjectFile: () => void;
  onSaveProject: () => void;
  onExportProjectFile: () => void;
  onExportImage: () => void;
  onCloseActiveTab: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onCut: () => void;
  onCopy: () => void;
  onCopyMerged: () => void;
  onPaste: () => void;
  onPasteInPlace: () => void;
  onDeleteSelection: () => void;
  onFillSelection: (useForeground: boolean) => void;
  onFreeTransform: () => void;
  onResizeDialog: () => void;
  onRotateDialog: () => void;
  onRotate90CW: () => void;
  onRotate90CCW: () => void;
  onRotate180: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onAdjustmentsDialog: () => void;
  onQuickGrayscale: () => void;
  onQuickInvert: () => void;
  onNewLayer: () => void;
  onDuplicateLayer: () => void;
  onLayerViaCut: () => void;
  onBringLayerForward: () => void;
  onSendLayerBackward: () => void;
  onBringLayerToFront: () => void;
  onSendLayerToBack: () => void;
  onDeleteLayer: () => void;
  onMergeDown: () => void;
  onFlattenImage: () => void;
  onSelectAll: () => void;
  onDeselect: () => void;
  onReselect: () => void;
  onInvertSelection: () => void;
  onRepeatLastFilter: () => void;
  lastFilterName: string | null;
  onOpenFilterDialog: (filter: FilterType) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoom100: () => void;
  onZoomFit: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  isSplitView: boolean;
  onToggleSplitView: () => void;
  showPanels: boolean;
  onTogglePanels: () => void;
  onOpenHelp: () => void;
  autosaveStatus: string;
}

interface MenuItem {
  label?: string;
  shortcut?: string;
  action?: () => void;
  disabled?: boolean;
  checked?: boolean;
  divider?: boolean;
}

export const MenuBar: React.FC<MenuBarProps> = ({
  onNewDocument,
  onOpenImage,
  onPlaceImageAsLayer,
  onOpenRecentProjects,
  onImportProjectFile,
  onSaveProject,
  onExportProjectFile,
  onExportImage,
  onCloseActiveTab,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onCut,
  onCopy,
  onCopyMerged,
  onPaste,
  onPasteInPlace,
  onDeleteSelection,
  onFillSelection,
  onFreeTransform,
  onResizeDialog,
  onRotateDialog,
  onRotate90CW,
  onRotate90CCW,
  onRotate180,
  onFlipHorizontal,
  onFlipVertical,
  onAdjustmentsDialog,
  onQuickGrayscale,
  onQuickInvert,
  onNewLayer,
  onDuplicateLayer,
  onLayerViaCut,
  onBringLayerForward,
  onSendLayerBackward,
  onBringLayerToFront,
  onSendLayerToBack,
  onDeleteLayer,
  onMergeDown,
  onFlattenImage,
  onSelectAll,
  onDeselect,
  onReselect,
  onInvertSelection,
  onRepeatLastFilter,
  lastFilterName,
  onOpenFilterDialog,
  onZoomIn,
  onZoomOut,
  onZoom100,
  onZoomFit,
  showRulers,
  onToggleRulers,
  isSplitView,
  onToggleSplitView,
  showPanels,
  onTogglePanels,
  onOpenHelp,
  autosaveStatus,
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const menus: Record<string, MenuItem[]> = {
    File: [
      { label: 'New Canvas...', shortcut: 'Ctrl+N', action: onNewDocument },
      { label: 'Open Image as New Tab...', shortcut: 'Ctrl+O', action: onOpenImage },
      { label: 'Place / Add Image as Layer...', shortcut: 'Ctrl+Shift+O', action: onPlaceImageAsLayer },
      { label: 'Recent Projects (IndexedDB)...', action: onOpenRecentProjects },
      { label: 'Open Project File (.pxf)...', action: onImportProjectFile },
      { divider: true },
      { label: 'Save Project Locally', shortcut: 'Ctrl+S', action: onSaveProject },
      { label: 'Save Project As (.pxf)...', shortcut: 'Ctrl+Shift+S', action: onExportProjectFile },
      { label: 'Export Image (PNG / JPG / WebP)...', shortcut: 'Ctrl+Alt+S', action: onExportImage },
      { divider: true },
      { label: 'Close Active Tab', shortcut: 'Ctrl+W', action: onCloseActiveTab },
    ],
    Edit: [
      { label: 'Undo', shortcut: 'Ctrl+Z', action: onUndo, disabled: !canUndo },
      { label: 'Step Forward (Redo)', shortcut: 'Ctrl+Shift+Z', action: onRedo, disabled: !canRedo },
      { divider: true },
      { label: 'Cut', shortcut: 'Ctrl+X', action: onCut },
      { label: 'Copy', shortcut: 'Ctrl+C', action: onCopy },
      { label: 'Copy Merged (All Layers)', shortcut: 'Ctrl+Shift+C', action: onCopyMerged },
      { label: 'Paste (New Layer)', shortcut: 'Ctrl+V', action: onPaste },
      { label: 'Paste Into / In Place', shortcut: 'Ctrl+Shift+V', action: onPasteInPlace },
      { label: 'Clear / Delete Selection', shortcut: 'Del', action: onDeleteSelection },
      { divider: true },
      { label: 'Free Transform Layer', shortcut: 'Ctrl+T', action: onFreeTransform },
      { label: 'Fill with Foreground Color', shortcut: 'Alt+Backspace', action: () => onFillSelection(true) },
      { label: 'Fill with Background Color', shortcut: 'Ctrl+Backspace', action: () => onFillSelection(false) },
    ],
    Image: [
      { label: 'Adjustments (Levels / Brightness / HSL)...', shortcut: 'Ctrl+M', action: onAdjustmentsDialog },
      { label: 'Desaturate (Grayscale)', shortcut: 'Ctrl+Shift+U', action: onQuickGrayscale },
      { label: 'Invert Colors', shortcut: 'Ctrl+I', action: onQuickInvert },
      { divider: true },
      { label: 'Image Size / Resize...', action: onResizeDialog },
      { label: 'Rotate Canvas (Arbitrary)...', action: onRotateDialog },
      { divider: true },
      { label: 'Rotate 90° CW', action: onRotate90CW },
      { label: 'Rotate 90° CCW', action: onRotate90CCW },
      { label: 'Rotate 180°', action: onRotate180 },
      { divider: true },
      { label: 'Flip Horizontal', action: onFlipHorizontal },
      { label: 'Flip Vertical', action: onFlipVertical },
    ],
    Layer: [
      { label: 'New Blank Raster Layer', shortcut: 'Ctrl+Shift+N', action: onNewLayer },
      { label: 'Add Image File as Layer...', shortcut: 'Ctrl+Shift+O', action: onPlaceImageAsLayer },
      { label: 'Layer via Copy / Duplicate', shortcut: 'Ctrl+J', action: onDuplicateLayer },
      { label: 'Layer via Cut (From Selection)', shortcut: 'Ctrl+Shift+J', action: onLayerViaCut },
      { label: 'Delete Layer', action: onDeleteLayer },
      { divider: true },
      { label: 'Bring Layer Forward', shortcut: 'Ctrl+]', action: onBringLayerForward },
      { label: 'Send Layer Backward', shortcut: 'Ctrl+[', action: onSendLayerBackward },
      { label: 'Bring Layer to Front', shortcut: 'Ctrl+Shift+]', action: onBringLayerToFront },
      { label: 'Send Layer to Back', shortcut: 'Ctrl+Shift+[', action: onSendLayerToBack },
      { divider: true },
      { label: 'Merge Down', shortcut: 'Ctrl+E', action: onMergeDown },
      { label: 'Flatten Image', shortcut: 'Ctrl+Shift+E', action: onFlattenImage },
    ],
    Select: [
      { label: 'All', shortcut: 'Ctrl+A', action: onSelectAll },
      { label: 'Deselect', shortcut: 'Ctrl+D', action: onDeselect },
      { label: 'Reselect', shortcut: 'Ctrl+Shift+D', action: onReselect },
      { label: 'Inverse', shortcut: 'Ctrl+Shift+I', action: onInvertSelection },
    ],
    Filter: [
      {
        label: lastFilterName ? `Last Filter (${lastFilterName})` : 'Last Filter',
        shortcut: 'Ctrl+F',
        action: onRepeatLastFilter,
        disabled: !lastFilterName,
      },
      { divider: true },
      { label: 'Gaussian Blur...', action: () => onOpenFilterDialog('gaussian-blur') },
      { label: 'Motion Blur...', action: () => onOpenFilterDialog('motion-blur') },
      { label: 'Sharpen...', action: () => onOpenFilterDialog('sharpen') },
      { label: 'Pixelate...', action: () => onOpenFilterDialog('pixelate') },
      { divider: true },
      { label: 'Grayscale Filter...', action: () => onOpenFilterDialog('grayscale') },
      { label: 'Sepia Tone...', action: () => onOpenFilterDialog('sepia') },
    ],
    View: [
      { label: 'Zoom In', shortcut: 'Ctrl++', action: onZoomIn },
      { label: 'Zoom Out', shortcut: 'Ctrl+-', action: onZoomOut },
      { label: 'Fit on Screen', shortcut: 'Ctrl+0', action: onZoomFit },
      { label: 'Actual Pixels (100%)', shortcut: 'Ctrl+1', action: onZoom100 },
      { divider: true },
      { label: 'Rulers', shortcut: 'Ctrl+R', checked: showRulers, action: onToggleRulers },
      { label: 'Tile / Split Open Tabs Side-by-Side', checked: isSplitView, action: onToggleSplitView },
      { label: 'Show Toolbar & Palettes', shortcut: 'Tab', checked: showPanels, action: onTogglePanels },
    ],
    Help: [
      { label: 'Photoshop 7.0 Keyboard Shortcuts & Reference...', action: onOpenHelp },
    ],
  };

  return (
    <header
      ref={menuRef}
      className="h-[25px] ps-bevel-out flex items-center justify-between px-1.5 select-none z-50 shrink-0"
    >
      <div className="flex items-center gap-0.5">
        <div className="flex items-center gap-1.5 pr-2 mr-1 border-r border-[#808080]">
          <div className="w-4 h-4 rounded-xs ps-titlebar flex items-center justify-center text-[10px] font-bold text-white shadow-xs">
            Ps
          </div>
          <span className="font-bold text-[11px] tracking-tight text-[#111111] whitespace-nowrap">
            PixelForge 7.0
          </span>
        </div>

        {Object.keys(menus).map((menuName) => {
          const isOpen = openMenu === menuName;
          return (
            <div key={menuName} className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(isOpen ? null : menuName)}
                onMouseEnter={() => {
                  if (openMenu) setOpenMenu(menuName);
                }}
                className={`px-2 py-0.5 text-[11px] whitespace-nowrap transition-none ${
                  isOpen
                    ? 'bg-[#0A246A] text-white'
                    : 'text-[#111111] hover:bg-[#0A246A] hover:text-white'
                }`}
              >
                {menuName}
              </button>

              {isOpen && (
                <div className="absolute left-0 top-full mt-0.5 w-68 ps-bevel-out py-1 shadow-md z-50">
                  {menus[menuName].map((item, idx) => {
                    if (item.divider) {
                      return (
                        <div
                          key={idx}
                          className="my-1 border-t border-[#808080] border-b border-b-white"
                        />
                      );
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => {
                          setOpenMenu(null);
                          item.action?.();
                        }}
                        className={`w-full px-3 py-1 text-left text-[11px] flex items-center justify-between ${
                          item.disabled
                            ? 'text-[#808080] cursor-not-allowed'
                            : 'text-[#111111] hover:bg-[#0A246A] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="w-3 inline-block text-center">
                            {item.checked ? '✓' : ''}
                          </span>
                          <span>{item.label}</span>
                        </span>
                        {item.shortcut && (
                          <span className="text-[10px] opacity-75 font-mono-num ml-3">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[10px] text-[#505050] hidden sm:inline whitespace-nowrap">
          {autosaveStatus}
        </span>
        <button
          type="button"
          onClick={onExportImage}
          className="ps-btn px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0"
        >
          Export Image
        </button>
      </div>
    </header>
  );
};
