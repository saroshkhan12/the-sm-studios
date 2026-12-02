# SM INTERACTION — implementation matrix
Baseline: fb9d2d2539a179e013883f68e819acc7e4d3315a. All four baseline workflows failed; production TypeScript failure TS2345 in product-card.tsx confirmed in build 46802297885. This change fixes optional image typing and addresses dashboard grid intrinsic sizing. Browser verification pending.

| Principle | Applied change or rationale | Verification |
|---|---|---|
| Snappy timing | variants.ts shorter entrances; motion-button.tsx 120ms press; stack 340ms | pending |
| Anticipation | immediate button compression, no delayed actions | pending |
| Bigger hit areas | 44px scoped gallery and dialog controls | pending |
| Follow-through | existing magnetic spring retained, restrained settle | pending |
| Hick | existing mobile filter sheet retained; no duplicate options | existing architecture, recheck |
| Arcs | existing orbit loader and angled desktop stack retained; no curved form motion | recheck |
| Staging | visible product cards without scroll reveal; single active mobile card retained | pending |
| Squash/stretch | 0.97 press scale on controls, never artwork | pending |
| Frequency | existing quick actions and discovery toolbar retained | recheck |
| Secondary action | fine-pointer glass edge feedback | pending |
| Doherty | immediate local feedback, no artificial delays; no timing measurements yet | pending |
| Pose-to-pose | explicit cancellation/lost capture cleanup | pending |
| Exaggerated feedback | truthful wishlist status text after successful storage | pending |
| Fitts | scoped 44px targets and adjacent purchase controls | pending |
| Slow in/out | shared ease curve for gallery and press | pending |
| Appeal | constrained dashboard panels and subtle glass highlights | pending |
| Miller | existing workspace groups, bounded grid children | pending |
| Solid drawing | existing depth preserved; no new renderer | pending |
| Postel | existing discovery normalization retained; security boundary unchanged | recheck |
| Jakob | existing commerce controls and dialog semantics preserved | recheck |

No dependencies, renderer assets, account records, API contracts or checkout changes. Existing security findings remain unresolved. No claim of WCAG compliance or performance improvement until measured.
