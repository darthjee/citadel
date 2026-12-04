<?php

namespace Tent\Tests\Support;

use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * SafeRemover double recording every removal before delegating to the real one.
 */
class RecordingSafeRemover extends SafeRemover
{
    /**
     * @var string[] Paths received by removeFile(), in order.
     */
    public array $removed = [];

    public function removeFile(string $path): RemovalResult
    {
        $this->removed[] = $path;

        return parent::removeFile($path);
    }
}
