-- MIS step B: candidate pipeline (interview, selected/rejected, contract, visa, joined).
-- Purely additive: one new table and one new empty column. No existing data is read or changed.
-- Safe to run twice. Target: MariaDB 11.x (phpMyAdmin > SQL tab). Take a database backup first.

-- 1) New table: one row per candidate per recorded stage
CREATE TABLE IF NOT EXISTS `project_candidate_stages` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `recruiter_project_candidate_id` bigint(20) unsigned NOT NULL,
  `stage` varchar(30) NOT NULL,
  `outcome` varchar(20) DEFAULT NULL,
  `occurred_on` date NOT NULL,
  `notes` text DEFAULT NULL,
  `recorded_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `pcs_candidate_stage_unique` (`recruiter_project_candidate_id`,`stage`),
  KEY `pcs_stage_index` (`stage`),
  KEY `project_candidate_stages_recorded_by_foreign` (`recorded_by`),
  CONSTRAINT `project_candidate_stages_recruiter_project_candidate_id_foreign` FOREIGN KEY (`recruiter_project_candidate_id`) REFERENCES `recruiter_project_candidates` (`id`) ON DELETE CASCADE,
  CONSTRAINT `project_candidate_stages_recorded_by_foreign` FOREIGN KEY (`recorded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2) New empty column (the candidate's current stage) and its index
ALTER TABLE `recruiter_project_candidates`
  ADD COLUMN IF NOT EXISTS `pipeline_stage` varchar(30) NULL DEFAULT NULL,
  ADD INDEX IF NOT EXISTS `recruiter_project_candidates_pipeline_stage_index` (`pipeline_stage`);

-- 3) Tell Laravel these 2 changes are already applied (so "php artisan migrate" never repeats them)
INSERT INTO `migrations` (`migration`,`batch`) SELECT '2026_11_11_161818_create_project_candidate_stages_table',113 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration`='2026_11_11_161818_create_project_candidate_stages_table');
INSERT INTO `migrations` (`migration`,`batch`) SELECT '2026_11_11_161819_add_pipeline_stage_to_recruiter_project_candidates_table',113 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM `migrations` WHERE `migration`='2026_11_11_161819_add_pipeline_stage_to_recruiter_project_candidates_table');
