# Record the validation refinements in the spec
Update the "Config resolver" section of `docs/agents/specs/pidgey/pidgey-module.md` so it matches the implementation:
- base URL: `https:` only, no credentials, no query string or fragment, path prefix allowed;
- integers: digits only (`^\d+$`), and a blank value takes the default;
- every invalid variable is reported in one error;
- no upper bound on `TIMEOUT_MS`;
- `readTrimmed` and `throwIfInvalid` are shared with `mail.config.ts`.

## Files to Change
- `docs/agents/specs/pidgey/pidgey-module.md` — refine the variable rules in the "Config resolver" section.
