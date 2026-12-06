import { Fragment } from "react";
import { Link } from "react-router-dom";
import ShellTitle from "../../ui/shell/ShellTitle";
import PageTitle from "../../ui/shell/PageTitle";
import Card from "../../ui/primitives/Card";
import PillButton from "../../ui/primitives/PillButton";
import Chip from "../../ui/primitives/Chip";
import AlertPill from "../../ui/primitives/AlertPill";
import SplitAmount from "../../ui/primitives/SplitAmount";
import Icon from "../../ui/icons/Icon";
import CurveChart from "../../ui/charts/CurveChart";
import MoneyCard from "../../ui/domain/MoneyCard";
import TxRow from "../../ui/domain/TxRow";
import { NO_DATA } from "../../ui/designPreview";
import cx from "../../ui/cx";
import { formatCurrency, formatSignedAmount, getDayGroupLabel } from "../../utils/financeFormat";
import { isIncome, TYPE_CHIPS, weekDiffText } from "../../hooks/data/financeSelectors";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import styles from "./FinanceWeb.module.css";

const HIDDEN = "$ •••••";

/**
 * "Disponible hoy" (ENTREGA_FASE3 4.6): monto, aviso de saldo negativo (AlertPill), Ingresos /
 * Gastos / Programado y "Al cierre del mes" (solo en el mes actual y con algo programado).
 */
function BalanceCard({ balance, hidden, onToggleHidden }) {
  const { comparison, scheduledLine, scheduledThisMonth } = balance;
  const minis = [
    { key: "in", label: "↑ Ingresos", value: balance.income },
    { key: "out", label: "↓ Gastos", value: balance.expenses },
    ...(scheduledThisMonth ? [{ key: "scheduled", label: "Programado", value: scheduledThisMonth.total }] : []),
  ];

  return (
    <Card variant="dark" className={styles.saldo} aria-labelledby="h-saldo">
      <div aria-hidden="true" className={styles.saldoBlob} />
      <div className={styles.saldoHead}>
        <h2 id="h-saldo" className={styles.saldoTitle}>{balance.title}</h2>
        <button
          type="button"
          className={styles.eye}
          onClick={onToggleHidden}
          aria-pressed={hidden}
          aria-label={hidden ? "Mostrar montos" : "Ocultar montos"}
        >
          <Icon name={hidden ? "eyeOff" : "eye"} size={18} strokeWidth={1.8} />
        </button>
      </div>
      <span className={styles.saldoAmount}>{hidden ? "$ •••••••" : formatCurrency(balance.balance)}</span>
      {balance.alert && !hidden ? (
        <AlertPill tone="dark" className={styles.saldoAlert}>{balance.alert}</AlertPill>
      ) : (
        <span className={cx(styles.saldoDelta, comparison.tone === "none" && styles.saldoDeltaMuted)}>
          {comparison.tone !== "none" && (
            <Icon name={comparison.tone === "up" ? "arrowUpRight" : "arrowDownRight"} size={14} strokeWidth={2} />
          )}
          {comparison.text}
        </span>
      )}
      <div className={cx(styles.saldoMinis, minis.length === 3 && styles.saldoMinis3)}>
        {minis.map((mini) => (
          <div key={mini.key} className={styles.saldoMini}>
            <span className={styles.saldoMiniLabel}>{mini.label}</span>
            <span
              className={cx(
                styles.saldoMiniValue,
                !hidden && formatCurrency(mini.value).length > 10 && styles.saldoMiniValueLong,
              )}
            >
              {hidden ? HIDDEN : formatCurrency(mini.value)}
            </span>
          </div>
        ))}
      </div>
      {scheduledLine && (
        <p className={styles.saldoClose}>
          Al cierre del mes: <span className={styles.nowrap}>{hidden ? HIDDEN : formatCurrency(scheduledLine.atClose)}</span>
        </p>
      )}
    </Card>
  );
}

function WeekCard({ week }) {
  const max = Math.max(...week.days.map((day) => day.amount));
  const maxDay = week.days.find((day) => day.amount === max);
  const less = week.diff <= 0;

  return (
    <Card className={styles.week} aria-labelledby="h-sem">
      <div className={styles.cardHead}>
        <h2 id="h-sem" className={styles.cardTitle}>Gastos de la semana</h2>
        <span className={styles.meta}>{week.rangeToToday}</span>
      </div>
      <SplitAmount value={week.total} size="stat" />
      {/* Dice contra qué compara (4.6): los mismos días de la semana pasada. */}
      <span className={styles.weekDiff}>
        {week.diff !== 0 && (
          <Icon
            name={less ? "arrowDownRight" : "arrowUpRight"}
            size={14}
            strokeWidth={2}
            className={less ? styles.iconIncome : styles.iconMore}
          />
        )}
        {week.diff === 0
          ? "Igual que los mismos días de la semana pasada"
          : `${weekDiffText(week)} que los mismos días de la semana pasada`}
      </span>
      <div className={styles.flex} />
      <CurveChart
        guide
        values={week.days.map((day) => day.amount)}
        labels={week.days.map((day) => day.label)}
        formatTip={formatCurrency}
        ariaLabel={max === 0
          ? "Gasto diario de la semana: sin gastos todavía"
          : `Gasto diario de la semana; el mayor fue el ${maxDay.label} con ${formatCurrency(max)}`}
      />
    </Card>
  );
}

// "En qué gastas" (4.6): una barra por categoría con su monto y porcentaje, sin burbujas.
function CategoriesCard({ shares, monthName }) {
  const count = shares.shares.length;
  return (
    <Card className={styles.cats} aria-labelledby="h-cats">
      <div className={styles.cardHead}>
        <h2 id="h-cats" className={styles.cardTitle}>En qué gastas</h2>
        <span className={styles.meta}>{monthName.charAt(0).toUpperCase() + monthName.slice(1)}</span>
      </div>
      {count === 0 ? (
        <p className={styles.catsEmpty}>Aún no hay gastos en {monthName}.</p>
      ) : (
        <>
          <ul className={styles.bars}>
            {shares.shares.map((share) => (
              <li key={share.key} className={styles.bar}>
                <div className={styles.barHead}>
                  <span className={styles.barName}>{share.name}{share.scheduled ? " (programado)" : ""}</span>
                  <span className={styles.barValue}>{formatCurrency(share.total)} · {share.pct}%</span>
                </div>
                <div
                  className={styles.barTrack}
                  role="img"
                  aria-label={`${share.name}: ${formatCurrency(share.total)}, ${share.pct}% de los gastos`}
                >
                  <span
                    className={styles.barFill}
                    style={{ width: `${Math.max(share.pct, 3)}%`, ...(share.color ? { background: share.color } : null) }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className={styles.catsFoot}>
            {count === 1 ? "1 categoría con gastos este mes" : `${count} categorías con gastos este mes`}
          </p>
        </>
      )}
    </Card>
  );
}

// Finanzas web (FinanzasWeb.dc.html, ENTREGA_FASE3 4.6).
function FinanceWeb(props) {
  const {
    loading, error, onRetry, today, monthLabel, monthName, onPickMonth, emptyText, balance, hidden, onToggleHidden, week, shares,
    reminders, reminderTotals, groups, noteFor, categories, filter, onFilter, query, onQuery,
    isFiltering, onResetFilters, onCreate, onSettle, onOpenMovement,
  } = props;

  return (
    <>
      <ShellTitle>
        <PageTitle
          breadcrumb={[{ label: "Inicio", to: "/dashboard" }, { label: "Finanzas" }]}
          title="Finanzas"
          actions={
            <PillButton icon="calendar" trailingIcon="chevronDown" onClick={onPickMonth} aria-haspopup="dialog">
              {monthLabel}
            </PillButton>
          }
        />
      </ShellTitle>

      {error && !loading && (
        <ErrorState compact what="finanzas" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}
      {loading ? (
        <Skeleton label="Cargando finanzas…" week={false} rows={4} />
      ) : (
        <div className={styles.main}>
          <div className={styles.top}>
            <BalanceCard balance={balance} hidden={hidden} onToggleHidden={onToggleHidden} />
            <WeekCard week={week} />
            <CategoriesCard shares={shares} monthName={monthName} />
          </div>

          <Card aria-labelledby="h-mov" className={styles.section}>
            <div className={styles.sectionHead}>
              <h2 id="h-mov" className={styles.cardTitle}>Movimientos</h2>
              <div className={styles.headTools}>
                <span className={styles.pending}>
                  {reminders.length === 0 ? (
                    <>Por confirmar: <strong className={styles.pendingStrong}>todo al día ✓</strong></>
                  ) : (
                    <>
                      Por confirmar: <strong className={styles.pendingStrong}>{reminders.length}</strong>
                      {reminderTotals.out > 0 && <> · por pagar <strong className={styles.pendingStrong}>{formatCurrency(reminderTotals.out)}</strong></>}
                      {reminderTotals.in > 0 && <> · por cobrar <strong className={styles.totalIn}>{formatCurrency(reminderTotals.in)}</strong></>}
                    </>
                  )}
                </span>
                <PillButton as={Link} to="/expenses/recurrences" variant="soft">Ver recurrentes</PillButton>
                <label className={styles.search}>
                  <Icon name="search" size={17} strokeWidth={1.8} />
                  <input
                    type="search"
                    aria-label="Buscar por concepto"
                    placeholder="Buscar por concepto"
                    value={query}
                    onChange={(event) => onQuery(event.target.value)}
                    className={styles.searchInput}
                  />
                </label>
              </div>
            </div>

            {reminders.length > 0 && (
              <div className={styles.track} role="group" aria-label="Pagos y cobros por confirmar">
                {reminders.map((reminder) => (
                  <MoneyCard key={reminder.occurrenceId} reminder={reminder} variant="pendingWeb" today={today} onSettle={onSettle} />
                ))}
              </div>
            )}

            <div className={styles.chips} role="group" aria-label="Filtrar movimientos">
              {TYPE_CHIPS.map((chip) => (
                <Chip
                  key={chip.value}
                  selected={!filter.categoryId && filter.type === chip.value}
                  onClick={() => onFilter({ type: chip.value, categoryId: "" })}
                >
                  {chip.label}
                </Chip>
              ))}
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  selected={filter.categoryId === String(category.id)}
                  onClick={() => onFilter({ type: "all", categoryId: String(category.id) })}
                >
                  {category.name}
                </Chip>
              ))}
            </div>
            <div className={styles.list}>
              {groups.map((group) => (
                <Fragment key={group.day}>
                  <h3 className={group.scheduled ? styles.scheduledLabel : styles.dayLabel}>
                    {group.scheduled
                      ? `Programado · ${getDayGroupLabel(group.day, today).toLowerCase()} · aún no se descuenta`
                      : getDayGroupLabel(group.day, today)}
                  </h3>
                  {group.items.map((item) => (
                    <TxRow
                      key={item.id}
                      variant="list"
                      title={item.concept}
                      note={[noteFor(item), item.category?.name || "Sin categoría"].filter((part) => typeof part === "string" && part && part !== NO_DATA).join(" · ")}
                      color={item.category?.color}
                      icon={item.category?.icon || "tag"}
                      amount={formatSignedAmount(item.amount)}
                      income={isIncome(item)}
                      onClick={() => onOpenMovement(item)}
                    />
                  ))}
                </Fragment>
              ))}
              {groups.length === 0 && (
                <EmptyState
                  compact
                  icon="wallet"
                  title={emptyText}
                  actions={isFiltering
                    ? [{ label: "Ver todos los del mes", icon: "", onClick: onResetFilters }]
                    : [{ label: "Nuevo movimiento", onClick: () => onCreate("expense") }]}
                />
              )}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

export default FinanceWeb;
