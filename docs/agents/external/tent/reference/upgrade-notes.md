# Upgrade notes

When you upgrade a `darthjee/tent` image which did not have these settings:

- **Responses are no longer corrupted by PHP diagnostics.** A request which raised a warning now returns the real upstream status and headers (before, it returned a `200` with the headers dropped and the warning in the body). A request which hits a fatal error now returns a `500` (before, a `200` with the error text). See [Failed requests](./output-guard.md#failed-requests) for its headers and body.
- **New lines on stderr.** PHP diagnostics now appear as `[php:*]` lines (`[php:error]`, `[php:warn]`, `[php:notice]` and, for deprecations, `[php:info]`). They may trigger log alerts. Tent's own `[php:notice]` lines were already there. Configure log rotation.
- **Do not bind-mount over `tent.ini`.** If you mount your own `/usr/local/etc/php/conf.d/tent.ini`, for example to change the upload limits, move your settings to a `zz-<name>.ini` file in the same folder. Otherwise `display_errors` stays on.
- **Command-line diagnostics moved from stdout to stderr.**
- **The development and test images are unchanged** by these settings.

When you upgrade from a version without the [output guard](./output-guard.md#stray-output), with the Docker images or the source tarball:

- **Stray output is now discarded by default; set `TENT_OUTPUT_GUARD=off` to restore the previous behaviour.** This affects debugging with `echo` or `var_dump()`, warnings printed by `display_errors`, and custom code which prints and then calls `exit`, or writes straight to the output.

When you upgrade from a version which did not answer [failed requests](./output-guard.md#failed-requests) with a `500`, with the Docker images or the source tarball (`TENT_OUTPUT_GUARD=off` disables this, along with the rest of the output guard):

- **`exit` and `die` now fail the request.** Custom code which ends the request itself, such as a redirect with `header()` followed by `exit`, or a preflight request answered in `configure.php`, now gets a `500` without its headers. Return a `Response` instead, for example from a middleware with `$request->setResponse()`.
- **Custom exception handlers no longer shape the response.** The status, headers and body set by a `set_exception_handler()` handler are replaced by Tent's `500`.
- **Fatal errors return a different response:** the body `Internal Server Error` with `Cache-Control: no-store`, instead of an empty body or PHP's error text.
- **`display_errors` is forced off** and `log_errors` on. In the development and test images, diagnostics move from the response to the log.
- **New lines on stderr.** Each failed request writes an [`[ERROR]` line](./output-guard.md#failure-log-lines), even with `LOG_LEVEL=error`. It may trigger log alerts.

When you upgrade a `darthjee/tent` image which did not have the [server identity](./server-identity.md#server-identity) settings:

- **`Server` and `X-Powered-By` change.** Monitoring, tests or scripts which read them now see `Server: Apache`, and no `X-Powered-By` from Tent.
- **Apache's error pages lose their version footer.**
- **The PHP version is gone from the Apache startup line** (`AH00163: ... configured`) in the error log. The Apache version and `(Debian)` remain.
- **More of your `tent.d` files applies.** A line which a distribution file used to override, such as `TraceEnable`, now takes effect. Remove the line if you do not want that.
- **Check your own `conf-enabled` files.** A file in `/etc/apache2/conf-enabled/` which sets `ServerTokens` or `ServerSignature`, and whose name sorts between `security.conf` and `zz-tent-0-server-identity.conf`, no longer wins. Move the setting to `/etc/apache2/tent.d/`.
- **Images built `FROM darthjee/tent` inherit all of this.**
- **To restore the previous values**, with the files described in [Restoring the version details](./server-identity.md#restoring-the-version-details):

  | Previous value | Setting | Where |
  |----------------|---------|-------|
  | `Server: Apache/2.4.x (Debian)` | `ServerTokens OS` | A `*.conf` file in `/etc/apache2/tent.d/` |
  | Error page footer | `ServerSignature On` | A `*.conf` file in `/etc/apache2/tent.d/` |
  | `X-Powered-By`, and the PHP version in the startup line | `expose_php = On` | A `zz-<name>.ini` file in `/usr/local/etc/php/conf.d/` |

- **The development and test images are unchanged** by these settings.

[← Back to Reference](../reference.md)
