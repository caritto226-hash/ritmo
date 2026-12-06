import { useState } from "react";
import { CirclePill, MobilePageTitle } from "../../ui/shell/MobileShell";
import Icon from "../../ui/icons/Icon";
import WeekStrip from "../../ui/charts/WeekStrip";
import VerticalTimeline from "../../ui/charts/VerticalTimeline";
import TaskPill from "../../ui/domain/TaskPill";
import ReviewCard from "../../ui/domain/ReviewCard";
import EventDateRow from "../../ui/domain/EventDateRow";
import ViewToggle from "../../ui/primitives/ViewToggle";
import EmptyState from "../../ui/primitives/EmptyState";
import { getEventRange } from "../../hooks/data/rangeSelectors";
import { isEventCanceled, isEventDone, selectDayEvents } from "../../hooks/data/todaySelectors";
import { selectWeekDays } from "../../hooks/data/taskSelectors";
import {
  formatEventRangeDay,
  formatEventStackLine,
  formatNextWhen,
  getEventColor,
  selectEventAgenda,
  selectEventDates,
  selectGridDay,
  selectNextEvent,
} from "../../hooks/data/eventSelectors";
import { FEATURES } from "../../constants/features";
import { formatAgendaDay, formatLongDate, getWeekKeys } from "../../utils/dates";
import styles from "./EventsMobile.module.css";

function toggleLabel(event) {
  return `${isEventDone(event) ? "Marcar programado" : "Marcar realizado"}: ${event.title}`;
}

// "Día 2 de 3" delante del lugar en la línea de tiempo y en "Todo el día" (#35).
function withRangeDay(event, dateKey, text) {
  const rangeDay = formatEventRangeDay(event, dateKey);
  return [rangeDay, text].filter(Boolean).join(" · ");
}

/**
 * Eventos móvil (Eventos · apilada.png y la vista por horas). La barra superior y el Fab ("Nuevo
 * evento") los pone MainLayout. view: "hours" | "stack" (preferencia eventsView).
 * Apilada: Revisa (pasados sin marcar, con "Marcar realizado" y "No asistí") → día elegido → Esta
 * semana → Más adelante. Por horas: Siguiente, Todo el día y la línea de tiempo; sin eventos con
 * hora, EmptyState con "Ver las 24 h".
 */
function EventsMobile({
  events,
  weekStart,
  loading,
  error,
  todayKey,
  selectedKey,
  now,
  view,
  onViewChange,
  onSelectDay,
  onPickDate,
  onToggle,
  onMissed,
  isPending,
  onOpen,
}) {
  const [allHours, setAllHours] = useState(false);
  const isToday = selectedKey === todayKey;
  const dayEvents = selectDayEvents(events, selectedKey);
  const doneCount = dayEvents.filter(isEventDone).length;
  const { timed, allDay } = selectGridDay(events, selectedKey);
  const next = selectNextEvent(events, todayKey, now.hours);
  const agenda = selectEventAgenda(events, selectedKey, todayKey, now.hours, weekStart);

  const timeline = timed.map(({ event, start, end }) => {
    const done = isEventDone(event);
    const place = event.location || event.category?.name || "Sin ubicación";
    return {
      key: event.id,
      title: event.title,
      meta: withRangeDay(event, selectedKey, done ? `Realizado · ${place}` : place),
      start,
      end,
      done,
      canceled: isEventCanceled(event),
      color: getEventColor(event),
      disabled: isPending(event.id),
      onToggle: () => onToggle(event),
      onOpen: () => onOpen(event),
      toggleLabel: toggleLabel(event),
      openLabel: `Ver detalles de ${event.title}`,
    };
  });

  const stackRow = (event, dateKey) => (
    <EventDateRow
      key={event.id}
      title={event.title}
      dateKey={dateKey}
      line={formatEventStackLine(event)}
      color={getEventColor(event)}
      done={isEventDone(event)}
      onOpen={() => onOpen(event)}
    />
  );

  const dayLabel = isToday ? "Hoy" : formatAgendaDay(selectedKey);

  return (
    <>
      <MobilePageTitle
        title="Mis eventos"
        subtitle={formatLongDate(selectedKey)}
        action={FEATURES.calendar ? <CirclePill icon="calendar" onClick={onPickDate}>Calendario</CirclePill> : null}
      />

      <WeekStrip
        days={selectWeekDays(selectedKey, weekStart)}
        selectedKey={selectedKey}
        todayKey={todayKey}
        markedDates={selectEventDates(events)}
        markedLabel="con eventos"
        onSelect={onSelectDay}
      />

      <ViewToggle value={view} onChange={onViewChange} label="Vista de eventos" />

      {error && <p role="alert" className={styles.alert}>{error}</p>}

      {loading ? (
        <p role="status" className={styles.loading}>Cargando tus eventos…</p>
      ) : view === "stack" ? (
        <div className={styles.stack}>
          {agenda.review.length > 0 && (
            <section className={styles.stackGroup} aria-labelledby="m-revisa">
              <h2 id="m-revisa" className={`${styles.stackTitle} ${styles.reviewTitle}`}>Revisa</h2>
              {agenda.review.map((event) => (
                <ReviewCard
                  key={event.id}
                  title={event.title}
                  date={getEventRange(event)?.end}
                  disabled={isPending(event.id)}
                  onDone={() => onToggle(event)}
                  onMissed={() => onMissed(event)}
                />
              ))}
            </section>
          )}

          <section className={styles.stackGroup} aria-labelledby="m-dia">
            <h2 id="m-dia" className={styles.stackTitle}>{dayLabel}</h2>
            {agenda.day.map((event) => stackRow(event, selectedKey))}
            {agenda.day.length === 0 && (
              <p className={styles.stackEmpty}>{isToday ? "No tienes eventos hoy." : "No tienes eventos este día."}</p>
            )}
          </section>

          {agenda.week.length > 0 && (
            <section className={styles.stackGroup} aria-labelledby="m-semana">
              <h2 id="m-semana" className={styles.stackTitle}>
                {getWeekKeys(selectedKey, weekStart).includes(todayKey) ? "Esta semana" : "Esa semana"}
              </h2>
              {agenda.week.map((event) => stackRow(event, getEventRange(event).start))}
            </section>
          )}

          {agenda.later.length > 0 && (
            <section className={styles.stackGroup} aria-labelledby="m-luego">
              <h2 id="m-luego" className={styles.stackTitle}>Más adelante</h2>
              {agenda.later.map((event) => stackRow(event, getEventRange(event).start))}
            </section>
          )}
        </div>
      ) : (
        <>
          <div className={styles.next}>
            <span className={styles.nextIcon} aria-hidden="true">
              <Icon name="clockSm" size={18} strokeWidth={2} />
            </span>
            <span className={styles.nextText}>
              <span className={styles.nextKicker}>Siguiente{next ? ` · ${formatNextWhen(next, todayKey)}` : ""}</span>
              <span className={styles.nextTitle}>{next ? next.event.title : "Sin eventos próximos"}</span>
            </span>
            <span className={styles.nextCount}>{doneCount}/{dayEvents.length} realizados</span>
          </div>

          {allDay.length > 0 && (
            <section className={styles.group} aria-labelledby="m-todoeldia">
              <h2 id="m-todoeldia" className={styles.groupTitle}>Todo el día</h2>
              <div className={styles.pills}>
                {allDay.map((event) => (
                  <TaskPill
                    key={event.id}
                    variant="mobile"
                    tone={isEventCanceled(event) ? "canceled" : undefined}
                    title={withRangeDay(event, selectedKey, event.title)}
                    done={isEventDone(event)}
                    color={getEventColor(event)}
                    disabled={isPending(event.id)}
                    toggleLabel={toggleLabel(event)}
                    onToggle={() => onToggle(event)}
                    onOpen={() => onOpen(event)}
                  />
                ))}
              </div>
            </section>
          )}

          {timeline.length > 0 || allHours ? (
            <VerticalTimeline
              items={timeline}
              now={isToday ? now.hours : null}
              startHour={allHours ? 0 : 7}
              endHour={allHours ? 24 : 20}
              emptyText="No hay eventos con hora este día."
            />
          ) : (
            <EmptyState
              framed
              icon="clock"
              title={isToday ? "No hay eventos con hora hoy" : "No hay eventos con hora este día"}
              message="Cuando agregues uno, verás tu día por horas aquí."
              actions={[{ label: "Ver las 24 h", icon: "clock", onClick: () => setAllHours(true) }]}
            />
          )}
        </>
      )}
    </>
  );
}

export default EventsMobile;
