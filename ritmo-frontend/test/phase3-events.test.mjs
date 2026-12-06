// Fase 3 · Parte B: vista apilada de Eventos (Revisa → día elegido → Esta semana → Más adelante),
// "No asistí" (= cancelado) y la línea "fechas · hora · N días · lugar".
import assert from "node:assert/strict";
import {
  formatEventStackLine,
  isEventPastUnmarked,
  selectEventAgenda,
} from "../src/hooks/data/eventSelectors.js";
import { isDailyTask } from "../src/hooks/data/taskSelectors.js";

const today = "2026-12-04"; // viernes; semana lunes 30 nov – domingo 6 dic
const now = 10; // 10:00 a. m.

const meeting = { id: 1, title: "Reunión", eventDate: "2026-12-03", eventTime: "09:00:00", duration: 60, status: "programado" };
const missed = { ...meeting, id: 2, status: "cancelado" };
const doneYesterday = { ...meeting, id: 3, status: "completado" };
const todayLater = { id: 4, title: "Cine", eventDate: today, eventTime: "19:00:00", duration: 120, status: "programado", location: "Centro" };
const sunday = { id: 5, title: "Almuerzo familiar", eventDate: "2026-12-06", eventTime: "12:30:00", duration: 120, status: "programado", location: "Pacho" };
const trip = { id: 6, title: "Viaje a Pacho", eventDate: "2026-12-24", endDate: "2026-12-27", status: "programado" };
const birthday = { id: 7, title: "Cumpleaños", eventDate: "2026-12-26", status: "programado" };
const todayEarly = { id: 8, title: "Desayuno", eventDate: today, eventTime: "07:00:00", duration: 60, status: "programado" };

// Un evento cancelado ("No asistí") no cuenta como pasado sin marcar; uno realizado tampoco.
assert.equal(isEventPastUnmarked(meeting, today, now), true);
assert.equal(isEventPastUnmarked(missed, today, now), false);
assert.equal(isEventPastUnmarked(doneYesterday, today, now), false);

const agenda = selectEventAgenda([birthday, trip, sunday, todayLater, doneYesterday, missed, meeting, todayEarly], today, today, now, "monday");
// Revisa: todos los pasados sin marcar (el de hoy a las 7 ya terminó a las 8).
assert.deepEqual(agenda.review.map((event) => event.id), [1, 8]);
// Día elegido sin los de Revisa; la semana va hasta el domingo; lo demás, más adelante.
assert.deepEqual(agenda.day.map((event) => event.id), [4]);
assert.deepEqual(agenda.week.map((event) => event.id), [5]);
assert.deepEqual(agenda.later.map((event) => event.id), [6, 7]);

// Con la semana empezando el domingo, el domingo 6 ya es otra semana.
const sundayStart = selectEventAgenda([sunday], today, today, now, "sunday");
assert.deepEqual(sundayStart.week, []);
assert.deepEqual(sundayStart.later.map((event) => event.id), [5]);

// Eligiendo otro día, "día" es ese día y la semana se cuenta desde él.
const fromSaturday = selectEventAgenda([sunday, todayLater], "2026-12-05", today, now, "monday");
assert.deepEqual(fromSaturday.day, []);
assert.deepEqual(fromSaturday.week.map((event) => event.id), [5]);

// Líneas de la vista apilada.
assert.equal(formatEventStackLine(sunday), "12:30 – 2:30 p. m. · Pacho");
assert.equal(formatEventStackLine(trip), "24 – 27 dic · Todo el día · 4 días");
assert.equal(formatEventStackLine(birthday), "Todo el día");
assert.equal(
  formatEventStackLine({ ...trip, eventTime: "09:00:00", endDate: "2027-01-02" }),
  "24 dic – 2 ene · 9:00 a. m. · 10 días",
);

// Modo diario solo con varios días.
assert.equal(isDailyTask({ completionMode: "daily", dueDate: "2026-12-03", endDate: "2026-12-05" }), true);
assert.equal(isDailyTask({ completionMode: "daily", dueDate: "2026-12-03" }), false);
assert.equal(isDailyTask({ completionMode: "once", dueDate: "2026-12-03", endDate: "2026-12-05" }), false);

console.log("phase3-events ok");
