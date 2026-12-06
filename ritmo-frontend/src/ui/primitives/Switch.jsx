import cx from "../cx";
import styles from "./Switch.module.css";

/**
 * Interruptor de una fila ("Sin hora" en Nueva tarea, "Todo el día" en Nuevo evento; Nueva
 * tarea.png). role="switch" con aria-checked; toda la fila es el área táctil (≥ 44 px).
 */
function Switch({ label, checked, onChange, disabled = false, className }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={cx(styles.row, className)}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.label}>{label}</span>
      <span className={cx(styles.track, checked && styles.on)} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
    </button>
  );
}

export default Switch;
