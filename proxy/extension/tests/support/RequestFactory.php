<?php

namespace Tent\Tests\Support;

use Tent\Models\ProcessingRequest;
use Tent\Models\Response;

/**
 * Builds the request and response doubles handed to handlers and middlewares.
 */
class RequestFactory
{
    /**
     * @param array  $headers Request headers, by name.
     * @param string $method  Request method.
     * @param string $path    Request path.
     * @param string $query   Query string.
     * @return ProcessingRequest A request without a body.
     */
    public static function request(
        array $headers = [],
        string $method = 'GET',
        string $path = '/',
        string $query = ''
    ): ProcessingRequest {
        return new ProcessingRequest([
            'requestMethod' => $method,
            'requestPath' => $path,
            'query' => $query,
            'headers' => $headers,
            'body' => '',
            'uploadedFiles' => [],
            'postFields' => [],
        ]);
    }

    /**
     * @param string[]          $headers  Response header lines.
     * @param ProcessingRequest $request  The request being answered.
     * @param integer           $httpCode Response status.
     * @return Response A response with an empty JSON object as body.
     */
    public static function response(array $headers, ProcessingRequest $request, int $httpCode = 200): Response
    {
        return new Response([
            'body' => '{}',
            'httpCode' => $httpCode,
            'headers' => $headers,
            'request' => $request,
        ]);
    }
}
