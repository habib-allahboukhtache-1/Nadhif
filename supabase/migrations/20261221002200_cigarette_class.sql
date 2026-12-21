-- =============================================================================
-- Nadhif · Phase 3 · 022 · Add the cigarette waste class
-- TACO's most frequent category (667 annotations) is a real waste class that
-- the detector can output. Placeholder density stays true until Phase 3 data.
-- =============================================================================

insert into public.waste_classes (slug, label_en, label_fr, label_ar, hazardous, estimated_weight_kg, is_placeholder)
values ('cigarette', 'Cigarette', 'Mégot', 'أعقاب سجائر', false, 60.00, true)
on conflict (slug) do nothing;
