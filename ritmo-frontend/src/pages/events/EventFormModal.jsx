import { useState } from "react";
import BottomSheet from "../../ui/primitives/BottomSheet";
import PillButton from "../../ui/primitives/PillButton";
import Switch from "../../ui/primitives/Switch";
import WhenField from "../../ui/domain/WhenField";
import ScheduleSummary from "../../ui/domain/ScheduleSummary";
import TimePicker from "../../components/TimePicker";
import CategorySelect from "../../components/CategorySelect";
import CategoryManager from "../../components/CategoryManager";
import { describeSchedule, eventFormFrom, validateSchedule } from "../../hooks/data/formSchedule";
import { RECURRENCE_FREQUENCIES } from "../../constants/recurrence";
import styles from "../../ui/domain/FormSheet.module.css";

/**
 * Crear o editar un evento (Nuevo evento.png, ENTREGA_FASE3 3.7). Orden: Título → Categoría →
 * ¿Cuándo? (un día o varios) → "Todo el día" o Hora de inicio y de fin (la duración se calcula y
 * se guarda en `duration`, del inicio al fin aunque pase de un día) → Ubicación →
 * "+ Agregar descripción". Sin "Recordatorio" (FEATURES.eventReminder). Botón fijo abajo.
 * onSubmit(form, event) guarda y lanza Error si falla.
 */
function EventFormModal({ event, categories, defaultDate = "", onClose, onSubmit, onCategoriesChanged }) {
  const isEditing = Boolean(event);
  const [form, setForm] = useState(() => eventFormFrom(event, defaultDate));
  const [showDescription, setShowDescription] = useState(() => Boolean(event?.description));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [managingCategories, setManagingCategories] = useState(false);
  const [clearedEnd, setClearedEnd] = useState(0);

  const selectedCategory = categories.find((category) => String(category.id) === form.categoryId);
  const showRecurrence = selectedCategory?.isRecurring || Boolean(form.recurrenceFrequency);
  const summary = describeSchedule(form);

  function update(changes) {
    setForm((previous) => ({ ...previous, ...changes }));
    setError("");
  }

  function handleChange(changeEvent) {
    update({ [changeEvent.target.name]: changeEvent.target.value });
  }

  async function handleSubmit(submitEvent) {
    submitEvent.preventDefault();
    if (saving) return;
    if (!form.title.trim()) {
      setError("Escribe el título del evento");
      return;
    }
    const scheduleError = validateSchedule(form);
    if (scheduleError) {
      setError(scheduleError.replace("activa la opción sin hora", "activa «Todo el día»"));
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form, event);
      onClose();
    } catch (submitError) {
      setError(submitError.message || "No se pudo guardar el evento");
      setSaving(false);
    }
  }

  if (managingCategories) {
    return (
      <CategoryManager
        module="events"
        categories={categories}
        onClose={() => setManagingCategories(false)}
        onChanged={onCategoriesChanged}
      />
    );
  }

  return (
    <BottomSheet open onClose={onClose} title={isEditing ? "Editar evento" : "Nuevo evento"} busy={saving}>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.field}>
          <label htmlFor="event-title" className={styles.label}>Título</label>
          <input
            id="event-title"
            name="title"
            className={styles.input}
            value={form.title}
            onChange={handleChange}
            maxLength={150}
            required
            data-autofocus
          />
        </div>

        <div className={styles.field}>
          <span className={styles.label}>Categoría</span>
          <CategorySelect
            categories={categories}
            value={form.categoryId}
            inactiveCategory={isEditing ? event.category : null}
            onChange={(categoryId) => update({
              categoryId,
              recurrenceFrequency: categories.find((category) => String(category.id) === categoryId)?.isRecurring
                ? form.recurrenceFrequency
                : "",
            })}
            onCreateCategory={() => setManagingCategories(true)}
          />
        </div>

        {showRecurrence && (
          <div className={styles.field}>
            <label htmlFor="event-recurrence-frequency" className={styles.label}>Repetir evento</label>
            <select
              id="event-recurrence-frequency"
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

        <WhenField idPrefix="event-when" value={form} onChange={(when) => update(when)} />

        <Switch label="Todo el día" checked={form.noTime} onChange={(noTime) => update({ noTime })} />

        {!form.noTime && (
          <div className={styles.row}>
            <div className={`${styles.field} ${styles.timeField}`}>
              <TimePicker name="startTime" value={form.startTime} onChange={handleChange} label="Hora de inicio" required />
            </div>
            <div className={`${styles.field} ${styles.timeField}`}>
              <TimePicker key={clearedEnd} name="endTime" value={form.endTime} onChange={handleChange} label="Hora de fin" />
              {form.endTime && (
                <button
                  type="button"
                  className={styles.clearTime}
                  onClick={() => {
                    update({ endTime: "" });
                    setClearedEnd((count) => count + 1);
                  }}
                  aria-label="Quitar hora de fin"
                >
                  Quitar
                </button>
              )}
            </div>
          </div>
        )}

        <ScheduleSummary text={summary} />

        <div className={styles.field}>
          <label htmlFor="event-location" className={styles.label}>Ubicación (opcional)</label>
          <input
            id="event-location"
            name="location"
            className={styles.input}
            value={form.location}
            onChange={handleChange}
            maxLength={150}
          />
        </div>

        {showDescription ? (
          <div className={styles.field}>
            <label htmlFor="event-description" className={styles.label}>Descripción</label>
            <textarea
              id="event-description"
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
            {saving ? "Guardando…" : isEditing ? "Guardar cambios" : "Crear evento"}
          </PillButton>
        </div>
      </form>
    </BottomSheet>
  );
}

export default EventFormModal;
