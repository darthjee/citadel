<?php

namespace Tent\Tests\Support;

use Tent\Utils\RemovalResult;
use Tent\Utils\SafeRemover;

/**
 * SafeRemover double finding every file already removed by someone else.
 */
class AlreadyGoneSafeRemover extends SafeRemover
{
    public function removeFile(string $path): RemovalResult
    {
        unlink($path);

        return RemovalResult::AlreadyGone;
    }
}
