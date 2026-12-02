// Textos de los resúmenes del Inicio (filas de HomeSummary.jsx y líneas de los mosaicos móviles).
// Van aparte de los componentes para que la recarga en caliente de Vite funcione.
import { describeReminder } from "../../ui/domain/reminderDisplay";
import { getEventTimeRange, getTaskTimeRange } from "../../hooks/data/todaySelectors";
import { formatTaskWhen, TASK_PRIORITIES } from "../../hooks/data/taskSelectors";
import { describeProgress, selectHabitProgress } from "../../hooks/data/habitSelectors";
import { formatClockWithPeriod } from "../../utils/dates";
import { formatCurrency } from "../../utils/financeFormat";

// "Venció ayer · Alta · Trabajo", "9:00 a. m. · Trabajo" o "Sin hora". El día ya lo dice el
// encabezado del resumen, así que aquí solo va la hora (o el vencimiento).
export function taskMeta(task, todayKey) {
  const when = formatTaskWhen(task, todayKey);
  const range = getTaskTimeRange(task);
  const time = when.overdue ? when.text : range ? formatClockWithPeriod(range.start) : "Sin hora";
  const priority = task.priority?.toLowerCase() === "alta" ? TASK_PRIORITIES.alta.label : null;
  return { time, text: [time, priority, task.category?.name].filter(Boolean).join(" · "), late: when.overdue };
}

// "9:00 a. m." o "Todo el día".
export function eventTime(event) {
  const range = getEventTimeRange(event);
  return range ? formatClockWithPeriod(range.start) : "Todo el día";
}

// Una línea por elemento para SummaryLines: { text, late }.
export const taskLine = (todayKey) => (task) => {
  const meta = taskMeta(task, todayKey);
  return { text: `${task.title} · ${meta.time}`, late: meta.late };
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
