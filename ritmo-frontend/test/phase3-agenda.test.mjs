// Fase 3 · Parte A: vista apilada (AgendaList). Grupos Vencidas → Sin hora → Mañana → Tarde →
// Noche, columna de hora, "Día N de M" con "desde" / "hasta" y modo diario "N de M días hechos".
import assert from "node:assert/strict";
import { getAgendaSlot, groupAgenda, selectTaskAgenda, toTaskAgendaRow } from "../src/hooks/data/agendaSelectors.js";

const today = "2026-12-04"; // viernes
const personal = { id: 1, name: "Personal", color: "#B9DECD" };

// ── Franjas ───────────────────────────────────────────────────────────────
assert.equal(getAgendaSlot(null), "untimed");
assert.equal(getAgendaSlot(9), "morning");
assert.equal(getAgendaSlot(11.99), "morning");
assert.equal(getAgendaSlot(12), "afternoon");
assert.equal(getAgendaSlot(17.5), "afternoon");
assert.equal(getAgendaSlot(18), "night");

// Orden de grupos fijo, sin grupos vacíos, por hora dentro de cada franja; "Revisa" en Eventos.
const groups = groupAgenda([
  { key: "a", slotHours: 23 },
  { key: "b", slotHours: 9 },
  { key: "c", slotHours: null },
  { key: "d", slotHours: 7 },
  { key: "e", late: true, slotHours: null },
], { lateLabel: "Revisa" });
assert.deepEqual(groups.map((group) => group.id), ["late", "untimed", "morning", "night"]);
assert.equal(groups[0].label, "Revisa");
assert.deepEqual(groups[2].entries.map((row) => row.key), ["d", "b"]);

// ── Tareas ────────────────────────────────────────────────────────────────
const late = { id: 10, title: "Prueba TiDB", dueDate: "2026-12-02", status: "pendiente", priority: "media" };
const untimed = { id: 11, title: "Comprar regalo", dueDate: today, status: "pendiente", priority: "baja", category: personal };
const morning = { id: 12, title: "Revisar correos", dueDate: today, startAt: `${today} 09:00:00`, duration: 30, status: "completada" };
const afternoon = { id: 13, title: "Entregar trabajo", dueDate: today, startAt: `${today} 14:00:00`, endAt: `${today} 16:00:00`, status: "pendiente", priority: "alta" };
const trip = { id: 14, title: "Portafolio web", dueDate: "2026-12-03", endDate: "2026-12-05", startAt: "2026-12-03 09:00:00", endAt: "2026-12-05 18:00:00", status: "pendiente" };
const night = { id: 15, title: "Leer", dueDate: today, startAt: `${today} 23:00:00`, status: "pendiente" };
const tomorrow = { id: 16, title: "Otro día", dueDate: "2026-12-05", status: "pendiente" };

const agenda = selectTaskAgenda([night, trip, afternoon, morning, untimed, late, tomorrow], today, today);
assert.deepEqual(agenda.map((group) => [group.label, group.entries.map((row) => row.id)]), [
  ["Vencidas", [10]],
  ["Sin hora", [14, 11]], // el día del medio de un bloque de varios días va "todo el día"
  ["Mañana", [12]],
  ["Tarde", [13]],
  ["Noche", [15]],
]);

// Vencida: fecha en la columna de hora, "Venció hace 2 días" y sin categoría.
const lateRow = toTaskAgendaRow(late, today, today);
assert.deepEqual(lateRow.time, { top: "Mié 2", bottom: "dic" });
assert.equal(lateRow.note, "Venció hace 2 días");
assert.equal(lateRow.category, "Sin categoría");
assert.equal(lateRow.priority, "Media");
assert.equal(lateRow.late, true);
assert.equal(toTaskAgendaRow({ ...late, dueDate: "2026-12-03" }, today, today).note, "Venció ayer");

// Sin hora, hoy: "Hoy" arriba y nada abajo; categoría guardada y su color.
const untimedRow = toTaskAgendaRow(untimed, today, today);
assert.deepEqual(untimedRow.time, { top: "Hoy", bottom: null });
assert.equal(untimedRow.color, "#B9DECD");
assert.equal(untimedRow.category, "Personal");

// Con hora: inicio arriba y hora de fin abajo (la guardada o inicio + duración); sin fin ni
// duración, solo el inicio. Completada sin tachar = done.
assert.deepEqual(toTaskAgendaRow(afternoon, today, today).time, { top: "2:00 p. m.", bottom: "4:00 p. m." });
const morningRow = toTaskAgendaRow(morning, today, today);
assert.deepEqual(morningRow.time, { top: "9:00 a. m.", bottom: "9:30 a. m." });
assert.equal(morningRow.done, true);
assert.deepEqual(toTaskAgendaRow({ ...morning, duration: 180 }, today, today).time.bottom, "12:00 p. m.");
assert.deepEqual(toTaskAgendaRow({ ...morning, duration: null }, today, today).time, { top: "9:00 a. m.", bottom: null });

// Varios días: día del medio "Todo el día · 3 – 5 dic", "Día 2 de 3"; primer día "desde",
// último "hasta" (y se ubica por la hora de fin).
const middle = toTaskAgendaRow(trip, today, today);
assert.deepEqual(middle.time, { top: "Todo el día", bottom: "3 – 5 dic" });
assert.equal(middle.rangeLabel, "Día 2 de 3");
assert.equal(middle.timeLabel, null);
// Modo "una vez": sin conteo de días en la meta, solo el RangeTag.
assert.equal(middle.note, null);
const first = toTaskAgendaRow(trip, "2026-12-03", "2026-12-03");
assert.equal(first.rangeLabel, "Día 1 de 3");
assert.equal(first.timeLabel, "desde 9:00 a. m.");
assert.equal(first.slotHours, 9);
const last = toTaskAgendaRow(trip, "2026-12-05", "2026-12-05");
assert.equal(last.timeLabel, "hasta 6:00 p. m.");
assert.equal(last.slotHours, 18);
assert.deepEqual(last.time, { top: "6:00 p. m.", bottom: null });

// Modo diario: "N de M días hechos" y el check marca el día que se ve.
const daily = { ...trip, id: 17, completionMode: "daily", completedDays: ["2026-12-03", "2026-11-30"] };
const dailyRow = toTaskAgendaRow(daily, today, today);
assert.equal(dailyRow.note, "1 de 3 días hechos");
assert.equal(dailyRow.daily, true);
assert.equal(dailyRow.done, false);
assert.equal(toTaskAgendaRow(daily, "2026-12-03", today).done, true);

// Otro día que no es hoy: sin bloque de vencidas.
assert.deepEqual(selectTaskAgenda([late, tomorrow], "2026-12-05", today).map((group) => group.id), ["untimed"]);
// El rango que cruza la fecha de otro mes: "30 dic – 2 ene".
const newYear = { id: 18, title: "Viaje", dueDate: "2026-12-30", endDate: "2027-01-02", status: "pendiente" };
assert.deepEqual(toTaskAgendaRow(newYear, "2026-12-31", "2026-12-31").time, { top: "Todo el día", bottom: "30 dic – 2 ene" });

// ── Calendario (RangeCalendar / DateCalendar) ─────────────────────────────
const { getRangePosition, pickRangeDay, selectMonthCells } = await import("../src/hooks/data/calendarSelectors.js");

// Diciembre 2026 empieza el martes: 1 hueco si la semana empieza el lunes, 2 si el domingo.
const december = selectMonthCells(2026, 11, "monday");
assert.equal(december.filter((cell) => cell.key === null).length, 1);
assert.equal(december.length, 1 + 31);
assert.deepEqual(december[1], { key: "2026-12-01", day: 1 });
assert.equal(selectMonthCells(2026, 11, "sunday").filter((cell) => cell.key === null).length, 2);
assert.equal(selectMonthCells(2027, 1, "monday").filter((cell) => cell.key).length, 28); // febrero 2027

// Sin campo activo: primer toque = un día; segundo posterior = fin; tercero empieza de nuevo.
let picked = pickRangeDay(null, "2026-12-04");
assert.deepEqual(picked, { start: "2026-12-04", end: "2026-12-04" });
picked = pickRangeDay(picked, "2026-12-06");
assert.deepEqual(picked, { start: "2026-12-04", end: "2026-12-06" });
assert.deepEqual(pickRangeDay(picked, "2026-12-10"), { start: "2026-12-10", end: "2026-12-10" });
assert.deepEqual(pickRangeDay({ start: "2026-12-04", end: "2026-12-04" }, "2026-12-02"), { start: "2026-12-02", end: "2026-12-02" });

// Con "Desde" / "Hasta": fija ese extremo y nunca queda al revés.
assert.deepEqual(pickRangeDay(picked, "2026-12-05", "start"), { start: "2026-12-05", end: "2026-12-06" });
assert.deepEqual(pickRangeDay(picked, "2026-12-08", "start"), { start: "2026-12-08", end: "2026-12-08" });
assert.deepEqual(pickRangeDay(picked, "2026-12-09", "end"), { start: "2026-12-04", end: "2026-12-09" });
assert.deepEqual(pickRangeDay(picked, "2026-12-01", "end"), { start: "2026-12-01", end: "2026-12-04" });
assert.deepEqual(pickRangeDay(null, "2026-12-01", "end"), { start: "2026-12-01", end: "2026-12-01" });

// Cómo se dibuja cada día: inicio y fin en negro, intermedios como franja.
const span = { start: "2026-12-04", end: "2026-12-06" };
assert.equal(getRangePosition(span, "2026-12-04"), "start");
assert.equal(getRangePosition(span, "2026-12-05"), "middle");
assert.equal(getRangePosition(span, "2026-12-06"), "end");
assert.equal(getRangePosition(span, "2026-12-07"), null);
assert.equal(getRangePosition({ start: "2026-12-04", end: null }, "2026-12-04"), "single");
assert.equal(getRangePosition(null, "2026-12-04"), null);
