<?php

namespace Tent\Tests\Support;

use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * SafeRemover double which fails every removal.
 */
class FailingSafeRemover extends SafeRemover
{
    public function removeFile(string $path): RemovalResult
    {
        return RemovalResult::Failed;
    }
}
