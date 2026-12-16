# TavernStack checks

Keep automated checks independent from the production app bundle.

Initial checks should cover:

- JavaScript module syntax and import resolution
- Route registration and navigation
- Accessibility basics (labels, focus states, keyboard use)
- Tenant isolation and role permissions at the database layer
- Critical workflows such as stocktake, purchase order receiving and shift close

Do not mark a feature complete based only on a visual render. Include data, permission and failure-path tests.
