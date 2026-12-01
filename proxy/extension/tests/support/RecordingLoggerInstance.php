<?php

namespace Tent\Tests\Support;

use Tent\Log\LoggerInstance;

/**
 * Logger double keeping every message in memory, whatever its level.
 *
 * Install it with `Logger::setInstance()` and restore a plain
 * `LoggerInstance` afterwards.
 */
class RecordingLoggerInstance extends LoggerInstance
{
    /**
     * @var array<int, array{level: string, message: string}> Recorded entries, in order.
     */
    private array $entries = [];

    /**
     * Records the message instead of writing it to the error log.
     *
     * @param string $message The logged message.
     * @param string $level   The log level.
     * @return void
     */
    public function log(string $message, string $level): void
    {
        $this->entries[] = ['level' => $level, 'message' => $message];
    }

    /**
     * @param string|null $level When given, only messages of this level.
     * @return string[] The recorded messages.
     */
    public function messages(?string $level = null): array
    {
        $entries = array_filter(
            $this->entries,
            static fn(array $entry): bool => $level === null || $entry['level'] === $level
        );

        return array_values(array_column($entries, 'message'));
    }
}
