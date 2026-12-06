// Cálculos de Finanzas sobre los datos reales de la API. GET /expenses no acepta filtro de fechas
// y /expenses/summary solo cubre el mes actual (docs/pendientes.md #3): el mes elegido, su
// comparación con el anterior, la semana y el reparto por categoría se calculan aquí.
import { addDays, getWeekKeys, MONTHS, MONTHS_SHORT, parseDateKey, toDateKey, WEEKDAYS_SHORT } from "../../utils/dates";
import { formatCurrency, formatDayMonth, frequencyLabels } from "../../utils/financeFormat";

// Chips de tipo antes de las categorías (Todos, Ingresos, Gastos).
export const TYPE_CHIPS = [
  { value: "all", label: "Todos" },
  { value: "income", label: "Ingresos" },
  { value: "expense", label: "Gastos" },
  // Movimientos con fecha futura: aún no se descuentan del Disponible (ENTREGA_FASE3 3.6).
  { value: "scheduled", label: "Programados" },
];

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function amountOf(item) {
  return Number(item.amount) || 0;
}

// "2026-11-07" → "2026-11"
export function toMonthKey(dateKey) {
  return dateKey ? dateKey.slice(0, 7) : null;
}

export function previousMonthKey(monthKey) {
  const [year, month] = monthKey.split("-").map(Number);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

// "long": "Noviembre 2026" (web) · "short": "Nov 2026" (móvil) · "name": "noviembre"
export function formatMonthLabel(monthKey, style = "long") {
  const [year, month] = monthKey.split("-").map(Number);
  if (style === "name") return MONTHS[month - 1];
  const name = style === "short" ? MONTHS_SHORT[month - 1] : MONTHS[month - 1];
  return `${capitalize(name)} ${year}`;
}

// Meses con movimientos registrados, más el actual, del más reciente al más antiguo.
export function selectMonthOptions(expenses, todayKey) {
  const months = new Set([toMonthKey(todayKey)]);
  expenses.forEach((expense) => {
    const key = toMonthKey(toDateKey(expense.expenseDate));
    if (key) months.add(key);
  });
  return [...months].sort().reverse();
}

function inMonth(expense, monthKey) {
  return toMonthKey(toDateKey(expense.expenseDate)) === monthKey;
}

/**
 * Ingresos, gastos (en positivo) y saldo de un mes. Regla única del "Disponible" (Inicio y
 * Finanzas): con upToKey (hoy, en el mes actual) solo cuenta lo que tiene fecha hasta ese día; lo
 * de días futuros del mes va aparte en selectScheduledThisMonth.
 */
export function selectMonthSummary(expenses, monthKey, upToKey = null) {
  let income = 0;
  let spent = 0;
  let count = 0;
  expenses.forEach((expense) => {
    if (!inMonth(expense, monthKey)) return;
    if (upToKey && (toDateKey(expense.expenseDate) || "") > upToKey) return;
    const amount = amountOf(expense);
    count += 1;
    if (amount > 0) income += amount;
    else spent += Math.abs(amount);
  });
  return { income, expenses: spent, balance: income - spent, count };
}

/**
 * scheduledThisMonth: movimientos con fecha posterior a hoy dentro del mes actual (no cuentan en
 * el Disponible). total es el neto (ingresos − gastos); items va por fecha.
 */
export function selectScheduledThisMonth(expenses, todayKey) {
  const monthKey = toMonthKey(todayKey);
  const items = expenses
    .filter((expense) => inMonth(expense, monthKey) && (toDateKey(expense.expenseDate) || "") > todayKey)
    .sort((a, b) => (toDateKey(a.expenseDate) || "").localeCompare(toDateKey(b.expenseDate) || ""));
  const income = items.filter((item) => amountOf(item) > 0).reduce((sum, item) => sum + amountOf(item), 0);
  const spent = items.filter((item) => amountOf(item) < 0).reduce((sum, item) => sum + Math.abs(amountOf(item)), 0);
  return { total: income - spent, income, expenses: spent, items };
}

/**
 * Disponible del mes elegido contra el mes anterior, calculado con GET /expenses.
 * Devuelve { text, tone } con la etiqueta que se muestra; tone "up" | "down" | "none".
 */
export function selectMonthComparison(expenses, monthKey, balance) {
  const previousKey = previousMonthKey(monthKey);
  const previous = selectMonthSummary(expenses, previousKey);
  const name = formatMonthLabel(previousKey, "name");
  if (previous.count === 0) return { text: `Sin movimientos en ${name} para comparar`, tone: "none" };
  if (previous.balance === 0) return { text: `${capitalize(name)} cerró en $0: sin porcentaje para comparar`, tone: "none" };
  const pct = Math.round(((balance - previous.balance) / Math.abs(previous.balance)) * 100);
  if (pct === 0) return { text: `El mismo disponible que en ${name}`, tone: "none" };
  return {
    text: `${Math.abs(pct)} % ${pct > 0 ? "más" : "menos"} disponible que en ${name}`,
    tone: pct > 0 ? "up" : "down",
  };
}

function spentOn(expenses, dateKey) {
  return expenses
    .filter((expense) => amountOf(expense) < 0 && toDateKey(expense.expenseDate) === dateKey)
    .reduce((total, expense) => total + Math.abs(amountOf(expense)), 0);
}

/**
 * Regla única de la semana de gastos (Inicio y Finanzas): desde el primer día de la semana
 * (weekStart) hasta hoy, comparado con los mismos días de la semana pasada. El promedio usa los
 * días que ya pasaron; los días futuros van en 0.
 */
export function selectWeekSpending(expenses, todayKey, weekStart = "monday") {
  const keys = getWeekKeys(todayKey, weekStart);
  const days = keys.map((key) => (
    { key, label: WEEKDAYS_SHORT[parseDateKey(key).weekday], amount: key > todayKey ? 0 : spentOn(expenses, key) }
  ));
  const elapsed = days.filter((day) => day.key <= todayKey);
  const total = elapsed.reduce((sum, day) => sum + day.amount, 0);
  const previousTotal = elapsed.reduce((sum, day) => sum + spentOn(expenses, addDays(day.key, -7)), 0);
  return {
    days,
    total,
    previousTotal,
    diff: total - previousTotal,
    average: elapsed.length ? Math.round(total / elapsed.length) : 0,
    range: `${formatDayMonth(keys[0])} – ${formatDayMonth(keys[6])}`,
    // Web: "Lun 30 nov – hoy" (lo que se compara son los días hasta hoy).
    rangeToToday: `${WEEKDAYS_SHORT[parseDateKey(keys[0]).weekday]} ${formatDayMonth(keys[0])} – hoy`,
  };
}

// "$58.000 menos" / "$12.000 más": contra los mismos días de la semana pasada.
export function weekDiffText(week) {
  if (week.diff === 0) return "Igual que la semana pasada";
  return `${formatCurrency(Math.abs(week.diff))} ${week.diff < 0 ? "menos" : "más"}`;
}

// Gastos del mes por categoría, de mayor a menor, con su porcentaje del total. Con todayKey,
// scheduled: true marca la categoría cuyos gastos del mes son todos de fecha futura ("(programado)").
export function selectCategoryShares(expenses, monthKey, todayKey = "") {
  const byCategory = new Map();
  let total = 0;
  expenses.forEach((expense) => {
    const amount = amountOf(expense);
    if (amount >= 0 || !inMonth(expense, monthKey)) return;
    const key = expense.categoryId ?? "none";
    const current = byCategory.get(key) || {
      key: String(key), name: expense.category?.name || "Sin categoría", color: expense.category?.color || "", total: 0, scheduled: Boolean(todayKey),
    };
    if (!todayKey || (toDateKey(expense.expenseDate) || "") <= todayKey) current.scheduled = false;
    current.total += Math.abs(amount);
    byCategory.set(key, current);
    total += Math.abs(amount);
  });
  const shares = [...byCategory.values()]
    .sort((a, b) => b.total - a.total)
    .map((share) => ({ ...share, pct: total === 0 ? 0 : Math.round((share.total / total) * 100) }));
  return { shares, total };
}

// Búsqueda por concepto sin distinguir mayúsculas ni tildes.
export function normalizeText(value) {
  return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Movimientos del mes elegido con los chips (tipo o categoría) y la búsqueda.
// type "scheduled": solo los de fecha posterior a todayKey (Programados).
export function filterMovements(expenses, { monthKey, type = "all", categoryId = "", query = "", todayKey = "" }) {
  const search = normalizeText(query.trim());
  return expenses.filter((item) => {
    if (monthKey && !inMonth(item, monthKey)) return false;
    const amount = amountOf(item);
    if (type === "income" && amount <= 0) return false;
    if (type === "expense" && amount >= 0) return false;
    if (type === "scheduled" && !(todayKey && String(item.expenseDate).slice(0, 10) > todayKey)) return false;
    if (categoryId && String(item.categoryId) !== categoryId) return false;
    return !search || normalizeText(item.concept).includes(search);
  });
}

// Agrupa por día (más reciente primero). Dentro del día, el registrado más tarde va arriba.
// Con todayKey, los días posteriores llevan scheduled: true ("Programado · sáb 12 dic").
export function groupByDay(items, todayKey = "") {
  const sorted = [...items].sort((a, b) => (
    String(b.expenseDate).slice(0, 10).localeCompare(String(a.expenseDate).slice(0, 10)) || b.id - a.id
  ));
  const groups = [];
  sorted.forEach((item) => {
    const day = String(item.expenseDate).slice(0, 10);
    const current = groups[groups.length - 1];
    if (current?.day === day) current.items.push(item);
    else groups.push({ day, items: [item], scheduled: Boolean(todayKey) && day > todayKey });
  });
  return groups;
}

// Fecha del último movimiento registrado por cada recurrente ("Pagada 28 oct").
export function selectLastPaidByRecurrence(expenses) {
  const lastPaid = new Map();
  expenses.forEach((expense) => {
    if (!expense.recurrenceId) return;
    const date = String(expense.expenseDate).slice(0, 10);
    if (!lastPaid.has(expense.recurrenceId) || date > lastPaid.get(expense.recurrenceId)) {
      lastPaid.set(expense.recurrenceId, date);
    }
  });
  return lastPaid;
}

// Recurrentes sin recordatorio pendiente ("Al día").
export function selectSettledRecurrences(recurrences, reminders) {
  const pending = new Set(reminders.map((reminder) => reminder.recurrenceId));
  return recurrences.filter((recurrence) => !pending.has(recurrence.recurrenceId));
}

// "Pagada 28 oct · próxima 28 nov" (o "detenido" si ya no tiene próximas fechas).
export function describeSettled(recurrence, lastPaidDate) {
  const parts = [];
  if (lastPaidDate) parts.push(`${amountOf(recurrence) > 0 ? "recibida" : "pagada"} ${formatDayMonth(lastPaidDate)}`);
  parts.push(recurrence.isActive ? `próxima ${formatDayMonth(recurrence.nextScheduledDate)}` : "detenido");
  return capitalize(parts.join(" · "));
}

// Nota bajo el concepto (web). El medio de pago no existe en la API (docs/pendientes.md #11):
// "Recurrente · mensual" si vino de un recurrente; si no, la primera línea de las notas.
export function movementNote(expense, recurrenceById) {
  if (expense.recurrenceId) {
    const frequency = recurrenceById.get(expense.recurrenceId)?.frequency;
    return frequency ? `Recurrente · ${(frequencyLabels[frequency] || frequency).toLowerCase()}` : "Recurrente";
  }
  return expense.notes ? String(expense.notes).split("\n")[0] : null;
}

export function isIncome(item) {
  return amountOf(item) > 0;
}
