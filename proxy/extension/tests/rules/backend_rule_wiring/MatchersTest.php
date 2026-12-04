<?php

namespace Tent\Rules\Tests\BackendRuleWiring;

use Tent\Tests\Support\BackendRuleLoader;
use Tent\Tests\Support\BackendRuleWiringTestCase;

/**
 * The matchers of the shipped backend rules.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class MatchersTest extends BackendRuleWiringTestCase
{
    /**
     * @dataProvider configurations
     */
    public function testTheRuleMatchesEveryJsonRequest(string $configuration): void
    {
        $this->assertSame(
            [['uri' => '.json', 'type' => 'ends_with']],
            BackendRuleLoader::matchersConfig($this->load($configuration))
        );
    }
}
