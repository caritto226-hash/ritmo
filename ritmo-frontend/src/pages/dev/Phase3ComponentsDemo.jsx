import { useState } from "react";
import Card from "../../ui/primitives/Card";
import Chip from "../../ui/primitives/Chip";
import SegmentedControl from "../../ui/primitives/SegmentedControl";
import ViewToggle from "../../ui/primitives/ViewToggle";
import AlertPill from "../../ui/primitives/AlertPill";
import ChipRow from "../../ui/primitives/ChipRow";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import RangeTag from "../../ui/domain/RangeTag";
import AgendaList from "../../ui/domain/AgendaList";
import ReviewCard from "../../ui/domain/ReviewCard";
import EventDateRow from "../../ui/domain/EventDateRow";
import WhenField from "../../ui/domain/WhenField";
import ScheduleSummary from "../../ui/domain/ScheduleSummary";
import Switch from "../../ui/primitives/Switch";
import { describeSchedule } from "../../hooks/data/formSchedule";
import RangeCalendar from "../../ui/domain/RangeCalendar";
import DayRing, { DayRingLegend } from "../../ui/charts/DayRing";
import { CirclePill, MobilePageTitle } from "../../ui/shell/MobileShell";
import { selectTaskAgenda } from "../../hooks/data/agendaSelectors";
import { addDays, getBogotaNow, getWeekKeys, parseDateKey } from "../../utils/dates";
import { formatCurrency } from "../../utils/financeFormat";
import categoryColors from "../../constants/categoryColors";
import styles from "./UiPlayground.module.css";

// Fase 3 · Parte A: componentes base nuevos o cambiados (ENTREGA_FASE3 §2). Datos de ejemplo solo
// de /dev/ui (las pantallas usan la API). Incluye títulos de 80 caracteres y montos grandes para
// revisar cortes y saltos de línea.

const LONG_TITLE = "Preparar la presentación final del proyecto de software con todas las evidencias";

const CATS = {
  personal: { id: 1, name: "Personal", color: categoryColors[3] },
  trabajo: { id: 2, name: "Trabajo", color: categoryColors[1] },
  sena: { id: 3, name: "SENA", color: categoryColors[5] },
  proyecto: { id: 4, name: "Proyecto", color: categoryColors[6] },
};

function sampleTasks(today) {
  const at = (key, time) => `${key} ${time}:00`;
  return [
    { id: 1, title: "Prueba TiDB", dueDate: addDays(today, -2), status: "pendiente", priority: "media" },
    { id: 2, title: "Comprar regalo", dueDate: today, status: "pendiente", priority: "baja", category: CATS.personal },
    { id: 3, title: "Revisar correos", dueDate: today, startAt: at(today, "09:00"), duration: 30, status: "completada", priority: "media", category: CATS.trabajo },
    { id: 4, title: "Entregar trabajo SENA", dueDate: today, startAt: at(today, "14:00"), endAt: at(today, "16:00"), status: "pendiente", priority: "alta", category: CATS.sena },
    {
      id: 5, title: "Portafolio web", dueDate: addDays(today, -1), endDate: addDays(today, 1), startAt: at(addDays(today, -1), "09:00"),
      endAt: at(addDays(today, 1), "18:00"), status: "pendiente", priority: "alta", category: CATS.proyecto,
      completionMode: "daily", completedDays: [addDays(today, -1)],
    },
    { id: 6, title: LONG_TITLE, dueDate: today, startAt: at(today, "23:00"), duration: 20, status: "pendiente", priority: "baja", category: CATS.personal },
  ];
}

const PHONE_WIDTHS = [360, 390];

// Marco del ancho de un teléfono con el margen lateral de la app (MobileShell default: 20 px).
const phoneFrame = (width) => ({
  width,
  flex: "none",
  boxSizing: "border-box",
  padding: "16px 20px",
  display: "flex",
  flexDirection: "column",
  gap: 12,
  borderRadius: "var(--radius-card)",
  background: "var(--bg)",
  outline: "1px dashed var(--line-strong)",
});

const MONEY_FILTERS =["Todos", "Ingresos", "Gastos", "Programados", "Vivienda y servicios", "Gastos hormiga", "Transporte"];
const RING_STATES = ["normal", "normal", "done", "normal", "selected", "future", "future"];

function Phase3ComponentsDemo() {
  const [when, setWhen] = useState(() => ({ start: getBogotaNow().dateKey, end: addDays(getBogotaNow().dateKey, 2), multi: true }));
  const [noTime, setNoTime] = useState(false);
  const [completion, setCompletion] = useState("once");
  const today = getBogotaNow().dateKey;
  const [tasks, setTasks] = useState(() => sampleTasks(today));
  const [tasksView, setTasksView] = useState("stack");
  const [kind, setKind] = useState("expense");
  const [filter, setFilter] = useState("Todos");
  const [selectedDay, setSelectedDay] = useState(today);
  const [singleDay, setSingleDay] = useState(today);
  const [range, setRange] = useState({ start: today, end: addDays(today, 2) });
  const [edge, setEdge] = useState("start");
  const [retrying, setRetrying] = useState(false);

  const agenda = selectTaskAgenda(tasks, today, today);
  const week = getWeekKeys(today);

  // Marca el check: en modo diario solo el día que se ve; en los demás, la tarea completa.
  function toggle(row) {
    setTasks((current) => current.map((task) => {
      if (task.id !== row.id) return task;
      if (row.daily) {
        const days = task.completedDays || [];
        return { ...task, completedDays: days.includes(today) ? days.filter((key) => key !== today) : [...days, today] };
      }
      return { ...task, status: task.status === "completada" ? "pendiente" : "completada" };
    }));
  }

  function retry() {
    setRetrying(true);
    setTimeout(() => setRetrying(false), 1200);
  }

  return (
    <section className={styles.section} aria-labelledby="sec-phase3">
      <h2 id="sec-phase3" className={styles.h2}>Fase 3 · Base</h2>
      <span className={styles.caption}>
        Componentes de ENTREGA_FASE3 §2. Datos de ejemplo solo de esta página; vencidos en lavanda, completados en gris sin tachar.
      </span>

      <h3 className={styles.h3}>ViewToggle · SegmentedControl (aria-pressed, flechas, Inicio y Fin)</h3>
      <span className={styles.caption}>ViewToggle usa siempre la variante mobile, también en web.</span>
      <div className={styles.row}>
        <div style={{ width: 350 }}>
          <ViewToggle value={tasksView} onChange={setTasksView} label="Vista de tareas" />
        </div>
        <div style={{ width: 350 }}>
          <SegmentedControl
            variant="mobile"
            label="Tipo de movimiento"
            value={kind}
            onChange={setKind}
            options={[{ value: "expense", label: "Gasto" }, { value: "income", label: "Ingreso" }]}
          />
        </div>
      </div>

      <h3 className={styles.h3}>AlertPill · claro y sobre la tarjeta negra</h3>
      <div className={styles.grid}>
        <Card>
          <AlertPill>Revisa: 2 pagos vencidos por confirmar</AlertPill>
        </Card>
        <Card variant="dark">
          <span className={styles.darkText}>Disponible hoy</span>
          <span className={styles.bigNumber}>−{formatCurrency(99999999)}</span>
          <AlertPill tone="dark">Aún no registras ingresos este mes y el saldo quedó por debajo de cero</AlertPill>
        </Card>
      </div>

      <h3 className={styles.h3}>ChipRow · degradado y flecha solo si hay más chips</h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ maxWidth: 350 }}>
          <ChipRow label="Filtros de movimientos">
            {MONEY_FILTERS.map((name) => (
              <Chip key={name} variant="mobile" selected={filter === name} onClick={() => setFilter(name)}>{name}</Chip>
            ))}
          </ChipRow>
        </div>
        <ChipRow label="Filtros cortos">
          {MONEY_FILTERS.slice(0, 3).map((name) => (
            <Chip key={name} variant="mobile" selected={filter === name} onClick={() => setFilter(name)}>{name}</Chip>
          ))}
        </ChipRow>
      </div>

      <h3 className={styles.h3}>Skeleton · ErrorState · EmptyState</h3>
      <div className={styles.grid}>
        <Card><Skeleton label="Cargando tus tareas…" /></Card>
        <Card><ErrorState what="tareas" onRetry={retry} retrying={retrying} /></Card>
        <Card>
          <EmptyState title="No tienes tareas para hoy" message="Agrega una o disfruta el día libre." actions={[{ label: "Crear tarea", onClick: () => {} }]} />
        </Card>
        <Card>
          <EmptyState
            compact
            icon="clock"
            title="No hay nada con hora hoy"
            actions={[{ label: "Ver las 24 h", icon: "clock", onClick: () => {} }, { label: "Agregar algo", icon: "plus", onClick: () => {} }]}
          />
        </Card>
      </div>
      <EmptyState
        framed
        compact
        icon="clock"
        title="No hay tareas con hora hoy"
        actions={[{ label: "Ver las 24 h", icon: "clock", onClick: () => {} }]}
      />
      <span className={styles.caption}>framed: borde punteado, para listas sin tarjeta (Tareas y Eventos por horas).</span>

      <h3 className={styles.h3}>RangeTag</h3>
      <div className={styles.row}>
        <RangeTag label="Día 1 de 3" time="desde 9:00 a. m." />
        <RangeTag label="Día 2 de 3" />
        <RangeTag label="Día 3 de 3" time="hasta 6:00 p. m." />
        <RangeTag label="" />
        <span className={styles.caption}>sin "Día N de M" no se dibuja</span>
      </div>

      <h3 className={styles.h3}>Encabezado móvil · MobilePageTitle a 360 y 390 px</h3>
      <span className={styles.caption}>En 360–390 px la píldora queda solo con su ícono (el texto sigue como nombre accesible).</span>
      <div className={styles.row} style={{ alignItems: "flex-start" }}>
        {PHONE_WIDTHS.map((width) => (
          <div key={width} data-phone={`title-${width}`} style={phoneFrame(width)}>
            <span className={styles.caption}>{width} px</span>
            <MobilePageTitle title="Hola, Ana" subtitle="Sábado 5 de diciembre" action={<CirclePill icon="layout">Personalizar</CirclePill>} />
            <MobilePageTitle title="Mis tareas" subtitle="Sábado 5 de diciembre" action={<CirclePill icon="calendar">Calendario</CirclePill>} />
            <MobilePageTitle title="Mis hábitos" action={<CirclePill icon="barChart">Progreso</CirclePill>} />
          </div>
        ))}
        <div data-phone="title-430" style={phoneFrame(430)}>
          <span className={styles.caption}>430 px: píldora completa</span>
          <MobilePageTitle title="Hola, Ana" subtitle="Sábado 5 de diciembre" action={<CirclePill icon="layout">Personalizar</CirclePill>} />
          <MobilePageTitle title="Mis tareas" subtitle="Sábado 5 de diciembre" action={<CirclePill icon="calendar">Calendario</CirclePill>} />
        </div>
      </div>

      <h3 className={styles.h3}>AgendaList + AgendaRow · móvil a 360 y 390 px</h3>
      <span className={styles.caption}>Marcos del ancho del teléfono con el margen de la app (20 px).</span>
      <div className={styles.row} style={{ alignItems: "flex-start" }}>
        {PHONE_WIDTHS.map((width) => (
          <div key={width} data-phone={width} style={phoneFrame(width)}>
            <span className={styles.caption}>{width} px</span>
            <AgendaList groups={agenda} lateTitle="Vencidas · de días anteriores" onToggle={toggle} />
          </div>
        ))}
      </div>

      <h3 className={styles.h3}>AgendaList tabla · ancha y en un contenedor de menos de 720 px</h3>
      <div style={{ padding: 16, borderRadius: "var(--radius-card)", background: "var(--surface)" }}>
        <AgendaList groups={agenda} variant="table" onToggle={toggle} />
      </div>
      <div data-phone="table-390" style={{ ...phoneFrame(390), background: "var(--surface)" }}>
        <span className={styles.caption}>Tabla a 390 px: usa la fila móvil con categoría y prioridad en la meta</span>
        <AgendaList groups={agenda} variant="table" onToggle={toggle} />
      </div>
      <AgendaList
        groups={[]}
        empty={<EmptyState compact title="No tienes tareas este día" actions={[{ label: "Crear tarea", onClick: () => {} }]} />}
      />

      <h3 className={styles.h3}>EventDateRow · vista apilada de Eventos</h3>
      <div className={styles.grid}>
        <EventDateRow title="Almuerzo familiar" dateKey={addDays(today, 2)} line="12:30 – 2:30 p. m. · Pacho" color={categoryColors[0]} onOpen={() => {}} />
        <EventDateRow title={LONG_TITLE} dateKey={addDays(today, 20)} line="24 – 27 dic · Todo el día · 4 días" color={categoryColors[3]} onOpen={() => {}} />
        <EventDateRow title="Reunión" dateKey={addDays(today, -1)} line="9:00 – 10:00 a. m." color={categoryColors[1]} done onOpen={() => {}} />
      </div>

      <h3 className={styles.h3}>Formularios · WhenField, Switch, resumen y segmento de formulario</h3>
      <div data-phone="form-390" style={{ ...phoneFrame(390), background: "var(--surface)", display: "flex", flexDirection: "column", gap: 14 }}>
        <WhenField idPrefix="demo-when" value={when} onChange={setWhen} />
        <Switch label="Sin hora" checked={noTime} onChange={setNoTime} />
        <ScheduleSummary text={describeSchedule({ ...when, noTime, startTime: "09:00", endTime: "11:00" })} />
        <SegmentedControl
          variant="form"
          label="¿Cómo se completa?"
          options={[{ value: "once", label: "Una vez al final" }, { value: "daily", label: "Cada día" }]}
          value={completion}
          onChange={setCompletion}
        />
      </div>

      <h3 className={styles.h3}>ReviewCard · normal y compacta</h3>
      <div className={styles.grid}>
        <ReviewCard title="Reunión" date={addDays(today, -1)} onDone={() => {}} onMissed={() => {}} />
        <ReviewCard compact title={LONG_TITLE} date={addDays(today, -3)} onDone={() => {}} onMissed={() => {}} />
      </div>

      <h3 className={styles.h3}>DayRing + leyenda (respeta weekStart)</h3>
      <Card>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", justifyItems: "center", maxWidth: 380 }}>
          {week.map((key, index) => {
            const state = RING_STATES[index] === "selected" ? "normal" : RING_STATES[index];
            return (
              <DayRing
                key={key}
                day={parseDateKey(key).day}
                state={state}
                selected={key === selectedDay}
                disabled={state === "future"}
                onSelect={() => setSelectedDay(key)}
                ariaLabel={`Día ${parseDateKey(key).day}${state === "done" ? ", cumplido" : ""}${state === "future" ? ", aún no llega" : ""}`}
              />
            );
          })}
        </div>
        <DayRingLegend />
      </Card>

      <h3 className={styles.h3}>RangeCalendar · un día y varios días (Desde / Hasta)</h3>
      <div className={styles.grid}>
        <RangeCalendar value={singleDay} onChange={setSingleDay} label="Fecha" />
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SegmentedControl
            variant="mobile"
            label="Campo activo"
            value={edge}
            onChange={setEdge}
            options={[{ value: "start", label: `Desde ${range.start}` }, { value: "end", label: `Hasta ${range.end}` }]}
          />
          <RangeCalendar mode="range" range={range} edge={edge} onChange={setRange} label="Días de la tarea" />
        </div>
      </div>
    </section>
  );
}

export default Phase3ComponentsDemo;
