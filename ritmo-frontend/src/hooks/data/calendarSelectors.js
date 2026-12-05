// Calendario mensual (DateCalendar, RangeCalendar y, en la Parte D, /calendar): celdas del mes
// según weekStart y la regla para elegir un rango tocando días.
import { daysInMonth, makeDateKey, parseDateKey, weekdayIndex } from "../../utils/dates";

/**
 * Celdas del mes (month 0-11): primero los huecos hasta el primer día según weekStart, luego un
 * { key: "YYYY-MM-DD", day } por día. Los huecos son { key: null, id: "empty-N" }.
 */
export function selectMonthCells(year, month, weekStart = "monday") {
  const firstKey = makeDateKey(year, month, 1);
  const blanks = weekdayIndex(parseDateKey(firstKey).weekday, weekStart);
  return [
    ...Array.from({ length: blanks }, (_, index) => ({ key: null, id: `empty-${index}` })),
    ...Array.from({ length: daysInMonth(year, month) }, (_, index) => ({ key: makeDateKey(year, month, index + 1), day: index + 1 })),
  ];
}

/**
 * Nuevo rango { start, end } al tocar dayKey. edge "start" / "end" fija ese extremo (campos
 * "Desde" / "Hasta"); si queda al revés, se ordena. Sin edge: el primer toque marca un día
 * (start = end) y el segundo, si es posterior, lo vuelve el fin; un tercero empieza de nuevo.
 */
export function pickRangeDay(range, dayKey, edge = null) {
  const start = range?.start || null;
  const end = range?.end || start;
  if (edge === "start") return { start: dayKey, end: end && end >= dayKey ? end : dayKey };
  if (edge === "end") {
    if (!start) return { start: dayKey, end: dayKey };
    return dayKey < start ? { start: dayKey, end: start } : { start, end: dayKey };
  }
  if (start && start === end && dayKey > start) return { start, end: dayKey };
  return { start: dayKey, end: dayKey };
}

// Posición de dayKey dentro del rango, para dibujarlo: "start" | "end" | "single" | "middle" | null.
export function getRangePosition(range, dayKey) {
  if (!range?.start || !dayKey) return null;
  const end = range.end || range.start;
  if (dayKey < range.start || dayKey > end) return null;
  if (range.start === end) return "single";
  if (dayKey === range.start) return "start";
  if (dayKey === end) return "end";
  return "middle";
}
