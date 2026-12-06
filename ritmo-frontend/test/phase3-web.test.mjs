// Fase 3 · Parte E (web): "En qué gastas" con barras, semana "– hoy" y la fila 2 del Inicio.
import assert from "node:assert/strict";
import { selectCategoryShares, selectWeekSpending } from "../src/hooks/data/financeSelectors.js";
import { selectMissingMessage } from "../src/hooks/data/habitSelectors.js";
import { WEB_DEFAULT, WEB_WIDGETS } from "../src/pages/home/homeWidgets.js";
import { FEATURES } from "../src/constants/features.js";

const home = { id: 1, name: "Vivienda", color: "#8fd3cf" };
const ant = { id: 2, name: "Gastos Hormiga", color: "#c9b8f0" };
const expenses = [
  { id: 1, amount: -1200000, expenseDate: "2026-12-02", categoryId: 1, category: home },
  { id: 2, amount: -45000, expenseDate: "2026-12-12", categoryId: 2, category: ant },
  { id: 3, amount: 500000, expenseDate: "2026-12-01", categoryId: null },
];

// Barras: de mayor a menor, con color y "(programado)" si todo lo de la categoría es futuro.
const shares = selectCategoryShares(expenses, "2026-12", "2026-12-04");
assert.equal(shares.shares.length, 2);
assert.equal(shares.shares[0].name, "Vivienda");
assert.equal(shares.shares[0].pct, 96);
assert.equal(shares.shares[0].color, "#8fd3cf");
assert.equal(shares.shares[0].scheduled, false);
assert.equal(shares.shares[1].scheduled, true);
// Sin todayKey (otro mes) nada se marca como programado.
assert.equal(selectCategoryShares(expenses, "2026-12").shares[1].scheduled, false);

// "Lun 30 nov – hoy".
assert.equal(selectWeekSpending(expenses, "2026-12-04", "monday").rangeToToday, "Lun 30 nov – hoy");

// Inicio web con Calendario (/calendar activo): fila 2 = Tareas, Eventos, Hábitos y Calendario,
// cada uno de 1 columna, sin hueco. Sin la bandera, Hábitos ocupa 2 y la fila sigue llena.
const row2Ids = FEATURES.calendar ? ["tareas", "eventos", "habitos", "cal"] : ["tareas", "eventos", "habitos"];
assert.equal("cal" in WEB_WIDGETS, FEATURES.calendar);
assert.equal(WEB_DEFAULT.some((item) => item.id === "cal"), FEATURES.calendar);
const row2 = WEB_DEFAULT.filter((item) => row2Ids.includes(item.id));
assert.equal(row2.reduce((sum, item) => sum + item.span, 0), 4);
if (FEATURES.calendar) assert.ok(row2.every((item) => item.span === 1));
// Tu ritmo va solo en la fila 1: si ocupara dos filas, la fila 2 tendría 3 columnas libres y
// Hábitos (2) bajaría a la fila 3 dejando un hueco.
assert.equal(WEB_WIDGETS.ritmo.tall, undefined);
assert.deepEqual(WEB_DEFAULT.map((item) => item.span).reduce((a, b) => a + b, 0) % 4, 0);

// Tarjeta "Hoy" de Hábitos web.
assert.equal(typeof selectMissingMessage([]), "string");

console.log("phase3-web ok");
