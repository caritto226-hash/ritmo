import { NavLink } from "react-router-dom";
import Icon from "../icons/Icon";
import cx from "../cx";
import styles from "./Rail.module.css";

/**
 * Rail lateral de accesos de cada pantalla web, con el nombre de 11 px bajo cada ícono
 * (ENTREGA_FASE3 §2). items: [{ label, shortLabel?, icon, to?, end?, onClick?, active? }]. Con
 * "to" es un enlace (activo por ruta); sin "to" es un botón y "active" lo marca como elegido.
 * shortLabel es el texto visible cuando label es largo ("Completadas" para "Archivo de
 * completadas"); label queda como nombre accesible. Solo se pasan ítems que funcionan.
 */
function RailItemContent({ item }) {
  return (
    <>
      <Icon name={item.icon} size={20} strokeWidth={1.8} />
      <span className={styles.label}>{item.shortLabel || item.label}</span>
    </>
  );
}

function Rail({ items, onLogout }) {
  return (
    <nav aria-label="Accesos" className={styles.rail}>
      {items.map((item) => {
        const ariaLabel = item.shortLabel && item.shortLabel !== item.label ? item.label : undefined;
        return item.to ? (
          <NavLink key={item.label} to={item.to} end={item.end} aria-label={ariaLabel} className={styles.item}>
            <RailItemContent item={item} />
          </NavLink>
        ) : (
          <button
            key={item.label}
            type="button"
            aria-label={ariaLabel}
            aria-current={item.active ? "page" : undefined}
            className={styles.item}
            onClick={item.onClick}
          >
            <RailItemContent item={item} />
          </button>
        );
      })}
      <span className={styles.spacer} />
      {onLogout && (
        <button type="button" className={cx(styles.item, styles.logout)} onClick={onLogout}>
          <RailItemContent item={{ icon: "logout", label: "Cerrar sesión" }} />
        </button>
      )}
    </nav>
  );
}

export default Rail;
