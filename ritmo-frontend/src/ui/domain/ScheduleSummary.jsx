import styles from "./FormSheet.module.css";

// La duración va en negrita: "Dura **4 días**, todo el día." (Nuevo evento.png).
const DURATION = /^(Dura )(\d+ días|\d+ h(?: \d+ min)?|\d+ min)(.*)$/;

/** Resumen calculado bajo las horas de Nueva tarea / Nuevo evento (describeSchedule). */
function ScheduleSummary({ text }) {
  if (!text) return null;
  const match = text.match(DURATION);
  return (
    <p className={styles.summary} aria-live="polite">
      {match ? <>{match[1]}<strong>{match[2]}</strong>{match[3]}</> : text}
    </p>
  );
}

export default ScheduleSummary;
