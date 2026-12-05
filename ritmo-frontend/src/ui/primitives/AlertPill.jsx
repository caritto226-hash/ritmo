import cx from "../cx";
import styles from "./AlertPill.module.css";

/**
 * Aviso corto dentro de una tarjeta (ENTREGA_FASE3 §2): texto lavanda fuerte sobre lavanda suave.
 * tone="dark" es la versión de la tarjeta negra (Disponible hoy). El texto sale del mensaje de
 * selectFinanceMessage (kind "negative": saldo negativo) u otro aviso real; nunca un ejemplo.
 */
function AlertPill({ tone = "light", children, className }) {
  return <p className={cx(styles.pill, tone === "dark" && styles.dark, className)}>{children}</p>;
}

export default AlertPill;
