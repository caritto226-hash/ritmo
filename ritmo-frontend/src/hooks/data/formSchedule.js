// "¿Cuándo?" y "Horas" de Nueva tarea / Nuevo evento (ENTREGA_FASE3 3.7): bloque continuo de la
// Fase 1, del día y hora de inicio al día y hora de fin (no "cada día").
import { addDays, daysBetween, formatClockWithPeriod, parseDateKey, toDateKey, WEEKDAYS, WEEKDAYS_SHORT } from "../../utils/dates";

// "09:30" → 9.5; "" → null.
export function timeToHours(time) {
  const match = typeof time === "string" ? time.match(/^(\d{2}):(\d{2})/) : null;
  return match ? Number(match[1]) + Number(match[2]) / 60 : null;
}

// "2026-11-05 08:00:00" o "2026-11-05T08:00" → "08:00" (valor del TimePicker); "08:00:00" → "08:00".
export function timeOf(value) {
  if (typeof value !== "string") return "";
  const match = value.match(/(?:^|[ T])(\d{2}:\d{2})/);
  return match ? match[1] : "";
}

// Minutos entre dos (día, hora). null si falta algo.
export function minutesBetween(startKey, startTime, endKey, endTime) {
  const from = timeToHours(startTime);
  const to = timeToHours(endTime);
  if (!startKey || !endKey || from === null || to === null) return null;
  return Math.round((daysBetween(startKey, endKey) * 24 + to - from) * 60);
}

// "vie 4"
function shortDay(dateKey) {
  const { day, weekday } = parseDateKey(dateKey);
  return `${WEEKDAYS_SHORT[weekday].toLowerCase()} ${day}`;
}

// "… 11:00 a. m." ya termina en punto; no se repite.
function endWithPeriod(text) {
  return text.endsWith(".") ? text : `${text}.`;
}

function durationText(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/**
 * Resumen bajo las horas. schedule: { start, end, multi, noTime, startTime, endTime }.
 * Varios días con hora: "Del vie 4, 9:00 a. m., al dom 6, 11:00 a. m."; sin hora: "Dura 4 días,
 * todo el día". Un día con inicio y fin: "Dura 2 h, de 9:00 a 11:00 a. m."; si no, null.
 */
export function describeSchedule({ start, end, multi, noTime, startTime, endTime }) {
  if (!start) return null;
  const isRange = multi && end && end > start;
  const from = timeToHours(startTime);
  const to = timeToHours(endTime);
  if (isRange) {
    const days = daysBetween(start, end) + 1;
    if (noTime || from === null) return `Dura ${days} días, todo el día.`;
    const endPart = to === null ? `al ${shortDay(end)}` : `al ${shortDay(end)}, ${formatClockWithPeriod(to)}`;
    return endWithPeriod(`Del ${shortDay(start)}, ${formatClockWithPeriod(from)}, ${endPart}`);
  }
  if (noTime || from === null || to === null || to <= from) return null;
  const minutes = Math.round((to - from) * 60);
  return endWithPeriod(`Dura ${durationText(minutes)}, de ${formatClockWithPeriod(from)} a ${formatClockWithPeriod(to)}`);
}

/**
 * Validación común. Devuelve el mensaje de error o "".
 * requireStart: con el interruptor apagado ("Sin hora" / "Todo el día"), la hora de inicio es obligatoria.
 */
export function validateSchedule({ start, end, multi, noTime, startTime, endTime }, { requireStart = true } = {}) {
  if (!start) return "Elige el día";
  if (multi && !end) return "Elige el día final (Hasta)";
  if (multi && end <= start) return "El día final debe ser posterior al de inicio";
  if (noTime) return "";
  if (requireStart && !startTime) return "Elige la hora de inicio o activa la opción sin hora";
  if (endTime && !startTime) return "Elige la hora de inicio antes de la de fin";
  if (startTime && endTime) {
    const minutes = minutesBetween(start, startTime, multi ? end : start, endTime);
    if (minutes <= 0) return multi ? "El fin debe ser posterior al inicio" : "La hora de fin debe ser posterior a la de inicio";
  }
  return "";
}

// "el domingo 6" (línea "Vence si no la completas al terminar el domingo 6").
export function formatDayName(dateKey) {
  const { day, weekday } = parseDateKey(dateKey);
  return `${WEEKDAYS[weekday].toLowerCase()} ${day}`;
}

// ── Tareas ─────────────────────────────────────────────────────────────────────────────────

/** Formulario de tarea desde la API (editar) o vacío (crear, con defaultDate). */
export function taskFormFrom(task, defaultDate = "") {
  if (!task) {
    return {
      title: "", description: "", categoryId: "", priority: "media", status: "pendiente", recurrenceFrequency: "",
      start: defaultDate, end: "", multi: false, noTime: true, startTime: "", endTime: "", completionMode: "once",
    };
  }
  const start = toDateKey(task.dueDate) || "";
  const end = toDateKey(task.endDate) || "";
  const startTime = timeOf(task.startAt);
  return {
    title: task.title,
    description: task.description || "",
    categoryId: task.categoryId ? String(task.categoryId) : "",
    priority: String(task.priority || "media").toLowerCase(),
    status: task.status,
    recurrenceFrequency: task.recurrenceFrequency || "",
    start,
    end: end && end > start ? end : "",
    multi: Boolean(end && end > start),
    noTime: !startTime,
    startTime,
    endTime: timeOf(task.endAt),
    completionMode: task.completionMode === "daily" ? "daily" : "once",
  };
}

/**
 * Cuerpo de POST /tasks (create) o PUT /tasks/:id (update). La hora de fin cae en el día final
 * (bloque continuo). duration solo con un día y hora de inicio y fin (la API admite hasta 1440).
 * Al crear la fecha va en `date`; al editar, en `due_date` (contrato actual, docs/pendientes.md #37).
 */
export function buildTaskPayload(form, { editing = false } = {}) {
  const isRange = form.multi && form.end && form.end > form.start;
  const endKey = isRange ? form.end : form.start;
  const withTime = !form.noTime && Boolean(form.startTime);
  const minutes = withTime && form.endTime && !isRange ? minutesBetween(form.start, form.startTime, endKey, form.endTime) : null;
  const body = {
    title: form.title,
    description: form.description || "",
    priority: form.priority,
    categoryId: form.categoryId ? Number(form.categoryId) : null,
    recurrenceFrequency: form.recurrenceFrequency || null,
    start_at: withTime ? `${form.start}T${form.startTime}` : null,
    end_at: withTime && form.endTime ? `${endKey}T${form.endTime}` : null,
    duration: minutes && minutes > 0 ? minutes : null,
    end_date: isRange ? form.end : null,
    completionMode: isRange ? form.completionMode : "once",
  };
  if (editing) body.due_date = form.start;
  else body.date = form.start;
  return body;
}

// ── Eventos ────────────────────────────────────────────────────────────────────────────────

/** Formulario de evento desde la API (editar) o vacío (crear). */
export function eventFormFrom(event, defaultDate = "") {
  if (!event) {
    return {
      title: "", description: "", categoryId: "", recurrenceFrequency: "", location: "",
      start: defaultDate, end: "", multi: false, noTime: false, startTime: "", endTime: "",
    };
  }
  const start = toDateKey(event.eventDate) || "";
  const end = toDateKey(event.endDate) || "";
  const isRange = Boolean(end && end > start);
  const startTime = timeOf(event.eventTime);
  let endTime = "";
  const from = timeToHours(startTime);
  if (from !== null && event.duration) {
    // Fin = inicio + duración; en un evento de un día no pasa de la medianoche.
    const endHours = (from + Number(event.duration) / 60) % 24;
    const total = Math.round(endHours * 60);
    endTime = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  }
  return {
    title: event.title,
    description: event.description || "",
    categoryId: event.categoryId ? String(event.categoryId) : "",
    recurrenceFrequency: event.recurrenceFrequency || "",
    location: event.location || "",
    start,
    end: isRange ? end : "",
    multi: isRange,
    noTime: !startTime,
    startTime,
    endTime,
  };
}

/**
 * Cuerpo de POST /events y PUT /events/:id: event_date + event_time + duration (minutos del inicio
 * al fin, que con rango puede pasar de 1440) + end_date. "Todo el día": sin hora ni duración.
 */
export function buildEventPayload(form) {
  const isRange = form.multi && form.end && form.end > form.start;
  const withTime = !form.noTime && Boolean(form.startTime);
  const minutes = withTime && form.endTime
    ? minutesBetween(form.start, form.startTime, isRange ? form.end : form.start, form.endTime)
    : null;
  return {
    title: form.title,
    description: form.description || null,
    event_date: form.start,
    event_time: withTime ? form.startTime : null,
    duration: minutes && minutes > 0 ? minutes : null,
    end_date: isRange ? form.end : null,
    location: form.location || null,
    categoryId: form.categoryId ? Number(form.categoryId) : null,
    recurrenceFrequency: form.recurrenceFrequency || null,
  };
}

// "Hoy" / "Ayer" / otra fecha (Nuevo movimiento, 3.8).
export function movementDateChoice(dateKey, todayKey) {
  if (!dateKey || dateKey === todayKey) return "today";
  if (dateKey === addDays(todayKey, -1)) return "yesterday";
  return "other";
}
