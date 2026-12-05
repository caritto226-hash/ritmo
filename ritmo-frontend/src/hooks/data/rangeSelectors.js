// Rangos de fechas de Tareas (dueDate → endDate) y Eventos (eventDate → endDate). Sin endDate, el
// rango es de un solo día. Regla única para "¿le toca este día?", "Día N de M" y los puntos del
// calendario.
import { addDays, daysBetween, toDateKey } from "../../utils/dates";

// { start, end } con claves "YYYY-MM-DD", o null si no hay fecha de inicio.
export function getRange(startValue, endValue) {
  const start = toDateKey(startValue);
  if (!start) return null;
  const end = toDateKey(endValue);
  return { start, end: end && end > start ? end : start };
}

export const getTaskRange = (task) => getRange(task.dueDate, task.endDate);
export const getEventRange = (event) => getRange(event.eventDate, event.endDate);

export function isInRange(range, dateKey) {
  return range !== null && dateKey >= range.start && dateKey <= range.end;
}

export function isMultiDay(range) {
  return range !== null && range.end > range.start;
}

// Todas las claves del rango, en orden.
export function listRangeKeys(range) {
  if (!range) return [];
  return Array.from({ length: daysBetween(range.start, range.end) + 1 }, (_, index) => addDays(range.start, index));
}

// { day, total } de dateKey dentro de un rango de varios días; null si es de un día o queda fuera.
export function getRangeDay(range, dateKey) {
  if (!isMultiDay(range) || !isInRange(range, dateKey)) return null;
  return { day: daysBetween(range.start, dateKey) + 1, total: daysBetween(range.start, range.end) + 1 };
}

// "Día 2 de 5" o "" si no aplica.
export function formatRangeDay(rangeDay) {
  return rangeDay ? `Día ${rangeDay.day} de ${rangeDay.total}` : "";
}
