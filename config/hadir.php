<?php

return [
    'attendance' => [
        'qr_lifetime_minutes' => (int) env('HADIR_QR_LIFETIME_MINUTES', 10),
        'default_session_minutes' => (int) env('HADIR_SESSION_MINUTES', 90),
    ],
    'ai' => [
        'provider' => env('AI_DEFAULT_PROVIDER', env('HADIR_AI_PROVIDER', 'gemini')),
        'max_report_days' => (int) env('HADIR_AI_MAX_REPORT_DAYS', 92),
    ],
];
