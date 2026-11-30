<?php

namespace Tent\Tests\Support;

/**
 * Builds unsigned JWT-shaped strings (`header.payload.sig`) for tests.
 */
class JwtTestFactory
{
    /**
     * Builds a token expiring at the given time.
     *
     * @param mixed $expiresAt Value of the `exp` claim.
     * @param array $claims    Any other claim.
     * @return string The token.
     */
    public static function expiringAt(mixed $expiresAt, array $claims = []): string
    {
        return self::withPayload(json_encode($claims + ['exp' => $expiresAt]));
    }

    /**
     * Builds a token carrying the given raw (not yet encoded) payload.
     *
     * @param string $payload The payload text, usually JSON.
     * @return string The token.
     */
    public static function withPayload(string $payload): string
    {
        return implode('.', [
            self::encode('{"alg":"HS256","typ":"JWT"}'),
            self::encode($payload),
            'signature',
        ]);
    }

    /**
     * @param string $data The data to encode.
     * @return string The unpadded base64url encoding of the data.
     */
    public static function encode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
