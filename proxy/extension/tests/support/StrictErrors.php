<?php

namespace Tent\Tests\Support;

use ErrorException;

/**
 * Turns every reported PHP warning or notice into an exception.
 */
trait StrictErrors
{
    /**
     * Runs one action with warnings rethrown.
     */
    protected function rethrowWarnings(callable $action): void
    {
        $this->installStrictErrors();

        try {
            $action();
        } finally {
            $this->restoreStrictErrors();
        }
    }

    /**
     * Rethrows warnings until {@see self::restoreStrictErrors()} is called.
     */
    protected function installStrictErrors(): void
    {
        set_error_handler(static function (int $severity, string $message): bool {
            if (!(error_reporting() & $severity)) {
                return false;
            }

            throw new ErrorException($message, 0, $severity);
        });
    }

    protected function restoreStrictErrors(): void
    {
        restore_error_handler();
    }
}
