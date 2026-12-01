<?php

/**
 * PHPUnit bootstrap for proxy/extension tests.
 *
 * Loads the full Tent framework (all lib classes) via the main loader.php,
 * which in turn auto-loads extension/loader.php and registers all custom
 * handlers and middlewares defined under proxy/extension/.
 *
 * Also loads the shared test doubles under tests/support/.
 */

require_once '/var/www/html/loader.php';

require_once __DIR__ . '/support/JwtTestFactory.php';
require_once __DIR__ . '/support/RecordingLoggerInstance.php';
require_once __DIR__ . '/support/CacheFixtureBuilder.php';
require_once __DIR__ . '/support/RecordingCacheDirCleaner.php';
require_once __DIR__ . '/support/FakeHttpClient.php';
require_once __DIR__ . '/support/BackendRuleLoader.php';
