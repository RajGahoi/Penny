# New component checklist

- [ ] The component is a client component under `src/components/<area>/`, not `ui/`.
- [ ] Copy comes from `he.json` and `en.json`; no hard-coded user-facing text.
- [ ] `tests/components/<name>.test.tsx` renders it.
- [ ] The main interaction is covered with `user-event`.
- [ ] The empty state and the error state are covered.
- [ ] Keyboard works for every control (Tab, Enter, Space, Escape where relevant).
- [ ] `expectNoSeriousA11yViolations` passes (axe serious or critical).
- [ ] `next-intl` copy is asserted as `namespace.key`, not as Hebrew or English prose.
- [ ] Network is stubbed with `stubFetch`; react-query uses `renderWithQuery`.
- [ ] No `any` without a comment explaining why.
