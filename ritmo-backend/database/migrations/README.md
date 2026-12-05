# Migraciones

Cambios de la base de datos posteriores a `schema.sql`.

## Formato

- Nombre: `AAAA-MM-DD_descripcion.sql`, con la fecha en que se creó y una descripción corta en minúsculas con guiones. Ejemplo: `2026-11-08_habits-v2.sql`.
- Si la migración tiene reversa o consultas de verificación, van con el mismo nombre y un sufijo: `-down.sql` (deshacer) y `-verify.sql` (comprobar antes y después).

## Cómo aplicarlas

1. Hacer un respaldo de la base (`mysqldump`).
2. Aplicarla primero en la base local y comprobar que la API y las pruebas funcionan.
3. Después aplicarla en el ambiente de implantación.
4. Actualizar `schema.sql` para que una instalación nueva ya incluya el cambio.

Una instalación nueva solo necesita `schema.sql` y `seed.sql`. Las migraciones sirven para actualizar una base que ya existía.

## Historial

| Archivo | Qué cambia | En schema.sql |
|---|---|---|
| `2026-11-08_habits-v2.sql` | Hábitos v2: días de la semana (`days_mask`), fecha de inicio, tipo de meta (`check`, `count`, `duration`), unidad y avance diario en `habit_completions` (`amount`, `target`). Incluye `-down.sql` y `-verify.sql`. | Sí |
| `2026-12-05_ranges-and-completion.sql` | Rangos y cumplimiento: `end_date` en `tasks` y `events`, `completion_mode` (`once`, `daily`) y `completed_at` en `tasks`, y la tabla `task_day_completions` (checks diarios). Un `ALTER TABLE` por columna por compatibilidad con TiDB. Incluye `-down.sql` y `-verify.sql`. | Sí |
