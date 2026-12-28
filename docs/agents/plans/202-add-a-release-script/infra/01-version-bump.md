# Make the version bump portable and safe
Keep the name and usage (`scripts/bump_version.sh [X.Y.Z]`, default: README's Next Release). Replace `sed -i ''` (macOS only) with `sed` into a temporary file copied back over the original. Before writing anything, check the version format and that the README's Current Version and Next Release lines and both `"version"` fields are found. Running it twice with the same explicit version must change nothing the second time.

## Files to Change
- `scripts/bump_version.sh` — portable edits and checks before writing.
