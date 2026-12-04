<?php

namespace Tent\Tests\Support;

/**
 * Data providers of the PrivateCacheGcMiddleware tests.
 */
class GcMiddlewareCases
{
    public static function drawProvider(): array
    {
        return [
            'below the probability' => [0.5, 0.49, 1],
            'equal to the probability' => [0.5, 0.5, 0],
            'above the probability' => [0.01, 0.99, 0],
            'always' => [1.0, 0.999999, 1],
            'disabled' => [0.0, 0.0, 0],
        ];
    }

    public static function startingFolderProvider(): array
    {
        return [
            'first' => [0.0, 'a.json'],
            'second' => [0.34, 'b.json'],
            'last' => [0.99, 'c.json'],
        ];
    }

    public static function invalidConfigurationProvider(): array
    {
        $cases = [
            'missing location' => [[]],
            'empty location' => [['location' => '']],
            'blank location' => [['location' => ' ']],
            'null location' => [['location' => null]],
        ];
        $invalid = [
            'probability' => [-0.01, 1.01, NAN, '0.5', null],
            'maxAgeSeconds' => [0, -1, 1.5, '1200', null],
            'maxFiles' => [0, -1, 1.5, '5000', null],
            'maxMilliseconds' => [0, -1, 1.5, '200', null],
        ];

        foreach ($invalid as $option => $values) {
            foreach ($values as $value) {
                $label = $option . ' ' . var_export($value, true);
                $cases[$label] = [['location' => './cache', $option => $value]];
            }
        }

        return $cases;
    }
}
