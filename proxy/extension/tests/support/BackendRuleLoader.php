<?php

namespace Tent\Tests\Support;

use ReflectionProperty;
use RuntimeException;
use Tent\Configuration;
use Tent\Http\HttpClientInterface;
use Tent\Http\UpstreamFailureNormalizer;
use Tent\Middlewares\PrivateCacheGcMiddleware;
use Tent\Models\Rule;
use Tent\RequestHandlers\ProxyRequestHandler;
use Tent\RequestHandlers\RequestHandler;

/**
 * Loads a real backend rule file, from the configurations mounted into the test
 * container, so that tests run against what is actually shipped.
 *
 * Tent builds a `default_proxy` handler with no way to inject an HTTP client
 * through its configuration, and keeps the rule's configuration private, so
 * both are reached through reflection.
 */
class BackendRuleLoader
{
    public const DEV = 'dev_configuration';

    public const PROD = 'prod_configuration';

    /**
     * Value given to `$backendHost`, which only the production rule reads.
     */
    public const BACKEND_HOST = 'http://upstream.test:8080';

    private const ROOT = '/var/www/html/test_rules';

    /**
     * @return array<string, array{string}> A data provider listing every configuration.
     */
    public static function configurations(): array
    {
        return [self::DEV => [self::DEV], self::PROD => [self::PROD]];
    }

    /**
     * Resets Tent's configuration and loads the backend rule of a configuration.
     *
     * @param string                   $configuration One of {@see self::DEV} or {@see self::PROD}.
     * @param string                   $cacheFolder   Value given to `$cacheFolder`.
     * @param HttpClientInterface|null $client        Replaces the upstream HTTP client of the handler.
     * @param float|null               $gcProbability Replaces the probability of the built
     *                                                garbage collection.
     * @return Rule The only rule built by the file.
     * @throws RuntimeException If the file is missing or does not build exactly one rule, or if a
     *                          probability is given and the rule has no garbage collection.
     */
    public static function load(
        string $configuration,
        string $cacheFolder,
        ?HttpClientInterface $client = null,
        ?float $gcProbability = null
    ): Rule {
        $file = self::ROOT . '/' . $configuration . '/rules/backend.php';

        if (!is_file($file)) {
            throw new RuntimeException("Rule file not found, check the test container mounts: $file");
        }

        Configuration::reset();
        self::requireRuleFile($file, self::BACKEND_HOST, $cacheFolder);

        // Tent always appends its own fallback rule.
        $rules = Configuration::getRules();

        if (count($rules) !== 2) {
            throw new RuntimeException("Expected exactly one rule in $file");
        }

        if ($client !== null) {
            // Wrapped as ProxyRequestHandler's constructor wraps any client.
            self::write(
                $rules[0]->handler(),
                ProxyRequestHandler::class,
                'httpClient',
                new UpstreamFailureNormalizer($client)
            );
        }

        if ($gcProbability !== null) {
            self::overrideGcProbability($rules[0], $gcProbability);
        }

        return $rules[0];
    }

    /**
     * @param Rule $rule A loaded rule.
     * @return array The handler parameters, with `prependMiddlewares` and `middlewares`.
     */
    public static function handlerConfig(Rule $rule): array
    {
        return self::read($rule, Rule::class, 'handlerConfig');
    }

    /**
     * @param Rule $rule A loaded rule.
     * @return array The matchers configuration.
     */
    public static function matchersConfig(Rule $rule): array
    {
        return self::read($rule, Rule::class, 'matchersConfig');
    }

    /**
     * Reads a non-public property.
     *
     * @param object $object   The object holding the property.
     * @param string $class    The class declaring it.
     * @param string $property The property name.
     * @return mixed Its value.
     */
    public static function read(object $object, string $class, string $property): mixed
    {
        return (new ReflectionProperty($class, $property))->getValue($object);
    }

    /**
     * Replaces a non-public property.
     *
     * @param object $object   The object holding the property.
     * @param string $class    The class declaring it.
     * @param string $property The property name.
     * @param mixed  $value    The new value.
     * @return void
     */
    public static function write(object $object, string $class, string $property, mixed $value): void
    {
        (new ReflectionProperty($class, $property))->setValue($object, $value);
    }

    /**
     * The rule file builds the middleware as soon as it is required, so the
     * override happens afterwards.
     */
    private static function overrideGcProbability(Rule $rule, float $probability): void
    {
        $found = false;

        foreach (self::read($rule->handler(), RequestHandler::class, 'middlewares') as $middleware) {
            if ($middleware instanceof PrivateCacheGcMiddleware) {
                self::write($middleware, PrivateCacheGcMiddleware::class, 'probability', $probability);
                $found = true;
            }
        }

        if (!$found) {
            throw new RuntimeException('The rule has no PrivateCacheGcMiddleware');
        }
    }

    /**
     * The parameters are the variables the rule file reads from its scope.
     */
    private static function requireRuleFile(string $file, string $backendHost, string $cacheFolder): void
    {
        require $file;
    }
}
