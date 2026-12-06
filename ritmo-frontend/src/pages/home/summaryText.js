// Textos de los resúmenes del Inicio (filas de HomeSummary.jsx y líneas de los mosaicos móviles).
// Van aparte de los componentes para que la recarga en caliente de Vite funcione.
import { describeReminder } from "../../ui/domain/reminderDisplay";
import { getEventTimeRange, getTaskTimeRange } from "../../hooks/data/todaySelectors";
import { formatTaskWhen, isTaskInProgress, TASK_PRIORITIES } from "../../hooks/data/taskSelectors";
import { formatEventTime } from "../../hooks/data/eventSelectors";
import { getEventRange, getTaskRange, isMultiDay } from "../../hooks/data/rangeSelectors";
import { describeProgress, selectHabitProgress } from "../../hooks/data/habitSelectors";
import { daysBetween, formatClockWithPeriod } from "../../utils/dates";
import { formatCurrency } from "../../utils/financeFormat";

// "Venció ayer · Alta · Trabajo", "9:00 a. m. · Trabajo" o "Sin hora". El día ya lo dice el
// encabezado del resumen, así que aquí solo va la hora (o el vencimiento).
export function taskMeta(task, todayKey) {
  const when = formatTaskWhen(task, todayKey);
  const range = getTaskTimeRange(task);
  // Vencida o en curso (varios días): "Venció ayer" / "Día 2 de 3 · hasta 6:00 p. m.".
  const time = when.overdue || isTaskInProgress(task, todayKey)
    ? when.text
    : range ? formatClockWithPeriod(range.start) : "Sin hora";
  const priority = task.priority?.toLowerCase() === "alta" ? TASK_PRIORITIES.alta.label : null;
  return { time, text: [time, priority, task.category?.name].filter(Boolean).join(" · "), late: when.overdue };
}

// "9:00 a. m." o "Todo el día". De varios días: el bloque entero ("Jue 4 dic 9:00 a. m. – Sáb 6 dic
// 6:00 p. m.") o "Todo el día".
export function eventTime(event) {
  if (isMultiDay(getEventRange(event))) return formatEventTime(event);
  const range = getEventTimeRange(event);
  return range ? formatClockWithPeriod(range.start) : "Todo el día";
}

// Una línea por elemento para SummaryLines: { text, late }.
// Vencida (ENTREGA_FASE3 3.1): "Vencida · título, hace 2 días" ("ayer" si fue ayer); lead va en negrita.
export const taskLine = (todayKey) => (task) => {
  const meta = taskMeta(task, todayKey);
  if (meta.late) {
    const days = daysBetween(getTaskRange(task).end, todayKey);
    return { lead: "Vencida", text: `${task.title}, ${days === 1 ? "ayer" : `hace ${days} días`}`, late: true };
  }
  return { text: `${task.title} · ${meta.time}`, late: false };
};

export function eventLine(event) {
  return { text: `${eventTime(event)} · ${event.title}`, late: false };
}

export function habitLine(habit) {
  const progress = selectHabitProgress(habit);
  return { text: progress?.count > 0 ? `${habit.name} · ${describeProgress(progress)}` : habit.name, late: false };
}

export const paymentLine = (todayKey) => (reminder) => {
  const view = describeReminder(reminder, todayKey);
  return { text: `${view.name} · ${formatCurrency(Math.abs(Number(reminder.amount)))}`, late: view.late };
};
