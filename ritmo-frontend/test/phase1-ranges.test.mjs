// Fase 1 · Parte 4: rangos de fechas, vencidas solo después de endDate, "Día N de M", checks
// diarios y "Esta semana" según completedAt.
import assert from "node:assert/strict";
import { formatRangeDay, getRange, getRangeDay, listRangeKeys } from "../src/hooks/data/rangeSelectors.js";
import {
  formatTaskRangeDay,
  formatTaskTimeSpan,
  formatTaskWhen,
  getTaskCompletedKey,
  isTaskInProgress,
  isTaskOverdue,
  selectTaskDates,
  selectTaskStats,
  selectTimedTasks,
  selectUntimedTasks,
  selectWeekCompleted,
} from "../src/hooks/data/taskSelectors.js";
import {
  formatEventClockRange,
  formatEventRangeDay,
  formatEventTime,
  isEventPast,
  selectEventDates,
  selectEventStats,
  selectGridDay,
} from "../src/hooks/data/eventSelectors.js";
import {
  getEventTimeLabel,
  getEventTimeRange,
  getTaskTimeLabel,
  getTaskTimeRange,
  isTaskDoneOn,
  selectAgendaItems,
  selectDayEvents,
  selectDayTasks,
  selectMarkedDates,
  selectRitmo,
} from "../src/hooks/data/todaySelectors.js";

const today = "2026-12-05"; // sábado

// ── Rangos ────────────────────────────────────────────────────────────────
assert.deepEqual(getRange("2026-12-01", null), { start: "2026-12-01", end: "2026-12-01" });
assert.deepEqual(getRange("2026-12-01 09:00:00", "2026-12-03"), { start: "2026-12-01", end: "2026-12-03" });
assert.deepEqual(getRange("2026-12-03", "2026-12-01"), { start: "2026-12-03", end: "2026-12-03" }); // nunca al revés
assert.equal(getRange(null, "2026-12-01"), null);
assert.deepEqual(listRangeKeys(getRange("2026-12-30", "2027-01-01")), ["2026-12-30", "2026-12-31", "2027-01-01"]);
assert.deepEqual(getRangeDay(getRange("2026-12-03", "2026-12-07"), today), { day: 3, total: 5 });
assert.equal(getRangeDay(getRange(today, null), today), null); // un día: sin "Día N de M"
assert.equal(formatRangeDay({ day: 3, total: 5 }), "Día 3 de 5");

// ── Tareas: vencida solo después de endDate; en curso durante el rango ────
const trip = { id: 1, dueDate: "2026-12-03", endDate: "2026-12-07", status: "pendiente", completionMode: "once" };
const pastTrip = { ...trip, id: 2, endDate: "2026-12-04" };
const single = { id: 3, dueDate: "2026-12-04", endDate: null, status: "pendiente" };
assert.equal(isTaskOverdue(trip, today), false);
assert.equal(isTaskInProgress(trip, today), true);
assert.equal(isTaskOverdue(pastTrip, today), true);
assert.equal(isTaskOverdue(single, today), true);
assert.equal(isTaskInProgress(single, today), false);
assert.equal(isTaskInProgress({ ...trip, status: "completada" }, today), false);
assert.equal(formatTaskRangeDay(trip, today), "Día 3 de 5");
assert.equal(formatTaskRangeDay(trip, "2026-12-07"), "Día 5 de 5");
assert.deepEqual(formatTaskWhen(trip, today), { text: "Día 3 de 5", overdue: false });
assert.deepEqual(formatTaskWhen(pastTrip, today), { text: "Venció ayer", overdue: true }); // desde endDate
assert.deepEqual(formatTaskWhen({ ...trip, dueDate: "2026-12-06", endDate: "2026-12-08" }, today), { text: "Mañana", overdue: false });

// Aparece cada día del rango y en los puntos del calendario.
assert.deepEqual(selectDayTasks([trip, single], "2026-12-06").map((t) => t.id), [1]);
assert.deepEqual(selectDayTasks([trip, single], "2026-12-08"), []);
assert.deepEqual([...selectTaskDates([trip])], ["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"]);

// La hora se dibuja solo el primer día; los demás días va como "sin hora".
const timedTrip = { ...trip, id: 4, startAt: "2026-12-03 09:00:00", endAt: "2026-12-03 10:00:00" };
assert.equal(selectTimedTasks([timedTrip], "2026-12-03").length, 1);
assert.equal(selectTimedTasks([timedTrip], today).length, 0);
assert.deepEqual(selectUntimedTasks([timedTrip], today).map((t) => t.id), [4]);

// ── Modo "daily": hecho por día ───────────────────────────────────────────
const daily = { id: 5, dueDate: "2026-12-04", endDate: "2026-12-06", status: "pendiente", completionMode: "daily", completedDays: ["2026-12-04", today] };
assert.equal(isTaskDoneOn(daily, today), true);
assert.equal(isTaskDoneOn(daily, "2026-12-06"), false);
assert.equal(isTaskDoneOn({ ...daily, completionMode: "once" }, today), false);
assert.equal(isTaskDoneOn({ ...daily, status: "completada", completedDays: [] }, "2026-12-06"), true); // completada de una vez
const dailyStats = selectTaskStats([daily, trip], today, "monday");
assert.equal(dailyStats.doneToday, 1);
assert.equal(dailyStats.pending, 1);
assert.equal(dailyStats.overdue, 0);
const ritmo = selectRitmo({ tasks: [daily, trip], habits: [], events: [] }, today);
assert.deepEqual(ritmo.tasks, { done: 1, total: 2 });

// ── "Esta semana": por completedAt; sin él, por dueDate ───────────────────
const doneTasks = [
  { id: 10, dueDate: "2026-11-20", status: "completada", completedAt: "2026-12-01 18:30:00" }, // vencida, completada el martes
  { id: 11, dueDate: "2026-12-02", status: "completada", completedAt: null }, // antigua: cuenta por su fecha
  { id: 12, dueDate: "2026-12-03", status: "pendiente", completedAt: null },
];
assert.equal(getTaskCompletedKey(doneTasks[0]), "2026-12-01");
assert.equal(getTaskCompletedKey(doneTasks[1]), "2026-12-02");
const week = selectWeekCompleted(doneTasks, today, "monday");
assert.equal(week.total, 2);
assert.deepEqual(week.days.map((d) => d.count), [0, 1, 1, 0, 0, 0, 0]);

// ── Eventos con rango ─────────────────────────────────────────────────────
const congress = { id: 20, eventDate: "2026-12-04 00:00:00", endDate: "2026-12-06", status: "programado", eventTime: "09:00:00", duration: 2 * 1440 + 540 };
const allDayRange = { id: 21, eventDate: "2026-12-03 00:00:00", endDate: today, status: "programado" };
assert.equal(formatEventRangeDay(congress, today), "Día 2 de 3");
assert.equal(formatEventRangeDay({ ...congress, endDate: null }, today), "");
assert.deepEqual(selectDayEvents([congress, allDayRange], today).map((e) => e.id), [20, 21]);
assert.deepEqual([...selectEventDates([congress])], ["2026-12-04", "2026-12-05", "2026-12-06"]);
assert.ok(selectMarkedDates({ tasks: [], events: [congress], recurrences: [] }).has("2026-12-06"));

// Rejilla: con hora el primer día ("Día 1 de 3"); los demás días en la franja de todo el día.
const firstDay = selectGridDay([congress], "2026-12-04");
assert.equal(firstDay.timed.length, 1);
assert.equal(firstDay.timed[0].rangeDay, "Día 1 de 3");
const middleDay = selectGridDay([congress], today);
assert.equal(middleDay.timed.length, 0);
assert.deepEqual(middleDay.allDay.map((e) => e.id), [20]);

// Pasado: el último día cuenta su hora de fin desde el primer día (9:00 + 2 días 9 h = 18:00 del 6).
assert.equal(isEventPast(congress, today, 23), false);
assert.equal(isEventPast(congress, "2026-12-06", 17.5), false);
assert.equal(isEventPast(congress, "2026-12-06", 18), true);
assert.equal(isEventPast(congress, "2026-12-07", 0), true);
assert.equal(isEventPast(allDayRange, today, 23), false); // todo el día: no ha pasado mientras dure
assert.equal(isEventPast(allDayRange, "2026-12-06", 0), true);

// "Esta semana" cuenta una vez el evento aunque ocupe varios días.
assert.equal(selectEventStats([congress], today, "monday").week, 1);

// ── Bloque continuo de varios días con hora ───────────────────────────────
// Inicio el PRIMER día, fin el ÚLTIMO: primer día de la hora a medianoche, medio "todo el día",
// último de medianoche a la hora de fin; sin hora de fin, el último día es "todo el día".
const block = { id: 30, dueDate: "2026-12-04", endDate: "2026-12-06", status: "pendiente", startAt: "2026-12-04 09:00:00", endAt: "2026-12-06 18:00:00" };
assert.deepEqual(getTaskTimeRange(block, "2026-12-04"), { start: 9, end: 24, edge: "start" });
assert.equal(getTaskTimeRange(block, today), null);
assert.deepEqual(getTaskTimeRange(block, "2026-12-06"), { start: 0, end: 18, edge: "end" });
assert.equal(getTaskTimeRange(block, "2026-12-07"), null);
assert.deepEqual(getTaskTimeRange(block), { start: 9, end: 24, edge: "start" }); // sin día: el primero
assert.equal(getTaskTimeLabel(block, "2026-12-04"), "desde 9:00 a. m.");
assert.equal(getTaskTimeLabel(block, today), "Todo el día");
assert.equal(getTaskTimeLabel(block, "2026-12-06"), "hasta 6:00 p. m.");
assert.equal(getTaskTimeLabel({ ...block, endDate: null }, "2026-12-04"), null); // de un día: sin etiqueta
assert.equal(formatTaskTimeSpan(block), "Vie 4 dic 9:00 a. m. – Dom 6 dic 6:00 p. m.");

const openEnd = { ...block, id: 31, endAt: null, duration: null };
assert.deepEqual(getTaskTimeRange(openEnd, "2026-12-04"), { start: 9, end: 24, edge: "start" });
assert.equal(getTaskTimeRange(openEnd, "2026-12-06"), null);
assert.equal(getTaskTimeLabel(openEnd, "2026-12-06"), "Todo el día");
assert.equal(formatTaskTimeSpan(openEnd), "Vie 4 dic 9:00 a. m. – Dom 6 dic");

// Ordenar y dibujar por día: el último día va en la línea de tiempo de 0 a 18.
assert.deepEqual(selectTimedTasks([block], "2026-12-06").map((e) => [e.range.start, e.range.end]), [[0, 18]]);
assert.deepEqual(selectUntimedTasks([block], today).map((t) => t.id), [30]);
assert.deepEqual(selectDayTasks([block, { id: 32, dueDate: "2026-12-06", status: "pendiente", startAt: "2026-12-06 07:00:00" }], "2026-12-06").map((t) => t.id), [30, 32]);
assert.deepEqual(selectAgendaItems({ tasks: [block], events: [] }, "2026-12-04").map((i) => [i.range.start, i.range.end]), [[9, 24]]);

// "Cuándo" de una tarea en curso: Día N de M y, el primer o el último día, la hora.
assert.equal(formatTaskWhen(block, "2026-12-04").text, "Día 1 de 3 · desde 9:00 a. m.");
assert.equal(formatTaskWhen(block, today).text, "Día 2 de 3");
assert.equal(formatTaskWhen(block, "2026-12-06").text, "Día 3 de 3 · hasta 6:00 p. m.");

// Eventos: el fin es inicio + duración contado desde el primer día (congreso: 9:00 → 18:00 del 6).
assert.deepEqual(getEventTimeRange(congress, "2026-12-04"), { start: 9, end: 24, edge: "start" });
assert.equal(getEventTimeRange(congress, today), null);
assert.deepEqual(getEventTimeRange(congress, "2026-12-06"), { start: 0, end: 18, edge: "end" });
assert.equal(getEventTimeLabel(congress, "2026-12-06"), "hasta 6:00 p. m.");
const lastDay = selectGridDay([congress], "2026-12-06");
assert.deepEqual([lastDay.timed[0].start, lastDay.timed[0].end, lastDay.timed[0].timeLabel, lastDay.timed[0].rangeDay], [0, 18, "hasta 6:00 p. m.", "Día 3 de 3"]);
assert.equal(selectGridDay([congress], "2026-12-04").timed[0].end, 24);
assert.equal(formatEventTime(congress), "Vie 4 dic 9:00 a. m. – Dom 6 dic 6:00 p. m.");
assert.equal(formatEventTime(congress, "2026-12-04"), "desde 9:00 a. m.");
assert.equal(formatEventTime(congress, today), "Todo el día");
assert.equal(formatEventClockRange(congress, "2026-12-06"), "hasta 6:00 p. m.");
// Sin duración: el último día es todo el día y el evento no "pasa" hasta que termina ese día.
const openEvent = { ...congress, id: 22, duration: null };
assert.equal(getEventTimeRange(openEvent, "2026-12-06"), null);
assert.equal(isEventPast(openEvent, "2026-12-06", 23.9), false);
// Un evento de un día no cambia: 1 h por defecto y "pasó" al terminar.
const oneDay = { id: 23, eventDate: today, status: "programado", eventTime: "10:00:00", duration: null };
assert.deepEqual(getEventTimeRange(oneDay, today), { start: 10, end: 11 });
assert.equal(getEventTimeRange(oneDay, "2026-12-06"), null);
assert.equal(isEventPast(oneDay, today, 11), true);
