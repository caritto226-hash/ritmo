import { useState } from "react";
import IconButton from "../primitives/IconButton";
import cx from "../cx";
import usePreferences from "../../hooks/usePreferences";
import { getRangePosition, pickRangeDay, selectMonthCells } from "../../hooks/data/calendarSelectors";
import { formatMonthTitle, getBogotaNow, getWeekdayOrder, MONTHS, parseDateKey, WEEKDAYS } from "../../utils/dates";
import styles from "./RangeCalendar.module.css";

// Letra de cada weekday de JS (0 = domingo), como en Nueva tarea.png: L M X J V S D.
const WEEKDAY_LETTERS = ["D", "L", "M", "X", "J", "V", "S"];

const POSITION_TEXT = { start: ", inicio", end: ", fin", single: "", middle: ", dentro del rango" };

/**
 * Calendario para elegir un día o un rango (ENTREGA_FASE3 §2; extiende DateCalendar con la misma
 * regla de celdas, selectMonthCells). mode "single": value "YYYY-MM-DD" y onChange(dateKey).
 * mode "range": range { start, end } y onChange({ start, end }); edge "start" | "end" fija el
 * extremo del campo activo ("Desde" / "Hasta"); sin edge, dos toques marcan inicio y fin.
 * Inicio y fin van en negro y los días intermedios como franja lavanda. Respeta weekStart.
 */
function RangeCalendar({ mode = "single", value, range, onChange, edge = null, weekStart: weekStartProp, todayKey: todayProp, label, className }) {
  const preferences = usePreferences().preferences;
  const weekStart = weekStartProp || preferences.weekStart;
  const todayKey = todayProp || getBogotaNow().dateKey;
  const selection = mode === "range" ? range : value ? { start: value, end: value } : null;
  const [visible, setVisible] = useState(() => {
    const { year, month } = parseDateKey(selection?.start || todayKey);
    return { year, month };
  });

  const cells = selectMonthCells(visible.year, visible.month, weekStart);
  const letters = getWeekdayOrder(weekStart).map((weekday) => WEEKDAY_LETTERS[weekday]);

  function changeMonth(offset) {
    setVisible(({ year, month }) => {
      const next = month + offset;
      return { year: year + Math.floor(next / 12), month: ((next % 12) + 12) % 12 };
    });
  }

  function pick(dayKey) {
    if (mode === "range") onChange(pickRangeDay(range, dayKey, edge));
    else onChange(dayKey);
  }

  return (
    <section className={cx(styles.calendar, className)} aria-label={label || (mode === "range" ? "Elegir días" : "Elegir fecha")}>
      <header className={styles.header}>
        <IconButton icon="chevronLeft" label="Mes anterior" size={44} variant="ghost" iconSize={18} onClick={() => changeMonth(-1)} />
        <h3 className={styles.title} aria-live="polite">{formatMonthTitle(visible.year, visible.month)}</h3>
        <IconButton icon="chevronRight" label="Mes siguiente" size={44} variant="ghost" iconSize={18} onClick={() => changeMonth(1)} />
      </header>
      <div className={styles.grid}>
        {letters.map((letter, index) => (
          <span key={index} className={styles.weekday} aria-hidden="true">{letter}</span>
        ))}
        {cells.map((cell) => {
          if (!cell.key) return <span key={cell.id} className={styles.empty} aria-hidden="true" />;
          const position = getRangePosition(selection, cell.key);
          const { weekday } = parseDateKey(cell.key);
          const edgeDay = position === "start" || position === "end" || position === "single";
          return (
            <span key={cell.key} className={cx(styles.cell, position && styles[`band_${position}`])}>
              <button
                type="button"
                aria-pressed={edgeDay}
                aria-current={cell.key === todayKey ? "date" : undefined}
                aria-label={`${WEEKDAYS[weekday]} ${cell.day} de ${MONTHS[visible.month]} de ${visible.year}${position ? POSITION_TEXT[position] : ""}`}
                className={cx(styles.day, edgeDay && styles.selected, cell.key === todayKey && styles.today)}
                onClick={() => pick(cell.key)}
              >
                {cell.day}
              </button>
            </span>
          );
        })}
      </div>
    </section>
  );
}

export default RangeCalendar;
