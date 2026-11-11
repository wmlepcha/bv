-- Run AFTER adding the column (see migration 2026_10_23_141306_add_description_to_service_groups_table):
--   ALTER TABLE service_groups ADD COLUMN description TEXT NULL AFTER slug;
-- Starter descriptions for the Products & Services page. Edit later in the admin (Service Groups).
-- After running this raw SQL, clear the cache so the page refreshes:  php artisan cache:clear
UPDATE service_groups SET description = 'Build the communication and digital skills employers expect in modern workplaces.' WHERE title = 'Employability Skills';
UPDATE service_groups SET description = 'Prepare for life and work abroad with practical expatriate training.' WHERE title = 'International Mobility';
UPDATE service_groups SET description = 'Placement pathways in Germany and Austria for qualified nurses, working in hospitals, clinics and nursing homes.' WHERE title = 'Registered Nurse';
UPDATE service_groups SET description = 'On-the-job vocational training in Germany and Austria across nursing, food production, retail sales, mechatronics and hospitality.' WHERE title = 'Ausbildung (On Job Training)';
UPDATE service_groups SET description = 'A placement pathway in Germany for qualified physiotherapists, in hospitals, clinics, nursing homes and specialised rehabilitation centres.' WHERE title = 'Registered Physiotherapist';
