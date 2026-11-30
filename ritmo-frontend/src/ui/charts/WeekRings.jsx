import NoData from "../primitives/NoData";
import IconButton from "../primitives/IconButton";
import cx from "../cx";
import styles from "./WeekRings.module.css";

const CIRCUMFERENCE = 125.7;

/**
 * Semana con anillos de Hábitos móvil (Habitos.dc.html): letra, número del día y un anillo que
 * avanza con el % cumplido. days: [{ key, letter, number, value (0–1, null = sin datos), today,
 * selected, disabled, ariaLabel }]. noData muestra "Próximamente" debajo.
 *
 * Sin onSelect es la fila del mockup: hoy va relleno en negro. Con onSelect cada día es un botón
 * (calendario de Hábitos): el elegido va en negro, hoy en lima si no está elegido y los días
 * disabled (futuros) se atenúan. nav agrega la cabecera "‹ 15 – 21 nov ›":
 * { label, onPrev, onNext, prevDisabled, nextDisabled }.
 */
function WeekRings({ days, noData = false, onSelect, nav }) {
  const selectable = typeof onSelect === "function";

  function renderRing(day) {
    const filled = selectable ? day.selected : day.today;
    const lime = selectable && day.today && !day.selected;
    return (
      <span className={styles.ring} aria-hidden="true">
        <svg width="44" height="44" viewBox="0 0 44 44" className={styles.svg}>
          <circle
            cx="22"
            cy="22"
            r="20"
            strokeWidth="3"
            className={cx(styles.track, filled && styles.trackFilled, lime && styles.trackToday)}
          />
          {day.value > 0 && (
            <circle
              cx="22"
              cy="22"
              r="20"
              fill="none"
              strokeWidth="3"
              strokeLinecap="round"
              className={styles.value}
              strokeDasharray={`${(day.value * CIRCUMFERENCE).toFixed(1)} 126`}
            />
          )}
        </svg>
        <span className={cx(styles.number, filled && styles.numberFilled, lime && styles.numberToday)}>{day.number}</span>
      </span>
    );
  }

  return (
    <div className={styles.wrap}>
      {nav && (
        <div className={styles.nav}>
          <IconButton
            icon="chevronLeft"
            label="Semana anterior"
            size={44}
            variant="ghost"
            strokeWidth={2}
            disabled={nav.prevDisabled}
            onClick={nav.onPrev}
          />
          <p className={styles.navLabel} aria-live="polite">{nav.label}</p>
          <IconButton
            icon="chevronRight"
            label="Semana siguiente"
            size={44}
            variant="ghost"
            strokeWidth={2}
            disabled={nav.nextDisabled}
            onClick={nav.onNext}
          />
        </div>
      )}
      <ul className={styles.week} aria-label={nav ? `Semana ${nav.label}` : "Esta semana"}>
        {days.map((day) =>
          selectable ? (
            <li key={day.key} className={styles.dayItem}>
              <button
                type="button"
                className={styles.dayButton}
                aria-pressed={Boolean(day.selected)}
                aria-label={day.ariaLabel}
                disabled={day.disabled}
                onClick={() => onSelect(day.key)}
              >
                <span className={styles.letter} aria-hidden="true">{day.letter}</span>
                {renderRing(day)}
              </button>
            </li>
          ) : (
            <li key={day.key} className={styles.day} aria-label={day.ariaLabel}>
              <span className={styles.letter} aria-hidden="true">{day.letter}</span>
              {renderRing(day)}
            </li>
          ),
        )}
      </ul>
      {noData && <NoData className={styles.noData} />}
    </div>
  );
}

export default WeekRings;
