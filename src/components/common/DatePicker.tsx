import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DatePickerProps {
  value: string; // Expected in DD-MM-YYYY format
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  minDate?: string; // DD-MM-YYYY
  maxDate?: string; // DD-MM-YYYY
  className?: string;
  inputClassName?: string;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  value,
  onChange,
  label,
  placeholder = 'DD-MM-YYYY',
  required = false,
  disabled = false,
  minDate,
  maxDate,
  className = '',
  inputClassName = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [popoverPos, setPopoverPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Parse DD-MM-YYYY string into Date object
  const parseDDMMYYYY = (str: string): Date | null => {
    if (!str || typeof str !== 'string') return null;
    const parts = str.split('-');
    if (parts.length === 3) {
      const day = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const year = parseInt(parts[2], 10);
      if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        return new Date(year, month, day);
      }
    }
    return null;
  };

  const initialDate = parseDDMMYYYY(value) || new Date();
  const [viewYear, setViewYear] = useState<number>(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(initialDate.getMonth()); // 0-11

  const updatePopoverPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 288;
    const estimatedHeight = popoverRef.current?.offsetHeight || 340;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    let top: number;
    if (spaceBelow >= estimatedHeight + 10) {
      top = rect.bottom + 6;
    } else if (spaceAbove >= estimatedHeight + 10) {
      top = rect.top - estimatedHeight - 6;
    } else {
      top = Math.max(8, window.innerHeight - estimatedHeight - 8);
    }

    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - popoverWidth - 8));
    setPopoverPos({ top, left });
  }, []);

  // Keep view year/month in sync with value when opened
  useEffect(() => {
    const d = parseDDMMYYYY(value);
    if (d) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [value, isOpen]);

  // Reposition popover when open, on scroll or resize so full calendar stays visible
  useEffect(() => {
    if (!isOpen) return;
    updatePopoverPosition();
    const raf = window.requestAnimationFrame(updatePopoverPosition);

    window.addEventListener('resize', updatePopoverPosition);
    window.addEventListener('scroll', updatePopoverPosition, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePopoverPosition);
      window.removeEventListener('scroll', updatePopoverPosition, true);
    };
  }, [isOpen, updatePopoverPosition]);

  // Close calendar popover on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inPopover = popoverRef.current?.contains(target);
      if (!inContainer && !inPopover) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysOfWeek = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  // Calculate days in the current view month
  const getDaysInMonth = (year: number, month: number) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (year: number, month: number) => {
    return new Date(year, month, 1).getDay(); // 0 is Sunday
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const dayStr = String(day).padStart(2, '0');
    const monthStr = String(viewMonth + 1).padStart(2, '0');
    const formatted = `${dayStr}-${monthStr}-${viewYear}`;
    onChange(formatted);
    setIsOpen(false);
  };

  const handleSetToday = () => {
    const today = new Date();
    const dayStr = String(today.getDate()).padStart(2, '0');
    const monthStr = String(today.getMonth() + 1).padStart(2, '0');
    const formatted = `${dayStr}-${monthStr}-${today.getFullYear()}`;
    onChange(formatted);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setIsOpen(false);
  };

  // Generate Year options from 1950 to 2035
  const currentYear = new Date().getFullYear();
  const yearOptions: number[] = [];
  for (let y = currentYear + 10; y >= 1950; y--) {
    yearOptions.push(y);
  }

  const selectedDateObj = parseDDMMYYYY(value);
  const today = new Date();
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="block font-semibold text-slate-700 text-xs mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Input Field with Calendar Trigger */}
      <div ref={triggerRef} className="relative flex items-center">
        <input
          type="text"
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onClick={() => !disabled && setIsOpen(true)}
          className={`w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-sky-500 focus:border-sky-500 disabled:bg-slate-100 disabled:cursor-not-allowed transition-all ${
            value ? 'text-sky-700 font-semibold' : 'text-slate-500 font-normal'
          } ${inputClassName}`}
        />

        <CalendarIcon
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className="w-4 h-4 text-sky-600 absolute left-2.5 cursor-pointer hover:text-sky-700 transition-colors"
        />

        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 transition-colors"
            title="Clear date"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Calendar Popover Dialog rendered in Portal so it is never clipped by modal overflow */}
      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: `${popoverPos.top}px`,
              left: `${popoverPos.left}px`,
            }}
            className="z-[9999] w-72 max-h-[calc(100vh-16px)] overflow-y-auto bg-white rounded-xl shadow-2xl border border-slate-200 p-3.5 font-sans animate-in fade-in zoom-in-95 duration-100"
          >
            {/* Calendar Header: Month & Year Selectors */}
            <div className="flex items-center justify-between gap-1 pb-2.5 mb-2.5 border-b border-slate-100">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                {/* Month Dropdown */}
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(parseInt(e.target.value, 10))}
                  className="px-1.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-sky-500"
                >
                  {monthNames.map((m, idx) => (
                    <option key={idx} value={idx}>
                      {m}
                    </option>
                  ))}
                </select>

                {/* Year Dropdown */}
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(parseInt(e.target.value, 10))}
                  className="px-1.5 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-mono font-semibold text-slate-800 focus:ring-1 focus:ring-sky-500"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-600 transition-colors"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday Names */}
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 uppercase mb-1">
              {daysOfWeek.map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>

            {/* Month Day Cells */}
            <div className="grid grid-cols-7 gap-1 text-xs">
              {/* Blank leading cells */}
              {Array.from({ length: firstDay }).map((_, idx) => (
                <div key={`blank-${idx}`} className="h-7 w-7" />
              ))}

              {/* Days in Month */}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const isSelected =
                  selectedDateObj &&
                  selectedDateObj.getDate() === dayNum &&
                  selectedDateObj.getMonth() === viewMonth &&
                  selectedDateObj.getFullYear() === viewYear;

                const isToday =
                  today.getDate() === dayNum &&
                  today.getMonth() === viewMonth &&
                  today.getFullYear() === viewYear;

                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => handleSelectDay(dayNum)}
                    className={`h-7 w-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all ${
                      isSelected
                        ? 'bg-sky-600 text-white font-bold shadow-xs'
                        : isToday
                        ? 'border border-sky-500 text-sky-700 bg-sky-50 font-bold'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            {/* Quick Footer Controls */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={handleSetToday}
                className="text-sky-600 hover:text-sky-700 font-bold transition-colors"
              >
                Set Today
              </button>
              <span className="text-[10px] text-slate-400 font-mono">Format: DD-MM-YYYY</span>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
