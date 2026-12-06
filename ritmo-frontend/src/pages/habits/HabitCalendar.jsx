import IconButton from "../../ui/primitives/IconButton";
import DayRing, { DayRingLegend } from "../../ui/charts/DayRing";
import { selectHabitCalendar } from "../../hooks/data/habitSelectors";
import { formatWeekRange } from "../../utils/dates";
import styles from "./HabitCalendar.module.css";

/**
 * Calendario de Hábitos (móvil y web, Hábitos.png): cabecera "‹ 30 nov – 6 dic ›", la semana con
 * DayRing (Cumplido = teal con check · Día elegido = negro · Aún no llega = punteado · normal =
 * aro gris) y la leyenda. Tocar un día anterior lo elige (onSelectDate); los futuros están
 * bloqueados y la flecha › se bloquea en la semana actual. Respeta weekStart (weekKeys).
 * previewWeek: % del mockup en la vista previa de diseño.
 */
function HabitCalendar({ todayHabits, log, weekKeys, todayKey, selectedDate, onSelectDate, previewWeek }) {
  const { days, nav } = selectHabitCalendar({ todayHabits, log, weekKeys, todayKey, selectedDate, previewWeek });
  if (!nav) return null;
  const label = formatWeekRange(nav.from, nav.to);

  return (
    <div className={styles.calendar}>
      <div className={styles.nav}>
        <IconButton icon="chevronLeft" label="Semana anterior" size={44} variant="ghost" strokeWidth={2} onClick={() => onSelectDate(nav.prev)} />
        <p className={styles.navLabel} aria-live="polite">{label}</p>
        <IconButton
          icon="chevronRight"
          label="Semana siguiente"
          size={44}
          variant="ghost"
          strokeWidth={2}
          disabled={!nav.next}
          onClick={() => nav.next && onSelectDate(nav.next)}
        />
      </div>
      <ul className={styles.week} aria-label={`Semana ${label}`}>
        {days.map((day) => {
          let state = "normal";
          if (day.disabled) state = "future";
          else if (day.value >= 1) state = "done";
          return (
            <li key={day.key} className={styles.day}>
              <span className={styles.letter} aria-hidden="true">{day.letter}</span>
              <DayRing
                day={day.number}
                state={state}
                selected={day.selected}
                disabled={day.disabled}
                ariaLabel={day.ariaLabel}
                onSelect={() => onSelectDate(day.key)}
              />
            </li>
          );
        })}
      </ul>
      <DayRingLegend />
    </div>
  );
}

export default HabitCalendar;
