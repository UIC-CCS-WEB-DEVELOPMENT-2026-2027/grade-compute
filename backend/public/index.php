<?php

use App\Http\Middleware\LimitRequestSize;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// A request that is too large is refused before Laravel reads it: reading it can
// already take more memory than there is.
if (LimitRequestSize::tooLarge($_SERVER['CONTENT_LENGTH'] ?? 0, (string) file_get_contents('php://input'))) {
    http_response_code(413);
    header('Content-Type: application/json');
    exit(json_encode(['message' => LimitRequestSize::MESSAGE]));
}

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
