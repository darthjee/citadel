<?php

namespace Tent\Tests\Support;

/**
 * Data providers of the AccessTokenCookie tests, with the time they are written for.
 */
class AccessTokenCookieCases
{
    public const NOW = 1_800_000_000;

    /**
     * @return string A token which is still valid at {@see self::NOW}.
     */
    public static function liveToken(): string
    {
        return JwtTestFactory::expiringAt(self::NOW + 900);
    }

    public static function absentProvider(): array
    {
        $token = self::liveToken();

        return [
            'no header' => [[]],
            'empty header' => [['Cookie' => '']],
            'other cookies only' => [['Cookie' => 'theme=dark; refresh_token=abc']],
            'prefixed name' => [['Cookie' => 'my_access_token=' . $token]],
            'suffixed name' => [['Cookie' => 'access_token_v2=' . $token]],
            'different case' => [['Cookie' => 'Access_Token=' . $token]],
            'name only in a value' => [['Cookie' => 'last=access_token']],
            'merged headers without the cookie' => [['Cookie' => 'a=1, b=2']],
            'not a Cookie header' => [['X-Cookie' => 'access_token=' . $token]],
        ];
    }

    public static function unusableHeadersProvider(): array
    {
        $token = self::liveToken();
        $other = JwtTestFactory::expiringAt(self::NOW + 901);

        return [
            'duplicate with different values' => [
                ['Cookie' => "access_token=$token; access_token=$other"],
            ],
            'duplicate with identical values' => [
                ['Cookie' => "access_token=$token; access_token=$token"],
            ],
            'empty value' => [['Cookie' => 'access_token=']],
            'no equals sign' => [['Cookie' => 'access_token']],
            'bare name next to a valid pair' => [['Cookie' => "access_token; access_token=$token"]],
            'space before equals' => [['Cookie' => "access_token =$token"]],
            'space after equals' => [['Cookie' => "access_token= $token"]],
            'space inside value' => [['Cookie' => "access_token=$token x"]],
            'control character inside value' => [['Cookie' => "access_token=$token\x01x"]],
            'comma inside value' => [['Cookie' => "access_token=$token,x"]],
            'pipe inside value' => [['Cookie' => "access_token=$token|a"]],
            'cookie after a comma' => [['Cookie' => "a=1,access_token=$token"]],
            'two Cookie headers' => [
                ['Cookie' => "access_token=$token", 'cookie' => 'theme=dark'],
            ],
            'two Cookie headers without the cookie' => [
                ['Cookie' => 'a=1', 'cookie' => 'b=2'],
            ],
            'merged headers, cookie first' => [['Cookie' => "access_token=$token, a=1"]],
            'merged headers, cookie last' => [['Cookie' => "a=1, access_token=$token"]],
            'merged headers, cookie elsewhere' => [['Cookie' => "access_token=$token; a=1, b=2"]],
            'merged headers, cookie twice' => [['Cookie' => "access_token=$token, access_token=$other"]],
        ];
    }

    public static function unusableTokenProvider(): array
    {
        $header = JwtTestFactory::encode('{"alg":"HS256"}');
        $payload = JwtTestFactory::encode('{"exp":' . (self::NOW + 900) . '}');

        return [
            'two segments' => ["$header.$payload"],
            'four segments' => ["$header.$payload.sig.extra"],
            'empty payload' => ["$header..sig"],
            'characters outside base64url' => ["$header.$payload!.sig"],
            'padded base64' => ["$header.$payload=.sig"],
            'impossible base64url length' => ["$header.abcde.sig"],
            'non-JSON payload' => [JwtTestFactory::withPayload('not json')],
            'JSON array payload' => [JwtTestFactory::withPayload('[1,2]')],
            'JSON scalar payload' => [JwtTestFactory::withPayload('42')],
            'missing exp' => [JwtTestFactory::withPayload('{"sub":1}')],
            'null exp' => [JwtTestFactory::expiringAt(null)],
            'string exp' => [JwtTestFactory::expiringAt((string) (self::NOW + 900))],
            'boolean exp' => [JwtTestFactory::expiringAt(true)],
            'exp equal to now' => [JwtTestFactory::expiringAt(self::NOW)],
            'exp before now' => [JwtTestFactory::expiringAt(self::NOW - 1)],
        ];
    }

    public static function invalidCookieNameProvider(): array
    {
        return [
            'empty' => [''],
            'null' => [null],
            'not a string' => [['access_token']],
        ];
    }
}
