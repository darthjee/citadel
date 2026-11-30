<?php

namespace Tent\Cache\Tests;

use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Tent\Cache\AccessTokenCookie;
use Tent\Log\Logger;
use Tent\Log\LoggerInstance;
use Tent\Models\ProcessingRequest;
use Tent\Tests\Support\JwtTestFactory;
use Tent\Tests\Support\RecordingLoggerInstance;

/**
 * Unit tests for AccessTokenCookie.
 *
 * Run via docker-compose:
 *   docker-compose run proxy_tests
 */
class AccessTokenCookieTest extends TestCase
{
    private const NOW = 1_800_000_000;

    private RecordingLoggerInstance $logger;

    protected function setUp(): void
    {
        $this->logger = new RecordingLoggerInstance();
        Logger::setInstance($this->logger);
    }

    protected function tearDown(): void
    {
        Logger::setInstance(new LoggerInstance());
    }

    private function makeCookie(string $name = 'access_token'): AccessTokenCookie
    {
        return new AccessTokenCookie($name, static fn(): int => self::NOW);
    }

    private function makeRequest(array $headers): ProcessingRequest
    {
        return new ProcessingRequest(['headers' => $headers]);
    }

    private static function liveToken(): string
    {
        return JwtTestFactory::expiringAt(self::NOW + 900);
    }

    /**
     * Asserts the request's outcome, that no token is handed out unless it is
     * valid, and that nothing was logged.
     */
    private function assertOutcome(string $state, ?string $token, array $headers): void
    {
        $request = $this->makeRequest($headers);
        $cookie = $this->makeCookie();

        $this->assertSame($state, $cookie->state($request));
        $this->assertSame($token, $cookie->token($request));
        $this->assertSame([], $this->logger->messages());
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

    /**
     * @dataProvider absentProvider
     */
    public function testAbsent(array $headers): void
    {
        $this->assertOutcome(AccessTokenCookie::ABSENT, null, $headers);
    }

    public function testValidSingleCookie(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
    }

    public function testValidAmongOtherCookiesAndExtraWhitespace(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, [
            'Cookie' => "theme=a,b;   access_token=$token  ;\taccess_token_v2=zzz; other=1",
        ]);
    }

    public function testHeaderNameIsCaseInsensitive(): void
    {
        $token = self::liveToken();

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['cOOkIe' => 'access_token=' . $token]);
    }

    /**
     * The value is neither URL-decoded nor unquoted.
     */
    public function testRawValueIsPreserved(): void
    {
        [$header, $payload] = explode('.', self::liveToken());
        $token = "\"$header.$payload.sig%20%3D=\"";

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
    }

    public function testFloatExpirationIsAccepted(): void
    {
        $token = JwtTestFactory::expiringAt(self::NOW + 0.5);

        $this->assertOutcome(AccessTokenCookie::VALID, $token, ['Cookie' => 'access_token=' . $token]);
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

    /**
     * @dataProvider unusableHeadersProvider
     */
    public function testUnusableHeaders(array $headers): void
    {
        $this->assertOutcome(AccessTokenCookie::UNUSABLE, null, $headers);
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

    /**
     * @dataProvider unusableTokenProvider
     */
    public function testUnusableTokens(string $token): void
    {
        $this->assertOutcome(AccessTokenCookie::UNUSABLE, null, ['Cookie' => 'access_token=' . $token]);
    }

    public function testDefaultClockIsTheCurrentTime(): void
    {
        $cookie = new AccessTokenCookie();
        $live = $this->makeRequest(['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(time() + 900)]);
        $expired = $this->makeRequest(['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(time() - 1)]);

        $this->assertSame(AccessTokenCookie::VALID, $cookie->state($live));
        $this->assertSame(AccessTokenCookie::UNUSABLE, $cookie->state($expired));
    }

    /**
     * A token expiring mid-request keeps its outcome for that request, for
     * every parser instance, so the guard and the hasher cannot disagree.
     */
    public function testOutcomeIsStableWithinARequest(): void
    {
        $now = self::NOW;
        $clock = static function () use (&$now): int {
            return $now;
        };
        $first = new AccessTokenCookie('access_token', $clock);
        $second = new AccessTokenCookie('access_token', $clock);
        $headers = ['Cookie' => 'access_token=' . JwtTestFactory::expiringAt(self::NOW + 1)];
        $request = $this->makeRequest($headers);

        $this->assertSame(AccessTokenCookie::VALID, $first->state($request));
        $now = self::NOW + 10;

        $this->assertSame(AccessTokenCookie::VALID, $second->state($request));
        $this->assertSame(AccessTokenCookie::UNUSABLE, $second->state($this->makeRequest($headers)));
    }

    public function testCustomCookieName(): void
    {
        $token = self::liveToken();
        $cookie = $this->makeCookie('session');

        $this->assertSame($token, $cookie->token($this->makeRequest(['Cookie' => "session=$token"])));
        $this->assertSame(
            AccessTokenCookie::ABSENT,
            $cookie->state($this->makeRequest(['Cookie' => "access_token=$token"]))
        );
    }

    /**
     * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract
     *     used by Tent configurations.
     */
    public function testBuildDefaultsToAccessToken(): void
    {
        $token = JwtTestFactory::expiringAt(time() + 900);
        $cookie = AccessTokenCookie::build([]);

        $this->assertSame($token, $cookie->token($this->makeRequest(['Cookie' => "access_token=$token"])));
    }

    public static function invalidCookieNameProvider(): array
    {
        return [
            'empty' => [''],
            'null' => [null],
            'not a string' => [['access_token']],
        ];
    }

    /**
     * @SuppressWarnings(PHPMD.StaticAccess) build() is the factory contract
     *     used by Tent configurations.
     *
     * @dataProvider invalidCookieNameProvider
     */
    public function testBuildRejectsInvalidCookieName(mixed $name): void
    {
        $this->expectException(InvalidArgumentException::class);

        AccessTokenCookie::build(['cookie' => $name]);
    }
}
