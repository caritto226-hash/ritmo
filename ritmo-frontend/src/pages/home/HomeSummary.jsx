// Piezas de los resúmenes del Inicio (web) y Hoy (móvil): las usan los widgets web y las hojas
// móviles para que las dos versiones muestren lo mismo. Ver homeSummarySelectors.js.
import { Link } from "react-router-dom";
import CheckRow from "../../ui/domain/CheckRow";
import MoneyCard from "../../ui/domain/MoneyCard";
import cx from "../../ui/cx";
import { describeSummary } from "../../hooks/data/homeSummarySelectors";
import { formatHabitMeta } from "../../hooks/data/habitSelectors";
import { eventTime, taskMeta } from "./summaryText";
import styles from "./HomeSummary.module.css";

/**
 * Estado del resumen sobre la lista: "Hoy está todo listo" y el día que se muestra ("Mañana",
 * "Martes 2"). Con pendientes de hoy no muestra nada: el título del widget ya lo dice.
 * note: frase propia del widget (Finanzas: selectFinanceMessage) en lugar de la del resumen.
 */
export function SummaryHead({ summary, todayKey, note: customNote }) {
  const described = describeSummary(summary, todayKey);
  const label = described.label;
  const note = customNote ?? described.note;
  const showLabel = summary.mode === "tomorrow" || (summary.mode === "day" && !summary.isToday);
  if (!note && !showLabel) return null;
  return (
    <div className={styles.head}>
      {note && <span className={styles.note}>{note}</span>}
      {showLabel && <span className={styles.label}>{label}</span>}
    </div>
  );
}

/**
 * Los 3 primeros pendientes como texto de 12 px dentro del mosaico móvil (para verlos sin abrir la
 * hoja), con el estado encima ("Hoy está todo listo", "Mañana") y "+N más" si hay más.
 * lineFor(item) → { text, late }. note: frase propia del widget en lugar de la del resumen.
 */
export function SummaryLines({ summary, todayKey, lineFor, note: customNote }) {
  const described = describeSummary(summary, todayKey);
  const label = described.label;
  const note = customNote ?? described.note;
  const showLabel = summary.top.length > 0 && (summary.mode === "tomorrow" || !summary.isToday);
  return (
    <div className={styles.lines}>
      {note && <span className={styles.lineNote}>{note}</span>}
      {showLabel && <span className={styles.lineLabel}>{label}</span>}
      {summary.top.length > 0 && (
        <ul className={styles.lineList}>
          {summary.top.map((item) => {
            const line = lineFor(item);
            return (
              <li key={item.occurrenceId ?? item.id} className={cx(styles.line, line.late && styles.lineLate)}>
                {line.lead && <><strong className={styles.lineLead}>{line.lead}</strong>{" · "}</>}
                {line.text}
              </li>
            );
          })}
        </ul>
      )}
      {summary.more > 0 && <span className={styles.lineNote}>+{summary.more} más</span>}
    </div>
  );
}

// "Ver 2 más en Tareas" cuando hay más pendientes de los que caben.
export function MoreLink({ more, to, module }) {
  if (more <= 0) return null;
  return (
    <Link to={to} className={styles.more}>
      Ver {more} más en {module}
    </Link>
  );
}

// highlightLate: la vencida va en caja con borde --text-late (widget Tareas web).
export function TaskRows({ tasks, todayKey, onToggle, isPending, highlightLate = false }) {
  return tasks.map((task) => {
    const meta = taskMeta(task, todayKey);
    return (
      <CheckRow
        key={task.id}
        title={task.title}
        meta={meta.text}
        metaLate={meta.late}
        highlight={highlightLate && meta.late}
        disabled={isPending("task", task.id)}
        onToggle={() => onToggle(task)}
        toggleLabel={`Completar: ${task.title}`}
      />
    );
  });
}

export function EventRows({ events, onToggle, isPending }) {
  return events.map((event) => (
      <CheckRow
        key={event.id}
        title={event.title}
        meta={[eventTime(event), event.category?.name].filter(Boolean).join(" · ")}
        disabled={isPending("event", event.id)}
        onToggle={() => onToggle(event)}
        toggleLabel={`Marcar realizado: ${event.title}`}
      />
  ));
}

// Hábitos de mañana: solo lectura (el avance se registra el mismo día).
export function HabitTomorrowRows({ habits }) {
  return habits.map((habit) => <CheckRow key={habit.id} title={habit.name} meta={formatHabitMeta(habit)} />);
}

// Pagos y cobros por confirmar, con el ✓ que abre la hoja Hoy / Ayer / Otra.
export function PaymentRows({ reminders, todayKey, onSettle }) {
  return (
    <div className={styles.payments}>
      {reminders.map((reminder) => (
        <MoneyCard key={reminder.occurrenceId} reminder={reminder} variant="row" today={todayKey} onSettle={onSettle} />
      ))}
    </div>
  );
}
