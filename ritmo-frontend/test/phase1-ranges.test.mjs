// Fase 1 · Parte 4: rangos de fechas, vencidas solo después de endDate, "Día N de M", checks
// diarios y "Esta semana" según completedAt.
import assert from "node:assert/strict";
import { formatRangeDay, getRange, getRangeDay, listRangeKeys } from "../src/hooks/data/rangeSelectors.js";
import {
  formatTaskRangeDay,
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
  formatEventRangeDay,
  isEventPast,
  selectEventDates,
  selectEventStats,
  selectGridDay,
} from "../src/hooks/data/eventSelectors.js";
import { isTaskDoneOn, selectDayEvents, selectDayTasks, selectMarkedDates, selectRitmo } from "../src/hooks/data/todaySelectors.js";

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
