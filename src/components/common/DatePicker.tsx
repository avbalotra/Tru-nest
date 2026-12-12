import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

type View = 'day' | 'month' | 'year';

interface DatePickerProps {
  /** ISO date string, YYYY-MM-DD, or '' */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** ISO YYYY-MM-DD bounds (inclusive) */
  min?: string;
  max?: string;
  /** 'birthday' opens on the year grid and walks year → month → day */
  mode?: 'birthday' | 'default';
  /** 'sm' matches compact form fields (text-xs, rounded-xl) */
  size?: 'md' | 'sm';
  className?: string;
  /** id for the trigger button, so a label or error link can target it */
  id?: string;
  /** Shows a red border and sets aria-invalid */
  invalid?: boolean;
  /** id of the element describing the error */
  describedBy?: string;
  /** id of the visible label */
  labelledBy?: string;
}

/** Local-time ISO date (YYYY-MM-DD), optionally offset by whole years into the past. */
export const isoDate = (yearsAgo = 0) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - yearsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

interface YMD { y: number; m: number; d: number }

const parse = (s?: string): YMD | null => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  if (!y || !m || !d) return null;
  return { y, m: m - 1, d };
};
const toISO = ({ y, m, d }: YMD) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const key = ({ y, m, d }: YMD) => y * 10000 + m * 100 + d;
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();

export default function DatePicker({
  value,
  onChange,
  placeholder = 'Select a date',
  min,
  max,
  mode = 'default',
  size = 'md',
  className = '',
  id,
  invalid = false,
  describedBy,
  labelledBy,
}: DatePickerProps) {
  const selected = parse(value);
  const minD = parse(min);
  const maxD = parse(max);
  const today = useMemo(() => {
    const t = new Date();
    return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
  }, []);

  const initialCursor = (): { y: number; m: number } => {
    if (selected) return { y: selected.y, m: selected.m };
    const anchor = mode === 'birthday' ? (maxD ?? today) : today;
    const clamped = maxD && key(anchor) > key(maxD) ? maxD : minD && key(anchor) < key(minD) ? minD : anchor;
    return { y: clamped.y, m: clamped.m };
  };

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>('day');
  const [cursor, setCursor] = useState(initialCursor);
  const [direction, setDirection] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  // Open: reset cursor + choose starting view
  const openPicker = () => {
    setCursor(initialCursor());
    setView(mode === 'birthday' && !selected ? 'year' : 'day');
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const outOfRange = (d: YMD) =>
    (minD && key(d) < key(minD)) || (maxD && key(d) > key(maxD));
  const monthDisabled = (y: number, m: number) =>
    (minD && y * 100 + m < minD.y * 100 + minD.m) || (maxD && y * 100 + m > maxD.y * 100 + maxD.m);
  const yearDisabled = (y: number) => (minD && y < minD.y) || (maxD && y > maxD.y);

  const shift = (delta: number) => {
    setDirection(delta);
    setCursor(c => {
      if (view === 'day') {
        const total = c.y * 12 + c.m + delta;
        return { y: Math.floor(total / 12), m: ((total % 12) + 12) % 12 };
      }
      if (view === 'month') return { ...c, y: c.y + delta };
      return { ...c, y: c.y + delta * 12 };
    });
  };

  const canShift = (delta: number) => {
    if (view === 'day') {
      const total = cursor.y * 12 + cursor.m + delta;
      return !monthDisabled(Math.floor(total / 12), ((total % 12) + 12) % 12);
    }
    if (view === 'month') return !yearDisabled(cursor.y + delta);
    const start = yearPageStart + delta * 12;
    return Array.from({ length: 12 }, (_, i) => start + i).some(y => !yearDisabled(y));
  };

  const pick = (d: YMD) => {
    if (outOfRange(d)) return;
    onChange(toISO(d));
    setOpen(false);
  };

  // Day grid (Monday-first)
  const firstWeekday = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7;
  const totalDays = daysIn(cursor.y, cursor.m);
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const yearPageStart = cursor.y - (((cursor.y % 12) + 12) % 12);
  const years = Array.from({ length: 12 }, (_, i) => yearPageStart + i);

  const display = selected
    ? `${selected.d} ${MONTHS[selected.m].slice(0, 3)} ${selected.y}`
    : '';

  const age = useMemo(() => {
    if (mode !== 'birthday' || !selected) return null;
    let a = today.y - selected.y;
    if (today.m < selected.m || (today.m === selected.m && today.d < selected.d)) a--;
    return a;
  }, [mode, selected, today]);

  const header =
    view === 'day' ? (
      <span className="flex items-center gap-1.5">
        <button type="button" onClick={() => setView('month')} className="hover:text-[#345348] transition">
          {MONTHS[cursor.m]}
        </button>
        <button type="button" onClick={() => setView('year')} className="text-[#858C87] hover:text-[#345348] transition">
          {cursor.y}
        </button>
      </span>
    ) : view === 'month' ? (
      <button type="button" onClick={() => setView('year')} className="hover:text-[#345348] transition">
        {cursor.y}
      </button>
    ) : (
      <span>
        {years[0]} – {years[11]}
      </span>
    );

  const slide = {
    enter: (dir: number) => ({ opacity: 0, x: dir * 24 }),
    center: { opacity: 1, x: 0 },
    exit: (dir: number) => ({ opacity: 0, x: dir * -24 }),
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPicker())}
        id={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        aria-labelledby={labelledBy && id ? `${labelledBy} ${id}` : labelledBy}
        className={`w-full flex items-center text-left transition border ${
          size === 'sm' ? 'gap-2 px-3 py-2 rounded-xl text-xs' : 'gap-3 px-4 py-3 rounded-2xl text-sm shadow-minimal-xs'
        } ${
          open
            ? 'bg-white border-[#345348] ring-4 ring-[#345348]/10'
            : invalid
            ? 'bg-[#FFF5F5] border-red-400 hover:border-red-500'
            : 'bg-[#F8F7F3] border-[#E9EBE6] hover:border-[#C9CEC8]'
        }`}
      >
        <Calendar className={`w-4 h-4 shrink-0 ${selected ? 'text-[#345348]' : 'text-[#9AA19C]'}`} />
        <span className={`flex-1 truncate ${selected ? 'text-[#14221E] font-semibold' : 'text-[#9AA19C]'}`}>
          {display || placeholder}
        </span>
        {age !== null && (
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#345348]/10 text-[#345348]">
            {age} yrs
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute z-50 mt-2 w-[min(320px,calc(100vw-2rem))] left-0 origin-top-left rounded-3xl bg-white border border-[#E9EBE6] shadow-[0_24px_60px_-16px_rgba(20,34,30,0.25)] p-4"
          >
            {mode === 'birthday' && (
              <div className="flex items-center gap-1.5 mb-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[#858C87]">
                {(['year', 'month', 'day'] as View[]).map((v, i) => (
                  <React.Fragment key={v}>
                    {i > 0 && <span className="text-[#D5D9D4]">›</span>}
                    <span className={view === v ? 'text-[#345348]' : ''}>{v}</span>
                  </React.Fragment>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between mb-3">
              <div className="text-[15px] font-bold text-[#14221E] font-display">{header}</div>
              <div className="flex items-center gap-1">
                {[-1, 1].map(d => (
                  <button
                    key={d}
                    type="button"
                    disabled={!canShift(d)}
                    onClick={() => shift(d)}
                    aria-label={d < 0 ? 'Previous' : 'Next'}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#5A6560] hover:bg-[#F2F1EC] disabled:opacity-30 disabled:hover:bg-transparent transition"
                  >
                    {d < 0 ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative overflow-hidden">
              <AnimatePresence mode="wait" custom={direction} initial={false}>
                <motion.div
                  key={`${view}-${view === 'day' ? cursor.y * 12 + cursor.m : view === 'month' ? cursor.y : yearPageStart}`}
                  custom={direction}
                  variants={slide}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.14 }}
                >
                  {view === 'day' && (
                    <>
                      <div className="grid grid-cols-7 mb-1">
                        {WEEKDAYS.map(w => (
                          <div key={w} className="h-7 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-[#9AA19C]">
                            {w}
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-y-1">
                        {cells.map((day, i) => {
                          if (!day) return <div key={i} />;
                          const d = { y: cursor.y, m: cursor.m, d: day };
                          const isSel = selected && key(selected) === key(d);
                          const isToday = key(today) === key(d);
                          const disabled = !!outOfRange(d);
                          return (
                            <button
                              key={i}
                              type="button"
                              disabled={disabled}
                              onClick={() => pick(d)}
                              className={`relative h-9 mx-auto w-9 rounded-full text-[13px] font-semibold transition ${
                                isSel
                                  ? 'bg-[#345348] text-white shadow-md shadow-[#345348]/30'
                                  : disabled
                                  ? 'text-[#D5D9D4] cursor-not-allowed'
                                  : 'text-[#14221E] hover:bg-[#EEF2EE]'
                              }`}
                            >
                              {day}
                              {isToday && !isSel && (
                                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#345348]" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}

                  {view === 'month' && (
                    <div className="grid grid-cols-3 gap-2">
                      {MONTHS.map((name, m) => {
                        const disabled = !!monthDisabled(cursor.y, m);
                        const isSel = selected && selected.y === cursor.y && selected.m === m;
                        return (
                          <button
                            key={name}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setCursor({ y: cursor.y, m });
                              setDirection(0);
                              setView('day');
                            }}
                            className={`h-12 rounded-2xl text-[13px] font-semibold transition ${
                              isSel
                                ? 'bg-[#345348] text-white'
                                : disabled
                                ? 'text-[#D5D9D4] cursor-not-allowed'
                                : 'text-[#14221E] bg-[#F8F7F3] hover:bg-[#EEF2EE]'
                            }`}
                          >
                            {name.slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {view === 'year' && (
                    <div className="grid grid-cols-3 gap-2">
                      {years.map(y => {
                        const disabled = !!yearDisabled(y);
                        const isSel = selected?.y === y;
                        return (
                          <button
                            key={y}
                            type="button"
                            disabled={disabled}
                            onClick={() => {
                              setCursor(c => ({ y, m: c.m }));
                              setDirection(0);
                              setView('month');
                            }}
                            className={`h-12 rounded-2xl text-[13px] font-semibold transition ${
                              isSel
                                ? 'bg-[#345348] text-white'
                                : disabled
                                ? 'text-[#D5D9D4] cursor-not-allowed'
                                : 'text-[#14221E] bg-[#F8F7F3] hover:bg-[#EEF2EE]'
                            }`}
                          >
                            {y}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {selected && (
              <div className="mt-3 pt-3 border-t border-[#F0F1ED] flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="flex items-center gap-1 text-xs font-semibold text-[#858C87] hover:text-[#14221E] transition"
                >
                  <X className="w-3.5 h-3.5" /> Clear
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
