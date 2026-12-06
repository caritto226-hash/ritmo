// Contenido de cada widget del Inicio web (Inicio.dc.html, ENTREGA_FASE3 4.2). El marco (título,
// abrir, controles de Personalizar) lo pone WidgetGrid.
import { useState } from "react";
import Icon from "../../ui/icons/Icon";
import IconButton from "../../ui/primitives/IconButton";
import Chip from "../../ui/primitives/Chip";
import AlertPill from "../../ui/primitives/AlertPill";
import EmptyState from "../../ui/primitives/EmptyState";
import SplitAmount from "../../ui/primitives/SplitAmount";
import LiquidOrb from "../../ui/charts/LiquidOrb";
import HorizontalTimeline from "../../ui/charts/HorizontalTimeline";
import MonthMini from "../../ui/charts/MonthMini";
import CurveChart from "../../ui/charts/CurveChart";
import ReviewCard from "../../ui/domain/ReviewCard";
import { describeReminder } from "../../ui/domain/reminderDisplay";
import { NO_DATA } from "../../ui/designPreview";
import cx from "../../ui/cx";
import { formatCurrency, formatDayMonth } from "../../utils/financeFormat";
import { isHabitDone } from "../../hooks/data/todaySelectors";
import { describeProgress, selectHabitProgress } from "../../hooks/data/habitSelectors";
import { weekDiffText } from "../../hooks/data/financeSelectors";
import { EventRows, MoreLink, PaymentRows, SummaryHead, TaskRows, HabitTomorrowRows } from "./HomeSummary";
import styles from "./HomeWeb.module.css";

const days = (count) => `${count} ${count === 1 ? "día" : "días"}`;
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/**
 * Tu ritmo (4.2): orbe pequeño + conteos, línea de vencidas (lleva a Tareas), summaryLine y la
 * frase del día en una línea con "↻". Ya no reserva los 214 px del panel de la frase.
 */
export function RitmoWidget({ ritmo, summaryLine, quote, onNextQuote, overdueCount = 0, onOverdue }) {
  const parts = [
    { label: "Tareas", value: `${ritmo.tasks.done}/${ritmo.tasks.total}` },
    { label: "Hábitos", value: `${ritmo.habits.done}/${ritmo.habits.total}` },
    { label: "Eventos", value: `${ritmo.events.done}/${ritmo.events.total}` },
  ];

  return (
    <>
      <div className={styles.blobLime} aria-hidden="true" />
      <div className={styles.blobTeal} aria-hidden="true" />
      <div className={styles.ritmoBody}>
        <div className={styles.ritmoTop}>
          <LiquidOrb pct={ritmo.pct} size="mobile" label={`${ritmo.done} de ${ritmo.total} de hoy`} />
          <dl className={styles.parts}>
            {parts.map((part) => (
              <div key={part.label} className={styles.part}>
                <dt className={styles.partLabel}>{part.label}</dt>
                <dd className={styles.partValue}>{part.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        {overdueCount > 0 && (
          <button type="button" className={styles.overdueLine} onClick={onOverdue}>
            <span className={styles.overdueDot} aria-hidden="true" />
            <span className={styles.overdueText}>{plural(overdueCount, "vencida", "vencidas")} de días anteriores</span>
            <span className={styles.overdueSee}>Ver</span>
          </button>
        )}
        {summaryLine && <p className={styles.summaryLine}>{summaryLine}</p>}
        <p className={styles.quoteLine}>
          <span className={styles.quoteText}>“{quote}”</span>
          <button type="button" className={styles.nextQuote} onClick={onNextQuote} aria-label="Otra frase">
            <Icon name="refresh" size={14} strokeWidth={2} />
          </button>
        </p>
      </div>
    </>
  );
}

const AGENDA_FILTERS = [
  { value: "all", label: "Todo" },
  { value: "event", label: "Eventos" },
  { value: "task", label: "Tareas" },
];

/**
 * Agenda (3 columnas). Si no hay nada con hora: EmptyState con "Ver las 24 h" (muestra la línea
 * del día completo, vacía) y "Agregar algo" (hoja Nueva actividad).
 */
export function AgendaWidget({ dayLabel, items, filter, onFilter, onPrev, onNext, now, onAdd }) {
  const [showDay, setShowDay] = useState(false);
  const empty = items.length === 0;

  return (
    <>
      <div className={styles.agendaBar}>
        <IconButton icon="chevronLeft" label="Día anterior" size={40} variant="soft" strokeWidth={2} onClick={onPrev} />
        <span className={styles.dayLabel}>{dayLabel}</span>
        <IconButton icon="chevronRight" label="Día siguiente" size={40} variant="soft" strokeWidth={2} onClick={onNext} />
        <span className={styles.flex} />
        {AGENDA_FILTERS.map((option) => (
          <Chip key={option.value} selected={filter === option.value} onClick={() => onFilter(option.value)}>
            {option.label}
          </Chip>
        ))}
      </div>
      {empty && !showDay ? (
        <EmptyState
          framed
          compact
          icon="clock"
          title={filter === "all" ? "Nada programado con hora para este día" : "Nada de este tipo con hora para este día"}
          actions={[
            { label: "Ver las 24 h", icon: "clock", onClick: () => setShowDay(true) },
            { label: "Agregar algo", icon: "plus", onClick: onAdd },
          ]}
        />
      ) : (
        <HorizontalTimeline items={items} now={now} emptyText="Nada programado para este día." />
      )}
    </>
  );
}

/**
 * Pagos y cobros (2 columnas): Por pagar / Por cobrar; los vencidos y de hoy con su ✓ y, si no
 * hay nada por confirmar, "Todo al día ✓ · Próximo pago: …".
 */
export function PagosWidget({ groups, due, today, onSettle }) {
  const next = groups.out.find((reminder) => String(reminder.scheduledDate).slice(0, 10) > today);
  const nextText = next ? `${describeReminder(next, today).name}, ${formatDayMonth(String(next.scheduledDate).slice(0, 10))}` : "";

  return (
    <div className={styles.summary}>
      <div className={styles.pagosTotals}>
        <div className={styles.pagosBox}>
          <span className={styles.finLabel}>Por pagar</span>
          <span className={styles.pagosValue}>{formatCurrency(groups.outTotal)}</span>
        </div>
        <div className={styles.pagosBox}>
          <span className={styles.finLabel}>Por cobrar</span>
          <span className={cx(styles.pagosValue, styles.incomeValue)}>{formatCurrency(groups.inTotal)}</span>
        </div>
      </div>
      {due.length > 0 ? (
        <PaymentRows reminders={due} todayKey={today} onSettle={onSettle} />
      ) : (
        <p className={styles.note}>
          Todo al día ✓{next ? ` · Próximo pago: ${nextText}` : ""}
        </p>
      )}
    </div>
  );
}

export function CalendarWidget(props) {
  return <MonthMini {...props} />;
}

/**
 * Tareas pendientes del día elegido (si es hoy, las vencidas primero, con borde --text-late),
 * las 3 más urgentes. Al completarse desaparecen; si hoy ya no queda ninguna, las de mañana.
 */
export function TasksWidget({ summary, todayKey, onToggle, isPending }) {
  return (
    <div className={styles.summary}>
      {summary.top.length > 0 && (
        <div className={styles.taskList}>
          <TaskRows tasks={summary.top} todayKey={todayKey} onToggle={onToggle} isPending={isPending} highlightLate />
        </div>
      )}
      <SummaryHead summary={summary} todayKey={todayKey} />
      <MoreLink more={summary.more} to="/tasks" module="Tareas" />
    </div>
  );
}

/**
 * Eventos: arriba, el último que pasó sin marcar en ReviewCard compacta (Marcar realizado / No
 * asistí); debajo, los sin realizar del día elegido (o de mañana).
 */
export function EventsWidget({ summary, review = [], todayKey, onToggle, onMiss, isPending }) {
  const first = review[0];
  return (
    <div className={styles.summary}>
      {first && (
        <ReviewCard
          compact
          title={first.title}
          date={first.eventDate}
          disabled={isPending("event", first.id)}
          onDone={() => onToggle(first)}
          onMissed={() => onMiss(first)}
        />
      )}
      {review.length > 1 && <p className={styles.note}>Y {plural(review.length - 1, "evento más", "eventos más")} por revisar en Eventos.</p>}
      {summary.top.length > 0 && (
        <div className={styles.taskList}>
          <EventRows events={summary.top} onToggle={onToggle} isPending={isPending} />
        </div>
      )}
      <SummaryHead summary={summary} todayKey={todayKey} />
      <MoreLink more={summary.more} to="/events" module="Eventos" />
    </div>
  );
}

/**
 * Hábitos (4.2): los que faltan hoy; uno de cantidad (Agua) con "+1 vaso", igual que en Hábitos;
 * abajo, la racha y la mejor racha. Con todos cumplidos se muestran los de mañana, sin botón.
 */
export function HabitsWidget({ pending, ritmo, todayKey, onToggle, onIncrement, isPending, streak }) {
  const habits = pending.mode === "day" ? pending.top : [];

  return (
    <div className={styles.summary}>
      {ritmo.total === 0 && <p className={styles.empty}>Aún no tienes hábitos.</p>}
      {pending.mode === "tomorrow" && (
        <div className={styles.taskList}>
          <HabitTomorrowRows habits={pending.top} />
        </div>
      )}
      {habits.map((habit) => {
        const done = isHabitDone(habit);
        const progress = selectHabitProgress(habit);
        const busy = isPending("habit", habit.id);
        const meta = progress ? describeProgress(progress) : habit.frequency;
        const plusOne = progress && progress.type !== "duration" && !done;
        return (
          <div key={habit.id} className={cx(styles.habitRow, done && styles.habitDone)}>
            <span className={styles.habitCopy}>
              <span className={styles.habitName}>{habit.name}</span>
              <span className={styles.habitMeta}>{meta}</span>
            </span>
            {plusOne ? (
              <button
                type="button"
                className={styles.plusOne}
                disabled={busy}
                aria-label={`Sumar ${progress.unitOne ? `un ${progress.unitOne}` : "uno"}: ${habit.name}`}
                onClick={() => onIncrement(habit)}
              >
                +1{progress.unitOne ? ` ${progress.unitOne}` : ""}
              </button>
            ) : (
              <button
                type="button"
                className={styles.habitCheck}
                aria-pressed={done}
                aria-label={`${progress ? "Registrar avance" : "Marcar cumplido"}: ${habit.name}`}
                disabled={busy}
                onClick={() => onToggle(habit)}
              >
                <Icon name="check" size={15} strokeWidth={2.6} />
              </button>
            )}
          </div>
        );
      })}
      {ritmo.total > 0 && <SummaryHead summary={pending} todayKey={todayKey} />}
      <MoreLink more={pending.mode === "day" ? pending.more : 0} to="/habits" module="Hábitos" />
      <span className={styles.flex} />
      <p className={styles.note}>
        Racha: {streak ? days(streak.current) : NO_DATA} · Mejor: {streak ? days(streak.best) : NO_DATA}
      </p>
    </div>
  );
}

/**
 * Finanzas (2 columnas, 4.2): Disponible hoy, Ingresos, Gastos, Programado (lo de fecha futura del
 * mes) y el AlertPill con saldo negativo.
 */
export function FinanceWidget({ finance, scheduled, message }) {
  const minis = [
    { key: "in", label: "Ingresos", value: finance?.income },
    { key: "out", label: "Gastos", value: finance?.expenses },
    { key: "scheduled", label: "Programado", value: scheduled?.total ?? 0 },
  ];
  return (
    <div className={styles.summary}>
      <span className={styles.finLabel}>Disponible hoy</span>
      <span className={styles.finAmount}>{finance ? formatCurrency(finance.balance) : NO_DATA}</span>
      <dl className={styles.finMinis}>
        {minis.map((mini) => (
          <div key={mini.key} className={styles.finMini}>
            <dt className={styles.finLabel}>{mini.label}</dt>
            <dd className={styles.finMiniValue}>{finance ? formatCurrency(mini.value) : NO_DATA}</dd>
          </div>
        ))}
      </dl>
      {message?.kind === "negative" && <AlertPill className={styles.finAlert}>{message.text}</AlertPill>}
    </div>
  );
}

export function WeekExpensesWidget({ week }) {
  const less = week.diff <= 0;
  const max = Math.max(...week.days.map((day) => day.amount));
  const maxDay = week.days.find((day) => day.amount === max);
  // Misma regla que Finanzas (selectWeekSpending): desde el inicio de la semana hasta hoy, contra
  // los mismos días de la semana pasada.
  const comparison = weekDiffText(week);

  return (
    <div className={styles.week}>
      <div className={styles.weekLead}>
        <span className={styles.finLabel}>Esta semana</span>
        <SplitAmount value={week.total} />
        <span className={styles.finIncome}>
          <Icon name={less ? "arrowDownRight" : "arrowUpRight"} size={14} strokeWidth={2} className={styles.weekIcon} />
          {comparison}
        </span>
      </div>
      <CurveChart
        values={week.days.map((day) => day.amount)}
        labels={week.days.map((day) => day.label)}
        formatTip={formatCurrency}
        ariaLabel={`Gasto diario de esta semana; el mayor fue el ${maxDay.label} con ${formatCurrency(max)}`}
      />
    </div>
  );
}
