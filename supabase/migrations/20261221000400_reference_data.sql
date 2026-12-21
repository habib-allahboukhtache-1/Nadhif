-- =============================================================================
-- Nadhif · Phase 2 · 004 · Reference data (idempotent)
-- Every number below is an ASSUMPTION to calibrate, not validated science.
-- =============================================================================

insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder)
values
  ('plastic',        'Plastic',              'Plastique',             'بلاستيك',            false,  60.00, true),
  ('construction',   'Construction rubble', 'Gravats de construction', 'مخلفات بناء',      false, 1500.00, true),
  ('household',      'Household waste',     'Ordures ménagères',      'نفايات منزلية',      false, 250.00, true),
  ('metal',          'Metal scrap',         'Ferraille',              'معادن',              false, 800.00, true),
  ('organic',        'Organic waste',       'Déchets organiques',     'نفايات عضوية',       false, 400.00, true),
  ('mixed',          'Mixed waste',         'Déchets mixtes',         'نفايات مختلطة',      false, 300.00, true),
  ('cardboard',      'Cardboard & paper',   'Carton et papier',       'كرتون وورق',         false, 100.00, true),
  ('glass',          'Glass',               'Verre',                  'زجاج',               false, 1600.00, true),
  ('textile',        'Textiles',            'Textiles',               'منسوجات',            false, 150.00, true),
  ('tires',          'Tires',               'Pneus',                  'إطارات',             true,  400.00, true),
  ('e_waste',        'Electronic waste',    'Déchets électroniques',  'نفايات إلكترونية',   true,  900.00, true),
  ('medical_waste',  'Medical waste',       'Déchets médicaux',       'نفايات طبية',        true,  300.00, true),
  ('batteries',      'Batteries',           'Batteries',              'بطاريات',            true, 2500.00, true)
on conflict (slug) do nothing;

-- Tunable assumptions. Existing values are never overwritten.
insert into public.app_config (key, value, description)
values
  ('dedupe_radius_m',  '30'::jsonb,
   'Reports within this distance attach to the same site.'),
  ('recurrence_window_days', '90'::jsonb,
   'A new report within this window of a cleanup reopens the site as a recurrence.'),
  ('max_report_accuracy_m', '500'::jsonb,
   'Client GPS accuracy above this is rejected (accuracy can be spoofed; see SECURITY.md).'),
  ('report_rate_hourly', '10'::jsonb, 'Max non-demo reports per user per hour.'),
  ('report_rate_daily', '30'::jsonb, 'Max non-demo reports per user per day.'),
  ('flag_hide_threshold', '3'::jsonb, 'Unique flags that auto-hide a report.'),
  ('max_active_claims', '2'::jsonb, 'Max concurrent claimed/submitted cleanups per volunteer.'),
  ('severity_thresholds', '[20, 40, 60, 80]'::jsonb,
   'Score cut-offs for severity levels 2, 3, 4, 5.'),
  ('severity_coverage_target', '0.35'::jsonb,
   'Weighted detection area that saturates the coverage term of severity-v1.'),
  ('priority_weights',
   '{"severity": 0.45, "confirmations": 0.15, "age": 0.15, "recurrence": 0.15, "hazardous": 0.10}'::jsonb,
   'Priority score weights (must sum to 1). Heuristic, not validated.'),
  ('points',
   '{"report_submitted": 10, "site_confirmed": 2, "cleanup_claimed": 3, "cleanup_verified": 25}'::jsonb,
   'Gamification points per action.')
on conflict (key) do nothing;
