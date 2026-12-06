import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./NextReminderCard.module.css";

/**
 * Tarjeta única de recordatorios de Hábitos: variant "web" (HabitosWeb.dc.html, campana lima) o
 * "mobile" (Habitos.dc.html, campana lila).
 * - Con recordatorio: tarjeta negra "Próximo recordatorio" + "Editar" (onEdit).
 * - Sin recordatorios (empty): tarjeta blanca "Sin recordatorios · Agrega una hora a un hábito
 *   para que te avise" + "Agregar" (onAdd; ENTREGA_FASE3 3.5). Sin onAdd no se muestra el botón.
 */
function NextReminderCard({ variant = "web", titleId, title, onEdit, editLabel, empty = false, onAdd, addLabel }) {
  const isWeb = variant === "web";
  const Title = isWeb ? "h2" : "span";

  if (empty) {
    return (
      <section aria-labelledby={titleId} className={cx(styles.card, styles.empty, isWeb ? styles.web : styles.mobile)}>
        <span className={styles.icon} aria-hidden="true">
          <Icon name="bell" size={20} strokeWidth={isWeb ? 1.8 : 2} />
        </span>
        <div className={styles.copy}>
          <Title id={titleId} className={styles.emptyTitle}>Sin recordatorios</Title>
          <span className={styles.emptyText}>Agrega una hora a un hábito para que te avise.</span>
        </div>
        {onAdd && (
          <button type="button" className={styles.add} onClick={onAdd} aria-label={addLabel}>
            Agregar
          </button>
        )}
      </section>
    );
  }

  return (
    <section aria-labelledby={titleId} className={cx(styles.card, isWeb ? styles.web : styles.mobile)}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name="bell" size={20} strokeWidth={isWeb ? 1.8 : 2} />
      </span>
      <div className={styles.copy}>
        <span className={styles.kicker}>Próximo recordatorio</span>
        <Title id={titleId} className={styles.title}>{title}</Title>
      </div>
      <button type="button" className={styles.edit} onClick={onEdit} disabled={!onEdit} aria-label={editLabel}>
        Editar
      </button>
    </section>
  );
}

export default NextReminderCard;
