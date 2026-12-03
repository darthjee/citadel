# Create the issues in dependency order

For each of A, B, C1, C2, C3, E (in that order), run:

```bash
../../arcanum/_lib/spawn_issue.sh "$REPO_PATH" 53 "<title>" <body_file> --as-subissue
```

Titles use the prefix `Pidgey: `. Record each printed `ID=`. Fill the "Blocked by" lines with the real issue numbers before creating each dependent issue (C1/C2 need A's id, C3 needs B, C1, C2, E needs C3). Label each `Feature` (and `Documentation` for E) if the script does not already do so.

## Files to Change
- None (GitHub issues only).
