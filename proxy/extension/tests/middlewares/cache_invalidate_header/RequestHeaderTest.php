<?php

namespace Tent\Middlewares\Tests\CacheInvalidateHeader;

use Tent\Models\ProcessingRequest;
use Tent\Tests\Support\CacheInvalidateHeaderTestCase;

/**
 * The request side of CacheInvalidateHeaderMiddleware.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class RequestHeaderTest extends CacheInvalidateHeaderTestCase
{
    public function testRemovesAClientSentHeaderFromTheRequest(): void
    {
        $request = new ProcessingRequest(['headers' => [
            'Cookie' => 'access_token=' . $this->token,
            'X-Cache-Invalidate' => '/todo',
            'x-cache-invalidate' => '/orgs',
            'X-Other' => 'kept',
        ]]);

        $result = $this->makeMiddleware()->processRequest($request);

        $this->assertSame(
            ['Cookie' => 'access_token=' . $this->token, 'X-Other' => 'kept'],
            $result->headers()
        );
        $this->assertSame([], $this->cleaner->paths());
    }
}
