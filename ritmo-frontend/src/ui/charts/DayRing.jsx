import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./DayRing.module.css";

/**
 * Día de la semana de Hábitos (ENTREGA_FASE3 §2, Hábitos.png). state:
 * "done" (cumplido: círculo --teal con check) · "normal" (aro gris) · "future" (aún no llega:
 * borde punteado). selected (día elegido) lo rellena de negro; si además está cumplido, con el
 * check. Nunca un aro negro para "cumplido". Con onSelect es un botón (aria-pressed = elegido).
 */
function DayRing({ day, state = "normal", selected = false, onSelect, disabled = false, ariaLabel, className }) {
  const done = state === "done";
  const content = done ? <Icon name="check" size={18} strokeWidth={2.4} /> : day;
  const classes = cx(styles.ring, styles[state], selected && styles.selected, className);

  if (!onSelect) {
    return <span role="img" aria-label={ariaLabel} className={classes}>{content}</span>;
  }
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cx(classes, styles.button)}
    >
      {content}
    </button>
  );
}

const LEGEND = [
  { state: "done", label: "Cumplido" },
  { state: "selected", label: "Día elegido" },
  { state: "future", label: "Aún no llega" },
];

// Leyenda bajo la semana: Cumplido · Día elegido · Aún no llega.
export function DayRingLegend({ className }) {
  return (
    <ul className={cx(styles.legend, className)}>
      {LEGEND.map((item) => (
        <li key={item.state} className={styles.legendItem}>
          <span className={cx(styles.swatch, styles[`swatch_${item.state}`])} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

export default DayRing;
