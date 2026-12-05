import Icon from "../icons/Icon";
import PillButton from "./PillButton";
import cx from "../cx";
import styles from "./StateBlock.module.css";

/**
 * Error al cargar, con reintentar (ENTREGA_FASE3 §2, Estados.png). what completa el título:
 * "No pudimos cargar tus tareas". onRetry vuelve a pedir los datos; retrying lo deshabilita
 * mientras tanto.
 */
function ErrorState({
  what = "datos",
  title,
  message = "Revisa tu conexión. Lo que ya tenías sigue guardado.",
  onRetry,
  retrying = false,
  compact = false,
  className,
}) {
  return (
    <div role="alert" className={cx(styles.block, compact && styles.compact, className)}>
      <span className={cx(styles.icon, styles.iconLate)} aria-hidden="true">
        <Icon name="refresh" size={20} strokeWidth={2} />
      </span>
      <p className={styles.title}>{title || `No pudimos cargar tus ${what}`}</p>
      <p className={styles.message}>{message}</p>
      {onRetry && (
        <div className={styles.actions}>
          <PillButton variant="primary" size="md" icon="refresh" onClick={onRetry} disabled={retrying}>
            {retrying ? "Reintentando…" : "Reintentar"}
          </PillButton>
        </div>
      )}
    </div>
  );
}

export default ErrorState;
