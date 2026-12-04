<?php

namespace Tent\Tests\Support;

/**
 * Data providers of invalidation paths which must not be walked.
 */
class CacheInvalidationPathCases
{
    public static function rejectedPathProvider(): array
    {
        return [
            'root' => ['/'],
            'relative' => ['todo.json'],
            'absolute URL' => ['http://example.com/todo.json'],
            'dot segment' => ['/todo/./1.json'],
            'parent segment' => ['/todo/../orgs.json'],
            'trailing parent segment' => ['/todo/..'],
            'double slash' => ['/todo//1.json'],
            'leading double slash' => ['//todo.json'],
            'trailing slash' => ['/todo/'],
            'query string' => ['/todo.json?page=1'],
            'fragment' => ['/todo.json#top'],
            'percent-encoding' => ['/todo/%2e%2e/orgs.json'],
            'space' => ['/to do.json'],
            'backslash' => ['/todo\\1.json'],
            'wildcard' => ['/todo/*'],
            'control character' => ["/todo\n.json"],
            'invalid UTF-8' => ["/todo\xff.json"],
        ];
    }

    public static function symlinkedRootProvider(): array
    {
        return [
            'the folder itself' => ['/link', 'link'],
            'an intermediate folder' => ['/link/nested', 'link'],
        ];
    }
}
