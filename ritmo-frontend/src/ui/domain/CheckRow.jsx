import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./CheckRow.module.css";

/**
 * Fila de los resúmenes del Inicio (Tareas de hoy de Inicio.dc.html): círculo de check, título y
 * una línea de detalle. Toda la fila es el botón (48 px de alto). Sin onToggle es solo lectura y
 * no lleva círculo (por ejemplo, los hábitos de mañana).
 * metaLate pinta el detalle como vencido (morado --text-late, 600). Completado = gris con check negro.
 * highlight: caja con borde --text-late (tarea vencida del widget Tareas web, ENTREGA_FASE3 4.2).
 */
function CheckRow({ title, meta, metaLate = false, done = false, disabled = false, highlight = false, onToggle, toggleLabel }) {
  const copy = (
    <span className={styles.copy}>
      <span className={styles.title}>{title}</span>
      {meta && <span className={cx(styles.meta, metaLate && styles.late)}>{meta}</span>}
    </span>
  );

  if (!onToggle) return <div className={cx(styles.row, styles.readOnly)}>{copy}</div>;

  return (
    <button
      type="button"
      className={cx(styles.row, done && styles.done, highlight && styles.highlight)}
      aria-pressed={done}
      aria-label={toggleLabel}
      disabled={disabled}
      onClick={onToggle}
    >
      <span className={styles.check} aria-hidden="true">
        {done && <Icon name="check" size={13} strokeWidth={3} />}
      </span>
      {copy}
    </button>
  );
}

export default CheckRow;
