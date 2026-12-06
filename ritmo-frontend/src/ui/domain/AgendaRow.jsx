import CheckCircle from "../primitives/CheckCircle";
import RangeTag from "./RangeTag";
import cx from "../cx";
import styles from "./AgendaRow.module.css";

const NO_CATEGORY_COLOR = "var(--lav-grey)";

// "11:00 p. m." solo puede partirse entre la hora y "p. m." (como en Tareas · apilada.png).
const keepPeriod = (text) => text?.replace(/([ap])\. m\./, "$1. m.");

function defaultCheckLabel(row) {
  if (row.daily) return row.done ? `Desmarcar hoy: ${row.title}` : `Marcar hecho este día: ${row.title}`;
  return row.done ? `Marcar como pendiente: ${row.title}` : `Completar: ${row.title}`;
}

/**
 * Fila de la vista apilada (ENTREGA_FASE3 §2). row sale de toTaskAgendaRow (agendaSelectors):
 * { title, color, time: { top, bottom }, category, priority, note, rangeLabel, timeLabel, done,
 *   late, daily }.
 * variant mobile: barra de color · hora · título y meta · check. variant table (web): las mismas
 * piezas en 6 columnas (barra · hora · título · categoría · prioridad · check).
 * Completada: gris con check negro, nunca tachada. Vencida: borde, fecha y meta en --text-late; el
 * título sigue en --text. La tabla en un contenedor de menos de 720 px usa la fila móvil.
 * onOpen abre el detalle al tocar el título; onToggle marca el check (en modo diario, el día).
 */
function AgendaRow({ row, variant = "mobile", onToggle, onOpen, disabled = false, checkLabel }) {
  const table = variant === "table";
  const join = (parts) => parts.filter(Boolean).join(" · ");
  // Fila móvil: categoría · prioridad · nota (vencida: nota · prioridad).
  const metaText = join(row.late ? [row.note, row.priority] : [row.category, row.priority, row.note]);
  // Tabla ancha: categoría y prioridad van en sus columnas; la meta lleva solo la nota.
  const tableMetaText = row.note || "";
  const Title = onOpen ? "button" : "span";

  return (
    <div
      className={cx(styles.row, table && styles.table, row.done && styles.done, row.late && styles.late)}
      style={{ "--agenda-color": row.late ? "var(--text-late)" : row.color || NO_CATEGORY_COLOR }}
    >
      <span className={styles.bar} aria-hidden="true" />
      <div className={styles.time}>
        <span className={styles.timeTop}>{keepPeriod(row.time.top)}</span>
        {row.time.bottom && <span className={styles.timeBottom}>{keepPeriod(row.time.bottom)}</span>}
      </div>
      <div className={styles.body}>
        <div className={styles.titleLine}>
          <Title
            {...(onOpen ? { type: "button", onClick: onOpen } : {})}
            className={cx(styles.title, onOpen && styles.titleButton)}
          >
            {row.title}
          </Title>
          {table && <RangeTag label={row.rangeLabel} time={row.timeLabel} className={styles.tagWide} />}
        </div>
        {!table && metaText && <span className={styles.meta}>{metaText}</span>}
        {/* Tabla: la meta corta se ve en la tabla ancha y la completa cuando cae a la fila móvil. */}
        {table && tableMetaText && <span className={cx(styles.meta, styles.metaWide)}>{tableMetaText}</span>}
        {table && metaText && <span className={cx(styles.meta, styles.metaNarrow)}>{metaText}</span>}
        <RangeTag label={row.rangeLabel} time={row.timeLabel} className={cx(styles.tag, table && styles.tagNarrow)} />
      </div>
      {table && <span className={styles.cell}>{row.category}</span>}
      {table && <span className={styles.cell}>{row.priority || ""}</span>}
      {onToggle && (
        <CheckCircle
          checked={row.done}
          onToggle={onToggle}
          disabled={disabled}
          size={28}
          label={checkLabel || defaultCheckLabel(row)}
          className={styles.check}
        />
      )}
    </div>
  );
}

export default AgendaRow;
