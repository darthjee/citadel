# Verify by hand

- `wc -l` on the hub and the seven parts: all under 300.
- Compare the heading list of the original (`git show main:docs/agents/modules/auth/organizations.md | grep '^#'`) with the headings across the parts: none lost, none duplicated (allowing for the one-level promotion).
- Check that every relative link in the touched files resolves, including anchors.
- `grep -rn 'organizations\.md' .` (excluding issues/plans): every remaining reference to the hub is generic, and none carries a stale anchor (`#tables`, `#frontend`, `#the-port-binding`, `#nothing-is-deletable`, …).
- State in the PR that these checks were done by hand.

## Files to Change
- none
