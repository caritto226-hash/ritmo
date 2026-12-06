import IconButton from "../primitives/IconButton";
import cx from "../cx";
import { getInkOnColor, isHexColor } from "../../utils/color";
import { formatMonthTitle, getWeekdayOrder, MONTHS } from "../../utils/dates";
import { selectMonthCells } from "../../hooks/data/calendarSelectors";
import styles from "./MonthBoard.module.css";

// Encabezado de cada weekday de JS (0 = domingo).
const WEEKDAY_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const KIND_NAMES = { task: "tarea", event: "evento", payment: "pago", habit: "hábito" };

function labelStyle(label) {
  if (isHexColor(label.color)) return { "--board-label": label.color, "--board-ink": getInkOnColor(label.color) };
  return { "--board-label": `var(--cal-label-${label.kind})`, "--board-ink": "var(--text)" };
}

/**
 * Rejilla grande del mes (/calendar web, WPropCalendario). Cada día muestra hasta 3 etiquetas
 * cortas del color de su categoría (título con "…") y "+N más"; lo que dura varios días lleva su
 * texto el primer día de cada semana y una barra los demás. labels: Map dateKey → { labels, more }
 * (selectMonthLabels). Hoy con anillo --accent, el día elegido en negro; los huecos antes del 1,
 * grises. toolbar: filtros a la derecha del mes. titleId: id del h2 del mes.
 */
function MonthBoard({ year, month, labels, selectedKey, todayKey, onSelect, onPrev, onNext, weekStart = "monday", toolbar, titleId }) {
  const cells = selectMonthCells(year, month, weekStart);
  const weekdays = getWeekdayOrder(weekStart).map((weekday) => WEEKDAY_SHORT[weekday]);

  return (
    <div className={styles.board}>
      <div className={styles.header}>
        <div className={styles.nav}>
          <IconButton icon="chevronLeft" label="Mes anterior" size={40} iconSize={14} variant="soft" strokeWidth={2} onClick={onPrev} />
          <h2 id={titleId} className={styles.title} aria-live="polite">{formatMonthTitle(year, month)}</h2>
          <IconButton icon="chevronRight" label="Mes siguiente" size={40} iconSize={14} variant="soft" strokeWidth={2} onClick={onNext} />
        </div>
        {toolbar && <div className={styles.toolbar}>{toolbar}</div>}
      </div>
      <div className={styles.grid}>
        {weekdays.map((name) => <span key={name} className={styles.weekday} aria-hidden="true">{name}</span>)}
        {cells.map((cell) => {
          if (!cell.key) return <span key={cell.id} className={styles.blank} aria-hidden="true" />;
          const day = labels?.get(cell.key) || { labels: [], more: 0 };
          const selected = cell.key === selectedKey;
          const today = cell.key === todayKey;
          const count = day.labels.length + day.more;
          const summary = day.labels.map((label) => `${KIND_NAMES[label.kind]} ${label.title}`).join(", ");
          return (
            <button
              key={cell.key}
              type="button"
              className={cx(styles.cell, selected && styles.cellSelected)}
              aria-pressed={selected}
              aria-label={`${cell.day} de ${MONTHS[month]}${today ? ", hoy" : ""}${count ? `: ${summary}${day.more ? `, y ${day.more} más` : ""}` : ""}`}
              onClick={() => onSelect(cell.key)}
            >
              <span className={cx(styles.day, today && styles.today, selected && styles.selected)}>{cell.day}</span>
              <span className={styles.labels} aria-hidden="true">
                {day.labels.map((label) => (label.bar ? (
                  <span key={label.key} className={styles.bar} style={labelStyle(label)} />
                ) : (
                  <span key={label.key} className={cx(styles.label, label.done && styles.labelDone)} style={labelStyle(label)}>
                    {label.title}
                  </span>
                )))}
                {day.more > 0 && <span className={styles.more}>+{day.more} más</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default MonthBoard;
