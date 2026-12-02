import cx from "../cx";
import styles from "./Charts.module.css";

/**
 * Burbuja teal con el valor principal y burbujas de vidrio satélite.
 * variant "home" (Hábitos del Inicio web) o "finance" ("En qué gastas" de FinanzasWeb.dc.html).
 * main: { value, unit, caption, ariaLabel }.
 * satellites: [{ key, value, caption, ariaLabel, size, valueSize, captionSize, position, onClick }];
 * position son las coordenadas del mockup ({ top, bottom, marginLeft }) relativas al centro.
 * Con onClick el satélite es un botón (mismo aspecto; ariaLabel es su nombre). Mide 60–76 px, más
 * que el área táctil mínima.
 */
function BubbleStats({ main, satellites = [], variant = "home" }) {
  return (
    <div className={cx(styles.bubbles, variant === "finance" && styles.bubblesFinance)}>
      <div className={styles.bubbleMain} role="img" aria-label={main.ariaLabel}>
        <span className={styles.bubbleMainValue}>
          {main.value}
          {main.unit && <span className={styles.bubbleMainUnit}>{main.unit}</span>}
        </span>
        <span className={styles.bubbleMainCaption}>{main.caption}</span>
      </div>
      {satellites.map((satellite) => {
        const content = (
          <>
            <span className={styles.bubbleGlassValue} style={{ fontSize: satellite.valueSize }}>{satellite.value}</span>
            <span className={styles.bubbleGlassCaption} style={{ fontSize: satellite.captionSize }}>{satellite.caption}</span>
          </>
        );
        const style = { width: satellite.size, height: satellite.size, ...satellite.position };
        return satellite.onClick ? (
          <button
            key={satellite.key}
            type="button"
            className={cx(styles.bubbleGlass, styles.bubbleButton)}
            aria-label={satellite.ariaLabel}
            disabled={satellite.disabled}
            style={style}
            onClick={satellite.onClick}
          >
            {content}
          </button>
        ) : (
          <div key={satellite.key} className={styles.bubbleGlass} role="img" aria-label={satellite.ariaLabel} style={style}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

export default BubbleStats;
