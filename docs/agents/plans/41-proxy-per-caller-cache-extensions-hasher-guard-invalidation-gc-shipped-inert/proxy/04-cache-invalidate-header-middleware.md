# X-Cache-Invalidate middleware

Create `Tent\Middlewares\CacheInvalidateHeaderMiddleware extends Middleware` (issue: Expected
Behavior #3, Edge cases #6–#11, Interaction #3 and #7, Security #8–#9). It is adapted from majora's
`ResponseCacheClearMiddleware` / `ResponseCacheClearer`. All deletion goes through Tent 1.4.0's
`Tent\Content\CacheDirCleaner::cleanPath()`. There is no delete helper of our own.

- `processRequest`: remove every client-sent copy of the configured header (case-insensitive) with
  `$request->removeHeader()`.
- `processResponse`:
  1. Collect the header's values from every response header line (case-insensitive name), split on
     `,`, trim, and drop empty entries.
  2. Clear only when the status is 2xx **and** the request method is not GET/HEAD. For each
     **valid** path:
     - with an extension in the last segment (`/orgs/1.json`): `cleanPath('/orgs/1.json')`;
     - without one (`/todo`, `/orgs/1`):
       - `cleanPath('/todo.json')`;
       - `cleanPath('/todo')`;
       - `cleanPath()` for every folder named `GET` found under `<location>/todo/`. The request
         path is the folder's parent, relative to `<location>`, e.g. `<location>/todo/1.json/GET`
         gives `/todo/1.json`.

         The walk uses `RecursiveDirectoryIterator` with `SKIP_DOTS` and does not follow symlinks.
         It never descends into `.tent-trash` or another dot-folder. It tolerates folders vanishing
         mid-walk (catch `UnexpectedValueException`, no warning). Collect the paths first, then
         clean them, so no folder is renamed away while the walk is still reading it.

     `cleanPath()` handles the rest: it renames the folder into `.tent-trash` and then deletes it,
     tolerates entries that have already vanished, keeps every delete inside the cache location,
     refuses unsafe paths, and skips a missing folder. It clears every caller's entries (private and
     shared) for every query.
  3. **Always** return the response with every line of the header stripped, including on non-2xx
     and GET/HEAD responses.
- **Validation (ours, before Tent's own checks):** accept only `^/[A-Za-z0-9._~/-]+$`. Reject:
  - `/`;
  - any `.` or `..` segment;
  - `//`;
  - a trailing `/`;
  - `?` or `#`;
  - `%`.

  Each rejection logs a warning `json_encode`d with the path only.
- Log the clearing duration at debug level, with no paths beyond the validated ones.
- Constructor: `__construct(string $location, string $header, ?CacheDirCleaner $cleaner = null)`.
  The cleaner defaults to `new CacheDirCleaner(new FolderLocation($location))`. It is injectable so
  tests can record its calls.
- `static build(array $attributes)`:
  - `location` is required; empty or missing throws `InvalidArgumentException`;
  - `header` defaults to `X-Cache-Invalidate`; an empty `header` throws.

Tests (`tests/middlewares/CacheInvalidateHeaderMiddlewareTest.php`), using temp cache fixtures with
`private_*` and shared entries under `GET/` folders:

- clears listed subtrees for all callers, including nested `GET` folders (`todo/1.json/GET`,
  `todo/1/items.json/GET`);
- `/todo` also clears `todo.json/`;
- `/orgs/1.json` clears only its own folder, leaving `orgs.json/` and `orgs/2.json/` alone;
- non-2xx clears nothing;
- GET and HEAD clear nothing;
- the header is stripped in every case;
- several header lines are merged;
- empty entries are ignored;
- a missing folder is a no-op;
- a symlinked folder under the subtree is not followed, and its target survives;
- `.tent-trash` content is never walked or passed to `cleanPath()`;
- a folder vanishing mid-walk raises no warning (convert warnings to exceptions in the test);
- with a recording `CacheDirCleaner` double, the exact `cleanPath()` calls for `/todo` and
  `/orgs/1.json`;
- each rejected path form is refused and logged without any cookie or token;
- a client-sent header is removed from the request;
- `build()` failures.

## Files to Change
- `proxy/extension/lib/middlewares/CacheInvalidateHeaderMiddleware.php` — new middleware.
- `proxy/extension/tests/middlewares/CacheInvalidateHeaderMiddlewareTest.php` — new tests.
- `proxy/extension/tests/support/CacheFixtureBuilder.php` — new helper that writes body/meta
  fixtures (shared with step 05).
- `proxy/extension/tests/support/RecordingCacheDirCleaner.php` — a `CacheDirCleaner` subclass that
  records `cleanPath()` calls and then delegates.
