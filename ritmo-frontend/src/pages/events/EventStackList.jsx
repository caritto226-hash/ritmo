import ReviewCard from "../../ui/domain/ReviewCard";
import EventDateRow from "../../ui/domain/EventDateRow";
import { isEventDone } from "../../hooks/data/todaySelectors";
import { formatEventStackLine, getEventColor, selectEventAgenda } from "../../hooks/data/eventSelectors";
import { getEventRange } from "../../hooks/data/rangeSelectors";
import { formatAgendaDay, getWeekKeys } from "../../utils/dates";
import styles from "./EventsMobile.module.css";

/**
 * Vista apilada de Eventos (Eventos · apilada.png, ENTREGA_FASE3 3.4 y 4.4): Revisa (pasados sin
 * marcar, con "Marcar realizado" y "No asistí") → día elegido → Esta semana → Más adelante, cada
 * evento con su bloque de fecha (EventDateRow). showReview=false en web, donde Revisa va en la
 * columna derecha.
 */
function EventStackList({ events, selectedKey, todayKey, nowHours, weekStart, onToggle, onMissed, onOpen, isPending, showReview = true, idPrefix = "m" }) {
  const agenda = selectEventAgenda(events, selectedKey, todayKey, nowHours, weekStart);
  const isToday = selectedKey === todayKey;

  const row = (event, dateKey) => (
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

  return (
    <div className={styles.stack}>
      {showReview && agenda.review.length > 0 && (
        <section className={styles.stackGroup} aria-labelledby={`${idPrefix}-revisa`}>
          <h2 id={`${idPrefix}-revisa`} className={`${styles.stackTitle} ${styles.reviewTitle}`}>Revisa</h2>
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

      <section className={styles.stackGroup} aria-labelledby={`${idPrefix}-dia`}>
        <h2 id={`${idPrefix}-dia`} className={styles.stackTitle}>{isToday ? "Hoy" : formatAgendaDay(selectedKey)}</h2>
        {agenda.day.map((event) => row(event, selectedKey))}
        {agenda.day.length === 0 && (
          <p className={styles.stackEmpty}>{isToday ? "No tienes eventos hoy." : "No tienes eventos este día."}</p>
        )}
      </section>

      {agenda.week.length > 0 && (
        <section className={styles.stackGroup} aria-labelledby={`${idPrefix}-semana`}>
          <h2 id={`${idPrefix}-semana`} className={styles.stackTitle}>
            {getWeekKeys(selectedKey, weekStart).includes(todayKey) ? "Esta semana" : "Esa semana"}
          </h2>
          {agenda.week.map((event) => row(event, getEventRange(event).start))}
        </section>
      )}

      {agenda.later.length > 0 && (
        <section className={styles.stackGroup} aria-labelledby={`${idPrefix}-luego`}>
          <h2 id={`${idPrefix}-luego`} className={styles.stackTitle}>Más adelante</h2>
          {agenda.later.map((event) => row(event, getEventRange(event).start))}
        </section>
      )}
    </div>
  );
}

export default EventStackList;
