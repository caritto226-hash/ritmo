// Contenido de cada widget del Inicio web (Inicio.dc.html). El marco (título, abrir,
// controles de Personalizar) lo pone WidgetGrid.
import Icon from "../../ui/icons/Icon";
import IconButton from "../../ui/primitives/IconButton";
import Chip from "../../ui/primitives/Chip";
import SplitAmount from "../../ui/primitives/SplitAmount";
import LiquidOrb from "../../ui/charts/LiquidOrb";
import HorizontalTimeline from "../../ui/charts/HorizontalTimeline";
import MonthMini from "../../ui/charts/MonthMini";
import BubbleStats from "../../ui/charts/BubbleStats";
import CurveChart from "../../ui/charts/CurveChart";
import MoneyCarousel from "../../ui/domain/MoneyCarousel";
import { NO_DATA } from "../../ui/designPreview";
import cx from "../../ui/cx";
import { formatCurrency } from "../../utils/financeFormat";
import { isHabitDone } from "../../hooks/data/todaySelectors";
import { describeProgress, selectHabitProgress } from "../../hooks/data/habitSelectors";
import { weekDiffText } from "../../hooks/data/financeSelectors";
import { EventRows, HabitTomorrowRows, MoreLink, PaymentRows, SummaryHead, TaskRows } from "./HomeSummary";
import styles from "./HomeWeb.module.css";

const days = (count) => `${count} ${count === 1 ? "día" : "días"}`;

// summaryLine: selectRitmoSummaryLine, la misma frase del Hoy móvil, debajo de los conteos.
export function RitmoWidget({ ritmo, summaryLine, quote, onNextQuote, onEditQuotes, streakDays }) {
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
        <LiquidOrb pct={ritmo.pct} label={`${ritmo.done} de ${ritmo.total} actividades`} />
        <div className={styles.parts}>
          {parts.map((part) => (
            <div key={part.label} className={styles.part}>
              <span className={styles.partLabel}>{part.label}</span>
              <span className={styles.partValue}>{part.value}</span>
            </div>
          ))}
        </div>
        {summaryLine && <p className={styles.summaryLine}>{summaryLine}</p>}
      </div>
      <div className={styles.quotePanel}>
        <div className={styles.quoteTop}>
          <span className={styles.quoteLabel}>
            <Icon name="note" size={15} />
            Tu frase de hoy
          </span>
          <span className={styles.streak} aria-label={streakDays != null ? `Racha de ${days(streakDays)}` : "Racha: sin datos"}>
            <Icon name="flameSolid" size={13} />
            {streakDays != null ? days(streakDays) : NO_DATA}
          </span>
        </div>
        <p className={styles.quote}>“{quote}”</p>
        <div className={styles.quoteActions}>
          <button type="button" className={styles.nextQuote} onClick={onNextQuote}>
            Otra frase
            <span className={styles.nextQuoteIcon} aria-hidden="true">
              <Icon name="refresh" size={14} strokeWidth={2} />
            </span>
          </button>
          {/* Sin onEditQuotes (bandera editQuotes apagada) no se muestra el lápiz. */}
          {onEditQuotes && (
            <IconButton icon="pencil" label="Editar mis frases" size={44} variant="glass" iconSize={16} strokeWidth={1.8} onClick={onEditQuotes} />
          )}
        </div>
      </div>
    </>
  );
}

const AGENDA_FILTERS = [
  { value: "all", label: "Todo" },
  { value: "event", label: "Eventos" },
  { value: "task", label: "Tareas" },
];

export function AgendaWidget({ dayLabel, items, filter, onFilter, onPrev, onNext, now }) {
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
      <HorizontalTimeline items={items} now={now} emptyText="Nada programado para este día." />
    </>
  );
}

export function PagosWidget({ groups, today, onSettle }) {
  const sections = [
    { key: "out", title: "Próximos gastos", total: `Por pagar ${formatCurrency(groups.outTotal)}`, list: groups.out },
    { key: "in", title: "Próximos ingresos", total: `Por cobrar ${formatCurrency(groups.inTotal)}`, list: groups.in },
  ];

  return sections.map((section) => (
    <MoneyCarousel
      key={section.key}
      title={section.title}
      total={section.total}
      reminders={section.list}
      today={today}
      onSettle={onSettle}
    />
  ));
}

export function CalendarWidget(props) {
  return <MonthMini {...props} />;
}

/**
 * Tareas pendientes del día elegido (si es hoy, las vencidas primero), las 3 más urgentes. Al
 * completarse desaparecen; si hoy ya no queda ninguna, se muestran las de mañana.
 */
export function TasksWidget({ summary, todayKey, onToggle, isPending }) {
  return (
    <div className={styles.summary}>
      <SummaryHead summary={summary} todayKey={todayKey} />
      {summary.top.length > 0 && (
        <div className={styles.taskList}>
          <TaskRows tasks={summary.top} todayKey={todayKey} onToggle={onToggle} isPending={isPending} />
        </div>
      )}
      <MoreLink more={summary.more} to="/tasks" module="Tareas" />
    </div>
  );
}

// Eventos sin realizar del día elegido (o de mañana), los 3 primeros por hora.
export function EventsWidget({ summary, todayKey, onToggle, isPending }) {
  return (
    <div className={styles.summary}>
      <SummaryHead summary={summary} todayKey={todayKey} />
      {summary.top.length > 0 && (
        <div className={styles.taskList}>
          <EventRows events={summary.top} onToggle={onToggle} isPending={isPending} />
        </div>
      )}
      <MoreLink more={summary.more} to="/events" module="Eventos" />
    </div>
  );
}

/**
 * Hábitos: la burbuja es el avance de hoy (ritmo); la lista, solo los que faltan (los 3 primeros).
 * Los cumplidos desaparecen; con todos cumplidos se muestran los de mañana, sin botón.
 * Satélites con datos reales (docs/pendientes.md #1 y #2), tocables (agregado aprobado):
 * - "racha": la racha global (GET /habits/stats); abre la hoja "Tu racha".
 * - conteo: el hábito de cantidad de hoy (primero el de agua) con su "3/8"; suma 1, o si ya está
 *   cumplido abre la hoja para corregir la cantidad. Sin hábitos de conteo: "—" y "Sin conteo".
 */
export function HabitsWidget({ pending, ritmo, todayKey, onToggle, isPending, streak, counterHabit, onOpenStreak, onCounter }) {
  const summary = ritmo;
  const habits = pending.mode === "day" ? pending.top : [];
  const pct = summary.total === 0 ? 0 : Math.round((summary.done / summary.total) * 100);
  const counter = counterHabit ? selectHabitProgress(counterHabit) : null;
  const counterCaption = counter ? counter.unitLabel || counterHabit.name : "Sin conteo";
  let counterLabel = "Sin hábitos de conteo hoy";
  if (counter) {
    counterLabel = isHabitDone(counterHabit)
      ? `${counterHabit.name}: ${describeProgress(counter)}, cumplido. Corregir la cantidad`
      : `${counterHabit.name}: ${describeProgress(counter)}. Sumar ${counter.unitOne ? `un ${counter.unitOne}` : "uno"}`;
  }

  return (
    <div className={styles.habits}>
      <BubbleStats
        main={{ value: pct, unit: "%", caption: "hoy", ariaLabel: `${summary.done} de ${summary.total} hábitos cumplidos hoy` }}
        satellites={[
          {
            key: "streak",
            value: streak ? `${streak.current}d` : NO_DATA,
            caption: "racha",
            ariaLabel: streak ? `Racha de ${days(streak.current)}. Ver tu racha` : "Racha: sin datos",
            size: 76,
            valueSize: 22,
            captionSize: 10,
            position: { top: 4, marginLeft: 34 },
            onClick: streak ? onOpenStreak : undefined,
          },
          {
            key: "counter",
            value: counter ? `${counter.count}/${counter.goal}` : NO_DATA,
            caption: counterCaption,
            ariaLabel: counterLabel,
            size: 60,
            valueSize: 17,
            captionSize: 9,
            position: { bottom: 6, marginLeft: -118 },
            onClick: counter ? () => onCounter(counterHabit) : undefined,
            disabled: counter ? isPending("habit", counterHabit.id) : false,
          },
        ]}
      />
      <div className={styles.habitList}>
        {summary.total === 0 && <p className={styles.empty}>Aún no tienes hábitos.</p>}
        {summary.total > 0 && <SummaryHead summary={pending} todayKey={todayKey} />}
        {pending.mode === "tomorrow" && (
          <div className={styles.taskList}>
            <HabitTomorrowRows habits={pending.top} />
          </div>
        )}
        {habits.map((habit) => {
          const done = isHabitDone(habit);
          // Cantidad o tiempo: con avance parcial, la meta muestra "2 de 8 vasos hoy" y el ✓ abre la
          // hoja para registrar (+ 1, la meta u otra cantidad) en lugar de dar la meta por cumplida.
          const progress = selectHabitProgress(habit);
          let meta = habit.frequency;
          if (done) meta = "Cumplido hoy";
          else if (progress?.count > 0) meta = `${describeProgress(progress)} hoy`;
          let actionLabel = "Marcar cumplido";
          if (done) actionLabel = progress ? "Volver a 0" : "Desmarcar";
          else if (progress) actionLabel = progress.type === "duration" ? "Registrar tiempo" : "Registrar avance";
          return (
            <div key={habit.id} className={cx(styles.habitRow, done && styles.habitDone)}>
              <span className={styles.habitCopy}>
                <span className={styles.habitName}>{habit.name}</span>
                <span className={styles.habitMeta}>{meta}</span>
              </span>
              <button
                type="button"
                className={styles.habitCheck}
                aria-pressed={done}
                aria-label={`${actionLabel}: ${habit.name}`}
                disabled={isPending("habit", habit.id)}
                onClick={() => onToggle(habit)}
              >
                <Icon name="check" size={15} strokeWidth={2.6} />
              </button>
            </div>
          );
        })}
        <MoreLink more={pending.mode === "day" ? pending.more : 0} to="/habits" module="Hábitos" />
      </div>
    </div>
  );
}

/**
 * Finanzas: pagos y cobros por confirmar de hoy y vencidos (los 3 primeros, con su ✓) o, si no
 * queda ninguno, los de mañana; abajo, el saldo del mes en una línea.
 */
// message: selectFinanceMessage (saldo negativo → por confirmar → próximos → nada pendiente).
export function FinanceWidget({ summary, finance, message, todayKey, onSettle }) {
  return (
    <div className={styles.summary}>
      <SummaryHead summary={summary} todayKey={todayKey} note={message.text} />
      {summary.top.length > 0 && <PaymentRows reminders={summary.top} todayKey={todayKey} onSettle={onSettle} />}
      <MoreLink more={summary.more} to="/expenses" module="Finanzas" />
      <span className={styles.flex} />
      <span className={styles.finIncome}>
        Disponible este mes · {finance ? formatCurrency(finance.balance) : NO_DATA}
      </span>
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
