import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';

interface UnitPickerProps {
  value: string;
  savedUnits: string[];
  onChange: (value: string) => void;
  onSaveUnit: (unit: string) => void;
  placeholder?: string;
  className?: string;
}

export const UnitPicker: React.FC<UnitPickerProps> = ({
  value,
  savedUnits,
  onChange,
  onSaveUnit,
  placeholder = 'หน่วย',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  const trimmed = value.trim();
  const normalizedLower = trimmed.toLowerCase();
  const filteredUnits = trimmed
    ? savedUnits.filter((u) => u.toLowerCase().includes(normalizedLower))
    : savedUnits;
  const exactExists = savedUnits.some((u) => u.toLowerCase() === normalizedLower);

  const handleSelect = (unit: string) => {
    onChange(unit);
    setOpen(false);
  };

  const handleBlur = () => {
    if (trimmed && !exactExists) {
      onSaveUnit(trimmed);
    }
  };

  const handleAddAndSelect = () => {
    if (!trimmed) return;
    onSaveUnit(trimmed);
    onChange(trimmed);
    setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={handleBlur}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={placeholder}
          className="w-full rounded-lg border border-slate-300 bg-white pl-2.5 pr-7 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 min-h-[40px]"
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="เปิดรายการหน่วย"
          onClick={() => setOpen((prev) => !prev)}
          className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-40 mt-1 max-h-52 min-w-[140px] overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1">
          {trimmed && !exactExists && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                handleAddAndSelect();
              }}
              className="w-full px-3 py-2 text-left text-xs font-semibold text-[#1B365D] hover:bg-[#1B365D]/5 flex items-center gap-1.5 border-b border-slate-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">บันทึก &ldquo;{trimmed}&rdquo;</span>
            </button>
          )}

          {filteredUnits.length > 0 ? (
            filteredUnits.map((unit) => (
              <button
                key={unit}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(unit);
                }}
                className={`w-full px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  unit === value
                    ? 'bg-[#1B365D]/10 font-semibold text-[#1B365D]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {unit}
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-xs text-slate-400">พิมพ์เพื่อเพิ่มหน่วยใหม่</div>
          )}
        </div>
      )}
    </div>
  );
};
