<?php

namespace Tent\Tests\Support;

use PHPUnit\Framework\TestCase;
use Tent\Configuration;
use Tent\Models\Rule;
use Tent\RequestHandlers\RequestHandler;

/**
 * Loads the shipped backend rules, both as configured and as Tent builds them.
 */
abstract class BackendRuleWiringTestCase extends TestCase
{
    /**
     * Deliberately not Tent's default `./cache`, so that a location left to the
     * default cannot pass.
     */
    protected const CACHE_FOLDER = '/tmp/backend_rule_wiring_cache';

    protected const DEV_HOST = 'http://backend:8080';

    protected function tearDown(): void
    {
        Configuration::reset();
    }

    protected function load(string $configuration): Rule
    {
        return BackendRuleLoader::load($configuration, self::CACHE_FOLDER);
    }

    protected function config(string $configuration): array
    {
        return BackendRuleLoader::handlerConfig($this->load($configuration));
    }

    /**
     * @return array<class-string, object> The built middlewares, by class.
     */
    protected function builtMiddlewares(string $configuration): array
    {
        $middlewares = [];

        foreach ($this->middlewareList($configuration) as $middleware) {
            $middlewares[get_class($middleware)] = $middleware;
        }

        return $middlewares;
    }

    /**
     * @return object[] The built middlewares, in the order Tent runs them.
     */
    protected function middlewareList(string $configuration): array
    {
        return BackendRuleLoader::read(
            $this->load($configuration)->handler(),
            RequestHandler::class,
            'middlewares'
        );
    }

    protected function property(object $object, string $property): mixed
    {
        return BackendRuleLoader::read($object, get_class($object), $property);
    }

    protected static function host(string $configuration): string
    {
        return $configuration === BackendRuleLoader::DEV ? self::DEV_HOST : BackendRuleLoader::BACKEND_HOST;
    }

    public static function configurations(): array
    {
        return BackendRuleLoader::configurations();
    }
}
