<?php

namespace Tent\Tests\Support;

use Tent\Http\HttpClientInterface;

/**
 * Upstream double: records every request and answers with a configurable
 * response.
 */
class FakeHttpClient implements HttpClientInterface
{
    /**
     * @var array<int, array{method: string, url: string, headers: array}> Received requests, in order.
     */
    private array $requests = [];

    private array $response;

    /**
     * @var callable|null Builds each response from its request, instead of the fixed one.
     */
    private $responder = null;

    /**
     * @var callable|null Runs while a request is in flight.
     */
    private $onRequest = null;

    public function __construct(string $body = '{}', int $httpCode = 200, array $headers = [])
    {
        $this->answerWith($body, $httpCode, $headers);
    }

    /**
     * Sets the response given from now on.
     *
     * @param string   $body     Response body.
     * @param integer  $httpCode Response status.
     * @param string[] $headers  Response header lines.
     * @return void
     */
    public function answerWith(string $body, int $httpCode = 200, array $headers = []): void
    {
        $this->responder = null;
        $this->response = ['body' => $body, 'httpCode' => $httpCode, 'headers' => $headers];
    }

    /**
     * Builds each response from its request from now on.
     *
     * @param callable $responder Receives the request (`method`, `url` and `headers`) and
     *                            returns the `body`, `httpCode` and `headers` of the response.
     * @return void
     */
    public function respondUsing(callable $responder): void
    {
        $this->responder = $responder;
    }

    /**
     * @param callable $callback Runs while each request is in flight.
     * @return void
     */
    public function onRequest(callable $callback): void
    {
        $this->onRequest = $callback;
    }

    public function request(
        string $method,
        string $url,
        array $headers,
        ?string $body = null,
        array $uploadedFiles = [],
        array $postFields = []
    ): array {
        $received = ['method' => $method, 'url' => $url, 'headers' => $headers];
        $this->requests[] = $received;

        if ($this->onRequest !== null) {
            ($this->onRequest)();
        }

        return $this->responder === null ? $this->response : ($this->responder)($received);
    }

    /**
     * @return array<int, array{method: string, url: string, headers: array}> The received requests.
     */
    public function requests(): array
    {
        return $this->requests;
    }
}
