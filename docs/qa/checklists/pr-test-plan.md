# PR test plan template

Paste this into the PR description and fill it with evidence, not intentions.

```markdown
## What changed

## Risk
- User-visible:
- Data or money:
- Security:

## How it was tested
- Unit:
- Component:
- Contract / route:
- E2E:
- Manual:

## Coverage
- `npm run test:coverage`: statements / branches / functions / lines
- New or changed files:
- Diff coverage (`npm run check:diff-coverage`):

## Screenshots
- Hebrew / English:
- Light / dark:
- Mobile / desktop:

## Security impact
- Authz manifest changed: yes / no
- New input validated: yes / no
- New secret handling: yes / no

## Rollback
```

- [ ] No real bank data, account numbers, passwords, tokens or screenshots of real data.
- [ ] No test without an assertion, no blind snapshot, no retry hiding a failure.
- [ ] Every new dependency is pinned with an exact version.
