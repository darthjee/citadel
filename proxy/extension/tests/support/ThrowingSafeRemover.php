<?php

namespace Tent\Tests\Support;

use RuntimeException;
use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * SafeRemover double which prints and throws, both mentioning the path.
 */
class ThrowingSafeRemover extends SafeRemover
{
    public function removeFile(string $path): RemovalResult
    {
        echo 'noise ' . $path;

        throw new RuntimeException('cannot remove ' . $path);
    }
}
