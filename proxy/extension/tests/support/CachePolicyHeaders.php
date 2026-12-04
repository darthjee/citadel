<?php

namespace Tent\Tests\Support;

/**
 * The headers the backend sends for each cache class, mirroring its contract.
 */
class CachePolicyHeaders
{
    public const USER_SCOPED = [
        'Content-Type: application/json',
        'X-Cache-Allow: true',
        'Cache-Control: private, no-store',
    ];

    public const PUBLIC_CLASS = [
        'Content-Type: application/json',
        'X-Cache-Allow: true',
        'Cache-Control: public, max-age=10',
    ];

    public const NEVER = [
        'Content-Type: application/json',
        'X-Skip-Cache: true',
        'Cache-Control: no-store',
    ];
}
