<?php

namespace Tent\Tests\Support;

/**
 * Checks that no secret reached the log.
 */
trait SecretLogAssertions
{
    /**
     * @param string[] $messages  The logged messages.
     * @param string   ...$tokens Tokens which must not show, whole or by their payload.
     */
    protected function assertNoSecretsLogged(array $messages, string ...$tokens): void
    {
        foreach ($messages as $message) {
            $this->assertStringNotContainsString('private_', $message);
            $this->assertStringNotContainsStringIgnoringCase('access_token', $message);

            foreach ($tokens as $token) {
                $this->assertStringNotContainsString($token, $message);
                $this->assertStringNotContainsString(explode('.', $token)[1], $message);
            }
        }
    }
}
