// Calendario (/calendar, ENTREGA_FASE3 3.9 y 4.7): celdas según weekStart, puntos por día, franja
// de varios días, filtros, lista del día y etiquetas de la rejilla web con "+N más".
import assert from "node:assert/strict";
import {
  prepareCalendarData,
  selectCalendarDay,
  selectHabitItems,
  selectMonthCells,
  selectMonthLabels,
  selectMonthMarks,
  selectPaymentItems,
} from "../src/hooks/data/calendarSelectors.js";

const today = "2026-12-04"; // viernes

// ── weekStart ─────────────────────────────────────────────────────────────
// Diciembre 2026 empieza un martes: 1 hueco con lunes, 2 con domingo.
const mondayCells = selectMonthCells(2026, 11, "monday");
const sundayCells = selectMonthCells(2026, 11, "sunday");
assert.equal(mondayCells.filter((cell) => !cell.key).length, 1);
assert.equal(sundayCells.filter((cell) => !cell.key).length, 2);
assert.equal(mondayCells.filter((cell) => cell.key).length, 31);
assert.equal(mondayCells[1].key, "2026-12-01");
// Noviembre 2026 empieza en domingo: 6 huecos con lunes, ninguno con domingo.
assert.equal(selectMonthCells(2026, 10, "monday").filter((cell) => !cell.key).length, 6);
assert.equal(selectMonthCells(2026, 10, "sunday").filter((cell) => !cell.key).length, 0);

// ── Datos de ejemplo ──────────────────────────────────────────────────────
const vivienda = { name: "Vivienda y servicios", color: "#CFE3F7" };
const tasks = [
  { id: 1, title: "Prueba TiDB", dueDate: "2026-12-02", status: "pendiente" },
  { id: 2, title: "Portafolio", dueDate: "2026-12-14", endDate: "2026-12-16", status: "pendiente" },
  { id: 3, title: "Hecha", dueDate: "2026-12-03", status: "completada" },
];
const events = [
  { id: 10, title: "Reunión", eventDate: "2026-12-03", eventTime: "10:00:00", duration: 60, status: "programado" },
  { id: 11, title: "Viaje a Pacho", eventDate: "2026-12-24", endDate: "2026-12-27", status: "programado", location: "Pacho" },
  { id: 12, title: "Cancelado", eventDate: "2026-12-05", status: "cancelado" },
];
const reminders = [
  { occurrenceId: 7, recurrenceId: 70, concept: "Arriendo", amount: "-1200000", scheduledDate: "2026-12-02", isOverdue: true, category: vivienda },
];
const recurrences = [
  { recurrenceId: 70, concept: "Arriendo", amount: "-1200000", nextScheduledDate: "2026-12-02", isActive: true },
  { recurrenceId: 71, concept: "Mercado", amount: "-300000", nextScheduledDate: "2026-12-12T00:00:00.000Z", isActive: true },
  { recurrenceId: 72, concept: "Detenido", amount: "-1", nextScheduledDate: "2026-12-20", isActive: false },
];
const habits = [{ id: 5, name: "Agua", category: { name: "Salud", color: "#B9DECD" } }];
const habitLog = [
  { habitId: 5, date: "2026-12-02", amount: 8, target: 8, completed: true },
  { habitId: 5, date: "2026-12-03", amount: 3, target: 8, completed: false },
  { habitId: 5, date: "2026-12-04", amount: 0, target: 8, completed: false },
  { habitId: 99, date: "2026-12-02", amount: 1, target: 1, completed: true }, // hábito borrado
];

// ── Pagos y hábitos ───────────────────────────────────────────────────────
const payments = selectPaymentItems(reminders, recurrences);
// El recurrente 70 ya tiene su recordatorio ese día (no se repite); el detenido no cuenta.
assert.deepEqual(payments.map((item) => [item.dateKey, item.title, item.overdue]), [
  ["2026-12-02", "Arriendo", true],
  ["2026-12-12", "Mercado", false],
]);
const habitItems = selectHabitItems(habitLog, habits);
assert.deepEqual(habitItems.map((item) => [item.dateKey, item.done]), [["2026-12-02", true], ["2026-12-03", false]]);

const data = prepareCalendarData({ tasks, events, reminders, recurrences, habits, habitLog });

// ── Puntos por día ────────────────────────────────────────────────────────
const marks = selectMonthMarks(data, 2026, 11);
assert.equal(marks.size, 31);
assert.deepEqual(marks.get("2026-12-02").dots, ["task", "payment", "habit"]);
// Día 3: tarea completada y evento; el hábito con avance parcial no pone punto.
assert.deepEqual(marks.get("2026-12-03").dots, ["task", "event"]);
// Un evento cancelado no marca el día.
assert.deepEqual(marks.get("2026-12-05").dots, []);
assert.deepEqual(marks.get("2026-12-12").dots, ["payment"]);
assert.deepEqual(marks.get("2026-12-25").dots, ["event"]);

// ── Franja de varios días ─────────────────────────────────────────────────
assert.deepEqual(
  ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-27", "2026-12-28"].map((key) => marks.get(key).band),
  [null, "start", "middle", "end", null],
);
assert.equal(marks.get("2026-12-14").band, "start");
assert.equal(marks.get("2026-12-02").band, null);

// ── Filtros ───────────────────────────────────────────────────────────────
const onlyPayments = selectMonthMarks(data, 2026, 11, "payment");
assert.deepEqual(onlyPayments.get("2026-12-02").dots, ["payment"]);
assert.equal(onlyPayments.get("2026-12-25").band, null);
const onlyTasks = selectMonthMarks(data, 2026, 11, "task");
assert.equal(onlyTasks.get("2026-12-25").band, null);
assert.equal(onlyTasks.get("2026-12-15").band, "middle");
assert.deepEqual(selectMonthMarks(data, 2026, 11, "habit").get("2026-12-02").dots, ["habit"]);

// ── Lista del día ─────────────────────────────────────────────────────────
const day2 = selectCalendarDay(data, "2026-12-02", today);
assert.equal(day2.count, 3);
// La tarea vencida va en "Vencidas"; pago y hábito, sin hora y sin check.
assert.deepEqual(day2.groups.map((group) => [group.label, group.entries.map((row) => row.kind)]), [
  ["Vencidas", ["task"]],
  ["Sin hora", ["payment", "habit"]],
]);
const [payment, habit] = day2.groups[1].entries;
assert.equal(payment.priority, "−$1.200.000");
assert.equal(payment.note, "Vencido");
assert.equal(payment.readOnly, true);
assert.equal(habit.note, "cumplido (8 de 8)");
assert.equal(habit.done, true);

const day3 = selectCalendarDay(data, "2026-12-03", today);
assert.deepEqual(day3.groups.map((group) => group.id), ["untimed", "morning"]);
const reunion = day3.groups[1].entries[0];
assert.deepEqual(reunion.time, { top: "10:00 a. m.", bottom: "11:00 a. m." });
assert.equal(day3.groups[0].entries.find((row) => row.kind === "habit").note, "3 de 8");

// Evento de varios días: "Todo el día" con el tramo y "Día 2 de 4".
const trip = selectCalendarDay(data, "2026-12-25", today).groups[0].entries[0];
assert.deepEqual(trip.time, { top: "Todo el día", bottom: "24 – 27 dic" });
assert.equal(trip.rangeLabel, "Día 2 de 4");
assert.equal(trip.note, "Pacho");

assert.equal(selectCalendarDay(data, "2026-12-02", today, "event").count, 0);
assert.equal(selectCalendarDay(data, "2026-12-02", today, "payment").count, 1);
assert.equal(selectCalendarDay(data, "2026-12-09", today).count, 0);

// ── Etiquetas de la rejilla web ───────────────────────────────────────────
const labels = selectMonthLabels(data, 2026, 11, { weekStart: "monday" });
assert.deepEqual(labels.get("2026-12-02").labels.map((label) => label.title), ["Arriendo −$1.200.000", "Agua ✓", "Prueba TiDB"]);
assert.equal(labels.get("2026-12-02").more, 0);
// Varios días: texto el primer día y barra los siguientes de la misma semana.
assert.deepEqual(
  ["2026-12-24", "2026-12-25", "2026-12-27"].map((key) => labels.get(key).labels[0].bar),
  [false, true, true],
);
// Con la semana desde el domingo, el 27 empieza fila: vuelve el texto.
const sundayLabels = selectMonthLabels(data, 2026, 11, { weekStart: "sunday" });
assert.equal(sundayLabels.get("2026-12-27").labels[0].bar, false);

// Máximo 3 por día y "+N más".
const busy = prepareCalendarData({
  tasks: Array.from({ length: 6 }, (_, index) => ({ id: 100 + index, title: `Tarea ${index + 1}`, dueDate: "2026-12-09", status: "pendiente" })),
});
const busyDay = selectMonthLabels(busy, 2026, 11).get("2026-12-09");
assert.equal(busyDay.labels.length, 3);
assert.equal(busyDay.more, 3);
assert.equal(selectMonthLabels(busy, 2026, 11, { max: 5 }).get("2026-12-09").more, 1);
assert.equal(selectMonthLabels(data, 2026, 11, { filter: "habit" }).get("2026-12-02").labels.length, 1);

console.log("calendar: ok");
