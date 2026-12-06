// Contenido de cada widget de Hoy móvil (Hoy.dc.html). El marco (abrir, controles de
// Personalizar) lo pone MobileWidgetGrid.
import { Link } from "react-router-dom";
import Icon from "../../ui/icons/Icon";
import IconButton from "../../ui/primitives/IconButton";
import LiquidOrb from "../../ui/charts/LiquidOrb";
import HalfGauge from "../../ui/charts/HalfGauge";
import LollipopTimeline from "../../ui/charts/LollipopTimeline";
import getLollipopRange from "../../ui/charts/lollipopRange";
import MoneyCard from "../../ui/domain/MoneyCard";
import AlertPill from "../../ui/primitives/AlertPill";
import { NO_DATA } from "../../ui/designPreview";
import cx from "../../ui/cx";
import { formatCurrency } from "../../utils/financeFormat";
import { formatClock, formatHourLabel } from "../../utils/dates";
import { getEventTimeRange, getTaskTimeRange, isEventDone, isTaskDoneOn } from "../../hooks/data/todaySelectors";
import { isTaskOverdue } from "../../hooks/data/taskSelectors";
import { SummaryLines } from "./HomeSummary";
import { eventLine, habitLine, paymentLine, taskLine } from "./summaryText";
import styles from "./HomeMobile.module.css";

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function WidgetHead({ icon, iconClass, title, filled = false }) {
  return (
    <div className={styles.head}>
      <div className={styles.headLead}>
        <span className={cx(styles.headIcon, iconClass)} aria-hidden="true">
          <Icon name={icon} size={icon === "pulse" ? 16 : 15} strokeWidth={filled ? undefined : 2} />
        </span>
        <h2 className={styles.tileTitle}>{title}</h2>
      </div>
    </div>
  );
}

// overdueCount > 0: línea "• N vencida(s) de días anteriores · Ver" que lleva a Tareas (3.1).
export function SummaryWidget({ ritmo, summaryLine, overdueCount = 0, onOverdue }) {
  const parts = [
    { label: "Tareas", value: `${ritmo.tasks.done}/${ritmo.tasks.total}` },
    { label: "Hábitos", value: `${ritmo.habits.done}/${ritmo.habits.total}` },
    { label: "Eventos", value: `${ritmo.events.done}/${ritmo.events.total}` },
  ];

  return (
    <>
      <div className={styles.blobLime} aria-hidden="true" />
      <div className={styles.blobTeal} aria-hidden="true" />
      <h2 className={cx(styles.cardTitle, styles.raised)}>Tu ritmo de hoy</h2>
      <div className={cx(styles.summaryRow, styles.raised)}>
        <LiquidOrb size="mobile" pct={ritmo.pct} label={`${ritmo.done} de ${ritmo.total} actividades`} />
        <div className={styles.summaryParts}>
          {parts.map((part) => (
            <div key={part.label} className={styles.summaryPart}>
              <span className={styles.summaryPartLabel}>{part.label}</span>
              <span className={styles.summaryPartValue}>{part.value}</span>
            </div>
          ))}
        </div>
      </div>
      {overdueCount > 0 && (
        <button type="button" className={cx(styles.overdueLine, styles.raised)} onClick={onOverdue}>
          <span className={styles.overdueDot} aria-hidden="true" />
          <span className={styles.overdueText}>
            {plural(overdueCount, "vencida", "vencidas")} de días anteriores
          </span>
          <span className={styles.overdueSee}>Ver</span>
        </button>
      )}
      <p className={cx(styles.summaryLine, styles.raised)}>{summaryLine}</p>
    </>
  );
}

// Los mosaicos de Tareas, Eventos, Hábitos y Finanzas muestran su cifra y, debajo, los 3 primeros
// pendientes como texto (SummaryLines). Tocar el mosaico abre la hoja con todos los del día.

// Eventos sin realizar del día elegido (o de mañana si hoy ya no queda ninguno).
export function EventsWidget({ summary, todayKey }) {
  return (
    <>
      <WidgetHead icon="calendar" iconClass={styles.iconDark} title="Eventos" />
      <div className={styles.bigRow}>
        <span className={styles.midNumber}>{summary.items.length}</span>
        <span className={styles.midUnit}>{summary.mode === "tomorrow" ? "mañana" : "por asistir"}</span>
      </div>
      <SummaryLines summary={summary} todayKey={todayKey} lineFor={eventLine} />
    </>
  );
}

// Cumplidos hoy (ritmo) y los que faltan (pending; con todos cumplidos, los de mañana).
export function HabitsWidget({ summary, pending, todayKey }) {
  return (
    <>
      <WidgetHead icon="flameSolid" iconClass={styles.iconLime} title="Hábitos" filled />
      <div className={styles.activityCount}>
        <span className={styles.midNumber}>{summary.done}</span>
        <span className={styles.bigUnit}>/{summary.total} hoy</span>
      </div>
      <div className={styles.pips} role="img" aria-label={`${summary.done} de ${summary.total} hábitos cumplidos`}>
        {Array.from({ length: Math.max(summary.total, 1) }, (_, index) => (
          <span key={index} className={cx(styles.pip, index < summary.done && styles.pipOn)} />
        ))}
      </div>
      {summary.total > 0 && <SummaryLines summary={pending} todayKey={todayKey} lineFor={habitLine} />}
    </>
  );
}

/**
 * Tareas pendientes del día elegido; si es hoy, también las vencidas (en rojo). Si hoy ya no queda
 * nada, las de mañana. doneCount: hechas ese día, para el medidor.
 */
export function TasksWidget({ summary, doneCount, todayKey }) {
  const left = summary.items.length;
  const tomorrow = summary.mode === "tomorrow";
  const lateCount = summary.mode === "day" && summary.isToday ? summary.items.filter((task) => isTaskOverdue(task, todayKey)).length : 0;
  const done = tomorrow ? 0 : doneCount;
  const total = done + left;

  return (
    <>
      <WidgetHead icon="taskCircle" iconClass={styles.iconMuted} title="Tareas" />
      <HalfGauge
        ratio={total === 0 ? 0 : done / total}
        value={left}
        caption={tomorrow ? "mañana" : "por hacer"}
        ariaLabel={tomorrow
          ? `Hoy está todo listo; mañana tienes ${plural(left, "tarea", "tareas")}`
          : `${done} de ${total} tareas hechas, ${left} por hacer${lateCount ? `, ${plural(lateCount, "vencida", "vencidas")}` : ""}`}
      />
      <SummaryLines summary={summary} todayKey={todayKey} lineFor={taskLine(todayKey)} />
    </>
  );
}

// Finanzas: pagos y cobros por confirmar de hoy y vencidos (o los de mañana) y el saldo del mes.
// message: selectFinanceMessage (saldo negativo → por confirmar → próximos → nada pendiente).
// El widget mide media pantalla: un monto de 10 o más caracteres ("−$1.234.567") no cabe a 26 px
// y se cortaría con "…". Se baja un paso solo en ese caso; los montos normales siguen a 26 px.
function amountSizeClass(text) {
  if (text.length > 11) return styles.financeAmountXL;
  if (text.length > 9) return styles.financeAmountL;
  return "";
}

export function FinanceWidget({ summary, finance, message, todayKey }) {
  const hasDue = summary.items.some((item) => item.scheduledDate.slice(0, 10) <= todayKey);
  let unit = "por confirmar";
  if (!hasDue && summary.items.length > 0) unit = summary.mode === "tomorrow" ? "mañana" : "próximos";
  // Saldo negativo (3.1): "Disponible" + monto grande + AlertPill con el mensaje.
  if (message.kind === "negative" && finance) {
    return (
      <>
        <WidgetHead icon="wallet" iconClass={styles.iconMint} title="Finanzas" />
        <span className={styles.financeLabel}>Disponible</span>
        <span className={`${styles.financeAmount} ${amountSizeClass(formatCurrency(finance.balance))}`}>
          {formatCurrency(finance.balance)}
        </span>
        <AlertPill className={styles.financeAlert}>{message.text}</AlertPill>
      </>
    );
  }
  return (
    <>
      <WidgetHead icon="wallet" iconClass={styles.iconMint} title="Finanzas" />
      <div className={styles.bigRow}>
        <span className={styles.midNumber}>{summary.items.length}</span>
        <span className={styles.midUnit}>{unit}</span>
      </div>
      <SummaryLines summary={summary} todayKey={todayKey} lineFor={paymentLine(todayKey)} note={message.text} />
      <span className={styles.flex} />
      <span className={styles.meta}>Disponible {finance ? formatCurrency(finance.balance) : NO_DATA}</span>
    </>
  );
}

export function PaymentsWidget({ groups, today, onSettle }) {
  const next = [...groups.out, ...groups.in].slice(0, 3);

  return (
    <>
      <div className={styles.headRow}>
        <h2 className={styles.cardTitle}>Pagos y cobros</h2>
        <IconButton as={Link} to="/expenses" icon="arrowUpRight" label="Ver recurrentes" size={44} variant="soft" iconSize={16} strokeWidth={1.8} />
      </div>
      <div className={styles.payBoxes}>
        <div className={styles.payBox}>
          <span className={styles.payLabel}>
            Por pagar · {groups.out.length}
            {groups.lateCount > 0 && (
              <span className={styles.lateChip}>{plural(groups.lateCount, "vencido", "vencidos")}</span>
            )}
          </span>
          <span className={styles.payTotal}>{formatCurrency(groups.outTotal)}</span>
        </div>
        <div className={styles.payBox}>
          <span className={styles.payLabel}>Por cobrar · {groups.in.length}</span>
          <span className={cx(styles.payTotal, styles.income)}>{formatCurrency(groups.inTotal)}</span>
        </div>
      </div>
      <div className={styles.payList}>
        {next.map((reminder) => (
          <MoneyCard key={reminder.occurrenceId} reminder={reminder} variant="row" today={today} onSettle={onSettle} />
        ))}
        {next.length === 0 && <span className={styles.allClear}>Todo al día ✓</span>}
      </div>
    </>
  );
}

// Las de varios días ponen su pin el primer día en la hora de inicio y el último en la de fin.
export function DayWidget({ tasks, events, nowHours, todayKey }) {
  const pins = [
    ...events.map((event) => ({ key: `event-${event.id}`, range: getEventTimeRange(event, todayKey), kind: "event", done: isEventDone(event) })),
    ...tasks.map((task) => ({ key: `task-${task.id}`, range: getTaskTimeRange(task, todayKey), kind: "task", done: isTaskDoneOn(task, todayKey) })),
  ]
    .filter((pin) => pin.range)
    .map((pin) => ({ key: pin.key, hours: pin.range.edge === "end" ? pin.range.end : pin.range.start, kind: pin.kind, done: pin.done }));
  const pendingCount = pins.filter((pin) => !pin.done).length;
  const range = getLollipopRange(pins);

  return (
    <>
      <div className={styles.headRow}>
        <h2 className={styles.cardTitle}>Tu día</h2>
        <span className={styles.meta}>{plural(pendingCount, "pendiente", "pendientes")}</span>
      </div>
      <LollipopTimeline
        pins={pins}
        now={nowHours}
        ariaLabel={`Línea de tiempo de hoy de ${formatHourLabel(range.start)} a ${formatHourLabel(range.end)} con ${pins.length} actividades; son las ${formatClock(nowHours)}`}
      />
      <div className={styles.legend}>
        <span className={styles.legendItem}><span className={cx(styles.legendDot, styles.legendEvent)} />Eventos</span>
        <span className={styles.legendItem}><span className={cx(styles.legendDot, styles.legendTask)} />Tareas</span>
        <span className={styles.legendItem}><span className={cx(styles.legendDot, styles.legendDone)} />Hecho</span>
      </div>
    </>
  );
}
