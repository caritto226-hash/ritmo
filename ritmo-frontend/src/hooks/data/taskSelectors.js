// Cálculos de Tareas a partir de GET /tasks (todo en el cliente: la API no filtra por fecha).
import { daysBetween, formatClockWithPeriod, formatShortDay, getWeekKeys, parseDateKey, toDateKey, WEEKDAYS_SHORT } from "../../utils/dates";
import { assignLanes, getTaskTimeLabel, getTaskTimeRange, isTaskDone, isTaskDoneOn, selectDayTasks } from "./todaySelectors";
import { formatRangeDay, getRangeDay, getTaskRange, isInRange, isMultiDay, listRangeKeys } from "./rangeSelectors";

export const TASK_STATUS_LABELS = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  completada: "Completada",
};

// Punto de prioridad: alta --danger-strong, media --warning, baja --text-num-muted (TareasWeb.dc.html).
export const TASK_PRIORITIES = {
  alta: { label: "Alta", color: "var(--danger-strong)" },
  media: { label: "Media", color: "var(--warning)" },
  baja: { label: "Baja", color: "var(--text-num-muted)" },
};

export const NO_CATEGORY_KEY = "none";
const NO_CATEGORY_COLOR = "var(--lav-grey)";

// Vencida solo cuando ya pasó el último día de su rango (endDate o, sin rango, dueDate).
export function isTaskOverdue(task, todayKey) {
  const range = getTaskRange(task);
  return !isTaskDone(task) && range !== null && range.end < todayKey;
}

// Modo diario (#34): tarea de varios días que se marca día por día (completedDays).
export function isDailyTask(task) {
  return task?.completionMode === "daily" && isMultiDay(getTaskRange(task));
}

// En curso: tarea de varios días sin completar y con hoy dentro de su rango.
export function isTaskInProgress(task, todayKey) {
  const range = getTaskRange(task);
  return !isTaskDone(task) && isMultiDay(range) && isInRange(range, todayKey);
}

// "Día 2 de 5" para un día de una tarea de varios días; "" si no aplica.
export function formatTaskRangeDay(task, dateKey) {
  return formatRangeDay(getRangeDay(getTaskRange(task), dateKey));
}

// Hora completa de una tarea de varios días con hora (detalle): "Jue 3 dic 9:00 a. m. – Lun 7 dic
// 6:00 p. m."; sin hora de fin, "Jue 3 dic 9:00 a. m. – Lun 7 dic". null si no aplica.
export function formatTaskTimeSpan(task) {
  const days = getTaskRange(task);
  const first = getTaskTimeRange(task);
  if (!isMultiDay(days) || !first) return null;
  const last = getTaskTimeRange(task, days.end);
  const end = last ? ` ${formatClockWithPeriod(last.end)}` : "";
  return `${formatShortDay(days.start)} ${formatClockWithPeriod(first.start)} – ${formatShortDay(days.end)}${end}`;
}

export function getTaskCategoryKey(task) {
  return task.category ? String(task.category.id) : NO_CATEGORY_KEY;
}

// Por fecha; dentro del mismo día, primero las que tienen hora (por hora) y luego las "sin hora".
function compareByDate(a, b) {
  const byDate = (toDateKey(a.dueDate) || "").localeCompare(toDateKey(b.dueDate) || "");
  if (byDate !== 0) return byDate;
  const startA = getTaskTimeRange(a)?.start ?? Infinity;
  const startB = getTaskTimeRange(b)?.start ?? Infinity;
  return startA - startB;
}

/**
 * Tareas de la lista web según el acceso del rail:
 * day = las del día elegido (y, si es hoy, las vencidas primero) · upcoming = desde mañana ·
 * archive = completadas, de la más reciente a la más antigua.
 */
export function selectListTasks(tasks, view, dayKey, todayKey) {
  if (view === "upcoming") {
    return tasks.filter((task) => (toDateKey(task.dueDate) || "") > todayKey).sort(compareByDate);
  }
  if (view === "archive") {
    return tasks.filter(isTaskDone).sort((a, b) => compareByDate(b, a));
  }
  const overdue = dayKey === todayKey
    ? tasks.filter((task) => isTaskOverdue(task, todayKey)).sort(compareByDate)
    : [];
  return [...overdue, ...selectDayTasks(tasks, dayKey).sort(compareByDate)];
}

export function filterTasks(tasks, status, categoryKey) {
  return tasks.filter((task) => {
    if (status === "pending" && isTaskDone(task)) return false;
    if (status === "done" && !isTaskDone(task)) return false;
    return categoryKey === "all" || getTaskCategoryKey(task) === categoryKey;
  });
}

// Columna "Cuándo": hora si es hoy, "Hoy · sin hora", "Venció ayer", "Mañana", "Jue 5 nov" o,
// con un rango en curso, "Día 1 de 3 · desde 9:00 a. m.", "Día 2 de 3" o "Día 3 de 3 · hasta
// 6:00 p. m." (el vencimiento se cuenta desde el último día del rango).
export function formatTaskWhen(task, todayKey) {
  const dateKey = toDateKey(task.dueDate);
  if (!dateKey) return { text: "Sin fecha", overdue: false };
  if (isTaskOverdue(task, todayKey)) {
    const days = daysBetween(getTaskRange(task).end, todayKey);
    return { text: days === 1 ? "Venció ayer" : `Venció hace ${days} días`, overdue: true };
  }
  if (isTaskInProgress(task, todayKey)) {
    const label = getTaskTimeLabel(task, todayKey);
    const rangeDay = formatTaskRangeDay(task, todayKey);
    return { text: label && label !== "Todo el día" ? `${rangeDay} · ${label}` : rangeDay, overdue: false };
  }
  if (dateKey === todayKey) {
    const range = getTaskTimeRange(task);
    return { text: range ? formatClockWithPeriod(range.start) : "Hoy · sin hora", overdue: false };
  }
  return { text: daysBetween(todayKey, dateKey) === 1 ? "Mañana" : formatShortDay(dateKey), overdue: false };
}

// Bloques con hora de un día, en carriles. hot = la que está en curso o empieza en menos de 30 min.
export function selectTimedTasks(tasks, dateKey, nowHours = null) {
  const entries = selectDayTasks(tasks, dateKey)
    .map((task) => ({ task, range: getTaskTimeRange(task, dateKey) }))
    .filter(({ range }) => range);

  return assignLanes(entries).map((entry) => {
    const done = isTaskDoneOn(entry.task, dateKey);
    return {
      ...entry,
      done,
      hot: !done && nowHours !== null && entry.range.start <= nowHours + 0.5 && entry.range.end > nowHours,
    };
  });
}

export function selectUntimedTasks(tasks, dateKey) {
  return selectDayTasks(tasks, dateKey).filter((task) => !getTaskTimeRange(task, dateKey));
}

// Los 7 días de la semana de dateKey según weekStart (tiras de días móviles y semana del Inicio).
export function selectWeekDays(dateKey, weekStart = "monday") {
  return getWeekKeys(dateKey, weekStart);
}

// Día en que se completó: completedAt (hora de Bogotá). Las completadas antes de que existiera ese
// dato no lo tienen y cuentan por su fecha (dueDate), como antes.
export function getTaskCompletedKey(task) {
  return toDateKey(task.completedAt) ?? toDateKey(task.dueDate);
}

/**
 * "Esta semana · completadas por día", según weekStart: cada completada cuenta el día en que se
 * completó (getTaskCompletedKey), y la tarjeta lo dice en su etiqueta.
 */
export function selectWeekCompleted(tasks, todayKey, weekStart = "monday") {
  const doneKeys = tasks.filter(isTaskDone).map(getTaskCompletedKey);
  const days = getWeekKeys(todayKey, weekStart).map((key) => {
    return {
      key,
      label: WEEKDAYS_SHORT[parseDateKey(key).weekday],
      count: doneKeys.filter((doneKey) => doneKey === key).length,
      isToday: key === todayKey,
    };
  });
  return { days, total: days.reduce((sum, day) => sum + day.count, 0) };
}

// Cifras junto al título: siempre de hoy, sin importar el día elegido. "Por hacer · hoy" cuenta
// solo las de hoy; las vencidas van aparte en "Vencidas".
export function selectTaskStats(tasks, todayKey, weekStart = "monday") {
  const today = selectDayTasks(tasks, todayKey);
  const overdue = tasks.filter((task) => isTaskOverdue(task, todayKey)).length;
  return {
    pending: today.filter((task) => !isTaskDoneOn(task, todayKey)).length,
    doneToday: today.filter((task) => isTaskDoneOn(task, todayKey)).length,
    week: selectWeekCompleted(tasks, todayKey, weekStart).total,
    overdue,
  };
}

// "Por categoría": cuántas tareas hay de cada categoría (barra relativa a la mayor).
export function selectByCategory(tasks) {
  const groups = new Map();
  tasks.forEach((task) => {
    const key = getTaskCategoryKey(task);
    const current = groups.get(key) || {
      key,
      label: task.category?.name || "Sin categoría",
      color: task.category?.color || NO_CATEGORY_COLOR,
      count: 0,
    };
    current.count += 1;
    groups.set(key, current);
  });
  const list = [...groups.values()].sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...list.map((group) => group.count));
  return list.map((group) => ({ ...group, pct: Math.round((group.count / max) * 100) }));
}

// Días con tareas (punto de la tira de días y del calendario): cada día de su rango.
export function selectTaskDates(tasks) {
  return new Set(tasks.flatMap((task) => listRangeKeys(getTaskRange(task))));
}
