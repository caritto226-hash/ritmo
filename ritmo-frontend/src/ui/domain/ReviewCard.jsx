import PillButton from "../primitives/PillButton";
import cx from "../cx";
import { parseDateKey, toDateKey, WEEKDAYS_SHORT } from "../../utils/dates";
import styles from "./ReviewCard.module.css";

/**
 * Evento que ya pasó sin marcarse (ENTREGA_FASE3 §2; la página lo elige con isPastUnmarked).
 * Borde punteado lavanda, bloque de fecha, "Pasó · sin marcar" y dos acciones: Marcar realizado
 * (onDone) y No asistí (onMissed). compact es la versión de la tarjeta de Eventos del Inicio web.
 */
function ReviewCard({ title, date, onDone, onMissed, disabled = false, compact = false, className }) {
  const dateKey = toDateKey(date);
  const parts = dateKey ? parseDateKey(dateKey) : null;

  return (
    <article className={cx(styles.card, compact && styles.compact, className)}>
      <div className={styles.head}>
        {parts && (
          <span className={styles.date} aria-hidden="true">
            <span className={styles.weekday}>{WEEKDAYS_SHORT[parts.weekday]}</span>
            <span className={styles.day}>{parts.day}</span>
          </span>
        )}
        <div className={styles.text}>
          <h3 className={styles.title}>{title}</h3>
          <span className={styles.status}>Pasó · sin marcar</span>
        </div>
      </div>
      <div className={styles.actions}>
        <PillButton variant="accent" size={compact ? "sm" : "md"} icon="check" onClick={onDone} disabled={disabled}>
          Marcar realizado
        </PillButton>
        <PillButton variant="soft" size={compact ? "sm" : "md"} onClick={onMissed} disabled={disabled}>
          No asistí
        </PillButton>
      </div>
    </article>
  );
}

export default ReviewCard;
