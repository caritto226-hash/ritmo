// Calendario mensual (DateCalendar, RangeCalendar y la pantalla /calendar): celdas del mes según
// weekStart, la regla para elegir un rango tocando días y, para /calendar (ENTREGA_FASE3 3.9 y
// 4.7), los puntos, franjas, etiquetas y la lista de cada día. Todo sale de lo que ya se carga:
// tareas, eventos, recordatorios de pago, pagos recurrentes y el avance de hábitos
// (habit_completions). No hay endpoint por rango (/calendar?from&to queda para después).
import { addDays, daysInMonth, formatClockWithPeriod, makeDateKey, MONTHS_SHORT, parseDateKey, toDateKey, weekdayIndex } from "../../utils/dates";
import { formatSignedAmount } from "../../utils/financeFormat";
import { formatRangeDay, getEventRange, getRangeDay, getTaskRange, isInRange, isMultiDay } from "./rangeSelectors";
import { getEventTimeLabel, getEventTimeRange, isEventCanceled, isEventDone, selectDayEvents, selectDayTasks } from "./todaySelectors";
import { groupAgenda, toTaskAgendaRow } from "./agendaSelectors";
import { getEventColor } from "./eventSelectors";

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

// ── Pantalla /calendar ──────────────────────────────────────────────────────

// Tipos en el orden de los puntos, las etiquetas de la leyenda y los filtros.
export const CALENDAR_KINDS = ["task", "event", "payment", "habit"];

// Vistas de /calendar. La vista Semana queda fuera de esta entrega (docs/pendientes.md).
export const CALENDAR_VIEWS = [
  { value: "day", label: "Día" },
  { value: "month", label: "Mes" },
];

export const CALENDAR_FILTERS = [
  { value: "all", label: "Todo" },
  { value: "task", label: "Tareas" },
  { value: "event", label: "Eventos" },
  { value: "payment", label: "Pagos" },
  { value: "habit", label: "Hábitos" },
];

const shows = (filter, kind) => !filter || filter === "all" || filter === kind;

/**
 * Pagos y cobros con fecha: los recordatorios pendientes (vencidos, de hoy y en aviso, con su
 * scheduledDate) y la próxima fecha de cada recurrente activo que no tenga ya su recordatorio.
 * [{ key, dateKey, title, amount, category, overdue }], del más próximo al más lejano.
 */
export function selectPaymentItems(reminders = [], recurrences = []) {
  const items = new Map();
  reminders.forEach((reminder) => {
    const dateKey = toDateKey(reminder.scheduledDate);
    if (!dateKey) return;
    const key = `${reminder.recurrenceId ?? `o${reminder.occurrenceId}`}-${dateKey}`;
    items.set(key, {
      key,
      dateKey,
      title: reminder.concept,
      amount: Number(reminder.amount) || 0,
      category: reminder.category || null,
      overdue: Boolean(reminder.isOverdue),
    });
  });
  recurrences
    .filter((recurrence) => recurrence.isActive)
    .forEach((recurrence) => {
      const dateKey = toDateKey(recurrence.nextScheduledDate);
      const key = `${recurrence.recurrenceId}-${dateKey}`;
      if (!dateKey || items.has(key)) return;
      items.set(key, {
        key,
        dateKey,
        title: recurrence.concept,
        amount: Number(recurrence.amount) || 0,
        category: recurrence.category || null,
        overdue: false,
      });
    });
  return [...items.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}

/**
 * Avance de hábitos por día (GET /habits/progress: [{ habitId, date, amount, target, completed }])
 * con el nombre y la categoría del hábito. Los días sin avance no cuentan.
 * [{ key, dateKey, habitId, title, amount, target, done, category }].
 */
export function selectHabitItems(log = [], habits = []) {
  const byId = new Map(habits.map((habit) => [habit.id, habit]));
  return log
    .map((entry) => {
      const habit = byId.get(entry.habitId);
      const dateKey = toDateKey(entry.date);
      const amount = Number(entry.amount) || 0;
      if (!habit || !dateKey || amount <= 0) return null;
      return {
        key: `${entry.habitId}-${dateKey}`,
        dateKey,
        habitId: entry.habitId,
        title: habit.name,
        amount,
        target: Number(entry.target) || 1,
        done: Boolean(entry.completed),
        category: habit.category || null,
      };
    })
    .filter(Boolean);
}

const byDate = (items) => {
  const map = new Map();
  items.forEach((item) => map.set(item.dateKey, [...(map.get(item.dateKey) || []), item]));
  return map;
};

/**
 * Datos del calendario ya preparados: { tasks, events, payments, habits }, con los pagos y el
 * avance de hábitos agrupados por día. Los eventos cancelados no se dibujan.
 */
export function prepareCalendarData({ tasks = [], events = [], reminders = [], recurrences = [], habits = [], habitLog = [] }) {
  return {
    tasks,
    events: events.filter((event) => !isEventCanceled(event)),
    payments: byDate(selectPaymentItems(reminders, recurrences)),
    habits: byDate(selectHabitItems(habitLog, habits)),
  };
}

// Tareas y eventos de varios días que tocan dateKey (según el filtro).
function multiDayItems(data, dateKey, filter) {
  return [
    ...(shows(filter, "task") ? data.tasks.map((task) => ({ kind: "task", item: task, range: getTaskRange(task) })) : []),
    ...(shows(filter, "event") ? data.events.map((event) => ({ kind: "event", item: event, range: getEventRange(event) })) : []),
  ].filter(({ range }) => isMultiDay(range) && isInRange(range, dateKey));
}

function hasBand(data, dateKey, filter) {
  return multiDayItems(data, dateKey, filter).length > 0;
}

/**
 * Marcas de cada día del mes (vista Mes móvil): Map dateKey → { dots, band }.
 * dots: tipos con algo ese día, en el orden de CALENDAR_KINDS (tareas, eventos, pagos y hábitos
 * cumplidos). band: franja lavanda de lo que dura varios días, "start" | "middle" | "end" |
 * "single" según los días vecinos, o null. data: prepareCalendarData.
 */
export function selectMonthMarks(data, year, month, filter = "all") {
  const marks = new Map();
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    const key = makeDateKey(year, month, day);
    const dots = [];
    if (shows(filter, "task") && selectDayTasks(data.tasks, key).length > 0) dots.push("task");
    if (shows(filter, "event") && selectDayEvents(data.events, key).length > 0) dots.push("event");
    if (shows(filter, "payment") && (data.payments.get(key) || []).length > 0) dots.push("payment");
    if (shows(filter, "habit") && (data.habits.get(key) || []).some((habit) => habit.done)) dots.push("habit");

    let band = null;
    if (hasBand(data, key, filter)) {
      const before = hasBand(data, addDays(key, -1), filter);
      const after = hasBand(data, addDays(key, 1), filter);
      band = before && after ? "middle" : before ? "end" : after ? "start" : "single";
    }
    marks.set(key, { dots, band });
  }
  return marks;
}

// Fila de AgendaRow para un evento en dateKey (misma forma que toTaskAgendaRow).
export function toEventAgendaRow(event, dateKey) {
  const range = getEventRange(event);
  const timeRange = getEventTimeRange(event, dateKey);
  let time;
  if (!timeRange) {
    const { day: fromDay, month: fromMonth } = parseDateKey(range.start);
    const { day: toDay, month: toMonth } = parseDateKey(range.end);
    const span = fromMonth === toMonth
      ? `${fromDay} – ${toDay} ${MONTHS_SHORT[toMonth]}`
      : `${fromDay} ${MONTHS_SHORT[fromMonth]} – ${toDay} ${MONTHS_SHORT[toMonth]}`;
    time = { top: "Todo el día", bottom: isMultiDay(range) ? span : null };
  } else if (timeRange.edge === "start") {
    time = { top: formatClockWithPeriod(timeRange.start), bottom: null };
  } else if (timeRange.edge === "end") {
    time = { top: formatClockWithPeriod(timeRange.end), bottom: null };
  } else {
    time = { top: formatClockWithPeriod(timeRange.start), bottom: formatClockWithPeriod(Math.min(timeRange.end, 24)) };
  }
  const timeLabel = getEventTimeLabel(event, dateKey);
  return {
    key: `event-${event.id}`,
    id: event.id,
    kind: "event",
    title: event.title,
    color: getEventColor(event),
    time,
    category: event.category?.name || "Evento",
    priority: null,
    note: event.location?.trim() || null,
    rangeLabel: formatRangeDay(getRangeDay(range, dateKey)),
    timeLabel: timeLabel === "Todo el día" ? null : timeLabel,
    done: isEventDone(event),
    late: false,
    daily: false,
    slotHours: timeRange ? (timeRange.edge === "end" ? timeRange.end : timeRange.start) : null,
  };
}

// Fila de un pago o cobro: sin check (se confirma en Finanzas). "Pago" / "Cobro" en la hora.
export function toPaymentAgendaRow(payment) {
  return {
    key: `payment-${payment.key}`,
    id: payment.key,
    kind: "payment",
    title: payment.title,
    color: payment.category?.color || null,
    time: { top: payment.amount > 0 ? "Cobro" : "Pago", bottom: null },
    category: payment.category?.name || "Sin categoría",
    priority: formatSignedAmount(payment.amount),
    note: payment.overdue ? "Vencido" : null,
    rangeLabel: "",
    timeLabel: null,
    done: false,
    late: false,
    daily: false,
    readOnly: true,
    slotHours: null,
  };
}

// Fila del avance de un hábito ese día: "cumplido (8 de 8)" o "3 de 8". Sin check.
export function toHabitAgendaRow(habit) {
  const count = habit.target > 1 ? `${habit.amount} de ${habit.target}` : "";
  return {
    key: `habit-${habit.key}`,
    id: habit.habitId,
    kind: "habit",
    title: habit.title,
    color: habit.category?.color || null,
    time: { top: "Hábito", bottom: null },
    category: habit.category?.name || "Hábito",
    priority: null,
    note: habit.done ? `cumplido${count ? ` (${count})` : ""}` : count || "con avance",
    rangeLabel: "",
    timeLabel: null,
    done: habit.done,
    late: false,
    daily: false,
    readOnly: true,
    slotHours: null,
  };
}

/**
 * Lista del día elegido (AgendaList): { groups, count }. Pagos y hábitos van en "Sin hora"; las
 * tareas vencidas, en "Vencidas". data: prepareCalendarData.
 */
export function selectCalendarDay(data, dateKey, todayKey, filter = "all") {
  const rows = [
    ...(shows(filter, "payment") ? (data.payments.get(dateKey) || []).map(toPaymentAgendaRow) : []),
    ...(shows(filter, "habit") ? (data.habits.get(dateKey) || []).map(toHabitAgendaRow) : []),
    ...(shows(filter, "task") ? selectDayTasks(data.tasks, dateKey).map((task) => toTaskAgendaRow(task, dateKey, todayKey)) : []),
    ...(shows(filter, "event") ? selectDayEvents(data.events, dateKey).map((event) => toEventAgendaRow(event, dateKey)) : []),
  ];
  return { groups: groupAgenda(rows, { lateLabel: "Vencidas" }), count: rows.length };
}

/**
 * Etiquetas de cada día del mes (rejilla web): Map dateKey → { labels, more }.
 * labels: hasta `max` { key, kind, title, color, done, bar }. Lo de varios días va primero, en el
 * mismo orden todos los días; su texto se ve el primer día y al empezar cada semana (weekStart),
 * los demás días es una barra continua (bar: true). Luego pagos (con monto), hábitos cumplidos
 * ("✓"), tareas y eventos del día. more: cuántos no caben ("+N más").
 */
export function selectMonthLabels(data, year, month, { filter = "all", weekStart = "monday", max = 3 } = {}) {
  const result = new Map();
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    const key = makeDateKey(year, month, day);
    const firstColumn = weekdayIndex(parseDateKey(key).weekday, weekStart) === 0;

    const multi = multiDayItems(data, key, filter)
      .sort((a, b) => a.range.start.localeCompare(b.range.start) || `${a.kind}${a.item.id}`.localeCompare(`${b.kind}${b.item.id}`))
      .map(({ kind, item, range }) => ({
        key: `${kind}-${item.id}`,
        kind,
        title: item.title,
        color: kind === "event" ? getEventColor(item) : item.category?.color || null,
        done: kind === "event" ? isEventDone(item) : item.status === "completada",
        bar: key !== range.start && !firstColumn,
      }));
    const multiIds = new Set(multi.map((label) => label.key));

    const single = [
      ...(shows(filter, "payment") ? (data.payments.get(key) || []).map((payment) => ({
        key: `payment-${payment.key}`,
        kind: "payment",
        title: `${payment.title} ${formatSignedAmount(payment.amount)}`,
        color: payment.category?.color || null,
        done: false,
        bar: false,
      })) : []),
      ...(shows(filter, "habit") ? (data.habits.get(key) || []).filter((habit) => habit.done).map((habit) => ({
        key: `habit-${habit.key}`,
        kind: "habit",
        title: `${habit.title} ✓`,
        color: habit.category?.color || null,
        done: false,
        bar: false,
      })) : []),
      ...(shows(filter, "task") ? selectDayTasks(data.tasks, key).map((task) => ({
        key: `task-${task.id}`,
        kind: "task",
        title: task.title,
        color: task.category?.color || null,
        done: task.status === "completada",
        bar: false,
      })) : []),
      ...(shows(filter, "event") ? selectDayEvents(data.events, key).map((event) => ({
        key: `event-${event.id}`,
        kind: "event",
        title: event.title,
        color: getEventColor(event),
        done: isEventDone(event),
        bar: false,
      })) : []),
    ].filter((label) => !multiIds.has(label.key));

    const all = [...multi, ...single];
    result.set(key, { labels: all.slice(0, max), more: Math.max(0, all.length - max) });
  }
  return result;
}
