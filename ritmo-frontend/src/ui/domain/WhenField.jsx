import { useState } from "react";
import SegmentedControl from "../primitives/SegmentedControl";
import RangeCalendar from "./RangeCalendar";
import cx from "../cx";
import { formatShortDay } from "../../utils/dates";
import styles from "./WhenField.module.css";

const MODES = [
  { value: "single", label: "Un día" },
  { value: "multi", label: "Varios días" },
];

/**
 * "¿Cuándo?" de Nueva tarea / Nuevo evento (Nueva tarea.png, ENTREGA_FASE3 3.7): segmento
 * "Un día / Varios días"; con varios días, los campos "Desde" / "Hasta" (el activo con borde
 * negro decide qué extremo fija el calendario) y RangeCalendar debajo.
 * value: { start, end, multi }; onChange(next) con los tres.
 */
function WhenField({ value, onChange, idPrefix = "when" }) {
  const { start, end, multi } = value;
  const [edge, setEdge] = useState("start");

  function setMode(mode) {
    if (mode === "multi") {
      setEdge(start ? "end" : "start");
      onChange({ start, end: end && end > start ? end : "", multi: true });
    } else {
      onChange({ start, end: "", multi: false });
    }
  }

  function pickRange(range) {
    const next = { start: range.start, end: range.end && range.end > range.start ? range.end : "", multi: true };
    onChange(next);
    // Elegido el inicio, el siguiente toque marca el fin.
    if (edge === "start") setEdge("end");
  }

  const fields = [
    { edge: "start", label: "Desde", key: start },
    { edge: "end", label: "Hasta", key: end },
  ];

  return (
    <div className={styles.when}>
      <span className={styles.label} id={`${idPrefix}-label`}>¿Cuándo?</span>
      <SegmentedControl variant="form" label="¿Cuándo?" options={MODES} value={multi ? "multi" : "single"} onChange={setMode} />
      {multi && (
        <div className={styles.edges}>
          {fields.map((field) => (
            <button
              key={field.edge}
              type="button"
              className={cx(styles.edge, edge === field.edge && styles.edgeActive)}
              aria-pressed={edge === field.edge}
              onClick={() => setEdge(field.edge)}
            >
              <span className={styles.edgeLabel}>{field.label}</span>
              <span className={styles.edgeValue}>{field.key ? formatShortDay(field.key) : "Elegir"}</span>
            </button>
          ))}
        </div>
      )}
      {multi ? (
        <RangeCalendar
          mode="range"
          range={start ? { start, end: end || start } : null}
          edge={edge}
          onChange={pickRange}
          label={edge === "start" ? "Elegir el día de inicio" : "Elegir el día final"}
        />
      ) : (
        <RangeCalendar
          mode="single"
          value={start}
          onChange={(dayKey) => onChange({ start: dayKey, end: "", multi: false })}
          label="Elegir el día"
        />
      )}
    </div>
  );
}

export default WhenField;
