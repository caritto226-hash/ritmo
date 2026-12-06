// Fase 3 · Parte B: frase de "Tu ritmo" con vencidas, línea de vencida del widget Tareas,
// chip "Programados" y grupos programados de Finanzas, y "Esta semana · X de Y" de Hábitos.
import assert from "node:assert/strict";
import { selectRitmoSummaryLine } from "../src/hooks/data/homeSummarySelectors.js";
import { filterMovements, groupByDay, selectScheduledThisMonth, TYPE_CHIPS } from "../src/hooks/data/financeSelectors.js";
import { selectHabitWeekRate } from "../src/hooks/data/habitSelectors.js";
import { taskLine } from "../src/pages/home/summaryText.js";

const today = "2026-12-04";
const nothing = { tasks: { done: 0, total: 0 }, events: { done: 0, total: 0 } };
const noPayments = { lateCount: 0, out: [] };

// Con vencidas nunca "Vas muy bien" a secas.
assert.equal(selectRitmoSummaryLine(nothing, 1, noPayments), "Hoy no te falta nada. Revisa la tarea vencida cuando puedas.");
assert.equal(selectRitmoSummaryLine(nothing, 3, noPayments), "Hoy no te falta nada. Revisa las 3 tareas vencidas cuando puedas.");
assert.equal(
  selectRitmoSummaryLine({ tasks: { done: 0, total: 1 }, events: { done: 0, total: 0 } }, 1, noPayments),
  "Te faltan 1 tarea de hoy · tienes 1 vencida, 0 eventos y 0 pagos. Revisa la tarea vencida cuando puedas.",
);
assert.match(selectRitmoSummaryLine(nothing, 0, noPayments), /Vas muy bien/);

// Widget Tareas: "Vencida · título, hace N días".
const late = { id: 1, title: "Prueba TiDB", dueDate: "2026-12-02", status: "pendiente" };
assert.deepEqual(taskLine(today)(late), { lead: "Vencida", text: "Prueba TiDB, hace 2 días", late: true });
assert.equal(taskLine(today)({ ...late, dueDate: "2026-12-03" }).text, "Prueba TiDB, ayer");

// Finanzas: chip Programados, grupos programados y "Al cierre".
assert.ok(TYPE_CHIPS.some((chip) => chip.value === "scheduled" && chip.label === "Programados"));
const rent = { id: 1, concept: "Arriendo", amount: -1200000, expenseDate: "2026-12-02" };
const market = { id: 2, concept: "Mercado", amount: -45000, expenseDate: "2026-12-12" };
const expenses = [rent, market];
assert.deepEqual(filterMovements(expenses, { monthKey: "2026-12", type: "scheduled", todayKey: today }).map((e) => e.id), [2]);
assert.equal(filterMovements(expenses, { monthKey: "2026-12", type: "all", todayKey: today }).length, 2);
const groups = groupByDay(expenses, today);
assert.deepEqual(groups.map((group) => [group.day, group.scheduled]), [["2026-12-12", true], ["2026-12-02", false]]);
const scheduled = selectScheduledThisMonth(expenses, today);
assert.equal(scheduled.total, -45000);
assert.equal(-1200000 + scheduled.total, -1245000);
assert.equal(selectScheduledThisMonth([rent], today).items.length, 0);

// Hábitos: "Esta semana · X de Y" cuenta cumplimientos hasta hoy (lun 30 nov – vie 4 dic).
const water = { id: 1, days: [1, 2, 3, 4, 5, 6, 7], goalType: "check", startDate: "2026-11-01", status: "pendiente", appliesToday: true, todayAmount: 0, todayTarget: 1 };
const rate = selectHabitWeekRate([water], [{ habitId: 1, date: "2026-12-02", amount: 1, target: 1 }], today, "monday");
assert.equal(rate.done, 1);
assert.equal(rate.total, 5);

console.log("phase3-mobile ok");
