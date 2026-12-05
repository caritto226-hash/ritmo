import cx from "../cx";
import styles from "./RangeTag.module.css";

/**
 * Etiqueta de un día de algo de varios días (ENTREGA_FASE3 §2): "Día 2 de 3", con "desde 9:00 a. m."
 * o "hasta 6:00 p. m." el primer y el último día de un bloque con hora. label sale de
 * formatRangeDay / formatTaskRangeDay / formatEventRangeDay y time de getTaskTimeLabel /
 * getEventTimeLabel (Fase 1). Sin label no se dibuja.
 */
function RangeTag({ label, time, className }) {
  if (!label) return null;
  return (
    <span className={cx(styles.tag, className)}>
      {label}
      {time && <span className={styles.time}> · {time}</span>}
    </span>
  );
}

export default RangeTag;
