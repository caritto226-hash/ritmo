import { useRef } from "react";
import cx from "../cx";
import styles from "./SegmentedControl.module.css";

/**
 * Control segmentado: grupo de botones con aria-pressed (ENTREGA_FASE3 §1, "aria-pressed en
 * segmentos"). options: [{ value, label }]. Solo la opción elegida entra en el orden de Tab; las
 * flechas izquierda/derecha (e Inicio/Fin) cambian la selección y mueven el foco.
 */
function SegmentedControl({ options, value, onChange, label, variant = "web", className }) {
  const groupRef = useRef(null);

  function handleKeyDown(event) {
    const index = options.findIndex((option) => option.value === value);
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % options.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + options.length) % options.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = options.length - 1;
    else return;
    event.preventDefault();
    const next = options[nextIndex];
    onChange(next.value);
    groupRef.current?.querySelector(`[data-value="${next.value}"]`)?.focus();
  }

  // Sin opción elegida (value que no está en options), la primera recibe el foco con Tab.
  const hasSelected = options.some((option) => option.value === value);

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      className={cx(styles.group, styles[variant], className)}
      onKeyDown={handleKeyDown}
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            data-value={option.value}
            aria-pressed={selected}
            tabIndex={selected || (!hasSelected && index === 0) ? 0 : -1}
            className={styles.tab}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export default SegmentedControl;
