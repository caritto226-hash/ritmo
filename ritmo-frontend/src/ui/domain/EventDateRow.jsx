import cx from "../cx";
import { getInkOnColor } from "../../utils/color";
import { parseDateKey, WEEKDAYS_SHORT } from "../../utils/dates";
import styles from "./EventDateRow.module.css";

/**
 * Evento de la vista apilada (Eventos · apilada.png): bloque de fecha con el color de la categoría
 * (día de la semana y número), título y una línea "hora · lugar" o "24 – 27 dic · Todo el día ·
 * 4 días". dateKey: el día que se muestra en el bloque. done: gris, nunca tachado.
 * onOpen hace de la fila un botón que abre el detalle.
 */
function EventDateRow({ title, dateKey, line, color, done = false, onOpen, className }) {
  const { day, weekday } = parseDateKey(dateKey);
  const Tag = onOpen ? "button" : "div";

  return (
    <Tag
      {...(onOpen ? { type: "button", onClick: onOpen } : {})}
      className={cx(styles.row, onOpen && styles.button, done && styles.done, className)}
    >
      <span
        className={styles.date}
        style={done ? undefined : { "--date-bg": color, "--date-ink": getInkOnColor(color) }}
        aria-hidden="true"
      >
        <span className={styles.weekday}>{WEEKDAYS_SHORT[weekday]}</span>
        <span className={styles.day}>{day}</span>
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{title}</span>
        {line && <span className={styles.line}>{done ? `Realizado · ${line}` : line}</span>}
      </span>
    </Tag>
  );
}

export default EventDateRow;
