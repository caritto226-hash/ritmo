// Fase 3 · Parte C: Nueva tarea / Nuevo evento (¿Cuándo?, horas, resumen, modo de cumplimiento)
// y Nuevo movimiento (Hoy / Ayer / Otra fecha).
import assert from "node:assert/strict";
import {
  buildEventPayload,
  buildTaskPayload,
  describeSchedule,
  eventFormFrom,
  minutesBetween,
  movementDateChoice,
  taskFormFrom,
  validateSchedule,
} from "../src/hooks/data/formSchedule.js";

const base = { start: "2026-12-04", end: "", multi: false, noTime: false, startTime: "09:00", endTime: "11:00" };

// Resumen: bloque continuo, no "cada día".
assert.equal(describeSchedule({ ...base, multi: true, end: "2026-12-06" }), "Del vie 4, 9:00 a. m., al dom 6, 11:00 a. m.");
assert.equal(describeSchedule({ ...base, start: "2026-12-24", end: "2026-12-27", multi: true, noTime: true }), "Dura 4 días, todo el día.");
assert.equal(describeSchedule(base), "Dura 2 h, de 9:00 a. m. a 11:00 a. m.");
assert.equal(describeSchedule({ ...base, endTime: "09:45" }), "Dura 45 min, de 9:00 a. m. a 9:45 a. m.");
assert.equal(describeSchedule({ ...base, noTime: true }), null);

// Validación.
assert.equal(validateSchedule(base), "");
assert.equal(validateSchedule({ ...base, start: "" }), "Elige el día");
assert.equal(validateSchedule({ ...base, multi: true }), "Elige el día final (Hasta)");
assert.equal(validateSchedule({ ...base, endTime: "08:00" }), "La hora de fin debe ser posterior a la de inicio");
// Con varios días, el fin puede ser más temprano que el inicio (es otro día).
assert.equal(validateSchedule({ ...base, multi: true, end: "2026-12-06", endTime: "08:00" }), "");
assert.equal(validateSchedule({ ...base, startTime: "", endTime: "" }), "Elige la hora de inicio o activa la opción sin hora");
assert.equal(validateSchedule({ ...base, noTime: true, startTime: "" }), "");
assert.equal(minutesBetween("2026-12-04", "09:00", "2026-12-06", "11:00"), 2 * 1440 + 120);

// Tarea: crear con rango y modo diario; la hora de fin cae en el día final.
const taskForm = { ...taskFormFrom(null, "2026-12-04"), title: "Portafolio web", priority: "alta", noTime: false, startTime: "09:00", endTime: "11:00", multi: true, end: "2026-12-06", completionMode: "daily" };
assert.deepEqual(buildTaskPayload(taskForm), {
  title: "Portafolio web", description: "", priority: "alta", categoryId: null, recurrenceFrequency: null,
  start_at: "2026-12-04T09:00", end_at: "2026-12-06T11:00", duration: null, end_date: "2026-12-06", completionMode: "daily",
  date: "2026-12-04",
});
// Un día: duración calculada; al editar la fecha va en due_date.
const oneDay = buildTaskPayload({ ...taskForm, multi: false, end: "" }, { editing: true });
assert.equal(oneDay.duration, 120);
assert.equal(oneDay.end_date, null);
assert.equal(oneDay.completionMode, "once");
assert.equal(oneDay.due_date, "2026-12-04");
assert.equal("date" in oneDay, false);
// Sin hora: sin start_at, end_at ni duración.
const noTime = buildTaskPayload({ ...taskForm, noTime: true });
assert.equal(noTime.start_at, null);
assert.equal(noTime.end_at, null);

// Editar: el formulario lee rango, horas y modo de la API.
const loaded = taskFormFrom({ title: "X", priority: "Alta", status: "pendiente", dueDate: "2026-12-04", endDate: "2026-12-06", startAt: "2026-12-04 09:00:00", endAt: "2026-12-06 11:00:00", completionMode: "daily" });
assert.equal(loaded.multi, true);
assert.equal(loaded.end, "2026-12-06");
assert.equal(loaded.startTime, "09:00");
assert.equal(loaded.endTime, "11:00");
assert.equal(loaded.priority, "alta");
assert.equal(loaded.completionMode, "daily");

// Evento de varios días con hora: duración del inicio al fin (más de 1440 con rango).
const eventForm = { ...eventFormFrom(null, "2026-12-24"), title: "Viaje a Pacho", multi: true, end: "2026-12-27", startTime: "08:00", endTime: "18:00" };
const eventBody = buildEventPayload(eventForm);
assert.equal(eventBody.event_time, "08:00");
assert.equal(eventBody.end_date, "2026-12-27");
assert.equal(eventBody.duration, 3 * 1440 + 600);
// Todo el día: sin hora ni duración.
const allDay = buildEventPayload({ ...eventForm, noTime: true });
assert.equal(allDay.event_time, null);
assert.equal(allDay.duration, null);
// Editar: la hora de fin sale de inicio + duración.
const loadedEvent = eventFormFrom({ title: "Cine", eventDate: "2026-12-04", eventTime: "19:00:00", duration: 150 });
assert.equal(loadedEvent.endTime, "21:30");
assert.equal(loadedEvent.multi, false);

// Nuevo movimiento: chips de fecha.
assert.equal(movementDateChoice("", "2026-12-04"), "today");
assert.equal(movementDateChoice("2026-12-04", "2026-12-04"), "today");
assert.equal(movementDateChoice("2026-12-03", "2026-12-04"), "yesterday");
assert.equal(movementDateChoice("2026-12-12", "2026-12-04"), "other");

console.log("phase3-forms ok");
