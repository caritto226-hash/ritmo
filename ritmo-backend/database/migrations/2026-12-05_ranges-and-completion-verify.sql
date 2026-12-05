-- Comprobaciones de 2026-12-05_ranges-and-completion.sql (solo lectura).

-- ── ANTES ────────────────────────────────────────────────────────────────
-- Versión del servidor (en TiDB incluye "TiDB-v…") y la collation de la tabla nueva: debe
-- devolver 1 fila (utf8mb4_0900_ai_ci existe en MySQL 8 y en TiDB desde la v7.4).
SELECT VERSION() AS server_version;
SHOW COLLATION WHERE Collation = 'utf8mb4_0900_ai_ci';

-- Debe devolver utf8mb4_0900_ai_ci: la tabla nueva usa la misma que habit_completions.
SELECT TABLE_COLLATION FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'habit_completions';

-- Debe devolver 0 filas: ninguna de las columnas nuevas existe todavía.
SELECT TABLE_NAME, COLUMN_NAME
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND ((TABLE_NAME = 'tasks' AND COLUMN_NAME IN ('end_date', 'completion_mode', 'completed_at'))
    OR (TABLE_NAME = 'events' AND COLUMN_NAME = 'end_date'));

-- Debe devolver 0: la tabla nueva no existe.
SELECT COUNT(*) AS task_day_completions_exists
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'task_day_completions';

-- Conteos para comparar después (no deben cambiar).
SELECT
  (SELECT COUNT(*) FROM tasks) AS tasks_total,
  (SELECT COUNT(*) FROM tasks WHERE status = 'Completada') AS tasks_completed,
  (SELECT COUNT(*) FROM events) AS events_total;

-- ── DESPUÉS ──────────────────────────────────────────────────────────────
-- Debe devolver las 4 columnas nuevas con su tipo y valor por defecto.
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND ((TABLE_NAME = 'tasks' AND COLUMN_NAME IN ('end_date', 'completion_mode', 'completed_at'))
    OR (TABLE_NAME = 'events' AND COLUMN_NAME = 'end_date'))
ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- Todas las tareas existentes quedan de un día, modo 'once' y sin fecha de completado.
SELECT
  SUM(end_date IS NOT NULL) AS with_end_date,
  SUM(completion_mode <> 'once') AS not_once,
  SUM(completed_at IS NOT NULL) AS with_completed_at
FROM tasks;

SELECT SUM(end_date IS NOT NULL) AS events_with_end_date FROM events;

-- Debe devolver las dos tablas con la misma collation (utf8mb4_0900_ai_ci).
SELECT TABLE_NAME, TABLE_COLLATION FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('habit_completions', 'task_day_completions');

-- La tabla nueva existe y está vacía.
SELECT COUNT(*) AS task_day_completions_rows FROM task_day_completions;
