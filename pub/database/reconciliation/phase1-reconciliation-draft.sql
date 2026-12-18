-- DRAFT ONLY — NOT A DEPLOYABLE MIGRATION.
-- Keep outside pub/database/migrations until every live migration has an audited local source.
-- This reports live history entries without a one-to-one mapped source file.
with repo_mapped(version) as (values
 ('20261216200108'),
 ('20261216135617'),
 ('20261216203505'),
 ('20261216203616'),
 ('20261216174625'),
 ('20261216195039'),
 ('20261216194013'),
 ('20261216194004'),
 ('20261216200214'),
 ('20261216200225'),
 ('20261216183940'),
 ('20261216193611'),
 ('20261216195356'),
 ('20261216194655'),
 ('20261216162123'),
 ('20261216174601'),
 ('20261216134157'),
 ('20261216163910'),
 ('20261216140006'),
 ('20261216194402'),
 ('20261217095036'),
 ('20261217100539'),
 ('20261217081446'),
 ('20261217080439'),
 ('20261217070102'),
 ('20261217071652')
)
select sm.version,sm.name
from supabase_migrations.schema_migrations sm
left join repo_mapped r on r.version=sm.version
where r.version is null
order by sm.version;

-- Compare live-schema-inventory.sql output with source SQL after recovering the missing history.
-- Do not add empty placeholder migrations; that would falsely claim reproducibility.
-- Do not apply the Phase 1 hardening migration to production until history and DDL parity
-- have been reconciled and the staged/rolled-back regression suite has passed.
