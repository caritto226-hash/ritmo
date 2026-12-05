import { useEffect, useRef } from "react";
import IconButton from "../../ui/primitives/IconButton";
import PillButton from "../../ui/primitives/PillButton";
import cx from "../../ui/cx";
import { selectWeekDays } from "../../hooks/data/taskSelectors";
import { addDays, formatLongDate, parseDateKey, WEEKDAYS_SHORT } from "../../utils/dates";
import styles from "./HomeWeekWidget.module.css";

/**
 * Widget "Semana" del Inicio (web y móvil), sin tarjeta: una fila de píldoras como las de la
 * barra del Inicio ("Mié 2 dic, 2026", "Agregar widget"): ‹ Dom 29 · Lun 30 · … · Sáb 5 ›.
 * El día elegido va en negro (pressed), hoy en lima y un punto marca los días con actividad.
 * Si no caben (celular), los días se desplazan de lado y el elegido queda centrado; las flechas
 * cambian de semana y "Hoy" aparece cuando el día elegido no es hoy.
 * Elegir un día cambia Tareas y Eventos. size: "lg" (46, web) o "md" (44, móvil).
 * La semana empieza según weekStart (preferencia del usuario). Fuera del mockup (aprobado).
 */
function HomeWeekWidget({ selectedKey, todayKey, markedDates, onSelect, size = "lg", weekStart = "monday" }) {
  const scrollerRef = useRef(null);
  const selectedRef = useRef(null);
  const isToday = selectedKey === todayKey;
  const buttonSize = size === "lg" ? 46 : 44;

  // Centra el día elegido sin mover la página (scrollIntoView también desplazaría en vertical).
  useEffect(() => {
    const scroller = scrollerRef.current;
    const pill = selectedRef.current;
    if (!scroller || !pill || scroller.scrollWidth <= scroller.clientWidth) return;
    scroller.scrollTo({ left: pill.offsetLeft - (scroller.clientWidth - pill.offsetWidth) / 2, behavior: "smooth" });
  }, [selectedKey]);

  return (
    <div className={styles.week}>
      <IconButton icon="chevronLeft" label="Semana anterior" size={buttonSize} strokeWidth={2} onClick={() => onSelect(addDays(selectedKey, -7))} />
      <div ref={scrollerRef} className={styles.days} role="group" aria-label="Días de la semana">
        {selectWeekDays(selectedKey, weekStart).map((key) => {
          const { day, weekday } = parseDateKey(key);
          const selected = key === selectedKey;
          const marked = markedDates.has(key);
          const today = key === todayKey;
          return (
            <PillButton
              key={key}
              ref={selected ? selectedRef : undefined}
              size={size}
              variant={today ? "accent" : "secondary"}
              pressed={selected}
              className={styles.day}
              aria-label={`${formatLongDate(key)}${marked ? ", con actividades" : ""}${today ? ", hoy" : ""}`}
              onClick={() => onSelect(key)}
            >
              {WEEKDAYS_SHORT[weekday]} {day}
              <span className={cx(styles.dot, marked && styles.dotOn)} aria-hidden="true" />
            </PillButton>
          );
        })}
      </div>
      <IconButton icon="chevronRight" label="Semana siguiente" size={buttonSize} strokeWidth={2} onClick={() => onSelect(addDays(selectedKey, 7))} />
      {!isToday && (
        <PillButton size={size} icon="calendar" onClick={() => onSelect(todayKey)}>Hoy</PillButton>
      )}
    </div>
  );
}

export default HomeWeekWidget;
