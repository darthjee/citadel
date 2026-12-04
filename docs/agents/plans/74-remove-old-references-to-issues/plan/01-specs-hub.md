# Clean the specs hub and state the fold rule

In `docs/agents/specs.md`:

1. **Completed specs table** (~lines 63-67): remove the `Epic` column (header, separator and the `[#1]`, `[#25]`, `[#53]` cells). In each **Feature** cell, drop the trailing clause "; specs were `…`, removed by #N", keeping the parenthetical feature description. The table keeps two columns: `Feature | Folded into`.
2. **Lifecycle** (steps 3–4, ~lines 27-32): add that the fold drops the spec's issue and commit references. Spec files' **Reference** sections may cite issues and commits while the spec is active, but those citations are not carried into the permanent docs. The Completed-specs entry records only the feature and where it was folded into.
3. **Conventions → Reference section bullet** (~lines 47-49): add a short note that these citations last only as long as the spec (see Lifecycle), so the two places agree.

## Files to Change
- `docs/agents/specs.md` — drop the Epic column and "removed by #N" clauses, and add the fold rule to Lifecycle and Conventions.
