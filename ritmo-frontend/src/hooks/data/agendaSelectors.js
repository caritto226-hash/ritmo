// Vista apilada (AgendaList, ENTREGA_FASE3 §2): filas agrupadas en Vencidas / Revisa → Sin hora →
// Mañana (< 12 h) → Tarde (12–18 h) → Noche (≥ 18 h). Todo se calcula con los datos reales.
import { daysBetween, formatClockWithPeriod, MONTHS_SHORT, parseDateKey, toHours, WEEKDAYS_SHORT } from "../../utils/dates";
import { formatRangeDay, getRangeDay, getTaskRange, isMultiDay, listRangeKeys } from "./rangeSelectors";
import { getTaskTimeLabel, getTaskTimeRange, isTaskDoneOn, selectDayTasks } from "./todaySelectors";
import { isTaskOverdue, TASK_PRIORITIES } from "./taskSelectors";

export const AGENDA_SLOTS = [
  { id: "late", label: "Vencidas" },
  { id: "untimed", label: "Sin hora" },
  { id: "morning", label: "Mañana" },
  { id: "afternoon", label: "Tarde" },
  { id: "night", label: "Noche" },
];

// Franja del día según la hora (decimal) en que se ubica la fila; null = sin hora.
export function getAgendaSlot(hours) {
  if (hours === null || hours === undefined) return "untimed";
  if (hours < 12) return "morning";
  if (hours < 18) return "afternoon";
  return "night";
}

/**
 * Agrupa filas { key, late, slotHours } en el orden de AGENDA_SLOTS, sin grupos vacíos. Dentro de
 * cada franja con hora, por slotHours; las demás conservan el orden recibido.
 * lateLabel: "Vencidas" (Tareas) o "Revisa" (Eventos).
 */
export function groupAgenda(rows, { lateLabel = "Vencidas" } = {}) {
  const buckets = new Map(AGENDA_SLOTS.map((slot) => [slot.id, []]));
  rows.forEach((row) => buckets.get(row.late ? "late" : getAgendaSlot(row.slotHours)).push(row));
  return AGENDA_SLOTS
    .map((slot) => {
      const entries = buckets.get(slot.id);
      if (slot.id !== "late" && slot.id !== "untimed") entries.sort((a, b) => a.slotHours - b.slotHours);
      return { id: slot.id, label: slot.id === "late" ? lateLabel : slot.label, entries };
    })
    .filter((group) => group.entries.length > 0);
}

// "4 – 6 dic" o "30 dic – 2 ene"
function formatDaySpan(range) {
  const from = parseDateKey(range.start);
  const to = parseDateKey(range.end);
  return from.month === to.month
    ? `${from.day} – ${to.day} ${MONTHS_SHORT[to.month]}`
    : `${from.day} ${MONTHS_SHORT[from.month]} – ${to.day} ${MONTHS_SHORT[to.month]}`;
}

// Columna de hora (decisión Parte A): inicio arriba con a. m./p. m.; abajo la hora de fin (la
// guardada o inicio + duración). Sin hora de fin ni duración, solo el inicio.
function taskTime(task, range, timeRange, dateKey, todayKey, late) {
  if (late) {
    const { day, month, weekday } = parseDateKey(range.end);
    return { top: `${WEEKDAYS_SHORT[weekday]} ${day}`, bottom: MONTHS_SHORT[month] };
  }
  if (!timeRange) {
    if (isMultiDay(range)) return { top: "Todo el día", bottom: formatDaySpan(range) };
    return { top: dateKey === todayKey ? "Hoy" : "Sin hora", bottom: null };
  }
  // Primer y último día de un bloque de varios días: la etiqueta de rango dice "desde" / "hasta".
  if (timeRange.edge === "start") return { top: formatClockWithPeriod(timeRange.start), bottom: null };
  if (timeRange.edge === "end") return { top: formatClockWithPeriod(timeRange.end), bottom: null };
  const savedEnd = toHours(task.endAt);
  const minutes = Number(task.duration);
  let end = null;
  if (savedEnd !== null && savedEnd > timeRange.start) end = savedEnd;
  else if (minutes > 0) end = timeRange.start + minutes / 60;
  return { top: formatClockWithPeriod(timeRange.start), bottom: end === null ? null : formatClockWithPeriod(end) };
}

// "Venció ayer" / "Venció hace N días" (desde el último día del rango).
function lateText(range, todayKey) {
  const days = daysBetween(range.end, todayKey);
  return days === 1 ? "Venció ayer" : `Venció hace ${days} días`;
}

/**
 * Fila de AgendaRow para una tarea en dateKey:
 * { key, id, kind, title, color, time: { top, bottom }, category, priority, note, rangeLabel,
 *   timeLabel, done, late, daily, slotHours }.
 * note: "Venció hace N días" (vencida) o "N de M días hechos" (solo modo diario; en modo "una vez"
 * no hay conteo, solo el RangeTag "Día N de M"). timeLabel: "desde …" /
 * "hasta …" del primer o último día de un bloque de varios días.
 */
export function toTaskAgendaRow(task, dateKey, todayKey) {
  const range = getTaskRange(task);
  const late = isTaskOverdue(task, todayKey);
  const timeRange = late ? null : getTaskTimeRange(task, dateKey);
  const daily = task.completionMode === "daily" && isMultiDay(range);
  const timeLabel = late ? null : getTaskTimeLabel(task, dateKey);
  let note = null;
  if (late) note = lateText(range, todayKey);
  else if (daily) {
    const days = listRangeKeys(range);
    const doneDays = (task.completedDays || []).filter((key) => days.includes(key)).length;
    note = `${doneDays} de ${days.length} días hechos`;
  }

  return {
    key: `task-${task.id}`,
    id: task.id,
    kind: "task",
    title: task.title,
    color: task.category?.color || null,
    time: taskTime(task, range, timeRange, dateKey, todayKey, late),
    category: task.category?.name || "Sin categoría",
    priority: TASK_PRIORITIES[task.priority?.toLowerCase()]?.label || null,
    note,
    rangeLabel: late ? "" : formatRangeDay(getRangeDay(range, dateKey)),
    timeLabel: timeLabel === "Todo el día" ? null : timeLabel,
    done: isTaskDoneOn(task, dateKey),
    late,
    daily,
    // Último día de un bloque: se ubica por su hora de fin ("hasta 6:00 p. m." va en la tarde).
    slotHours: timeRange ? (timeRange.edge === "end" ? timeRange.end : timeRange.start) : null,
  };
}

/**
 * Grupos de la vista apilada de Tareas para dateKey. Si dateKey es hoy, arriba van las vencidas de
 * días anteriores (las que ya pasaron su último día sin completarse).
 */
export function selectTaskAgenda(tasks, dateKey, todayKey) {
  const dayTasks = selectDayTasks(tasks, dateKey);
  const lateTasks = dateKey === todayKey
    ? tasks.filter((task) => isTaskOverdue(task, todayKey) && !dayTasks.includes(task))
    : [];
  const rows = [...lateTasks, ...dayTasks].map((task) => toTaskAgendaRow(task, dateKey, todayKey));
  return groupAgenda(rows, { lateLabel: "Vencidas" });
}
