import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./ChipRow.module.css";

/**
 * Fila de chips desplazable (ENTREGA_FASE3 §2). Solo cuando los chips no caben y aún quedan a la
 * derecha, aparece un degradado al borde con una flecha que desplaza la fila. label nombra el
 * grupo para lectores de pantalla ("Filtros de movimientos").
 */
function ChipRow({ label, children, className }) {
  const scrollRef = useRef(null);
  const [hasMore, setHasMore] = useState(false);

  const measure = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    setHasMore(node.scrollWidth - node.clientWidth - node.scrollLeft > 1);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return undefined;
    measure();
    node.addEventListener("scroll", measure, { passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    Array.from(node.children).forEach((child) => observer?.observe(child));
    return () => {
      node.removeEventListener("scroll", measure);
      observer?.disconnect();
    };
  }, [measure, children]);

  function scrollMore() {
    const node = scrollRef.current;
    node?.scrollBy({ left: node.clientWidth * 0.7, behavior: "smooth" });
  }

  return (
    <div className={cx(styles.wrap, className)}>
      <div ref={scrollRef} role="group" aria-label={label} className={styles.row}>
        {children}
      </div>
      {hasMore && (
        <div className={styles.fade}>
          {/* El ratón no tiene desplazamiento horizontal: la flecha mueve la fila. Con teclado, Tab
              ya recorre cada chip, así que la flecha no entra en el orden de Tab. */}
          <button type="button" tabIndex={-1} aria-hidden="true" className={styles.more} onClick={scrollMore}>
            <Icon name="chevronRight" size={16} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}

export default ChipRow;
