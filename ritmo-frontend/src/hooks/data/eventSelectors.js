// Cálculos de Eventos a partir de GET /events (todo en el cliente: la API no filtra por fecha).
// Los cancelados se dibujan en su hora (con el estilo punteado) y aparecen en "Próximos", pero no
// cuentan como pendientes ni como realizados en ninguna cifra (tampoco en la esfera del Inicio).
import { DEFAULT_CATEGORY_COLOR } from "../../constants/categoryColors";
import layoutColumns from "../../ui/charts/layoutColumns";
import {
  daysBetween,
  formatClock,
  formatClockWithPeriod,
  formatShortDay,
  getWeekKeys,
  MONTHS_SHORT,
  parseDateKey,
  toDateKey,
} from "../../utils/dates";
import { getEventTimeLabel, getEventTimeRange, isEventCanceled, isEventDone, selectDayEvents } from "./todaySelectors";
import { formatRangeDay, getEventRange, getRangeDay, isInRange, isMultiDay, listRangeKeys } from "./rangeSelectors";

// En el diseño "completado" se llama "Realizado".
export const EVENT_STATUS_LABELS = {
  programado: "Programado",
  completado: "Realizado",
  cancelado: "Cancelado",
};

// Eventos no tiene categorías por defecto (docs/pendientes.md #14): sin categoría se usa un
// pastel de la paleta del selector.
export function getEventColor(event) {
  return event.category?.color || DEFAULT_CATEGORY_COLOR;
}

// Un bloque no pasa de la medianoche en la rejilla del día. Sin dateKey, el bloque del primer día.
function getGridRange(event, dateKey = null) {
  const range = getEventTimeRange(event, dateKey);
  return range ? { start: range.start, end: Math.min(range.end, 24) } : null;
}

export function isAllDayEvent(event) {
  return getEventTimeRange(event) === null;
}

// Los 7 días de la semana de dateKey según weekStart (rejilla web).
export function selectWeekKeys(dateKey, weekStart = "monday") {
  return getWeekKeys(dateKey, weekStart);
}

// "Día 2 de 5" para un día de un evento de varios días; "" si no aplica.
export function formatEventRangeDay(event, dateKey) {
  return formatRangeDay(getRangeDay(getEventRange(event), dateKey));
}

// Días con eventos (punto de la tira de días y del mes): cada día de su rango.
export function selectEventDates(events) {
  return new Set(events.filter((event) => !isEventCanceled(event)).flatMap((event) => listRangeKeys(getEventRange(event))));
}

/**
 * Un día de la rejilla: bloques con hora repartidos en carriles (los que se solapan comparten el
 * ancho de la columna) y los de todo el día aparte, para la franja de arriba. Incluye los
 * cancelados: siguen ocupando su lugar en la hora. Un evento de varios días con hora es un bloque
 * continuo: el primer día va de su hora a la medianoche, el último de la medianoche a su hora de
 * fin y los del medio (o el último sin hora de fin) en la franja de todo el día. rangeDay es
 * "Día N de M" y timeLabel "desde …" / "hasta …" (o "").
 */
export function selectGridDay(events, dateKey) {
  const dayEvents = events
    .filter((event) => isInRange(getEventRange(event), dateKey))
    .sort((a, b) => (getEventTimeRange(a, dateKey)?.start ?? -1) - (getEventTimeRange(b, dateKey)?.start ?? -1));
  const timed = dayEvents
    .filter((event) => getEventTimeRange(event, dateKey))
    .map((event) => ({
      event,
      rangeDay: formatEventRangeDay(event, dateKey),
      timeLabel: getEventTimeLabel(event, dateKey) ?? "",
      ...getGridRange(event, dateKey),
    }));
  return {
    timed: layoutColumns(timed),
    allDay: dayEvents.filter((event) => !getEventTimeRange(event, dateKey)),
  };
}

// Rango de horas visible: 7 a. m. a 8 p. m. (EventosWeb.dc.html), ampliado si un bloque queda fuera.
export function selectHourRange(gridDays, startHour = 7, endHour = 20) {
  const timed = gridDays.flatMap((day) => day.timed);
  return {
    start: Math.min(startHour, ...timed.map((entry) => Math.floor(entry.start))),
    end: Math.max(endHour, ...timed.map((entry) => Math.ceil(entry.end))),
  };
}

// Cifras junto al título: semana de hoy (según weekStart) y hoy, sin importar el día elegido.
export function selectEventStats(events, todayKey, weekStart = "monday") {
  // Cuenta una vez cada evento que toca la semana, aunque su rango ocupe varios días.
  const week = selectWeekKeys(todayKey, weekStart);
  const weekEvents = events.filter((event) => (
    !isEventCanceled(event) && week.some((key) => isInRange(getEventRange(event), key))
  ));
  return {
    week: weekEvents.length,
    todayLeft: selectDayEvents(events, todayKey).filter((event) => !isEventDone(event)).length,
    done: weekEvents.filter(isEventDone).length,
  };
}

// "20 min", "2 h 20 min", "2 h".
export function formatCountdown(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}

// Evento de varios días con hora: con dateKey, el texto de ese día ("desde 9:00 a. m.", "hasta
// 6:00 p. m." o "Todo el día"); sin dateKey, el bloque entero ("Jue 4 dic 9:00 a. m. – Sáb 6 dic
// 6:00 p. m."). null si el evento no es de varios días con hora.
function formatMultiDayEventTime(event, dateKey) {
  const days = getEventRange(event);
  const first = getEventTimeRange(event);
  if (!isMultiDay(days) || !first) return null;
  if (dateKey) return getEventTimeLabel(event, dateKey);
  const last = getEventTimeRange(event, days.end);
  const end = last ? ` ${formatClockWithPeriod(last.end)}` : "";
  return `${formatShortDay(days.start)} ${formatClockWithPeriod(first.start)} – ${formatShortDay(days.end)}${end}`;
}

// "1:00 – 2:30 p. m.", "11:00 a. m. – 12:30 p. m." o "Todo el día" (varios días: ver arriba).
export function formatEventTime(event, dateKey = null) {
  const multiDay = formatMultiDayEventTime(event, dateKey);
  if (multiDay) return multiDay;
  const range = getGridRange(event);
  if (!range) return "Todo el día";
  const samePeriod = (range.start < 12) === (range.end < 12) && range.end < 24;
  return samePeriod
    ? `${formatClock(range.start)} – ${formatClockWithPeriod(range.end)}`
    : `${formatClockWithPeriod(range.start)} – ${formatClockWithPeriod(range.end)}`;
}

// "1:00 – 2:30" (bloques de la rejilla), "desde 9:00 a. m." / "hasta 6:00 p. m." el primer y el
// último día de un evento de varios días, o "Todo el día".
export function formatEventClockRange(event, dateKey = null) {
  const multiDay = formatMultiDayEventTime(event, dateKey);
  if (multiDay) return multiDay;
  const range = getGridRange(event);
  return range ? `${formatClock(range.start)} – ${formatClock(range.end)}` : "Todo el día";
}

function compareEvents(a, b) {
  const byDate = (toDateKey(a.eventDate) || "").localeCompare(toDateKey(b.eventDate) || "");
  if (byDate !== 0) return byDate;
  return (getEventTimeRange(a)?.start ?? -1) - (getEventTimeRange(b)?.start ?? -1);
}

// "Próximos": programados y cancelados de mañana en adelante (el mockup no repite los de hoy).
export function selectUpcoming(events, todayKey, limit = 3) {
  return events
    .filter((event) => !isEventDone(event) && (toDateKey(event.eventDate) || "") > todayKey)
    .sort(compareEvents)
    .slice(0, limit);
}

/**
 * Siguiente evento programado desde ahora: hoy los que aún no empiezan (con hora) y luego los de
 * los días siguientes. minutes es la cuenta regresiva si es hoy; null si es otro día.
 */
export function selectNextEvent(events, todayKey, nowHours) {
  const next = events
    .filter((event) => {
      if (event.status !== "programado") return false;
      const dateKey = toDateKey(event.eventDate) || "";
      if (dateKey > todayKey) return true;
      const range = getEventTimeRange(event);
      return dateKey === todayKey && range !== null && range.start > nowHours;
    })
    .sort(compareEvents)[0];
  if (!next) return null;
  const dateKey = toDateKey(next.eventDate);
  const range = getEventTimeRange(next);
  return {
    event: next,
    dateKey,
    minutes: dateKey === todayKey && range ? Math.max(1, Math.round((range.start - nowHours) * 60)) : null,
  };
}

// "en 20 min" hoy, "mañana" o "Jue 5 nov".
export function formatNextWhen(next, todayKey) {
  if (next.minutes !== null) return `en ${formatCountdown(next.minutes)}`;
  return daysBetween(todayKey, next.dateKey) === 1 ? "mañana" : formatShortDay(next.dateKey);
}

/**
 * Un evento ya pasó si el último día de su rango es anterior a hoy o, si hoy es ese último día y
 * tiene hora de fin ese día, ya llegó. Los de todo el día (o el último día sin hora de fin) no han
 * pasado mientras hoy esté en su rango.
 */
export function isEventPast(event, todayKey, nowHours) {
  const days = getEventRange(event);
  if (!days) return false;
  if (days.end < todayKey) return true;
  if (days.end > todayKey) return false;
  const range = getEventTimeRange(event, todayKey);
  return range !== null && range.end <= nowHours;
}

// Pasó y sigue en "programado": el diseño lo muestra como "Pasó · sin marcar". No cambia la base.
export function isEventPastUnmarked(event, todayKey, nowHours) {
  return event.status === "programado" && isEventPast(event, todayKey, nowHours);
}

// Agrega isPastUnmarked a cada evento del modelo (Eventos e Inicio).
export function markPastUnmarked(events, todayKey, nowHours) {
  return events.map((event) => ({ ...event, isPastUnmarked: isEventPastUnmarked(event, todayKey, nowHours) }));
}

/**
 * Evento del detalle web cuando todavía no se ha tocado ninguno: el programado que está en curso
 * hoy (o de todo el día de hoy) y, si no hay, el siguiente. Nunca uno que ya pasó: sin ninguno,
 * null.
 */
export function selectDefaultEvent(events, todayKey, nowHours) {
  const current = events
    .filter((event) => (
      event.status === "programado"
      && isInRange(getEventRange(event), todayKey)
      && !isEventPast(event, todayKey, nowHours)
      && (getEventTimeRange(event, todayKey)?.start ?? -1) <= nowHours
    ))
    .sort(compareEvents)[0];
  if (current) return current;
  return selectNextEvent(events, todayKey, nowHours)?.event ?? null;
}

// "24 – 27 dic" o "30 dic – 2 ene".
function formatSpan(days) {
  const from = parseDateKey(days.start);
  const to = parseDateKey(days.end);
  return from.month === to.month
    ? `${from.day} – ${to.day} ${MONTHS_SHORT[to.month]}`
    : `${from.day} ${MONTHS_SHORT[from.month]} – ${to.day} ${MONTHS_SHORT[to.month]}`;
}

/**
 * Línea bajo el título en la vista apilada (Eventos · apilada.png): "12:30 – 2:30 p. m. · Pacho",
 * "Todo el día" o, con varios días, "24 – 27 dic · Todo el día · 4 días" (con hora, la del
 * bloque entero en lugar de "Todo el día"). El lugar va al final cuando existe.
 */
export function formatEventStackLine(event) {
  const days = getEventRange(event);
  const place = event.location?.trim();
  let parts;
  if (isMultiDay(days)) {
    const first = getEventTimeRange(event);
    const count = listRangeKeys(days).length;
    parts = [formatSpan(days), first ? formatClockWithPeriod(first.start) : "Todo el día", `${count} días`];
  } else {
    parts = [formatEventTime(event)];
  }
  if (place) parts.push(place);
  return parts.join(" · ");
}

/**
 * Vista apilada de Eventos (ENTREGA_FASE3 3.4, decisiones de la Parte B):
 * - review: todos los que pasaron sin marcar (isEventPastUnmarked; un cancelado no cuenta).
 * - day: los del día elegido (los que lo tocan en su rango), sin los de review.
 * - week: programados que empiezan del día siguiente al fin de la semana del día elegido (weekStart).
 * - later: programados que empiezan después de esa semana.
 * Los realizados solo aparecen en day (en gris); los cancelados no aparecen (como en selectDayEvents).
 */
export function selectEventAgenda(events, selectedKey, todayKey, nowHours, weekStart = "monday") {
  const weekEnd = getWeekKeys(selectedKey, weekStart)[6];
  const review = events.filter((event) => isEventPastUnmarked(event, todayKey, nowHours)).sort(compareEvents);
  const reviewIds = new Set(review.map((event) => event.id));
  const day = selectDayEvents(events, selectedKey).filter((event) => !reviewIds.has(event.id));
  const upcoming = events
    .filter((event) => event.status === "programado" && !reviewIds.has(event.id))
    .map((event) => ({ event, start: getEventRange(event)?.start || "" }))
    .filter(({ start }) => start > selectedKey)
    .sort((a, b) => compareEvents(a.event, b.event));
  return {
    review,
    day,
    week: upcoming.filter(({ start }) => start <= weekEnd).map(({ event }) => event),
    later: upcoming.filter(({ start }) => start > weekEnd).map(({ event }) => event),
  };
}
