import { useState } from "react";
import BottomSheet from "../ui/primitives/BottomSheet";
import SegmentedControl from "../ui/primitives/SegmentedControl";
import Icon from "../ui/icons/Icon";
import CategoryManager from "../components/CategoryManager";
import categoriesService from "../services/categories.service";
import styles from "./MainLayout.module.css";

const NEW_ACTIVITY_OPTIONS = [
  { to: "/tasks", icon: "taskCircle", title: "Tarea", description: "Algo por hacer, con o sin hora" },
  { to: "/habits", icon: "flame", title: "Hábito", description: "Una rutina para marcar cada día" },
  { to: "/events", icon: "calendar", title: "Evento", description: "Una cita con fecha y hora" },
  { to: "/expenses", icon: "wallet", title: "Movimiento", description: "Un gasto o un ingreso" },
];

const CATEGORY_MODULES = [
  { module: "tasks", title: "Tareas" },
  { module: "habits", title: "Hábitos" },
  { module: "events", title: "Eventos" },
  { module: "finance", title: "Finanzas" },
];

function SheetRow({ icon, title, description, trailing = "chevronRight", onClick }) {
  return (
    <button type="button" className={styles.row} onClick={onClick}>
      {icon && (
        <span className={styles.rowIcon} aria-hidden="true">
          <Icon name={icon} size={18} />
        </span>
      )}
      <span className={styles.rowCopy}>
        <span className={styles.rowTitle}>{title}</span>
        {description && <span className={styles.rowDescription}>{description}</span>}
      </span>
      <Icon name={trailing} size={16} strokeWidth={2} />
    </button>
  );
}

// "Nueva actividad": abre el formulario de creación del módulo elegido.
export function NewActivitySheet({ open, onClose, onPick }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Nueva actividad" className={styles.sheet}>
      {NEW_ACTIVITY_OPTIONS.map((option) => (
        <SheetRow
          key={option.to}
          icon={option.icon}
          title={option.title}
          description={option.description}
          trailing="plus"
          onClick={() => onPick(option.to)}
        />
      ))}
    </BottomSheet>
  );
}

// Preferencias de Ajustes con su texto y opciones (valores guardados en inglés).
const PREFERENCE_FIELDS = [
  {
    name: "theme",
    label: "Tema",
    options: [
      { value: "light", label: "Claro" },
      { value: "dark", label: "Oscuro" },
    ],
  },
  {
    name: "weekStart",
    label: "La semana empieza el",
    options: [
      { value: "monday", label: "Lunes" },
      { value: "sunday", label: "Domingo" },
    ],
  },
  {
    name: "paymentsVisibleFrom",
    label: "Mostrar pagos pendientes desde",
    options: [
      { value: "reminder", label: "El aviso" },
      { value: "dueDate", label: "El día del pago" },
    ],
  },
];

// Vistas (Ajustes.png, ENTREGA_FASE3 3.10): cómo se abren Tareas y Eventos. El mismo valor cambia
// con el ViewToggle de cada pantalla.
const VIEW_OPTIONS = [
  { value: "hours", label: "Por horas" },
  { value: "stack", label: "Apilada" },
];

const VIEW_FIELDS = [
  { name: "tasksView", label: "Tareas", hint: "Cómo se abre Mis tareas: en la línea de horas o en una lista por bloques." },
  { name: "eventsView", label: "Eventos", hint: "Cómo se abre Mis eventos: en la línea de horas o en una lista por fechas." },
];

// Ajustes: cuenta, preferencias (tema, inicio de semana y pagos pendientes), personalizar el
// inicio y categorías. preferences / onPreferenceChange(name, value): hooks/usePreferences.js.
export function SettingsSheet({ open, onClose, userName, email, preferences, onPreferenceChange, onCustomize, onCategories, onLogout }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Ajustes" className={styles.sheet}>
      <div className={styles.account}>
        <span className={styles.avatar} aria-hidden="true">
          {(userName || email || "").trim().charAt(0).toUpperCase() || "·"}
        </span>
        <span className={styles.rowCopy}>
          <span className={styles.rowTitle}>{userName || "Mi cuenta"}</span>
          {email && <span className={styles.rowDescription}>{email}</span>}
        </span>
      </div>

      {PREFERENCE_FIELDS.map((field) => (
        <div key={field.name} className={styles.field}>
          <span className={styles.fieldLabel}>{field.label}</span>
          <SegmentedControl
            label={field.label}
            variant="mobile"
            value={preferences[field.name]}
            onChange={(value) => onPreferenceChange(field.name, value)}
            options={field.options}
          />
        </div>
      ))}

      <section className={styles.section} aria-labelledby="settings-views">
        <h3 id="settings-views" className={styles.sectionTitle}>Vistas</h3>
        {VIEW_FIELDS.map((field) => (
          <div key={field.name} className={styles.field}>
            <span className={styles.fieldLabel}>{field.label}</span>
            <span className={styles.fieldHint}>{field.hint}</span>
            <SegmentedControl
              label={`Vista de ${field.label}`}
              variant="mobile"
              value={preferences[field.name]}
              onChange={(value) => onPreferenceChange(field.name, value)}
              options={VIEW_OPTIONS}
            />
          </div>
        ))}
      </section>

      <SheetRow icon="layout" title="Personalizar el inicio" description="Ordena, cambia el tamaño o quita widgets" onClick={onCustomize} />
      <SheetRow icon="tag" title="Categorías" description="Nombres, íconos y colores" onClick={onCategories} />
      <SheetRow icon="logout" title="Cerrar sesión" trailing="arrowRight" onClick={onLogout} />
    </BottomSheet>
  );
}

// Categorías: elegir un módulo y abrir su administrador (el mismo de cada pantalla).
export function CategoriesSheet({ open, onClose, notify }) {
  const [managed, setManaged] = useState(null);

  async function openModule(module) {
    try {
      const categories = await categoriesService.getAll(module);
      setManaged({ module, categories });
    } catch {
      notify("No se pudieron cargar las categorías.", "error");
    }
  }

  async function reload() {
    const categories = await categoriesService.getAll(managed.module);
    setManaged((current) => current && { ...current, categories });
  }

  if (managed) {
    return (
      <CategoryManager
        module={managed.module}
        categories={managed.categories}
        onClose={() => setManaged(null)}
        onChanged={reload}
      />
    );
  }

  return (
    <BottomSheet open={open} onClose={onClose} title="Categorías" className={styles.sheet}>
      {CATEGORY_MODULES.map((item) => (
        <SheetRow key={item.module} icon="tag" title={item.title} onClick={() => openModule(item.module)} />
      ))}
    </BottomSheet>
  );
}
