// Fase 1 · Parte 1: "Tu ritmo" con los hábitos que tocan hoy, semana de cada tarjeta, "Esta
// semana", mapa de constancia y rango de la línea de "Tu día".
import assert from "node:assert/strict";
import {
  selectCardWeek,
  selectHabitWeekKeys,
  selectHabitWeekRate,
  selectHeatCells,
  selectHeatKeys,
} from "../src/hooks/data/habitSelectors.js";
import { selectRitmo } from "../src/hooks/data/todaySelectors.js";
import getLollipopRange from "../src/ui/charts/lollipopRange.js";
import { formatHourLabel } from "../src/utils/dates.js";

const today = "2026-12-04"; // viernes
// Diario y de lunes a viernes; uno que no toca hoy (solo sábado).
const read = { id: 1, days: [1, 2, 3, 4, 5, 6, 7], goalType: "check", startDate: "2026-10-01", status: "completado", appliesToday: true, todayAmount: 1, todayTarget: 1 };
const water = { id: 2, days: [1, 2, 3, 4, 5], goalType: "count", goal: 8, startDate: "2026-11-30", status: "pendiente", appliesToday: true, todayAmount: 4, todayTarget: 8 };
const gym = { id: 3, days: [6], goalType: "check", startDate: "2026-10-01", status: "pendiente", appliesToday: false };
const habits = [read, water, gym];

// Tu ritmo: solo los que tocan hoy (2), no los 3.
const ritmo = selectRitmo({ tasks: [], events: [], habits }, today);
assert.deepEqual(ritmo.habits, { done: 1, total: 2 });

const log = [
  { habitId: 1, date: "2026-12-01", amount: 1, target: 1 },
  { habitId: 1, date: "2026-12-02", amount: 1, target: 1 },
  { habitId: 2, date: "2026-12-01", amount: 8, target: 8 },
  { habitId: 2, date: "2026-12-02", amount: 4, target: 8 },
  // semana pasada: lunes a viernes, read cumplido 2 de 5 días
  { habitId: 1, date: "2026-11-23", amount: 1, target: 1 },
  { habitId: 1, date: "2026-11-24", amount: 1, target: 1 },
];

const weekKeys = selectHabitWeekKeys(today);
assert.equal(weekKeys[0], "2026-11-30");
const readWeek = selectCardWeek(read, weekKeys, today, log).map((d) => d.value);
assert.deepEqual(readWeek, [0, 1, 1, 0, 1, undefined, undefined]);
const waterWeek = selectCardWeek(water, weekKeys, today, log).map((d) => d.value);
assert.deepEqual(waterWeek, [0, 1, 0.5, 0, 0.5, null, null]);
const gymWeek = selectCardWeek(gym, weekKeys, today, log).map((d) => d.value);
assert.deepEqual(gymWeek, [null, null, null, null, null, undefined, null]);

// Esta semana (lun 30 nov – vie 4 dic): read 3/5 + water 1/5 (empezó el 30) = 4/10 = 40 %.
// Semana pasada (lun 23 – vie 27): read 2/5, water no existía = 40 %. Delta 0.
// done / total: "Esta semana · 4 de 10" (Hábitos móvil).
assert.deepEqual(selectHabitWeekRate(habits, log, today), { pct: 40, delta: 0, done: 4, total: 10 });

const heat = selectHeatCells(habits, log, selectHeatKeys(today), today);
assert.equal(heat.length, 35);
assert.equal(heat[0].key, "2026-11-02");
const byKey = Object.fromEntries(heat.map((c) => [c.key, c]));
assert.equal(byKey["2026-12-01"].level, 4); // 2 de 2
assert.equal(byKey["2026-12-02"].level, 2); // 1 de 2
assert.equal(byKey["2026-12-04"].level, 2); // hoy 1 de 2
assert.equal(byKey["2026-12-04"].today, true);
assert.equal(byKey["2026-12-05"].future, true);
assert.equal(byKey["2026-11-10"].level, 0);

// Línea de "Tu día": se amplía como las otras.
assert.deepEqual(getLollipopRange([]), { start: 7, end: 20 });
assert.deepEqual(getLollipopRange([{ hours: 22.5 }, { hours: 6.25 }]), { start: 6, end: 23 });
assert.equal(formatHourLabel(24), "12 a. m.");
assert.equal(formatHourLabel(20), "8 p. m.");
