import { useState } from "react";
import { usePageState } from "../../ui/shell/ShellContext";
import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card, { CardHeader } from "../../ui/primitives/Card";
import PillButton from "../../ui/primitives/PillButton";
import SegmentedControl from "../../ui/primitives/SegmentedControl";
import WeekCalendarGrid from "../../ui/charts/WeekCalendarGrid";
import ReviewCard from "../../ui/domain/ReviewCard";
import EventStackList from "./EventStackList";
import EventDetailCard from "../../ui/domain/EventDetailCard";
import { getEventTimeRange, isEventCanceled, isEventDone } from "../../hooks/data/todaySelectors";
import { getEventRange, isMultiDay } from "../../hooks/data/rangeSelectors";
import {
  formatCountdown,
  formatEventClockRange,
  formatEventStackLine,
  formatEventTime,
  getEventColor,
  selectDefaultEvent,
  selectEventStats,
  selectGridDay,
  selectHourRange,
  selectUpcoming,
  selectWeekKeys,
} from "../../hooks/data/eventSelectors";
import {
  formatDayPill,
  formatLongDate,
  formatShortDay,
  formatWeekRange,
  formatWeekTitle,
  parseDateKey,
  toDateKey,
  WEEKDAYS_SHORT,
} from "../../utils/dates";
import { EVENTS_PREVIEW } from "./eventsPreview";
import { FEATURES } from "../../constants/features";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import styles from "./EventsWeb.module.css";

// Fila "Recordatorio" del detalle: sin respaldo en la API; oculta mientras la bandera esté apagada.
const REMINDER = FEATURES.eventReminder ? (EVENTS_PREVIEW?.reminder ?? null) : undefined;

const VIEWS = [
  { value: "day", label: "Día" },
  { value: "week", label: "Semana" },
  { value: "stack", label: "Apilada" },
];

function shortDay(dateKey) {
  const { day, weekday } = parseDateKey(dateKey);
  return `${WEEKDAYS_SHORT[weekday]} ${day}`;
}

/**
 * Eventos web (Eventos web.png, ENTREGA_FASE3 4.4). Las cifras junto al título son de la semana de
 * hoy, sin deltas "—". Segmento Día / Semana / Apilada: "Apilada" es la preferencia eventsView
 * ("stack"); Día y Semana son la vista "hours". La semana entra completa (minWidth 560). A la
 * derecha: Revisa (pasados sin marcar) → tarjeta negra del evento elegido o el siguiente → Más
 * adelante.
 */
function EventsWeb({
  events,
  weekStart,
  loading,
  error,
  onRetry,
  todayKey,
  selectedKey,
  now,
  view: eventsView,
  onViewChange,
  onPickDate,
  onToggle,
  onMissed,
  onCancel,
  onRestore,
  isPending,
  onOpen,
  onCreate,
}) {
  const [hoursView, setHoursView] = usePageState("web.view", "week");
  const [pickedId, setPickedId] = useState(null);
  const view = eventsView === "stack" ? "stack" : hoursView;

  function changeView(value) {
    if (value === "stack") {
      onViewChange("stack");
      return;
    }
    setHoursView(value);
    onViewChange("hours");
  }

  const dayKeys = view === "week" ? selectWeekKeys(selectedKey, weekStart) : [selectedKey];
  const gridDays = dayKeys.map((key) => ({ key, ...selectGridDay(events, key) }));
  const hourRange = selectHourRange(gridDays);
  const stats = selectEventStats(events, todayKey, weekStart);
  const picked = events.find((event) => event.id === pickedId);
  const selected = picked || selectDefaultEvent(events, todayKey, now.hours);
  const review = events.filter((event) => event.isPastUnmarked);
  const upcoming = selectUpcoming(events, todayKey, 4).filter((event) => event.id !== selected?.id).slice(0, 3);

  function blockFor(event, extra) {
    const done = isEventDone(event);
    const canceled = isEventCanceled(event);
    const dateKey = toDateKey(event.eventDate);
    const state = done ? ", realizado" : canceled ? ", cancelado" : "";
    return {
      key: event.id,
      title: event.title,
      done,
      canceled,
      selected: selected?.id === event.id,
      color: getEventColor(event),
      onSelect: () => setPickedId(event.id),
      ariaLabel: `${event.title}, ${shortDay(dateKey)}, ${formatEventTime(event)}${state}`,
      ...extra,
    };
  }

  const days = gridDays.map((day) => {
    const { day: number, weekday } = parseDateKey(day.key);
    return {
      key: day.key,
      label: WEEKDAYS_SHORT[weekday],
      number,
      today: day.key === todayKey,
      selected: day.key === selectedKey,
      timed: day.timed.map((entry) => blockFor(entry.event, {
        range: isEventCanceled(entry.event) ? "Cancelado" : formatEventClockRange(entry.event, day.key),
        start: entry.start,
        end: entry.end,
        column: entry.column,
        columns: entry.columns,
      })),
      allDay: day.allDay.map((event) => blockFor(event)),
    };
  });

  const titleStats = [
    { value: stats.week, label: "Esta semana" },
    { value: stats.todayLeft, delta: "hoy", label: "Por asistir" },
    { value: review.length, label: "Por revisar" },
  ];

  const pillLabel = view === "week" ? formatWeekRange(dayKeys[0], dayKeys[6]) : formatDayPill(selectedKey);

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Eventos" }]}
          title="Mis eventos"
          stats={titleStats}
          actions={
            <>
              <SegmentedControl label="Vista" value={view} onChange={changeView} options={VIEWS} />
              <PillButton icon="calendar" trailingIcon="chevronDown" onClick={onPickDate} aria-label={`${view === "week" ? "Semana" : "Día"}: ${pillLabel}. Cambiar día`}>
                {pillLabel}
              </PillButton>
            </>
          }
        />
      </ShellTitle>

      {error && !loading && (
        <ErrorState compact what="eventos" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}

      {loading ? (
        <Skeleton label="Cargando tus eventos…" week={false} rows={4} />
      ) : (
        <div className={styles.layout}>
          {view === "stack" ? (
            <Card aria-labelledby="h-stack" className={styles.calendar}>
              <CardHeader titleId="h-stack" className={styles.cardHeader} title="Apilada" meta="Toca un evento para ver el detalle" />
              <EventStackList
                idPrefix="w"
                events={events}
                selectedKey={selectedKey}
                todayKey={todayKey}
                nowHours={now.hours}
                weekStart={weekStart}
                onToggle={onToggle}
                onMissed={onMissed}
                onOpen={onOpen}
                isPending={isPending}
                showReview={false}
              />
            </Card>
          ) : (
          <Card aria-labelledby="h-cal" className={styles.calendar}>
            <CardHeader
              titleId="h-cal"
              className={styles.cardHeader}
              title={view === "week" ? formatWeekTitle(dayKeys[0]) : formatLongDate(selectedKey)}
              meta="Toca un evento para ver el detalle"
            />
            <WeekCalendarGrid
              days={days}
              startHour={hourRange.start}
              endHour={hourRange.end}
              now={dayKeys.includes(todayKey) ? now.hours : null}
              minWidth={view === "week" ? 560 : 360}
              focusKey={dayKeys.includes(todayKey) ? todayKey : selectedKey}
              emptyText={view === "week" ? "No hay eventos esta semana." : "No hay eventos este día."}
            />
          </Card>
          )}

          <div className={styles.side}>
            {review.length > 0 && (
              <Card aria-labelledby="h-revisa" className={styles.review}>
                <h2 id="h-revisa" className={styles.reviewTitle}>Revisa</h2>
                {review.map((event) => (
                  <ReviewCard
                    key={event.id}
                    compact
                    title={event.title}
                    date={getEventRange(event)?.end}
                    disabled={isPending(event.id)}
                    onDone={() => onToggle(event)}
                    onMissed={() => onMissed(event)}
                  />
                ))}
              </Card>
            )}

            {selected ? (
              <SelectedEventCard
                key={selected.id}
                event={selected}
                todayKey={todayKey}
                nowHours={now.hours}
                inView={dayKeys.includes(toDateKey(selected.eventDate))}
                disabled={isPending(selected.id)}
                onToggle={() => onToggle(selected)}
                onCancel={() => onCancel(selected)}
                onRestore={() => onRestore(selected)}
                onEdit={() => onOpen(selected)}
              />
            ) : (
              // Sin evento en curso ni próximo (nunca se elige uno que ya pasó).
              <EventDetailCard
                titleId="h-det"
                kicker={events.length > 0 ? "Sin próximos" : "Sin eventos"}
                title={events.length > 0 ? "No tienes eventos próximos" : "Aún no tienes eventos"}
                reminder={REMINDER}
                empty
                onEmptyAction={onCreate}
              />
            )}

            <Card aria-labelledby="h-prox" className={styles.upcoming}>
              <h2 id="h-prox" className={styles.upcomingTitle}>Más adelante</h2>
              {upcoming.map((event) => (
                <button key={event.id} type="button" className={styles.laterRow} onClick={() => setPickedId(event.id)}>
                  <span className={styles.upcomingName}>{event.title}</span>
                  <span className={styles.upcomingMeta}>
                    {isMultiDay(getEventRange(event))
                      ? formatEventStackLine(event)
                      : `${formatShortDay(toDateKey(event.eventDate))} · ${formatEventStackLine(event)}`}
                  </span>
                </button>
              ))}
              {upcoming.length === 0 && <p className={styles.empty}>No hay más eventos programados.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}

// Tarjeta negra del evento elegido. inView: si el evento está en los días visibles basta "Dom 1";
// si no, se agrega el mes ("Dom 1 nov").
function SelectedEventCard({ event, todayKey, nowHours, inView, disabled, onToggle, onCancel, onRestore, onEdit }) {
  const done = isEventDone(event);
  const canceled = isEventCanceled(event);
  const dateKey = toDateKey(event.eventDate);
  const range = getEventTimeRange(event);
  const minutes = dateKey === todayKey && range ? Math.round((range.start - nowHours) * 60) : 0;
  let kicker = "Programado";
  if (canceled) kicker = "Cancelado";
  else if (done) kicker = "Realizado";
  else if (event.isPastUnmarked) kicker = "Pasó · sin marcar";
  else if (minutes > 0) kicker = `Empieza en ${formatCountdown(minutes)}`;

  return (
    <EventDetailCard
      titleId="h-det"
      kicker={kicker}
      category={{ label: event.category?.name || "Sin categoría", color: getEventColor(event) }}
      title={event.title}
      // Varios días: formatEventTime ya trae las fechas ("Vie 4 dic 9:00 a. m. – Dom 6 dic …").
      when={isMultiDay(getEventRange(event))
        ? formatEventTime(event)
        : `${inView ? shortDay(dateKey) : formatShortDay(dateKey)} · ${formatEventTime(event)}`}
      place={event.location || "Sin ubicación"}
      reminder={REMINDER}
      done={done}
      canceled={canceled}
      disabled={disabled}
      onToggle={onToggle}
      onCancel={onCancel}
      onRestore={onRestore}
      onEdit={onEdit}
      editLabel={`Editar, duplicar o eliminar: ${event.title}`}
    />
  );
}

export default EventsWeb;
