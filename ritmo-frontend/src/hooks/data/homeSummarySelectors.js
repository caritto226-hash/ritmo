// Resúmenes de los widgets del Inicio (web) y Hoy (móvil): lo pendiente de un día, lo más urgente
// primero y, si hoy ya no queda nada, lo de mañana. Todo en el cliente con los datos de useToday.
import { addDays, toDateKey } from "../../utils/dates";
import { formatCurrency } from "../../utils/financeFormat";
import {
  getTaskTimeRange,
  isEventDone,
  isHabitDone,
  isTaskDone,
  selectDayEvents,
  selectDayTasks,
  selectVisibleReminders,
} from "./todaySelectors";
import { isTaskOverdue } from "./taskSelectors";
import { appliesOnDate, appliesToday, selectDayWords } from "./habitSelectors";

// Cuántos elementos muestra cada widget (los demás se ven en su módulo).
export const SUMMARY_LIMIT = 3;

const PRIORITY_RANK = { alta: 0, media: 1, baja: 2 };
const startOf = (range) => range?.start ?? Infinity;

// Tareas: primero las vencidas (de la más antigua), luego por prioridad (alta → baja) y por hora;
// las que no tienen hora van al final de su prioridad.
function compareTasks(a, b) {
  const byDate = (toDateKey(a.dueDate) || "").localeCompare(toDateKey(b.dueDate) || "");
  if (byDate !== 0) return byDate;
  const byPriority = (PRIORITY_RANK[a.priority?.toLowerCase()] ?? 1) - (PRIORITY_RANK[b.priority?.toLowerCase()] ?? 1);
  if (byPriority !== 0) return byPriority;
  return startOf(getTaskTimeRange(a)) - startOf(getTaskTimeRange(b));
}

// Pendientes de un día; si es hoy, también las vencidas de días anteriores.
export function selectPendingTasks(tasks, dateKey, todayKey) {
  const day = selectDayTasks(tasks, dateKey).filter((task) => !isTaskDone(task));
  const overdue = dateKey === todayKey ? tasks.filter((task) => isTaskOverdue(task, todayKey)) : [];
  return [...overdue, ...day].sort(compareTasks);
}

// Eventos del día sin realizar (los cancelados no cuentan), por hora; los de todo el día primero.
export function selectPendingEvents(events, dateKey) {
  return selectDayEvents(events, dateKey).filter((event) => !isEventDone(event));
}

// Hábitos: los de hoy sin cumplir. Para mañana, los que tocan ese día (todavía sin avance).
export function selectPendingHabits(habits, dateKey, todayKey) {
  if (dateKey === todayKey) return habits.filter((habit) => appliesToday(habit) && !isHabitDone(habit));
  return habits.filter((habit) => appliesOnDate(habit, dateKey));
}

/**
 * Pagos y cobros por confirmar, con la regla única de paymentsVisibleFrom (selectVisibleReminders).
 * Hoy: con "reminder", los vencidos, los de hoy y los que ya están en su aviso; con "dueDate",
 * solo los vencidos y los de hoy. Otro día (mañana o el elegido): los de esa fecha.
 */
export function selectDuePayments(reminders, dateKey, todayKey, visibleFrom = "reminder") {
  const list = dateKey === todayKey
    ? selectVisibleReminders(reminders, todayKey, visibleFrom)
    : reminders.filter((reminder) => toDateKey(reminder.scheduledDate) === dateKey);
  return [...list].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
}

/**
 * Resumen de un widget. getPending(dateKey) devuelve los pendientes de ese día, ya ordenados.
 * mode: "day" (hay pendientes el día mostrado), "tomorrow" (hoy no queda nada y se muestra
 * mañana) o "empty" (nada pendiente: hoy ni mañana, o el día elegido).
 * top: los primeros SUMMARY_LIMIT; more: cuántos quedan fuera.
 */
export function summarizeDay(getPending, dateKey, todayKey) {
  let shownKey = dateKey;
  let items = getPending(dateKey);
  let mode = items.length > 0 ? "day" : "empty";

  if (items.length === 0 && dateKey === todayKey) {
    const tomorrow = addDays(todayKey, 1);
    const next = getPending(tomorrow);
    if (next.length > 0) {
      shownKey = tomorrow;
      items = next;
      mode = "tomorrow";
    }
  }

  return {
    mode,
    dateKey: shownKey,
    isToday: shownKey === todayKey,
    items,
    top: items.slice(0, SUMMARY_LIMIT),
    more: Math.max(0, items.length - SUMMARY_LIMIT),
  };
}

/**
 * Mensaje del widget de Finanzas del Inicio (web y móvil), en este orden de prioridad:
 * 1. Saldo negativo: sin ingresos en el mes, "Aún no registras ingresos este mes"; con ingresos,
 *    "Gastaste $X más de lo que ingresaste".
 * 2. Pagos por confirmar (vencidos o de hoy). 3. Próximos pagos (en su aviso o de mañana).
 * 4. "Nada pendiente hoy ni mañana".
 * finance: selectFinance (null si no cargó); summary: summarizeDay de los pagos.
 * kind: "negative" | "confirm" | "upcoming" | "clear" (el estilo de alerta llega en la Fase 3).
 */
export function selectFinanceMessage(finance, summary, todayKey) {
  if (finance && finance.balance < 0) {
    return {
      kind: "negative",
      text: finance.income === 0
        ? "Aún no registras ingresos este mes"
        : `Gastaste ${formatCurrency(Math.abs(finance.balance))} más de lo que ingresaste`,
    };
  }
  if (summary.items.length === 0) return { kind: "clear", text: "Nada pendiente hoy ni mañana" };
  const toConfirm = summary.items.some((item) => (toDateKey(item.scheduledDate) || "") <= todayKey);
  return toConfirm ? { kind: "confirm", text: "Pagos por confirmar" } : { kind: "upcoming", text: "Próximos pagos" };
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/**
 * Frase de "Tu ritmo" (Inicio web y móvil): tareas y eventos de hoy que faltan (sin vencidas,
 * igual que el %), las vencidas aparte y los pagos según paymentsVisibleFrom.
 * ritmo: selectRitmo; overdueCount: tareas vencidas; visibleReminders: selectReminderGroups de
 * selectVisibleReminders.
 */
export function selectRitmoSummaryLine(ritmo, overdueCount, visibleReminders) {
  const tasksLeft = ritmo.tasks.total - ritmo.tasks.done;
  const eventsLeft = ritmo.events.total - ritmo.events.done;
  // Con tareas vencidas nunca "Vas muy bien" a secas (ENTREGA_FASE3 3.1).
  const reviewOverdue = overdueCount === 1
    ? "Revisa la tarea vencida cuando puedas."
    : `Revisa las ${overdueCount} tareas vencidas cuando puedas.`;
  if (overdueCount > 0 && tasksLeft === 0 && eventsLeft === 0 && visibleReminders.out.length === 0) {
    return `Hoy no te falta nada. ${reviewOverdue}`;
  }
  const overdueNote = overdueCount > 0 ? ` · tienes ${plural(overdueCount, "vencida", "vencidas")}` : "";
  let tail = "Vas muy bien, sigue así.";
  if (visibleReminders.lateCount > 0) tail = `Tienes ${plural(visibleReminders.lateCount, "pago vencido", "pagos vencidos")}.`;
  else if (overdueCount > 0) tail = reviewOverdue;
  return `Te faltan ${plural(tasksLeft, "tarea de hoy", "tareas de hoy")}${overdueNote}, ${plural(eventsLeft, "evento", "eventos")} y ${plural(visibleReminders.out.length, "pago", "pagos")}. ${tail}`;
}

/**
 * Textos del resumen: label es el día que se muestra ("Hoy", "Mañana", "Martes 2") y note la frase
 * de estado cuando no hay pendientes del día ("Hoy está todo listo", "Nada pendiente hoy ni mañana").
 */
export function describeSummary(summary, todayKey) {
  if (summary.mode === "tomorrow") return { label: "Mañana", note: "Hoy está todo listo" };
  const words = selectDayWords(summary.dateKey, todayKey);
  if (summary.mode === "empty") {
    return { label: words.title, note: summary.isToday ? "Nada pendiente hoy ni mañana" : `Nada pendiente ${words.label}` };
  }
  return { label: words.title, note: null };
}
