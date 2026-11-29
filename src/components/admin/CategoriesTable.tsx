import { useState } from "react";
import Pagination from "../Pagination";
import { ImagePlus, Trash2, ArrowUp, ArrowDown, X, Sparkles } from "lucide-react";
import ImageResizerModal from "./ImageResizerModal";
import {
  CATEGORY_ICONS,
  CATEGORY_ICON_NAMES,
  getCategoryIconComponent,
} from "../CategoryShapes";

const inputClass =
  "w-full border-2 border-[#1e1a18] rounded-xl px-3.5 py-2.5 text-sm bg-white text-espresso focus:outline-none focus:border-cola-red placeholder:text-espresso/40";

const keycapSmClass =
  "w-8 h-8 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_2px_0_#1e1a18] active:translate-y-0.5 flex items-center justify-center text-espresso hover:text-cola-red transition-all disabled:opacity-30 disabled:pointer-events-none cursor-pointer";

const isPngFile = (file: File) => file.type === "image/png" || file.name.toLowerCase().endsWith(".png");

export interface CategoriesTableProps {
  trendingCategories: string[];
  customCategories: string[];
  categoryImages: Record<string, string>;
  uploadingUrl?: boolean;
  onUploadImage: (file: File) => Promise<string>;
  onChange: (patch: {
    trendingCategories?: string[];
    customCategories?: string[];
    categoryImages?: Record<string, string>;
  }) => void;
}

export default function CategoriesTable({
  trendingCategories,
  customCategories,
  categoryImages,
  uploadingUrl = false,
  onUploadImage,
  onChange,
}: CategoriesTableProps) {
  const [newCatName, setNewCatName] = useState("");
  const [newCatVisual, setNewCatVisual] = useState("");
  const [openIconPickerFor, setOpenIconPickerFor] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<{ category: string; imageUrl: string } | null>(null);
  const [draggingCategory, setDraggingCategory] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 10;

  const allCategories = Array.from(
    new Set([...trendingCategories, ...customCategories]),
  );
  const categoryRows = [
    ...trendingCategories.map((cat, index) => ({ cat, isTrending: true, index })),
    ...allCategories
      .filter((cat) => !trendingCategories.includes(cat))
      .map((cat) => ({ cat, isTrending: false, index: -1 })),
  ];
  const totalPages = Math.max(1, Math.ceil(categoryRows.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const visibleCategoryRows = categoryRows.slice((currentPage - 1) * perPage, currentPage * perPage);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (name && !allCategories.includes(name)) {
      const nextImages = { ...categoryImages };
      if (newCatVisual) {
        nextImages[name] = newCatVisual;
      }
      onChange({
        customCategories: [...customCategories, name],
        trendingCategories: [...trendingCategories, name],
        categoryImages: nextImages,
      });
      setNewCatName("");
      setNewCatVisual("");
      setOpenIconPickerFor(null);
    }
  };

  const updateCatVisual = (cat: string, value: string) => {
    onChange({
      categoryImages: { ...categoryImages, [cat]: value },
    });
  };

  const removeCatVisual = (cat: string) => {
    const nextImages = { ...categoryImages };
    delete nextImages[cat];
    onChange({
      categoryImages: nextImages,
    });
  };

  const toggleTrending = (cat: string) => {
    const next = trendingCategories.includes(cat)
      ? trendingCategories.filter((c) => c !== cat)
      : [...trendingCategories, cat];
    onChange({ trendingCategories: next });
  };

  const moveTrending = (index: number, direction: number) => {
    const next = [...trendingCategories];
    const [item] = next.splice(index, 1);
    next.splice(index + direction, 0, item);
    onChange({ trendingCategories: next });
  };

  const handleDelete = (cat: string) => {
    if (confirm(`Remove "${cat}"?`)) {
      const nextImages = { ...categoryImages };
      delete nextImages[cat];
      onChange({
        customCategories: customCategories.filter((c) => c !== cat),
        trendingCategories: trendingCategories.filter((c) => c !== cat),
        categoryImages: nextImages,
      });
    }
  };

  const NewCatIcon = getCategoryIconComponent(newCatVisual);

  const openCategoryCrop = (file: File, category: string) => {
    if (!isPngFile(file)) return;
    setCropTarget({ category, imageUrl: URL.createObjectURL(file) });
  };

  const dropHandlers = (category: string) => ({
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setDraggingCategory(category);
    },
    onDragLeave: (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (draggingCategory === category) setDraggingCategory(null);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setDraggingCategory(null);
      const file = Array.from(event.dataTransfer.files).find(isPngFile);
      if (file) openCategoryCrop(file, category);
    },
  });

  const closeCategoryCrop = () => {
    if (cropTarget) URL.revokeObjectURL(cropTarget.imageUrl);
    setCropTarget(null);
  };

  const applyCategoryCrop = async (file: File) => {
    if (!cropTarget) return;
    const target = cropTarget;
    const url = await onUploadImage(file);
    if (target.category === "__new__") setNewCatVisual(url);
    else updateCatVisual(target.category, url);
    URL.revokeObjectURL(target.imageUrl);
    setCropTarget(null);
  };

  return (
    <section className="bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_5px_0_#1e1a18] rounded-3xl p-6 sm:p-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-dashed border-[#1e1a18]/20 pb-4">
        <div>
          <h2 className="font-display text-2xl text-espresso">Product Categories</h2>
          <p className="text-xs text-espresso/65 mt-1">
            Manage categories and display order. Upload or drop a keychain PNG to crop it with its transparent background preserved.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <form onSubmit={handleAddCategory} className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div
            {...dropHandlers("__new__")}
            className={`relative flex shrink-0 items-center gap-2 rounded-xl p-1 transition-colors ${draggingCategory === "__new__" ? "bg-cola-red/10 ring-2 ring-cola-red" : ""}`}
          >
            <div className="relative">
              <div className="flex h-10 w-10 items-center justify-center border-2 border-[#1e1a18] bg-[#fbf5e9] text-espresso shadow-[0_2px_0_#1e1a18]">
                {newCatVisual ? (
                  NewCatIcon ? (
                    <NewCatIcon size={18} />
                  ) : (
                    <img src={newCatVisual} alt="New category" className="h-full w-full object-contain" />
                  )
                ) : (
                  <span className="text-[9px] text-espresso/45 font-semibold">None</span>
                )}
              </div>
              {newCatVisual && (
                <button
                  type="button"
                  onClick={() => setNewCatVisual("")}
                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_1.5px_0_#1e1a18] text-espresso flex items-center justify-center hover:text-cola-red cursor-pointer"
                >
                  <X size={10} />
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-espresso/70 hover:text-cola-red cursor-pointer flex items-center gap-1 uppercase ">
                <ImagePlus size={11} /> PNG
                <input
                  type="file"
                  accept="image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) openCategoryCrop(file, "__new__");
                    e.target.value = "";
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => setOpenIconPickerFor(openIconPickerFor === "__new__" ? null : "__new__")}
                className="text-[10px] font-bold text-espresso/70 hover:text-cola-red flex items-center gap-1 uppercase  cursor-pointer"
              >
                <Sparkles size={11} /> Icon
              </button>
            </div>
          </div>

          <input
            type="text"
            placeholder="New Category Name..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={!newCatName.trim() || uploadingUrl}
            className="shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-cola-red text-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 hover:bg-[#b81d1d] text-xs font-semibold uppercase  transition-all disabled:opacity-50 cursor-pointer"
          >
            Add Category
          </button>
        </form>

        {openIconPickerFor === "__new__" && (
          <IconPickerGrid
            selected={newCatVisual}
            onSelect={(iconVal) => {
              setNewCatVisual(iconVal);
              setOpenIconPickerFor(null);
            }}
          />
        )}
      </div>

      <div className="overflow-x-auto border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] rounded-2xl bg-white">
        <table className="w-full text-left border-collapse min-w-[500px]">
          <thead>
            <tr className="border-b-2 border-[#1e1a18] bg-[#fbf5e9] text-xs text-espresso font-bold uppercase ">
              <th className="p-3.5 font-bold w-32">Visual</th>
              <th className="p-3.5 font-bold">Category Name</th>
              <th className="p-3.5 font-bold w-24 text-center">Active</th>
              <th className="p-3.5 font-bold w-28 text-center">Order</th>
              <th className="p-3.5 font-bold w-20 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleCategoryRows.map(({ cat, isTrending, index }) => (
              <CategoryRow
                key={cat}
                cat={cat}
                index={index}
                isTrending={isTrending}
                totalTrending={trendingCategories.length}
                visualValue={categoryImages[cat] || ""}
                isPickerOpen={openIconPickerFor === cat}
                onTogglePicker={() => setOpenIconPickerFor(openIconPickerFor === cat ? null : cat)}
                onUpload={(file) => openCategoryCrop(file, cat)}
                onDropHandlers={dropHandlers(cat)}
                isDragTarget={draggingCategory === cat}
                onSelectIcon={(iconVal) => {
                  updateCatVisual(cat, iconVal);
                  setOpenIconPickerFor(null);
                }}
                onRemoveVisual={() => removeCatVisual(cat)}
                onToggleTrending={() => toggleTrending(cat)}
                onMove={(dir) => index >= 0 && moveTrending(index, dir)}
                onDelete={() => handleDelete(cat)}
              />
            ))}

            {allCategories.length === 0 && (
              <tr>
                <td colSpan={5} className="p-4 text-center text-sm text-espresso/50 italic">
                  No categories found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={categoryRows.length} perPage={perPage} onPageChange={setPage} itemLabel="categories" />

      {cropTarget && (
        <ImageResizerModal
          imageSrc={cropTarget.imageUrl}
          initialPreset="free"
          initialBgFill="transparent"
          onCancel={closeCategoryCrop}
          onApply={applyCategoryCrop}
        />
      )}
    </section>
  );
}

function CategoryRow({
  cat,
  index,
  isTrending,
  totalTrending,
  visualValue,
  isPickerOpen,
  onTogglePicker,
  onUpload,
  onDropHandlers,
  isDragTarget,
  onSelectIcon,
  onRemoveVisual,
  onToggleTrending,
  onMove,
  onDelete,
}: {
  cat: string;
  index: number;
  isTrending: boolean;
  totalTrending: number;
  visualValue: string;
  isPickerOpen: boolean;
  onTogglePicker: () => void;
  onUpload: (file: File) => void;
  onDropHandlers: {
    onDragOver: (event: React.DragEvent) => void;
    onDragLeave: (event: React.DragEvent) => void;
    onDrop: (event: React.DragEvent) => void;
  };
  isDragTarget: boolean;
  onSelectIcon: (iconVal: string) => void;
  onRemoveVisual: () => void;
  onToggleTrending: () => void;
  onMove: (direction: number) => void;
  onDelete: () => void;
}) {
  const Icon = getCategoryIconComponent(visualValue);

  return (
    <>
      <tr className="border-b-2 border-[#1e1a18]/10 last:border-0 hover:bg-[#fbf5e9]/60 transition-colors group">
        <td className="p-3.5 align-middle">
          <div
            {...onDropHandlers}
            className={`flex items-center gap-2.5 rounded-xl p-1 transition-colors ${isDragTarget ? "bg-cola-red/10 ring-2 ring-cola-red" : ""}`}
          >
            <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center bg-[#fbf5e9] text-espresso ${Icon ? "rounded-full border-2 border-[#1e1a18] shadow-[0_2px_0_#1e1a18]" : ""}`}>
              {visualValue ? (
                Icon ? (
                  <Icon size={18} />
                ) : (
                  <img src={visualValue} alt={cat} className="h-full w-full object-contain" />
                )
              ) : (
                <span className="text-[9px] text-espresso/45 font-semibold">None</span>
              )}
              {visualValue && (
                <button
                  type="button"
                  onClick={onRemoveVisual}
                  title="Remove visual"
                  data-ripple
                  className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#fbf5e9] border-2 border-[#1e1a18] shadow-[0_1px_0_#1e1a18] text-espresso flex items-center justify-center hover:text-cola-red cursor-pointer"
                >
                  <X size={10} />
                </button>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-espresso/70 hover:text-cola-red cursor-pointer flex items-center gap-1 uppercase ">
                <ImagePlus size={10} /> PNG
                <input
                  type="file"
                  accept="image/png"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={onTogglePicker}
                className={`text-[10px] font-bold flex items-center gap-1 uppercase  transition-colors cursor-pointer ${
                  isPickerOpen ? "text-cola-red" : "text-espresso/70 hover:text-cola-red"
                }`}
              >
                <Sparkles size={10} /> Icon
              </button>
            </div>
          </div>
        </td>
        <td className="p-3.5 align-middle">
          <div className="font-bold text-sm text-espresso break-words whitespace-normal">{cat}</div>
          <div className="text-[11px] text-espresso/50">
            {visualValue ? (Icon ? "Icon active" : "PNG active") : "No visual"}
          </div>
        </td>
        <td className="p-3.5 align-middle text-center">
          <input
            type="checkbox"
            className="w-4 h-4 accent-cola-red cursor-pointer"
            checked={isTrending}
            onChange={onToggleTrending}
          />
        </td>
        <td className="p-3.5 align-middle text-center">
          {isTrending ? (
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMove(-1)}
                className={keycapSmClass}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                disabled={index === totalTrending - 1}
                onClick={() => onMove(1)}
                className={keycapSmClass}
              >
                <ArrowDown size={14} />
              </button>
            </div>
          ) : (
            <span className="text-espresso/30 text-sm">-</span>
          )}
        </td>
        <td className="p-3 align-middle text-center">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onDelete}
              className={keycapSmClass}
              title={`Delete ${cat}`}
                  data-ripple
            >
              <Trash2 size={14} />
            </button>
          </div>
        </td>
      </tr>
      {isPickerOpen && (
        <tr>
          <td colSpan={5} className="p-3 bg-cream/30 border-b border-espresso/10">
            <IconPickerGrid selected={visualValue} onSelect={onSelectIcon} />
          </td>
        </tr>
      )}
    </>
  );
}

export function IconPickerGrid({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (val: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5 p-2">
      {CATEGORY_ICON_NAMES.map((name) => {
        const Icon = CATEGORY_ICONS[name];
        const value = `icon:${name}`;
        const isSelected = selected === value;
        return (
          <button
            key={name}
            type="button"
            title={name}
            onClick={() => onSelect(value)}
            className={`w-9 h-9 rounded-full flex items-center justify-center border-2 border-[#1e1a18] shadow-[0_3px_0_#1e1a18] active:translate-y-0.5 transition-all ${
              isSelected
                ? "bg-cola-red text-[#fbf5e9]"
                : "bg-[#fbf5e9] text-espresso hover:text-cola-red"
            }`}
          >
            <Icon size={16} />
          </button>
        );
      })}
    </div>
  );
}

