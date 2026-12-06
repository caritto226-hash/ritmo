import { Fragment, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MobilePageTitle } from "../../ui/shell/MobileShell";
import Card from "../../ui/primitives/Card";
import PillButton from "../../ui/primitives/PillButton";
import Chip from "../../ui/primitives/Chip";
import Icon from "../../ui/icons/Icon";
import MoneyCard from "../../ui/domain/MoneyCard";
import AlertPill from "../../ui/primitives/AlertPill";
import TxRow from "../../ui/domain/TxRow";
import { formatCurrency, formatSignedAmount, getDayGroupLabel } from "../../utils/financeFormat";
import { isIncome, TYPE_CHIPS } from "../../hooks/data/financeSelectors";
import Skeleton from "../../ui/primitives/Skeleton";
import ErrorState from "../../ui/primitives/ErrorState";
import EmptyState from "../../ui/primitives/EmptyState";
import styles from "./FinanceMobile.module.css";

const HIDDEN = "$ •••••";

// Finanzas móvil (Finanzas.png, ENTREGA_FASE3 3.6). La barra superior (menú) y el Fab ("Nuevo
// movimiento") los pone MainLayout; aquí quedan las píldoras Recurrentes y Categorías.
function FinanceMobile(props) {
  const {
    loading, error, onRetry, today, monthLabel, onPickMonth, emptyText, balance, hidden, onToggleHidden, reminders,
    groups, categories, filter, onFilter, query, onQuery, isFiltering, onResetFilters,
    onCategories, onSettle, onOpenMovement, onRecurrences,
  } = props;
  const [searchOpen, setSearchOpen] = useState(Boolean(query));
  const searchRef = useRef(null);

  function toggleSearch() {
    if (searchOpen) {
      setSearchOpen(false);
      onQuery("");
      return;
    }
    setSearchOpen(true);
    requestAnimationFrame(() => searchRef.current?.focus());
  }

  return (
    <>
      <MobilePageTitle
        title="Finanzas"
        subtitle="Tu dinero, de un vistazo"
        action={
          <PillButton size="md" trailingIcon="chevronDown" className={styles.monthPill} onClick={onPickMonth} aria-haspopup="dialog">
            {monthLabel}
          </PillButton>
        }
      />

      <Card variant="darkMobile" padding="none" className={styles.balance} aria-label="Resumen del mes">
        <div className={styles.balanceHead}>
          <span className={styles.balanceTitle}>{balance.title}</span>
          <button
            type="button"
            className={styles.eye}
            onClick={onToggleHidden}
            aria-pressed={hidden}
            aria-label={hidden ? "Mostrar saldo" : "Ocultar saldo"}
          >
            <Icon name={hidden ? "eyeOff" : "eye"} size={20} strokeWidth={2} />
          </button>
        </div>
        <div className={styles.balanceAmount}>{hidden ? HIDDEN : formatCurrency(balance.balance)}</div>
        {balance.alert && !hidden && <AlertPill tone="dark" className={styles.balanceAlert}>{balance.alert}</AlertPill>}
        <div className={styles.minis}>
          <div className={styles.mini}>
            <span className={styles.miniLabel}>
              <Icon name="arrowUp" size={14} strokeWidth={2.4} className={styles.arrowIncome} />
              Ingresos
            </span>
            <span className={styles.miniValue}>{hidden ? HIDDEN : formatCurrency(balance.income)}</span>
          </div>
          <div className={styles.mini}>
            <span className={styles.miniLabel}>
              <Icon name="arrowDown" size={14} strokeWidth={2.4} className={styles.arrowExpense} />
              Gastos
            </span>
            <span className={styles.miniValue}>{hidden ? HIDDEN : formatCurrency(balance.expenses)}</span>
          </div>
        </div>
        {balance.scheduledLine && (
          <p className={styles.scheduledLine}>
            Programado este mes:{" "}
            <span className={styles.nowrap}>{hidden ? HIDDEN : formatCurrency(balance.scheduledLine.scheduled)}</span>
            {" · "}Al cierre:{" "}
            <span className={styles.nowrap}>{hidden ? HIDDEN : formatCurrency(balance.scheduledLine.atClose)}</span>
          </p>
        )}
      </Card>

      <nav className={styles.pills} aria-label="Accesos de Finanzas">
        <PillButton size="md" icon="repeat" className={styles.pill} onClick={onRecurrences}>Recurrentes</PillButton>
        <PillButton size="md" icon="tag" className={styles.pill} onClick={onCategories}>Categorías</PillButton>
      </nav>

      {error && !loading && (
        <ErrorState compact what="finanzas" message={`${error} Lo que ya tenías sigue guardado.`} onRetry={onRetry} />
      )}
      {loading ? (
        <Skeleton label="Cargando finanzas…" week={false} rows={3} />
      ) : (
        <>
          {reminders.length === 0 ? (
            <p className={styles.allClearLine}>
              <span>Por confirmar: <strong>todo al día ✓</strong></span>
              <Link to="/expenses/recurrences" className={styles.link}>Ver pagos</Link>
            </p>
          ) : (
          <section className={styles.block} aria-labelledby="m-pend">
            <div className={styles.blockHead}>
              <h2 id="m-pend" className={styles.h2}>
                Por confirmar <span className={styles.count}>{reminders.length}</span>
              </h2>
              <Link to="/expenses/recurrences" className={styles.link}>Ver todos</Link>
            </div>
            <div className={styles.carousel}>
              {reminders.map((reminder) => (
                <MoneyCard key={reminder.occurrenceId} reminder={reminder} variant="pendingMobile" today={today} onSettle={onSettle} />
              ))}
            </div>
          </section>
          )}

          <section className={styles.block} aria-labelledby="m-mov">
            <div className={styles.blockHead}>
              <h2 id="m-mov" className={styles.h2}>Movimientos</h2>
              <button
                type="button"
                className={styles.searchToggle}
                onClick={toggleSearch}
                aria-label={searchOpen ? "Cerrar búsqueda" : "Buscar movimientos"}
                aria-expanded={searchOpen}
                aria-controls="finance-search"
              >
                <Icon name={searchOpen ? "close" : "search"} size={20} strokeWidth={2} />
              </button>
            </div>

            {searchOpen && (
              <label className={styles.search}>
                <Icon name="search" size={17} strokeWidth={1.8} />
                <input
                  id="finance-search"
                  ref={searchRef}
                  type="search"
                  className={styles.searchInput}
                  placeholder="Buscar por concepto"
                  aria-label="Buscar movimientos por concepto"
                  value={query}
                  onChange={(event) => onQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") toggleSearch();
                  }}
                />
              </label>
            )}

            <div className={styles.chips} role="group" aria-label="Filtrar movimientos">
              {TYPE_CHIPS.map((chip) => (
                <Chip
                  key={chip.value}
                  variant="mobile"
                  selected={!filter.categoryId && filter.type === chip.value}
                  onClick={() => onFilter({ type: chip.value, categoryId: "" })}
                >
                  {chip.label}
                </Chip>
              ))}
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  variant="mobile"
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
                    {group.scheduled ? `Programado · ${getDayGroupLabel(group.day, today).toLowerCase()}` : getDayGroupLabel(group.day, today)}
                  </h3>
                  {group.items.map((item) => (
                    <TxRow
                      key={item.id}
                      variant="mobile"
                      title={item.concept}
                      note={`${item.category?.name || "Sin categoría"}${group.scheduled ? " · aún no se descuenta" : ""}`}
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
                  actions={isFiltering ? [{ label: "Ver todos los del mes", icon: "", onClick: onResetFilters }] : []}
                />
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}

export default FinanceMobile;
