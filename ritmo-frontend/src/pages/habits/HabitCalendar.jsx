import WeekRings from "../../ui/charts/WeekRings";
import { selectHabitCalendar } from "../../hooks/data/habitSelectors";
import { formatWeekRange } from "../../utils/dates";

/**
 * Calendario de Hábitos (móvil y web): WeekRings seleccionable con la cabecera "‹ 15 nov – 21 nov ›".
 * Tocar un día anterior lo elige (onSelectDate); los futuros están bloqueados y la flecha › se
 * bloquea en la semana actual. previewWeek: % del mockup en la vista previa de diseño.
 */
function HabitCalendar({ todayHabits, log, weekKeys, todayKey, selectedDate, onSelectDate, previewWeek }) {
  const { days, nav } = selectHabitCalendar({ todayHabits, log, weekKeys, todayKey, selectedDate, previewWeek });
  if (!nav) return null;

  return (
    <WeekRings
      days={days}
      onSelect={onSelectDate}
      nav={{
        label: formatWeekRange(nav.from, nav.to),
        onPrev: () => onSelectDate(nav.prev),
        onNext: () => nav.next && onSelectDate(nav.next),
        nextDisabled: !nav.next,
      }}
    />
  );
}

export default HabitCalendar;
