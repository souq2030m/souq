<?php

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    // Vite admin SPA (local). Override via CORS_ALLOWED_ORIGINS comma-list in .env.
    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', env('CORS_ALLOWED_ORIGINS', 'http://localhost:3000'))
    ))),

    'allowed_origins_patterns' => [
        '#^https://([a-z0-9-]+\.)?souq-point\.com$#',
        '#^https://([a-z0-9-]+\.)?mieraf-ksa\.com$#',
        '#^https://(www\.)?giftshop-sa\.com$#',
    ],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,

];
