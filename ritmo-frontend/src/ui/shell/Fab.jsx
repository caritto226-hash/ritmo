import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./Fab.module.css";

/**
 * Botón "+" flotante de móvil (ENTREGA_FASE3 §2): 60 px, negro, abajo a la derecha, encima de la
 * barra de pestañas y del área segura. label es obligatorio (aria-label): "Nueva actividad",
 * "Nueva tarea"… contained lo ubica dentro de un marco (solo /dev/ui).
 */
function Fab({ label, icon = "plus", onClick, contained = false, className }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cx(styles.fab, contained && styles.contained, className)}
    >
      <Icon name={icon} size={26} strokeWidth={2} />
    </button>
  );
}

export default Fab;
