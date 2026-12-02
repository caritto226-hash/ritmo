import { Link } from "react-router-dom";
import BottomSheet from "../../ui/primitives/BottomSheet";
import { SummaryHead } from "./HomeSummary";
import styles from "./SummarySheet.module.css";

/**
 * Hoja de pendientes de un widget de Hoy móvil (Tareas, Eventos, Hábitos y Finanzas): se abre al
 * tocar el mosaico. Muestra el estado ("Hoy está todo listo", "Mañana"), todos los pendientes del
 * día (children; el mosaico solo muestra los 3 primeros) y "Abrir …" hacia el módulo.
 * Fuera del mockup, que solo dibuja los mosaicos (aprobado).
 * paused: otra hoja (registrar un hábito o confirmar un pago) está encima; esta no responde a
 * Escape ni al fondo.
 */
function SummarySheet({ open, paused = false, title, summary, todayKey, openTo, module, onClose, children }) {
  return (
    <BottomSheet open={open} busy={paused} onClose={onClose} title={title} className={styles.sheet}>
      <SummaryHead summary={summary} todayKey={todayKey} />
      {summary.items.length > 0 && <div className={styles.list}>{children}</div>}
      <Link to={openTo} className={styles.open}>Abrir {module}</Link>
    </BottomSheet>
  );
}

export default SummarySheet;
