import cx from "../cx";
import { formatClock, formatHourLabel } from "../../utils/dates";
import styles from "./Charts.module.css";

import getLollipopRange, { LOLLIPOP_DAY_START as DAY_START } from "./lollipopRange";

// Una etiqueta intermedia cada 5 horas (12 y 5 p. m. en el rango base) y las de los extremos; las
// intermedias a menos de 2 horas de un extremo se omiten para que no se monten.
const LABEL_STEP = 5;
const LABEL_MIN_GAP = 2;

/**
 * "Tu día" (Hoy móvil): pirulís por actividad sobre una línea de 7 a. m. a 8 p. m., que se amplía
 * si alguna actividad queda fuera (getLollipopRange).
 * pins: [{ key, hours, kind: "event" | "task", done }]. now (horas) dibuja la línea punteada.
 */
function LollipopTimeline({ pins, now = null, ariaLabel }) {
  const { start, end } = getLollipopRange(pins);
  const position = (hours) => (((hours - start) / (end - start)) * 100).toFixed(2);
  const ticks = [];
  for (let hour = start; hour <= end; hour += 1) ticks.push(hour);
  const axisLabels = [
    start,
    ...ticks.filter((hour) => hour % LABEL_STEP === DAY_START % LABEL_STEP
      && hour - start >= LABEL_MIN_GAP && end - hour >= LABEL_MIN_GAP),
    end,
  ];
  const showNow = now !== null && now >= start && now <= end;

  return (
    <div className={styles.lollipop} role="img" aria-label={ariaLabel}>
      {ticks.map((hour) => (
        <span
          key={hour}
          className={styles.lollipopTick}
          style={{ left: `${position(hour)}%`, height: hour % LABEL_STEP === DAY_START % LABEL_STEP ? 10 : 5 }}
        />
      ))}
      <span className={styles.lollipopAxis} />
      {pins.map((pin, index) => {
        const height = 34 + (index % 3) * 22 + (pin.kind === "event" ? 10 : 0);
        const tone = pin.done ? styles.pinDone : pin.kind === "event" ? styles.pinEvent : styles.pinTask;
        return (
          <span key={pin.key}>
            <span className={cx(styles.pinStem, tone)} style={{ left: `${position(pin.hours)}%`, height }} />
            <span className={cx(styles.pinDot, tone)} style={{ left: `${position(pin.hours)}%`, bottom: 22 + height - 7 }} />
          </span>
        );
      })}
      {showNow && (
        <>
          <span className={styles.lollipopNow} style={{ left: `${position(now)}%` }} />
          <span className={styles.lollipopNowLabel} style={{ left: `${position(now)}%` }}>{formatClock(now)}</span>
        </>
      )}
      <div className={styles.lollipopAxisLabels}>
        {axisLabels.map((hour) => <span key={hour}>{formatHourLabel(hour)}</span>)}
      </div>
    </div>
  );
}

export default LollipopTimeline;
