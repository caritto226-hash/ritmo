import { useId } from "react";
import AgendaRow from "./AgendaRow";
import cx from "../cx";
import styles from "./AgendaList.module.css";

/**
 * Vista apilada agrupada (ENTREGA_FASE3 §2). groups sale de selectTaskAgenda / groupAgenda:
 * [{ id, label, entries }] en orden Vencidas / Revisa → Sin hora → Mañana → Tarde → Noche.
 * El grupo "late" va en un bloque lavanda suave (lateTitle cambia su encabezado, p. ej.
 * "Vencidas · de días anteriores"). variant: mobile | table (web). Sin grupos muestra empty.
 * onToggle(row) / onOpen(row) reciben la fila; isPending(row) deshabilita su check. Una fila con
 * readOnly (pagos y hábitos en /calendar) no tiene check: se registra en su pantalla.
 */
function AgendaList({ groups, variant = "mobile", lateTitle, onToggle, onOpen, isPending, empty = null, className }) {
  const baseId = useId();
  if (groups.length === 0) return empty;

  return (
    <div className={cx(styles.list, variant === "table" && styles.table, className)}>
      {groups.map((group) => {
        const late = group.id === "late";
        const headingId = `${baseId}-${group.id}`;
        return (
          <section key={group.id} aria-labelledby={headingId} className={cx(styles.group, late && styles.lateGroup)}>
            <h3 id={headingId} className={cx(styles.heading, late && styles.lateHeading)}>
              {late && lateTitle ? lateTitle : group.label}
            </h3>
            <div className={styles.rows}>
              {group.entries.map((row) => (
                <AgendaRow
                  key={row.key}
                  row={row}
                  variant={variant}
                  onToggle={onToggle && !row.readOnly ? () => onToggle(row) : undefined}
                  onOpen={onOpen ? () => onOpen(row) : undefined}
                  disabled={isPending?.(row) ?? false}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default AgendaList;
