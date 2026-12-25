<?php

// Which other sites a browser lets read the API's answers: none (spec/api.md §1).
// The app and the API share one address (Vercel's rewrite, Vite's proxy), so it
// needs no permission. Laravel's own default allows every site.
return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => [],

    'allowed_origins' => [],

    'allowed_origins_patterns' => [],

    'allowed_headers' => [],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
