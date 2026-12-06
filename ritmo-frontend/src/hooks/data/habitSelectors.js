import categoryColors, { DEFAULT_CATEGORY_COLOR } from "../../constants/categoryColors";
import { getInkOnColor, isHexColor } from "../../utils/color";
import {
  addDays,
  daysBetween,
  formatClockWithPeriod,
  formatHourLabel,
  getWeekdayOrder,
  getWeekKeys,
  getWeekStart,
  parseDateKey,
  toDateKey,
  toHours,
} from "../../utils/dates";
import { isHabitDone } from "./todaySelectors";

// GET /habits trae, por hábito, sus días (days, ISO 1 = lunes … 7 = domingo), el tipo de meta
// (goalType: check, count o duration), la meta (goal), la unidad en plural (unit) y el avance de
// hoy (todayAmount / todayTarget, status y appliesToday). Los días anteriores salen de
// GET /habits/progress (withDayProgress, al final del archivo). Las rachas vienen ya calculadas de
// GET /habits/stats (utils/habit-streaks.js del backend).

export { isHabitDone };

export const HABIT_STATUS_LABELS = { completado: "Cumplido hoy", pendiente: "Pendiente" };

export const DAY_LETTERS = ["L", "M", "X", "J", "V", "S", "D"];
export const DAY_NAMES = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
export const WEEKDAYS = [1, 2, 3, 4, 5];

// Atajos de unidad del formulario (se guardan en plural). Solo con ellos el botón usa el singular
// ("+ 1 vaso"); con una unidad escrita a mano dice "+ 1" y la cifra lleva la unidad ("3/8 tazas").
export const UNIT_PRESETS = [
  { many: "vasos", one: "vaso" },
  { many: "páginas", one: "página" },
  { many: "veces", one: "vez" },
];
export const MINUTE_PRESETS = [15, 30, 45, 60];

// Límites de la API (Hábitos v2, decisión 11).
export const GOAL_LIMITS = { count: 999, duration: 1440 };
export const MAX_DAY_AMOUNT = 9999;
export const MAX_UNIT_LENGTH = 20;

export function getUnitPreset(unit) {
  return UNIT_PRESETS.find((preset) => preset.many === unit) || null;
}

// Hábitos anteriores a v2 sin goalType: la meta decide, igual que la migración.
export function getGoalType(habit) {
  if (habit.goalType) return habit.goalType;
  return Number(habit.goal) > 1 ? "count" : "check";
}

// Hábito que se mide (cantidad o tiempo): lleva cifra, barra y la hoja de avance.
export function isCounterHabit(habit) {
  return getGoalType(habit) !== "check";
}

// "No toca hoy": sus días no incluyen hoy (o empieza después). Sin el dato, aplica.
export function appliesToday(habit) {
  return habit.appliesToday !== false;
}

/**
 * Avance de hoy de un hábito de cantidad o tiempo, listo para la tarjeta, la burbuja y la hoja.
 * null en los de solo marcar. unitLabel: "vasos", "tazas" o "min" (null si no tiene unidad);
 * unitOne: singular del atajo (null con texto libre); inlineUnit: la cifra corta del móvil lleva
 * la unidad (texto libre y tiempo; con los atajos el mockup muestra solo "4/8").
 */
export function selectHabitProgress(habit) {
  const type = getGoalType(habit);
  if (type === "check") return null;
  const goal = Number(habit.todayTarget ?? habit.goal) || 1;
  const preset = type === "count" ? getUnitPreset(habit.unit) : null;
  const unitLabel = type === "duration" ? "min" : habit.unit || null;
  return {
    type,
    count: Number(habit.todayAmount) || 0,
    goal,
    unitLabel,
    unitOne: preset?.one ?? null,
    inlineUnit: Boolean(unitLabel) && !preset,
  };
}

/**
 * Hábito de conteo para la burbuja "agua" del Inicio (Inicio.dc.html la pensó para los vasos de
 * agua): entre los de cantidad que tocan hoy, primero el de agua (unidad "vasos" o nombre con
 * "agua"), luego el que siga sin cumplir. null si no hay ninguno.
 */
export function selectCounterHabit(habits) {
  const counters = habits.filter((habit) => getGoalType(habit) === "count" && appliesToday(habit));
  const isWater = (habit) => habit.unit === "vasos" || /agua/i.test(habit.name);
  const rank = (habit) => (isWater(habit) ? 0 : 2) + (isHabitDone(habit) ? 1 : 0);
  return [...counters].sort((a, b) => rank(a) - rank(b))[0] || null;
}

// "8 vasos", "8" o "30 min".
export function formatGoal(habit) {
  const type = getGoalType(habit);
  if (type === "duration") return `${habit.goal} min`;
  if (type === "count") return habit.unit ? `${habit.goal} ${habit.unit}` : String(habit.goal);
  return null;
}

// Frecuencia de la tarjeta: "Diario · 8 vasos" en el mockup.
export function formatHabitMeta(habit) {
  const goal = formatGoal(habit);
  return goal ? `${habit.frequency} · ${goal}` : habit.frequency;
}

// "4 de 8 vasos" / "15 de 30 min" (lectores de pantalla y detalle).
export function describeProgress(progress) {
  return `${progress.count} de ${progress.goal}${progress.unitLabel ? ` ${progress.unitLabel}` : ""}`;
}

// Opacidad de cada pastel en las tarjetas (web) y las burbujas (móvil) de los mockups.
const WEB_ALPHA = { [categoryColors[5]]: 55, [categoryColors[0]]: 80, [categoryColors[2]]: 75, [categoryColors[7]]: 90 };
const MOBILE_ALPHA = { [categoryColors[2]]: 90, [categoryColors[5]]: 82, [categoryColors[0]]: 90, [categoryColors[7]]: 92 };

// Color de la categoría si es claro (la tarjeta lleva texto oscuro); un color oscuro guardado o
// la falta de categoría usan el pastel neutro de la paleta.
export function getHabitColor(habit) {
  const color = habit.category?.color;
  return isHexColor(color) && getInkOnColor(color) === "var(--ink-on-light)" ? color.toUpperCase() : DEFAULT_CATEGORY_COLOR;
}

// platform "web" (tarjeta) o "mobile" (burbuja); percent fija la opacidad (relleno del conteo).
// La base de la mezcla (--habit-tint-base) es transparente en modo claro, como el mockup; en el
// oscuro es un gris claro opaco para que la tinta fija (--ink-on-light) siga contrastando.
export function getHabitTint(habit, platform = "web", percent) {
  const color = getHabitColor(habit);
  const alphas = platform === "web" ? WEB_ALPHA : MOBILE_ALPHA;
  const alpha = percent ?? alphas[color] ?? (platform === "web" ? 80 : 90);
  return `color-mix(in srgb, ${color} ${alpha}%, var(--habit-tint-base))`;
}

// Los que tocan hoy primero y "No toca hoy" al final (Hábitos v2, decisión 8), en el orden de la API.
export function splitByToday(habits) {
  return { today: habits.filter(appliesToday), offDay: habits.filter((habit) => !appliesToday(habit)) };
}

// Avance 0–1 de un hábito en un día anterior según el registro (GET /habits/progress). Sin fila = 0.
function loggedValue(habit, log, dateKey) {
  const entry = log.find((row) => row.habitId === habit.id && toDateKey(row.date) === dateKey);
  if (!entry) return 0;
  const target = Number(entry.target) || defaultTarget(habit);
  return Math.min(1, (Number(entry.amount) || 0) / target);
}

// Día ISO (1 = lunes … 7 = domingo) de una clave "YYYY-MM-DD".
function isoDayOf(dateKey) {
  const { weekday } = parseDateKey(dateKey);
  return weekday === 0 ? 7 : weekday;
}

// Letras de los días en el orden de la semana (weekStart): L M X J V S D o D L M X J V S.
export function selectWeekLetters(weekStart = "monday") {
  return getWeekdayOrder(weekStart).map((weekday) => DAY_LETTERS[(weekday + 6) % 7]);
}

// Semana de la tarjeta (web), en el orden de weekKeys (weekStart): hoy sale del avance real y los
// días anteriores del registro (log, GET /habits/progress); los días que el hábito no tiene, o
// anteriores a su inicio, son null (círculo punteado). Los futuros quedan sin valor.
export function selectCardWeek(habit, weekKeys, todayKey, log = []) {
  const progress = selectHabitProgress(habit);
  const days = habit.days?.length ? habit.days : ALL_DAYS;
  return weekKeys.map((key) => {
    const isoDay = isoDayOf(key);
    let value;
    if (!days.includes(isoDay)) value = null;
    else if (key < todayKey) value = existedOnDate(habit, key) ? loggedValue(habit, log, key) : null;
    else if (key === todayKey) {
      if (!appliesToday(habit)) value = null;
      else if (isHabitDone(habit)) value = 1;
      else value = progress ? Math.min(1, progress.count / progress.goal) : 0;
    }
    return { key, label: DAY_LETTERS[isoDay - 1], value, today: key === todayKey };
  });
}

// Cumplidos / aplicables hoy (Hábitos v2, decisión 2): los que no tocan hoy no cuentan.
export function selectTodaySummary(habits) {
  const today = habits.filter(appliesToday);
  return { done: today.filter(isHabitDone).length, total: today.length };
}

// Mensaje bajo el anillo "Hoy" según el avance (los del mockup, para cualquier cantidad de hábitos).
export function getTodayMessage({ done, total }) {
  if (total === 0) return "Crea tu primer hábito para empezar.";
  if (done === 0) return "Empieza con el más fácil.";
  if (done === total) return "¡Día completo! Pequeños pasos, gran ritmo.";
  if (total - done === 1) return "Solo te falta uno.";
  if (done / total >= 0.5) return "Vas a la mitad, ¡tú puedes!";
  return "Buen comienzo, sigue así.";
}

/**
 * Tarjeta "Hoy" de Hábitos web (ENTREGA_FASE3 4.5): qué falta, no un consejo genérico.
 * "Te falta 1: Agua (0 de 8 vasos)." / "Te faltan 2: Leer, Agua (3 de 8 vasos)." Solo los que
 * tocan ese día; con todo cumplido, "¡Día completo! …". dayWords.label: "hoy" o "el lunes 16".
 */
export function selectMissingMessage(habits) {
  const due = habits.filter((habit) => habit.appliesToday !== false);
  if (due.length === 0) return habits.length ? "Ningún hábito toca este día." : "Crea tu primer hábito para empezar.";
  const missing = due.filter((habit) => !isHabitDone(habit));
  if (missing.length === 0) return "¡Día completo! Pequeños pasos, gran ritmo.";
  const names = missing.slice(0, 3).map((habit) => {
    const progress = selectHabitProgress(habit);
    return progress?.goal ? `${habit.name} (${describeProgress(progress)})` : habit.name;
  });
  const more = missing.length > 3 ? ` y ${missing.length - 3} más` : "";
  return `${missing.length === 1 ? "Te falta" : "Te faltan"} ${missing.length}: ${names.join(", ")}${more}.`;
}

// Nivel 0–4 del mapa de constancia (con 4 hábitos, el nivel es la cantidad cumplida).
export function getHeatLevel({ done, total }) {
  if (!total || !done) return 0;
  return Math.max(1, Math.min(4, Math.round((done / total) * 4)));
}

function formatReminderClock(hours) {
  return Number.isInteger(hours) ? formatHourLabel(hours) : formatClockWithPeriod(hours);
}

/**
 * "Próximo recordatorio": el primer reminderTime después de ahora. Si hoy ya no queda ninguno,
 * el primero de mañana. null si ningún hábito tiene recordatorio.
 */
export function selectNextReminder(habits, nowHours) {
  const entries = habits
    .map((habit) => ({ habit, hours: toHours(habit.reminderTime) }))
    .filter((entry) => entry.hours !== null)
    .sort((a, b) => a.hours - b.hours);
  if (entries.length === 0) return null;
  const today = entries.find((entry) => entry.hours > nowHours);
  const next = today || entries[0];
  const clock = formatClockWithPeriod(next.hours);
  return { habit: next.habit, label: `${next.habit.name} · ${today ? clock : `mañana ${clock}`}` };
}

const TRACK_START = 7;
const TRACK_END = 19;
// Horas a menos de esta distancia (en % de la pista) comparten punto: los círculos de 30 px se
// montarían. Dos marcas a menos de LABEL_GAP alternan su etiqueta arriba y abajo.
const POINT_GAP = 4.5;
const LABEL_GAP = 9;

/**
 * "Recordatorios de hoy": un punto por hora de recordatorio sobre la pista de 7 a. m. a 7 p. m.
 * (se amplía si alguno queda fuera). Los hábitos con la misma hora, o con horas tan cercanas que
 * los puntos se montarían, comparten punto y su etiqueta lleva las horas ("1 p. m. · 1:15 p. m.").
 * state: done (ya pasó y todos sus hábitos están cumplidos), missed (pasó sin cumplir) o upcoming.
 */
export function selectReminderLine(habits, nowHours) {
  const byTime = new Map();
  // Un hábito que no toca hoy no tiene recordatorio hoy (si no, saldría como no cumplido).
  habits.filter(appliesToday).forEach((habit) => {
    const hours = toHours(habit.reminderTime);
    if (hours === null) return;
    byTime.set(hours, [...(byTime.get(hours) || []), habit]);
  });
  const times = [...byTime.keys()].sort((a, b) => a - b);
  const start = Math.min(TRACK_START, Math.floor(times[0] ?? TRACK_START));
  const end = Math.max(TRACK_END, Math.ceil(times[times.length - 1] ?? TRACK_END));
  const pos = (hours) => 4 + ((hours - start) / (end - start)) * 92;

  const clusters = [];
  times.forEach((hours) => {
    const last = clusters[clusters.length - 1];
    if (last && pos(hours) - pos(last.times[0]) < POINT_GAP) last.times.push(hours);
    else clusters.push({ times: [hours] });
  });

  let lastBelow = -Infinity;
  const points = clusters.map(({ times: group }) => {
    const habitsAt = group.flatMap((hours) => byTime.get(hours));
    const past = group[group.length - 1] <= nowHours;
    const left = pos(group[0]);
    const above = left - lastBelow < LABEL_GAP;
    if (!above) lastBelow = left;
    const label = group.map(formatReminderClock).join(" · ");
    return {
      key: String(group[0]),
      left,
      label,
      above,
      state: past ? (habitsAt.every(isHabitDone) ? "done" : "missed") : "upcoming",
      ariaLabel: `${label}: ${habitsAt.map((habit) => habit.name).join(", ")}`,
    };
  });

  const progress = Math.min(92, Math.max(0, pos(nowHours) - 4));
  return { points, progress };
}

// Rejilla de "Constancia": 5 semanas (según weekStart) que terminan en la semana de hoy.
export function selectHeatKeys(todayKey, weekStart = "monday") {
  const start = addDays(getWeekStart(todayKey, weekStart), -28);
  return Array.from({ length: 35 }, (_, index) => addDays(start, index));
}

// Semana de hoy de la tarjeta de hábito (web), según weekStart.
export function selectHabitWeekKeys(todayKey, weekStart = "monday") {
  return getWeekKeys(todayKey, weekStart);
}

// Cumplidos / aplicables de un día con el registro (hoy: la lista de GET /habits tal cual).
function daySummary(todayHabits, log, dateKey, todayKey) {
  return selectTodaySummary(withDayProgress(todayHabits, log, dateKey, todayKey));
}

/**
 * Mapa de "Constancia": nivel 0–4 de cada día pasado y de hoy con el registro (log debe cubrir
 * desde heatKeys[0] hasta hoy); los días futuros van vacíos.
 */
export function selectHeatCells(todayHabits, log, heatKeys, todayKey) {
  return heatKeys.map((key) => {
    if (key > todayKey) return { key, future: true };
    return { key, level: getHeatLevel(daySummary(todayHabits, log, key, todayKey)), today: key === todayKey };
  });
}

/**
 * "Esta semana": % de hábitos cumplidos (sobre los que tocaban) desde el inicio de la semana
 * (weekStart) hasta hoy, y la diferencia en puntos contra los mismos días de la semana pasada.
 * pct null si en esos días no tocaba ninguno; delta null si la semana pasada no tenía días con
 * hábitos para comparar.
 */
export function selectHabitWeekRate(todayHabits, log, todayKey, weekStart = "monday") {
  const start = getWeekStart(todayKey, weekStart);
  const elapsed = Array.from({ length: daysBetween(start, todayKey) + 1 }, (_, index) => addDays(start, index));
  const totalsOf = (keys) => keys.reduce((sum, key) => {
    const summary = daySummary(todayHabits, log, key, todayKey);
    return { done: sum.done + summary.done, total: sum.total + summary.total };
  }, { done: 0, total: 0 });
  const rate = (totals) => (totals.total ? Math.round((totals.done / totals.total) * 100) : null);
  const week = totalsOf(elapsed);
  const pct = rate(week);
  const previous = rate(totalsOf(elapsed.map((key) => addDays(key, -7))));
  // done / total: cumplimientos de la semana hasta hoy ("Esta semana · 1 de 5" de Hábitos móvil).
  return { pct, delta: pct === null || previous === null ? null : pct - previous, done: week.done, total: week.total };
}

// ── Días anteriores (GET /habits/progress) ──────────────────────────────────────────────────

// Cómo se nombra el día elegido dentro de una frase: "hoy" o "el lunes 16" ("Cumplido el lunes 16").
// dayOf es la forma con "de": "de hoy" o "del lunes 16" ("Cantidad del lunes 16").
export function selectDayWords(dateKey, todayKey) {
  if (!dateKey || dateKey === todayKey) return { label: "hoy", dayOf: "de hoy", title: "Hoy" };
  const { day, weekday } = parseDateKey(dateKey);
  const name = `${WEEKDAY_NAMES[weekday]} ${day}`;
  return { label: `el ${name}`, dayOf: `del ${name}`, title: name.charAt(0).toUpperCase() + name.slice(1) };
}

const WEEKDAY_NAMES = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Regla de producto: se registra hoy y hasta 6 días atrás (7 días en total), igual que la API
// (LOG_WINDOW_DAYS = 7 en habits.service.js del backend).
export const HABIT_LOG_WINDOW_DAYS = 7;

// Se puede marcar o cambiar el avance de ese día: no es futuro y está dentro de la ventana.
export function isEditableDate(dateKey, todayKey) {
  const back = daysBetween(dateKey, todayKey);
  return back >= 0 && back < HABIT_LOG_WINDOW_DAYS;
}

// El hábito ya existía ese día (empezó ese día o antes). Sin fecha de inicio, sí.
export function existedOnDate(habit, dateKey) {
  const start = toDateKey(habit.startDate);
  return !start || start <= dateKey;
}

// El hábito tocaba ese día: el día de la semana está en sus días y ya había empezado. Con los días
// actuales del hábito (la API no guarda cómo eran antes).
export function appliesOnDate(habit, dateKey) {
  const { weekday } = parseDateKey(dateKey);
  const isoDay = weekday === 0 ? 7 : weekday;
  const days = habit.days?.length ? habit.days : ALL_DAYS;
  return days.includes(isoDay) && existedOnDate(habit, dateKey);
}

// Meta de un día sin registro: 1 en los de solo marcar; la meta en los de cantidad y tiempo.
function defaultTarget(habit) {
  return getGoalType(habit) === "check" ? 1 : Number(habit.goal) || 1;
}

/**
 * Hábitos con el avance de dateKey en los mismos campos que GET /habits trae para hoy
 * (todayAmount, todayTarget, status y appliesToday, que aquí significa "toca ese día"), para que
 * filas, tarjetas y hojas funcionen igual con cualquier día. Hoy se devuelven tal cual.
 * Los hábitos creados después de dateKey no salen: ese día todavía no existían.
 * log: filas de GET /habits/progress ({ habitId, date, amount, target }).
 */
export function withDayProgress(habits, log, dateKey, todayKey) {
  if (dateKey === todayKey) return habits;
  return habits.filter((habit) => existedOnDate(habit, dateKey)).map((habit) => {
    const entry = log.find((row) => row.habitId === habit.id && toDateKey(row.date) === dateKey);
    const amount = Number(entry?.amount) || 0;
    const target = Number(entry?.target) || defaultTarget(habit);
    return {
      ...habit,
      todayAmount: amount,
      todayTarget: target,
      status: amount > 0 && amount >= target ? "completado" : "pendiente",
      appliesToday: appliesOnDate(habit, dateKey),
    };
  });
}

/**
 * Cumplido de cada día de la semana para los anillos: value 0–1 (cumplidos / los que tocaban),
 * null si ese día no tocaba ningún hábito o es futuro. todayHabits: la lista de GET /habits.
 */
export function selectWeekProgress(todayHabits, log, weekKeys, todayKey) {
  return weekKeys.map((key) => {
    const future = key > todayKey;
    let value = null;
    let summary = { done: 0, total: 0 };
    if (!future) {
      summary = selectTodaySummary(withDayProgress(todayHabits, log, key, todayKey));
      value = summary.total ? summary.done / summary.total : null;
    }
    return { key, value, summary, future, today: key === todayKey, editable: isEditableDate(key, todayKey) };
  });
}

const RING_LETTERS = ["D", "L", "M", "M", "J", "V", "S"];

/**
 * Calendario de Hábitos (WeekRings seleccionable, móvil y web): los días de la semana visible y la
 * cabecera de flechas. previewWeek (vista previa de diseño) reemplaza el % de los días anteriores de
 * la semana actual. prev/next son las fechas a las que llevan las flechas (next = null en la semana
 * actual); la semana siguiente abre el mismo día y, si es futuro, hoy.
 */
export function selectHabitCalendar({ todayHabits, log, weekKeys, todayKey, selectedDate, previewWeek }) {
  if (!weekKeys.length) return { days: [], nav: null };
  const currentWeek = weekKeys.includes(todayKey);
  const days = selectWeekProgress(todayHabits, log, weekKeys, todayKey).map((entry, index) => {
    const { day, weekday } = parseDateKey(entry.key);
    const usePreview = Boolean(previewWeek) && currentWeek && entry.key < todayKey;
    const value = usePreview ? previewWeek[index] ?? 0 : entry.value ?? 0;
    const name = `${WEEKDAY_NAMES[weekday]} ${day}${entry.today ? ", hoy" : ""}`;
    let detail;
    if (entry.future) detail = "no disponible";
    else if (usePreview) detail = `${Math.round(value * 100)}% cumplido`;
    else if (entry.summary.total) detail = `${entry.summary.done} de ${entry.summary.total} cumplidos`;
    else detail = "sin hábitos ese día";
    return {
      key: entry.key,
      letter: RING_LETTERS[weekday],
      number: day,
      today: entry.today,
      selected: entry.key === selectedDate,
      disabled: entry.future,
      value: entry.future ? 0 : value,
      ariaLabel: `${name.charAt(0).toUpperCase()}${name.slice(1)}, ${detail}`,
    };
  });
  const forward = addDays(selectedDate, 7);
  return {
    days,
    nav: {
      from: weekKeys[0],
      to: weekKeys[6],
      prev: addDays(selectedDate, -7),
      next: weekKeys[6] >= todayKey ? null : forward > todayKey ? todayKey : forward,
    },
  };
}
