import { Link } from "react-router-dom";
import Icon from "../icons/Icon";
import IconButton from "../primitives/IconButton";
import BottomSheet from "../primitives/BottomSheet";
import PillButton from "../primitives/PillButton";
import cx from "../cx";
import usePointerReorder from "./usePointerReorder";
import styles from "./MobileWidgetGrid.module.css";

/**
 * Bento de Hoy móvil (Hoy.dc.html): 2 columnas; size full (2 col), half (1), tall (1 col × 2 filas)
 * o bare (2 col, sin tarjeta ni alto mínimo, como "Semana"; en Personalizar vuelve la tarjeta).
 * widgets: [{ id, title, size, href, openLabel, tone: "white" | "ritmo", content, onActivate, activateLabel }].
 * onActivate: tocar el mosaico (fuera del ↗) abre su hoja de pendientes; no aplica en Personalizar.
 * En modo Personalizar cada widget muestra flechas antes/después y quitar, y se puede mantener
 * presionado y arrastrar (fuera del mockup, que solo tiene flechas; aprobado para el uso táctil).
 */
function MobileWidgetGrid({ widgets, editing, onMove, onMoveTo, onRemove, onAddRequest }) {
  const { draggingId, getItemProps } = usePointerReorder({ enabled: editing, onMoveTo });

  return (
    <>
      <div className={styles.grid}>
        {widgets.map((widget) => (
          <section
            key={widget.id}
            aria-label={widget.title}
            {...getItemProps(widget.id)}
            className={cx(
              styles.widget,
              styles[widget.size],
              widget.tone === "ritmo" && styles.ritmo,
              editing && styles.editing,
              draggingId === widget.id && styles.dragging,
            )}
          >
            {widget.content}

            {!editing && widget.onActivate && (
              <button
                type="button"
                className={styles.activate}
                aria-label={widget.activateLabel}
                onClick={widget.onActivate}
              />
            )}

            {!editing && widget.href && (
              <IconButton
                as={Link}
                to={widget.href}
                icon="arrowUpRight"
                label={widget.openLabel}
                size={36}
                variant="subtle"
                strokeWidth={1.8}
                className={styles.open}
              />
            )}

            {editing && (
              <div className={styles.tools}>
                <IconButton icon="chevronLeft" label={`Mover antes: ${widget.title}`} size={44} variant="float" iconSize={16} strokeWidth={2} onClick={() => onMove(widget.id, -1)} />
                <IconButton icon="chevronRight" label={`Mover después: ${widget.title}`} size={44} variant="float" iconSize={16} strokeWidth={2} onClick={() => onMove(widget.id, 1)} />
                <IconButton icon="close" label={`Quitar ${widget.title}`} size={44} variant="primary" iconSize={14} strokeWidth={2.2} onClick={() => onRemove(widget.id)} />
              </div>
            )}
          </section>
        ))}
      </div>

      {widgets.length === 0 && (
        <button type="button" className={styles.emptyAdd} onClick={onAddRequest}>
          + Agregar un widget
        </button>
      )}
    </>
  );
}

// Aviso lima del modo Personalizar (móvil): "+ Agregar widget" y "Restablecer".
export function MobileEditBanner({ onAdd, onReset }) {
  return (
    <div role="status" className={styles.banner}>
      <span>Mantén presionado un widget y arrástralo, o usa las flechas. Quítalos con la X.</span>
      <div className={styles.bannerActions}>
        <PillButton size="sm" variant="primary" onClick={onAdd}>+ Agregar widget</PillButton>
        <PillButton size="sm" variant="outline" onClick={onReset}>Restablecer</PillButton>
      </div>
    </div>
  );
}

/** Hoja "Agregar widget". hidden: [{ id, title, description }]. */
export function AddWidgetSheet({ open, hidden, onAdd, onClose }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Agregar widget" className={styles.sheet}>
      {hidden.map((widget) => (
        <button
          key={widget.id}
          type="button"
          className={styles.sheetItem}
          onClick={() => {
            onAdd(widget.id);
            onClose();
          }}
        >
          <span className={styles.sheetCopy}>
            <span className={styles.sheetTitle}>{widget.title}</span>
            <span className={styles.sheetDescription}>{widget.description}</span>
          </span>
          <span className={styles.sheetPlus} aria-hidden="true">
            <Icon name="plus" size={14} strokeWidth={2.2} />
          </span>
        </button>
      ))}
      {hidden.length === 0 && (
        <span className={styles.sheetEmpty}>
          Todos los widgets ya están en tu inicio. Quita alguno en Personalizar para volver a agregarlo aquí.
        </span>
      )}
    </BottomSheet>
  );
}

export default MobileWidgetGrid;
