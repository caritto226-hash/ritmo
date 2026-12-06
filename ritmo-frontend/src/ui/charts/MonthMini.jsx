import IconButton from "../primitives/IconButton";
import cx from "../cx";
import { daysInMonth, formatMonthTitle, getWeekdayOrder, makeDateKey, MONTHS, parseDateKey, weekdayIndex } from "../../utils/dates";
import styles from "./Charts.module.css";

// Letra de cada weekday de JS (0 = domingo).
const WEEKDAY_LETTERS = ["D", "L", "M", "X", "J", "V", "S"];

// Variante "calendar": un punto por tipo, en este orden y con su nombre para el lector de pantalla.
const CALENDAR_MARK_LABELS = { task: "tareas", event: "eventos", payment: "pagos", habit: "hábitos cumplidos" };
const DOT_CLASS = { task: "calDotTask", event: "calDotEvent", payment: "calDotPayment", habit: "calDotHabit" };
const BAND_CLASS = { start: "calBandStart", middle: "calBandMiddle", end: "calBandEnd", single: "calBandSingle" };

/**
 * Calendario del mes con navegación. La semana empieza el lunes o el domingo según weekStart
 * (preferencia del usuario).
 * Hoy en lima, el día elegido en negro y un punto en los días con actividad (markedDates: Set).
 * variant "events" (EventosWeb.dc.html): el mes es el h2 de la tarjeta (titleId), flechas de
 * 40 px y puntos teal; markedLabel dice qué marca el punto.
 * variant "calendar" (/calendar, PropCalendarioMes): el mes va centrado entre las flechas, hoy
 * lleva un anillo --accent y cada día recibe de marks (Map dateKey → { dots, band }) un punto por
 * tipo (task, event, payment, habit) y la franja lavanda de lo que dura varios días.
 */
function MonthMini({
  year,
  month,
  selectedKey,
  todayKey,
  markedDates,
  marks,
  onSelect,
  onPrev,
  onNext,
  variant = "default",
  titleId,
  markedLabel = "con actividades",
  weekStart = "monday",
}) {
  const firstWeekday = parseDateKey(makeDateKey(year, month, 1)).weekday;
  const leading = weekdayIndex(firstWeekday, weekStart);
  const weekLetters = getWeekdayOrder(weekStart).map((weekday) => WEEKDAY_LETTERS[weekday]);
  const days = Array.from({ length: daysInMonth(year, month) }, (_, index) => index + 1);
  const isEvents = variant === "events";
  const isCalendar = variant === "calendar";
  const navSize = isEvents ? 40 : 36;
  const prevButton = <IconButton icon="chevronLeft" label="Mes anterior" size={navSize} iconSize={14} variant="soft" strokeWidth={2} onClick={onPrev} />;
  const nextButton = <IconButton icon="chevronRight" label="Mes siguiente" size={navSize} iconSize={14} variant="soft" strokeWidth={2} onClick={onNext} />;

  return (
    <>
      {isCalendar ? (
        <div className={styles.monthHeader}>
          {prevButton}
          <h2 id={titleId} className={styles.calTitle} aria-live="polite">{formatMonthTitle(year, month)}</h2>
          {nextButton}
        </div>
      ) : (
        <div className={styles.monthHeader}>
          {isEvents ? (
            <h2 id={titleId} className={styles.monthTitleCard}>{formatMonthTitle(year, month)}</h2>
          ) : (
            <span className={styles.monthTitle}>{formatMonthTitle(year, month)}</span>
          )}
          <div className={styles.monthNav}>
            {prevButton}
            {nextButton}
          </div>
        </div>
      )}
      <div className={cx(styles.monthGrid, isEvents && styles.monthEvents, isCalendar && styles.calGrid)}>
        {weekLetters.map((letter) => (
          <span key={letter} className={styles.monthWeekday} aria-hidden="true">{letter}</span>
        ))}
        {Array.from({ length: leading }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {days.map((day) => {
          const key = makeDateKey(year, month, day);
          const selected = key === selectedKey;
          const today = key === todayKey;

          if (isCalendar) {
            const mark = marks?.get(key);
            const dots = mark?.dots || [];
            const kindsLabel = dots.map((kind) => CALENDAR_MARK_LABELS[kind]).join(", ");
            return (
              <button
                key={key}
                type="button"
                className={styles.monthCell}
                aria-pressed={selected}
                aria-label={`${day} de ${MONTHS[month]}${kindsLabel ? `, ${kindsLabel}` : ""}${mark?.band ? ", varios días" : ""}${today ? ", hoy" : ""}`}
                onClick={() => onSelect(key)}
              >
                {mark?.band && <span className={cx(styles.calBand, styles[BAND_CLASS[mark.band]])} aria-hidden="true" />}
                <span className={cx(styles.monthDay, styles.calDay, today && styles.calToday, selected && styles.monthSelected)}>{day}</span>
                <span className={styles.calDots} aria-hidden="true">
                  {dots.map((kind) => <span key={kind} className={cx(styles.calDot, styles[DOT_CLASS[kind]])} />)}
                </span>
              </button>
            );
          }

          const marked = markedDates.has(key);
          return (
            <button
              key={key}
              type="button"
              className={styles.monthCell}
              aria-pressed={selected}
              aria-label={`${day} de ${MONTHS[month]}${marked ? `, ${markedLabel}` : ""}${today ? ", hoy" : ""}`}
              onClick={() => onSelect(key)}
            >
              <span className={cx(styles.monthDay, today && styles.monthToday, selected && styles.monthSelected)}>{day}</span>
              <span className={cx(styles.monthDot, marked && (selected ? styles.monthDotSelected : styles.monthDotOn))} />
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * Leyenda del calendario (PropCalendarioMes): un punto por tipo y la franja de varios días.
 * kinds: los tipos visibles con el filtro elegido.
 */
export function CalendarLegend({ kinds = ["task", "event", "payment", "habit"], showBand = true, className }) {
  const names = { task: "Tareas", event: "Eventos", payment: "Pagos", habit: "Hábitos" };
  return (
    <ul className={cx(styles.calLegend, className)} aria-label="Leyenda">
      {kinds.map((kind) => (
        <li key={kind} className={styles.calLegendItem}>
          <span className={cx(styles.calDot, styles[DOT_CLASS[kind]])} aria-hidden="true" />
          {names[kind]}
        </li>
      ))}
      {showBand && (
        <li className={styles.calLegendItem}>
          <span className={styles.calLegendBand} aria-hidden="true" />
          Varios días
        </li>
      )}
    </ul>
  );
}

export default MonthMini;
