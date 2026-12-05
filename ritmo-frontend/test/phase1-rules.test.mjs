// Fase 1 · Parte 3: una sola regla por cálculo (semana según weekStart, tareas de hoy, eventos
// pasados, gastos de la semana, disponible hasta hoy, pagos según paymentsVisibleFrom y mensaje
// del widget de Finanzas).
import assert from "node:assert/strict";
import { getWeekKeys, getWeekStart, getWeekdayOrder, weekdayIndex } from "../src/utils/dates.js";
import { selectTaskStats, selectWeekCompleted, selectWeekDays } from "../src/hooks/data/taskSelectors.js";
import { selectEventStats, selectDefaultEvent, selectNextEvent, markPastUnmarked, selectWeekKeys } from "../src/hooks/data/eventSelectors.js";
import { selectMonthSummary, selectScheduledThisMonth, selectWeekSpending } from "../src/hooks/data/financeSelectors.js";
import { selectVisibleReminders, selectFinance } from "../src/hooks/data/todaySelectors.js";
import { selectDuePayments, selectFinanceMessage, selectRitmoSummaryLine, summarizeDay } from "../src/hooks/data/homeSummarySelectors.js";
import { selectCardWeek, selectHabitWeekKeys, selectHeatKeys, selectWeekLetters, selectHabitWeekRate } from "../src/hooks/data/habitSelectors.js";

const today = "2026-12-05"; // sábado

// ── Semana ────────────────────────────────────────────────────────────────
assert.equal(getWeekStart(today, "monday"), "2026-11-30");
assert.equal(getWeekStart(today, "sunday"), "2026-11-29");
assert.equal(getWeekStart("2026-11-29", "monday"), "2026-11-23"); // domingo → lunes anterior
assert.equal(getWeekStart("2026-11-29", "sunday"), "2026-11-29");
assert.deepEqual(getWeekKeys(today, "sunday"), ["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"]);
assert.deepEqual(getWeekdayOrder("monday"), [1, 2, 3, 4, 5, 6, 0]);
assert.deepEqual(getWeekdayOrder("sunday"), [0, 1, 2, 3, 4, 5, 6]);
assert.equal(weekdayIndex(2, "monday"), 1); // 1 dic 2026 es martes
assert.equal(weekdayIndex(2, "sunday"), 2);
assert.deepEqual(selectWeekDays(today, "monday"), getWeekKeys(today, "monday"));
assert.deepEqual(selectWeekKeys(today, "sunday"), getWeekKeys(today, "sunday"));
assert.deepEqual(selectWeekLetters("sunday"), ["D", "L", "M", "X", "J", "V", "S"]);
assert.deepEqual(selectWeekLetters("monday"), ["L", "M", "X", "J", "V", "S", "D"]);
assert.deepEqual(selectHabitWeekKeys(today, "sunday")[0], "2026-11-29");
assert.equal(selectHeatKeys(today, "sunday")[0], "2026-11-01");
assert.equal(selectHeatKeys(today, "monday")[0], "2026-11-02");

// Tarjeta de hábito con semana de domingo: el hábito de lunes a viernes no toca el domingo.
const weekdaysHabit = { id: 9, days: [1, 2, 3, 4, 5], goalType: "check", startDate: "2026-10-01", status: "pendiente", appliesToday: false };
const card = selectCardWeek(weekdaysHabit, getWeekKeys(today, "sunday"), today, []);
assert.deepEqual(card.map((d) => d.label), ["D", "L", "M", "X", "J", "V", "S"]);
assert.equal(card[0].value, null); // domingo: no toca
assert.equal(card[1].value, 0); // lunes: tocaba, sin registro
assert.equal(card[6].value, null); // sábado (hoy): no toca

// Tasa semanal: con domingo incluye el domingo 29; con lunes no.
const daily = { id: 1, days: [1, 2, 3, 4, 5, 6, 7], goalType: "check", startDate: "2026-10-01", status: "pendiente", appliesToday: true, todayAmount: 0, todayTarget: 1 };
const log = [{ habitId: 1, date: "2026-11-29", amount: 1, target: 1 }];
assert.equal(selectHabitWeekRate([daily], log, today, "sunday").pct, 14); // 1 de 7
assert.equal(selectHabitWeekRate([daily], log, today, "monday").pct, 0); // 0 de 6

// ── Tareas: "Por hacer · hoy" sin vencidas; semana según weekStart ────────
const tasks = [
  { id: 1, dueDate: today, status: "pendiente" },
  { id: 2, dueDate: today, status: "completada" },
  { id: 3, dueDate: "2026-12-01", status: "pendiente" }, // vencida
  { id: 4, dueDate: "2026-11-29", status: "completada" }, // domingo
];
const stats = selectTaskStats(tasks, today, "monday");
assert.equal(stats.pending, 1);
assert.equal(stats.overdue, 1);
assert.equal(stats.doneToday, 1);
assert.equal(stats.week, 1);
assert.equal(selectTaskStats(tasks, today, "sunday").week, 2);
assert.equal(selectWeekCompleted(tasks, today, "sunday").days[0].label, "Dom");

// ── Eventos: nunca uno pasado; isPastUnmarked ─────────────────────────────
const events = [
  { id: 1, eventDate: "2026-12-04", status: "programado", eventTime: "10:00:00", duration: 60 }, // ayer, sin marcar
  { id: 2, eventDate: today, status: "programado", eventTime: "08:00:00", duration: 60 }, // hoy, ya terminó
  { id: 3, eventDate: today, status: "completado", eventTime: "07:00:00", duration: 60 },
];
assert.equal(selectDefaultEvent(events, today, 12), null);
assert.equal(selectNextEvent(events, today, 12), null);
const marked = markPastUnmarked(events, today, 12);
assert.deepEqual(marked.map((e) => e.isPastUnmarked), [true, true, false]);
// En curso hoy → ese; si no, el siguiente.
const withCurrent = [...events, { id: 4, eventDate: today, status: "programado", eventTime: "11:30:00", duration: 90 }, { id: 5, eventDate: "2026-12-07", status: "programado", eventTime: "09:00:00", duration: 60 }];
assert.equal(selectDefaultEvent(withCurrent, today, 12).id, 4);
assert.equal(selectDefaultEvent(withCurrent, today, 14).id, 5);
// Todo el día de hoy: no ha pasado y se elige.
assert.equal(selectDefaultEvent([{ id: 6, eventDate: today, status: "programado" }], today, 20).id, 6);
assert.equal(selectEventStats([{ id: 7, eventDate: "2026-11-29", status: "programado" }], today, "sunday").week, 1);
assert.equal(selectEventStats([{ id: 7, eventDate: "2026-11-29", status: "programado" }], today, "monday").week, 0);

// ── Gastos de la semana: misma regla, hasta hoy vs. mismos días ───────────
const expenses = [
  { id: 1, expenseDate: "2026-11-30", amount: -10000 }, // lunes
  { id: 2, expenseDate: "2026-11-29", amount: -5000 }, // domingo
  { id: 3, expenseDate: "2026-11-23", amount: -3000 }, // lunes pasado
  { id: 4, expenseDate: "2026-12-01", amount: 200000 }, // ingreso
  { id: 5, expenseDate: "2026-12-20", amount: -50000 }, // futuro en el mes
  { id: 6, expenseDate: "2026-12-28", amount: 30000 }, // ingreso futuro
];
const weekMon = selectWeekSpending(expenses, today, "monday");
assert.equal(weekMon.total, 10000);
assert.equal(weekMon.previousTotal, 3000);
assert.equal(weekMon.days[6].amount, 0); // domingo futuro
const weekSun = selectWeekSpending(expenses, today, "sunday");
assert.equal(weekSun.total, 15000);
assert.equal(weekSun.days[0].label, "Dom");

// ── Disponible hasta hoy + scheduledThisMonth ─────────────────────────────
const month = selectMonthSummary(expenses, "2026-12", today);
assert.deepEqual({ income: month.income, expenses: month.expenses, balance: month.balance }, { income: 200000, expenses: 0, balance: 200000 });
const full = selectMonthSummary(expenses, "2026-12");
assert.equal(full.balance, 180000);
const scheduled = selectScheduledThisMonth(expenses, today);
assert.deepEqual({ total: scheduled.total, income: scheduled.income, expenses: scheduled.expenses }, { total: -20000, income: 30000, expenses: 50000 });
assert.deepEqual(scheduled.items.map((i) => i.id), [5, 6]);

// ── Pagos pendientes según paymentsVisibleFrom ────────────────────────────
const reminders = [
  { occurrenceId: 1, scheduledDate: "2026-12-01", amount: -1000, isOverdue: true },
  { occurrenceId: 2, scheduledDate: today, amount: -2000, isOverdue: false },
  { occurrenceId: 3, scheduledDate: "2026-12-06", amount: -3000, isOverdue: false }, // mañana, en su aviso
  { occurrenceId: 4, scheduledDate: "2026-12-09", amount: 4000, isOverdue: false }, // en su aviso
];
assert.equal(selectVisibleReminders(reminders, today, "reminder").length, 4);
assert.deepEqual(selectVisibleReminders(reminders, today, "dueDate").map((r) => r.occurrenceId), [1, 2]);
assert.equal(selectDuePayments(reminders, today, today, "reminder").length, 4);
assert.equal(selectDuePayments(reminders, today, today, "dueDate").length, 2);
// Con "dueDate" y nada vencido ni de hoy: mañana aparece como "tomorrow".
const onlyFuture = reminders.slice(2);
const summaryDue = summarizeDay((key) => selectDuePayments(onlyFuture, key, today, "dueDate"), today, today);
assert.equal(summaryDue.mode, "tomorrow");
assert.equal(summaryDue.items.length, 1);

// ── Mensaje del widget de Finanzas ────────────────────────────────────────
const s = (items) => summarizeDay(() => items, today, today);
const empty = { mode: "empty", items: [] };
assert.equal(selectFinanceMessage(selectFinance({ income: 0, expenses: 5000, balance: -5000 }), empty, today).text, "Aún no registras ingresos este mes");
assert.equal(selectFinanceMessage(selectFinance({ income: 100000, expenses: 158000, balance: -58000 }), empty, today).text, "Gastaste $58.000 más de lo que ingresaste");
assert.equal(selectFinanceMessage(selectFinance({ income: 1, expenses: 0, balance: 1 }), s([reminders[0]]), today).text, "Pagos por confirmar");
assert.equal(selectFinanceMessage(selectFinance({ income: 1, expenses: 0, balance: 1 }), s([reminders[2]]), today).text, "Próximos pagos");
assert.equal(selectFinanceMessage(selectFinance({ income: 1, expenses: 0, balance: 1 }), empty, today).text, "Nada pendiente hoy ni mañana");
assert.equal(selectFinanceMessage(null, empty, today).kind, "clear");

// ── Frase de "Tu ritmo" (la misma en web y móvil) ─────────────────────────
const ritmoParts = { tasks: { done: 1, total: 3 }, events: { done: 0, total: 1 } };
assert.equal(
  selectRitmoSummaryLine(ritmoParts, 2, { lateCount: 1, out: [{}, {}] }),
  "Te faltan 2 tareas de hoy · tienes 2 vencidas, 1 evento y 2 pagos. Tienes 1 pago vencido.",
);
assert.equal(
  selectRitmoSummaryLine({ tasks: { done: 0, total: 1 }, events: { done: 1, total: 1 } }, 0, { lateCount: 0, out: [] }),
  "Te faltan 1 tarea de hoy, 0 eventos y 0 pagos. Vas muy bien, sigue así.",
);
