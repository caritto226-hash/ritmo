// Cálculos del Inicio a partir de los datos reales (todo en el cliente: la API no filtra por fecha).
import { daysBetween, daysInMonth, formatClockWithPeriod, parseDateKey, toDateKey, toHours } from "../../utils/dates";
import { getEventRange, getTaskRange, isInRange, isMultiDay, listRangeKeys } from "./rangeSelectors";

export const isTaskDone = (task) => task.status === "completada";

// Hecha ese día: la tarea completada o, en modo "daily", el día marcado.
export function isTaskDoneOn(task, dateKey) {
  if (isTaskDone(task)) return true;
  return task.completionMode === "daily" && Array.isArray(task.completedDays) && task.completedDays.includes(dateKey);
}
export const isHabitDone = (habit) => habit.status?.toLowerCase() === "completado";
export const isEventDone = (event) => event.status === "completado";
export const isEventCanceled = (event) => event.status === "cancelado";

// Sin duración guardada, un bloque de la línea de tiempo ocupa una hora.
const DEFAULT_DURATION_MINUTES = 60;
const MAX_LANES = 3;

// Bloque de un solo día: de la hora de inicio a la de fin (o a inicio + duración, o una hora).
function singleDayTaskRange(task, start) {
  const savedEnd = toHours(task.endAt);
  const end = savedEnd !== null && savedEnd > start
    ? savedEnd
    : start + (Number(task.duration) || DEFAULT_DURATION_MINUTES) / 60;
  return { start, end };
}

function singleDayEventRange(event, start) {
  return { start, end: start + (Number(event.duration) || DEFAULT_DURATION_MINUTES) / 60 };
}

/**
 * Tramo de un día de un bloque continuo de varios días (la hora de inicio es del PRIMER día y la de
 * fin del ÚLTIMO): el primer día va de la hora de inicio a las 24; el último, de las 0 a la hora de
 * fin; los del medio y el último sin hora de fin son "todo el día" (null).
 * endOffset: horas desde las 00:00 del primer día hasta el fin (null si no hay hora de fin).
 */
function multiDaySpan(days, start, endOffset, dateKey) {
  if (dateKey === days.start) return { start, end: 24, edge: "start" };
  if (dateKey === days.end && endOffset !== null) {
    const end = endOffset - 24 * daysBetween(days.start, days.end);
    if (end > 0) return { start: 0, end: Math.min(end, 24), edge: "end" };
  }
  return null;
}

// Regla común. Sin dateKey: el bloque del primer día (para ordenar y mostrar la hora de inicio).
function timeRangeOn(days, start, singleDay, endOffset, dateKey) {
  if (start === null) return null;
  if (!isMultiDay(days)) return dateKey === null || days?.start === dateKey ? singleDay() : null;
  const key = dateKey ?? days.start;
  return isInRange(days, key) ? multiDaySpan(days, start, endOffset(), key) : null;
}

/**
 * Horas { start, end } de una tarea en dateKey, o null si ese día no tiene hora ("sin hora" o
 * "todo el día"). Con rango, end_at es la hora de fin del último día (si no hay, inicio + duración).
 */
export function getTaskTimeRange(task, dateKey = null) {
  const days = getTaskRange(task);
  const start = toHours(task.startAt);
  return timeRangeOn(days, start, () => singleDayTaskRange(task, start), () => {
    const endTime = toHours(task.endAt);
    if (endTime !== null) return 24 * daysBetween(days.start, days.end) + endTime;
    return task.duration ? start + Number(task.duration) / 60 : null;
  }, dateKey);
}

// Igual para eventos: el fin es la hora de inicio + duración, contada desde el primer día.
export function getEventTimeRange(event, dateKey = null) {
  const days = getEventRange(event);
  const start = toHours(event.eventTime);
  return timeRangeOn(days, start, () => singleDayEventRange(event, start), () => (
    event.duration ? start + Number(event.duration) / 60 : null
  ), dateKey);
}

// Texto de un día de un bloque de varios días con hora: "desde 9:00 a. m." (primer día), "hasta
// 6:00 p. m." (último día) o "Todo el día". null si no es de varios días con hora.
function multiDayLabel(days, hasTime, range) {
  if (!isMultiDay(days) || !hasTime) return null;
  if (range?.edge === "start") return `desde ${formatClockWithPeriod(range.start)}`;
  if (range?.edge === "end") return `hasta ${formatClockWithPeriod(range.end)}`;
  return "Todo el día";
}

export function getTaskTimeLabel(task, dateKey) {
  return multiDayLabel(getTaskRange(task), toHours(task.startAt) !== null, getTaskTimeRange(task, dateKey));
}

export function getEventTimeLabel(event, dateKey) {
  return multiDayLabel(getEventRange(event), toHours(event.eventTime) !== null, getEventTimeRange(event, dateKey));
}

// Tareas del día (también las de un rango que incluye ese día): primero las "sin hora" y luego por
// hora de inicio.
export function selectDayTasks(tasks, dateKey) {
  return tasks
    .filter((task) => isInRange(getTaskRange(task), dateKey))
    .map((task) => ({ task, range: getTaskTimeRange(task, dateKey) }))
    .sort((a, b) => (a.range?.start ?? -1) - (b.range?.start ?? -1))
    .map(({ task }) => task);
}

// Eventos del día (también los de un rango que incluye ese día) que siguen en pie (los cancelados
// no cuentan ni se dibujan).
export function selectDayEvents(events, dateKey) {
  return events
    .filter((event) => isInRange(getEventRange(event), dateKey) && !isEventCanceled(event))
    .sort((a, b) => (getEventTimeRange(a, dateKey)?.start ?? -1) - (getEventTimeRange(b, dateKey)?.start ?? -1));
}

/**
 * "Tu ritmo de hoy": (tareas hechas + hábitos cumplidos + eventos realizados) / total del día.
 * /dashboard.todayRitmo no cuenta eventos, por eso se calcula aquí (docs/pendientes.md #4).
 */
export function selectRitmo({ tasks, habits, events }, todayKey) {
  const dayTasks = selectDayTasks(tasks, todayKey);
  const dayEvents = selectDayEvents(events, todayKey);
  // Solo los hábitos que tocan hoy (misma regla que habitSelectors → appliesToday y el backend).
  const dayHabits = habits.filter((habit) => habit.appliesToday !== false);
  const parts = {
    tasks: { done: dayTasks.filter((task) => isTaskDoneOn(task, todayKey)).length, total: dayTasks.length },
    habits: { done: dayHabits.filter(isHabitDone).length, total: dayHabits.length },
    events: { done: dayEvents.filter(isEventDone).length, total: dayEvents.length },
  };
  const done = parts.tasks.done + parts.habits.done + parts.events.done;
  const total = parts.tasks.total + parts.habits.total + parts.events.total;
  return { ...parts, done, total, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

// Bloques con hora de un día para la Agenda, repartidos en hasta 3 carriles sin solaparse.
export function selectAgendaItems({ tasks, events }, dateKey) {
  const items = [
    ...selectDayTasks(tasks, dateKey)
      .map((task) => ({ kind: "task", item: task, range: getTaskTimeRange(task, dateKey) }))
      .filter(({ range }) => range),
    ...selectDayEvents(events, dateKey)
      .map((event) => ({ kind: "event", item: event, range: getEventTimeRange(event, dateKey) }))
      .filter(({ range }) => range),
  ];

  return assignLanes(items).map((entry) => ({
    ...entry,
    key: `${entry.kind}-${entry.item.id}`,
    done: entry.kind === "task" ? isTaskDoneOn(entry.item, dateKey) : isEventDone(entry.item),
  }));
}

// Las píldoras de la línea de tiempo horizontal tienen un ancho mínimo (150 px en la Agenda,
// 170 en Tareas): sobre una pista de ~820–900 px por 12 horas eso equivale a unas 2,4 horas.
// Una tarea corta ocupa ese largo en pantalla aunque dure 30 min, así que los carriles se
// reparten con ese largo mínimo para que las píldoras no se tapen.
const MIN_VISUAL_HOURS = 2.4;

// Reparte bloques con { range: { start, end } } en hasta 3 carriles sin solaparse (ordenados por inicio).
export function assignLanes(entries, minVisualHours = MIN_VISUAL_HOURS) {
  const laneEnds = [];
  return [...entries]
    .sort((a, b) => a.range.start - b.range.start)
    .map((entry) => {
      let lane = laneEnds.findIndex((end) => end <= entry.range.start);
      if (lane < 0 && laneEnds.length < MAX_LANES) lane = laneEnds.length;
      if (lane < 0) lane = laneEnds.indexOf(Math.min(...laneEnds));
      laneEnds[lane] = Math.max(entry.range.end, entry.range.start + minVisualHours);
      return { ...entry, lane };
    });
}

// Días con actividad para los puntos del calendario: cada día del rango de tareas y eventos, y la
// próxima fecha de cada pago recurrente activo.
export function selectMarkedDates({ tasks, events, recurrences }) {
  const dates = new Set();
  tasks.forEach((task) => listRangeKeys(getTaskRange(task)).forEach((key) => dates.add(key)));
  events.forEach((event) => {
    if (!isEventCanceled(event)) listRangeKeys(getEventRange(event)).forEach((key) => dates.add(key));
  });
  recurrences
    .filter((recurrence) => recurrence.isActive)
    .forEach((recurrence) => dates.add(toDateKey(recurrence.nextScheduledDate)));
  dates.delete(null);
  return dates;
}

// Pendientes de pago (monto negativo) y de cobro (positivo), del más próximo al más lejano.
export function selectReminderGroups(reminders) {
  const sorted = [...reminders].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  const out = sorted.filter((reminder) => Number(reminder.amount) < 0);
  const incoming = sorted.filter((reminder) => Number(reminder.amount) > 0);
  const sum = (list) => list.reduce((total, reminder) => total + Math.abs(Number(reminder.amount)), 0);
  return {
    out,
    in: incoming,
    outTotal: sum(out),
    inTotal: sum(incoming),
    lateCount: out.filter((reminder) => reminder.isOverdue).length,
  };
}

/**
 * Regla única de pagos pendientes según la preferencia paymentsVisibleFrom. GET
 * /expenses/recurrences/reminders ya trae los vencidos, los de hoy y los que están en su aviso:
 * con "reminder" cuentan todos; con "dueDate", solo los vencidos y los de hoy.
 */
export function selectVisibleReminders(reminders, todayKey, visibleFrom = "reminder") {
  if (visibleFrom !== "dueDate") return reminders;
  return reminders.filter((reminder) => (toDateKey(reminder.scheduledDate) || "") <= todayKey);
}

// Resumen del mes ({ income, expenses, balance }, de selectMonthSummary hasta hoy) con el reparto
// ingresos / gastos del flujo total.
export function selectFinance(summary) {
  if (!summary) return null;
  const income = Number(summary.income) || 0;
  const expenses = Number(summary.expenses) || 0;
  const flow = income + expenses;
  const incomePct = flow === 0 ? 0 : Math.round((income / flow) * 100);
  return {
    income,
    expenses,
    balance: Number(summary.balance) || 0,
    incomePct,
    expensePct: flow === 0 ? 0 : 100 - incomePct,
  };
}

// Saldo acumulado día a día del mes en curso (para la línea de "Disponible").
export function selectMonthBalance(expenses, todayKey) {
  const { year, month, day: today } = parseDateKey(todayKey);
  const lastDay = Math.min(today, daysInMonth(year, month));
  const byDay = new Array(lastDay + 1).fill(0);
  expenses.forEach((expense) => {
    const key = toDateKey(expense.expenseDate);
    if (!key) return;
    const date = parseDateKey(key);
    if (date.year === year && date.month === month && date.day <= lastDay) byDay[date.day] += Number(expense.amount) || 0;
  });
  let balance = 0;
  return byDay.map((amount) => {
    balance += amount;
    return balance;
  });
}
