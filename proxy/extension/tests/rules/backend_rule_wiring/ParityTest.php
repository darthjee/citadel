<?php

namespace Tent\Rules\Tests\BackendRuleWiring;

use Tent\Tests\Support\BackendRuleLoader;
use Tent\Tests\Support\BackendRuleWiringTestCase;

/**
 * The development and production backend rules compared.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class ParityTest extends BackendRuleWiringTestCase
{
    public function testBothRulesAreIdenticalApartFromTheHost(): void
    {
        $normalised = [];

        foreach ([BackendRuleLoader::DEV, BackendRuleLoader::PROD] as $configuration) {
            $rule = $this->load($configuration);
            $config = [
                'handler' => BackendRuleLoader::handlerConfig($rule),
                'matchers' => BackendRuleLoader::matchersConfig($rule),
                'name' => $rule->name(),
            ];
            $replaced = 0;

            array_walk_recursive(
                $config,
                static function (mixed &$value) use ($configuration, &$replaced): void {
                    if ($value === self::host($configuration)) {
                        $value = '<host>';
                        $replaced++;
                    }
                }
            );

            // The handler and the stale refresh both reach the backend.
            $this->assertSame(2, $replaced, $configuration);
            $normalised[] = $config;
        }

        $this->assertSame($normalised[0], $normalised[1]);
    }
}
