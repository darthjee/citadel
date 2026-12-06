# PHP error output

The `darthjee/tent` image sets `display_errors = Off` and `log_errors = On` in `/usr/local/etc/php/conf.d/tent.ini`. A PHP warning, notice or deprecation is written to the log, so it does not change the status, the headers or the body of the response.

The development and test images (`darthjee/dev_tent` and `darthjee/tent-test`) do not use these settings. They keep `display_errors` on, so a diagnostic that is only logged in production is printed in their command output. For requests served through `index.php`, the [output guard](./output-guard.md#stray-output) forces `display_errors` off (and `log_errors` on), unless `TENT_OUTPUT_GUARD=off`: their diagnostics go to the log instead of the response.

`display_errors` covers PHP diagnostics only. Output printed by your own files, such as a stray `echo`, or a byte order mark or blank line before `<?php`, is dropped by the [output guard](./output-guard.md#stray-output).

## Where diagnostics go

Diagnostics go to the container's stderr (`docker logs` / `docker compose logs`), in the Apache error log. This is the same stream as Tent's own log messages.

| Prefix | What is logged with it |
|--------|------------------------|
| `[php:error]` (or higher) | Fatal errors, including uncaught exceptions |
| `[php:warn]` | Warnings |
| `[php:notice]` | Notices, and every message from Tent's `Logger` |
| `[php:info]` | Deprecations |

One example of each, plus a Tent `Logger` line (the third one). `<time>`, `<pid>`, `<tid>`, `<address>` and `<port>` replace values which change on every run:

```text
[<time>] [php:warn] [pid <pid>:tid <tid>] [client <address>:<port>] PHP Warning:  Undefined array key "user" in /var/www/html/extension/ExampleMiddleware.php on line 23
[<time>] [php:notice] [pid <pid>:tid <tid>] [client <address>:<port>] PHP Notice:  Only variables should be passed by reference in /var/www/html/extension/ExampleMiddleware.php on line 24
[<time>] [php:notice] [pid <pid>:tid <tid>] [client <address>:<port>] [DEBUG] [404] - upstream response \xe2\x80\x94 method: GET, uri: /users, upstream: http://api:80/users
[<time>] [php:info] [pid <pid>:tid <tid>] [client <address>:<port>] PHP Deprecated:  strlen(): Passing null to parameter #1 ($string) of type string is deprecated in /var/www/html/extension/ExampleMiddleware.php on line 25
[<time>] [php:error] [pid <pid>:tid <tid>] [client <address>:<port>] PHP Fatal error:  Allowed memory size of 134217728 bytes exhausted (tried to allocate 1073745920 bytes) in /var/www/html/extension/ExampleMiddleware.php on line 16
```

- Deprecations are included because the image sets `LogLevel warn php:info`. With Apache's `LogLevel warn` alone, they are dropped.
- Tent's `Logger` lines use `[php:notice]` whatever their own level is. That level (`[DEBUG]`, `[INFO]`, `[WARN]` or `[ERROR]`) is part of the message. `LOG_LEVEL` filters these lines only; it does not filter PHP diagnostics.
- Apache escapes non-ASCII characters and line breaks. In the example, `\xe2\x80\x94` is a dash. The stack trace of an uncaught exception stays on one line, with `\n` between its parts.
- On a fatal error, uncaught exceptions included, what the client receives depends on [`TENT_OUTPUT_GUARD`](./output-guard.md#tent_output_guard):
  - `discard` (the default) and `log`: the [`500` of a failed request](./output-guard.md#failed-requests), with the body `Internal Server Error`, whatever `display_errors` was configured to. This requires the headers to be still unsent; stray output dropped by the guard does not count as sent.
  - `off`: PHP decides, depending on `display_errors`, provided nothing was printed before the error. With `Off` (the production image), a `500` with an empty body. With `On`, a `200` with PHP's error message in the body.

Command-line PHP inside the image writes its diagnostics to stderr, and the script output stays on stdout. With `docker run`, that stderr is part of the container's logs. With `docker exec` (or `docker compose exec`), it goes to your terminal session and not to `docker logs`.

## Overriding the defaults

**PHP settings.** Mount a file named `/usr/local/etc/php/conf.d/zz-<name>.ini`. PHP reads it after `tent.ini`, so the settings in your file win and all the others keep the image values. A file whose name sorts before `tent.ini`, such as `custom.ini`, cannot override what `tent.ini` sets.

For example, to print diagnostics in the response while you debug, use this `zz-local.ini` and set [`TENT_OUTPUT_GUARD=off`](./output-guard.md#tent_output_guard). The variable is what keeps `display_errors = On` effective: in the `discard` and `log` modes the output guard turns `display_errors` off again on every request.

```ini
display_errors = On
```

```yaml
services:
  proxy:
    image: darthjee/tent:latest
    environment:
      - TENT_OUTPUT_GUARD=off
    volumes:
      - ./proxy/php/zz-local.ini:/usr/local/etc/php/conf.d/zz-local.ini:ro
```

Do not use these settings in production: a diagnostic then turns the response into a `200` without its headers, with the message in the body, and [failed requests](./output-guard.md#failed-requests) are no longer answered with Tent's `500`.

> **Warning:** do not bind-mount a file over `/usr/local/etc/php/conf.d/tent.ini`. It replaces the whole production configuration and silently turns `display_errors` back on. It also turns `log_errors` off, so PHP diagnostics no longer reach stderr, and the upload limits return to PHP's defaults unless your file sets them. The [output guard](./output-guard.md#stray-output) overrides `display_errors` and `log_errors` for requests served through `index.php`, but not in `off` mode, in command-line PHP or for errors raised before it starts. Use a `zz-<name>.ini` file instead.

**Log level.** Mount a `*.conf` file with a `LogLevel` directive in `/etc/apache2/tent.d/`, the same folder used for the access-log [drop-in files](./access-log.md#drop-in-overrides). It is read after the image's level. For example, this `log-level.conf` stops logging deprecations:

```apache
LogLevel warn
```

Mount it with `-v ./log-level.conf:/etc/apache2/tent.d/log-level.conf:ro`.

- A level without a module name, as above, also replaces the image's `php:info`. To change the general level and keep deprecations, repeat it: `LogLevel <level> php:info`.
- Without `php:info`, a level above `warn`, such as `error`, also hides PHP warnings. It does not hide `[php:notice]` lines, which Apache always writes to this log. Use `LOG_LEVEL` to reduce Tent's own messages.

## Log access and rotation

- **Restrict access to the logs.** Diagnostics may include server paths and request data: error messages, upstream URLs, the client address, the `Referer` header (query string included) and, in the stack trace of an uncaught exception, argument values. `LOG_LEVEL` does not remove PHP's own lines, error messages included.
- **Configure log rotation.** Docker's default `json-file` logging driver does not rotate logs. A client which can trigger a warning on every request produces at least one log line per request, which can fill the host disk.

With `docker run`:

```bash
docker run --log-driver json-file --log-opt max-size=10m --log-opt max-file=3 darthjee/tent:latest
```

With Docker Compose:

```yaml
services:
  proxy:
    image: darthjee/tent:latest
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

Both limits apply to all the container's output: the access log on stdout and the error log on stderr.

## Source-tarball deployments

A deployment from `tent-<tag>-source.tar.gz`, without Docker, does not get the image's configuration. Set these values in your PHP configuration:

```ini
display_errors = Off
log_errors = On
```

Also use an error log level which keeps deprecations. Under Apache with `mod_php`:

```apache
LogLevel warn php:info
```

The [output guard](./output-guard.md#stray-output) does not depend on these settings: stray output is discarded, and [failed requests](./output-guard.md#failed-requests) are answered with a `500`, with no configuration. The settings above still matter in `off` mode and for errors raised before the guard starts.

### Environment variables

[`TENT_OUTPUT_GUARD`](./output-guard.md#tent_output_guard) and `LOG_LEVEL` are environment variables. A web server started by a service manager such as systemd does not inherit the variables of your shell, so set them in the place which matches your setup:

- **Apache with `mod_php`**: use `SetEnv` in the virtual host, or in the `.htaccess` file shipped in the tarball (which requires `AllowOverride FileInfo`).

  ```apache
  SetEnv TENT_OUTPUT_GUARD log
  SetEnv LOG_LEVEL info
  ```

- **Apache with `mod_php`, on Debian or Ubuntu**: alternatively, export them in `/etc/apache2/envvars` and restart Apache.

  ```bash
  export TENT_OUTPUT_GUARD=log
  export LOG_LEVEL=info
  ```

- **PHP-FPM**: the pool does not pass the process environment to PHP by default (`clear_env = yes`). Declare the variables in the pool configuration, or send them from Apache with `SetEnv` when it uses `proxy_fcgi`.

  ```ini
  env[TENT_OUTPUT_GUARD] = log
  env[LOG_LEVEL] = info
  ```

If `TENT_OUTPUT_GUARD` never reaches PHP, the safe default, `discard`, applies. If `LOG_LEVEL` never reaches PHP, its default, `debug`, applies, and that includes the [excerpt](./output-guard.md#log-lines) in `log` mode and the [failure message](./output-guard.md#failure-log-lines) in both `discard` and `log` modes.

[← Back to Reference](../reference.md)
