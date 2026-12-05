-- Deshace 2026-12-05_ranges-and-completion.sql.
-- Atención: borra los rangos (end_date), el modo de cumplimiento, las fechas de completado y los
-- checks diarios guardados desde que se aplicó. Hacer respaldo antes.
-- Un ALTER TABLE por columna, igual que la migración, por compatibilidad con TiDB.

DROP TABLE IF EXISTS `task_day_completions`;

ALTER TABLE `events`
  DROP COLUMN `end_date`;

ALTER TABLE `tasks`
  DROP COLUMN `completed_at`;

ALTER TABLE `tasks`
  DROP COLUMN `completion_mode`;

ALTER TABLE `tasks`
  DROP COLUMN `end_date`;
