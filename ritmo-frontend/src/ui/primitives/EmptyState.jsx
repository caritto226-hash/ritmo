import Icon from "../icons/Icon";
import PillButton from "./PillButton";
import cx from "../cx";
import styles from "./StateBlock.module.css";

/**
 * Vacío real con acción (ENTREGA_FASE3 §2, Estados.png): ícono, frase amable y hasta dos botones.
 * actions: [{ label, icon?, onClick }] ("Crear tarea", "Ver las 24 h", "Agregar algo"). El
 * primero lleva "+" si no se indica otro ícono. framed: caja con borde punteado (Tareas · por
 * horas.png, "No hay tareas con hora hoy").
 */
function EmptyState({ icon = "taskCircle", title, message, actions = [], compact = false, framed = false, className }) {
  return (
    <div className={cx(styles.block, compact && styles.compact, framed && styles.framed, className)}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name={icon} size={20} strokeWidth={2} />
      </span>
      {title && <p className={styles.title}>{title}</p>}
      {message && <p className={styles.message}>{message}</p>}
      {actions.length > 0 && (
        <div className={styles.actions}>
          {actions.map((action, index) => (
            <PillButton
              key={action.label}
              variant="secondary"
              size="md"
              icon={action.icon ?? (index === 0 ? "plus" : undefined)}
              onClick={action.onClick}
            >
              {action.label}
            </PillButton>
          ))}
        </div>
      )}
    </div>
  );
}

export default EmptyState;
