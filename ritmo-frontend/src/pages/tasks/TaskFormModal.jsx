import { useState } from "react";
import BottomSheet from "../../ui/primitives/BottomSheet";
import PillButton from "../../ui/primitives/PillButton";
import SegmentedControl from "../../ui/primitives/SegmentedControl";
import Switch from "../../ui/primitives/Switch";
import WhenField from "../../ui/domain/WhenField";
import ScheduleSummary from "../../ui/domain/ScheduleSummary";
import TimePicker from "../../components/TimePicker";
import CategorySelect from "../../components/CategorySelect";
import CategoryManager from "../../components/CategoryManager";
import { TASK_STATUS_LABELS } from "../../hooks/data/taskSelectors";
import { describeSchedule, formatDayName, taskFormFrom, validateSchedule } from "../../hooks/data/formSchedule";
import { RECURRENCE_FREQUENCIES } from "../../constants/recurrence";
import styles from "../../ui/domain/FormSheet.module.css";

const COMPLETION_MODES = [
  { value: "once", label: "Una vez al final" },
  { value: "daily", label: "Cada día" },
];

/**
 * Crear o editar una tarea (Nueva tarea.png, ENTREGA_FASE3 3.7). Orden: Título → Categoría y
 * Prioridad → ¿Cuándo? (un día o varios, con RangeCalendar) → "Sin hora" o Hora de inicio y de fin
 * (bloque continuo, con su resumen) → con varios días, ¿Cómo se completa? (una vez al final o cada
 * día) → Estado (al editar) → "+ Agregar descripción". El botón principal queda fijo abajo.
 * defaultDate: día elegido en la pantalla. onSubmit(form, task) guarda y lanza Error si falla.
 */
function TaskFormModal({ task, categories, defaultDate = "", onClose, onSubmit, onCategoriesChanged }) {
  const isEditing = Boolean(task);
  const [form, setForm] = useState(() => taskFormFrom(task, defaultDate));
  const [showDescription, setShowDescription] = useState(() => Boolean(task?.description));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [managingCategories, setManagingCategories] = useState(false);
  // El TimePicker guarda su hora internamente: al quitarla se vuelve a montar con su key.
  const [clearedTimes, setClearedTimes] = useState({ startTime: 0, endTime: 0 });

  const selectedCategory = categories.find((category) => String(category.id) === form.categoryId);
  const showRecurrence = selectedCategory?.isRecurring || Boolean(form.recurrenceFrequency);
  const isRange = form.multi && form.end && form.end > form.start;
  const summary = describeSchedule(form);

  function update(changes) {
    setForm((previous) => ({ ...previous, ...changes }));
    setError("");
  }

  function handleChange(event) {
    update({ [event.target.name]: event.target.value });
  }

  function clearTime(name) {
    update({ [name]: "" });
    setClearedTimes((previous) => ({ ...previous, [name]: previous[name] + 1 }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    if (!form.title.trim()) {
      setError("Escribe el título de la tarea");
      return;
    }
    const scheduleError = validateSchedule(form);
    if (scheduleError) {
      setError(scheduleError);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form, task);
      onClose();
    } catch (submitError) {
      setError(submitError.message || "No se pudo guardar la tarea");
      setSaving(false);
    }
  }

  // El administrador de categorías es un modal propio: la hoja se oculta mientras está abierto
  // (el estado del formulario se conserva) y vuelve al cerrarlo.
  if (managingCategories) {
    return (
      <CategoryManager
        module="tasks"
        categories={categories}
        onClose={() => setManagingCategories(false)}
        onChanged={onCategoriesChanged}
      />
    );
  }

  return (
    <BottomSheet open onClose={onClose} title={isEditing ? "Editar tarea" : "Nueva tarea"} busy={saving}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="task-title" className={styles.label}>Título</label>
          <input
            id="task-title"
            name="title"
            className={styles.input}
            value={form.title}
            onChange={handleChange}
            maxLength={45}
            required
            data-autofocus
          />
        </div>

        <div className={styles.row}>
          <div className={styles.field}>
            <span className={styles.label}>Categoría</span>
            <CategorySelect
              categories={categories}
              value={form.categoryId}
              inactiveCategory={isEditing ? task.category : null}
              onChange={(categoryId) => update({
                categoryId,
                recurrenceFrequency: categories.find((category) => String(category.id) === categoryId)?.isRecurring
                  ? form.recurrenceFrequency
                  : "",
              })}
              onCreateCategory={() => setManagingCategories(true)}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="task-priority" className={styles.label}>Prioridad</label>
            <select id="task-priority" name="priority" className={styles.select} value={form.priority} onChange={handleChange}>
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </div>
        </div>

        {showRecurrence && (
          <div className={styles.field}>
            <label htmlFor="task-recurrence-frequency" className={styles.label}>Repetir tarea</label>
            <select
              id="task-recurrence-frequency"
              name="recurrenceFrequency"
              className={styles.select}
              value={form.recurrenceFrequency}
              onChange={handleChange}
            >
              <option value="">No repetir</option>
              {RECURRENCE_FREQUENCIES.map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </div>
        )}

        <WhenField idPrefix="task-when" value={form} onChange={(when) => update(when)} />

        <Switch label="Sin hora" checked={form.noTime} onChange={(noTime) => update({ noTime })} />

        {!form.noTime && (
          <div className={styles.row}>
            {[["startTime", "Hora de inicio"], ["endTime", "Hora de fin"]].map(([name, label]) => (
              <div key={name} className={`${styles.field} ${styles.timeField}`}>
                <TimePicker key={clearedTimes[name]} name={name} value={form[name]} onChange={handleChange} label={label} />
                {form[name] && (
                  <button
                    type="button"
                    className={styles.clearTime}
                    onClick={() => clearTime(name)}
                    aria-label={`Quitar ${label.toLowerCase()}`}
                  >
                    Quitar
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <ScheduleSummary text={summary} />

        {isRange && (
          <div className={styles.field}>
            <span className={styles.label}>¿Cómo se completa?</span>
            <SegmentedControl
              variant="form"
              label="¿Cómo se completa?"
              options={COMPLETION_MODES}
              value={form.completionMode}
              onChange={(completionMode) => update({ completionMode })}
            />
            <span className={styles.hint}>
              {form.completionMode === "daily"
                ? `Marcas cada día por separado, hasta el ${formatDayName(form.end)}.`
                : `Vence si no la completas al terminar el ${formatDayName(form.end)}.`}
            </span>
          </div>
        )}

        {isEditing && (
          <div className={styles.field}>
            <label htmlFor="task-status" className={styles.label}>Estado</label>
            <select id="task-status" name="status" className={styles.select} value={form.status} onChange={handleChange}>
              {Object.entries(TASK_STATUS_LABELS).map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </div>
        )}

        {showDescription ? (
          <div className={styles.field}>
            <label htmlFor="task-description" className={styles.label}>Descripción</label>
            <textarea
              id="task-description"
              name="description"
              className={styles.textarea}
              maxLength={2000}
              value={form.description}
              onChange={handleChange}
            />
          </div>
        ) : (
          <button type="button" className={styles.addLink} onClick={() => setShowDescription(true)}>+ Agregar descripción</button>
        )}

        {error && <p className={styles.error} role="alert">{error}</p>}

        <div className={styles.stickyActions}>
          <PillButton type="submit" variant="primary" size="cta" block disabled={saving}>
            {saving ? "Guardando…" : isEditing ? "Guardar cambios" : "Crear tarea"}
          </PillButton>
        </div>
      </form>
    </BottomSheet>
  );
}

export default TaskFormModal;
