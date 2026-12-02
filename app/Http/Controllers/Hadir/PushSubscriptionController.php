<?php

namespace App\Http\Controllers\Hadir;

use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Models\Team;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PushSubscriptionController extends Controller
{
    public function publicKey(): JsonResponse
    {
        $publicKey = config('services.webpush.public_key');

        abort_if(blank($publicKey), 503, 'Push notification belum dikonfigurasi.');

        return response()->json(['data' => ['public_key' => $publicKey]]);
    }

    public function store(Request $request, Team $currentTeam): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:2048'],
            'keys.p256dh' => ['required', 'string', 'max:255'],
            'keys.auth' => ['required', 'string', 'max:255'],
            'contentEncoding' => ['nullable', 'string', 'in:aes128gcm,aesgcm'],
        ]);

        $endpoint = $validated['endpoint'];
        $host = parse_url($endpoint, PHP_URL_HOST);
        $scheme = parse_url($endpoint, PHP_URL_SCHEME);
        $port = parse_url($endpoint, PHP_URL_PORT);
        $userInfo = parse_url($endpoint, PHP_URL_USER) !== null
            || parse_url($endpoint, PHP_URL_PASS) !== null;
        $allowedHosts = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];

        if ($scheme !== 'https' || $userInfo || ! in_array($host, $allowedHosts, true) || ($port !== null && $port !== 443)) {
            throw ValidationException::withMessages([
                'endpoint' => 'Alamat layanan push tidak didukung.',
            ]);
        }

        PushSubscription::query()->updateOrCreate(
            ['endpoint_hash' => hash('sha256', $endpoint)],
            [
                'user_id' => $request->user()->id,
                'endpoint' => $endpoint,
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
            ],
        );

        return response()->json(['message' => 'Notifikasi push diaktifkan pada perangkat ini.'], 201);
    }

    public function destroy(Request $request, Team $currentTeam): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url', 'max:2048'],
        ]);

        PushSubscription::query()
            ->where('user_id', $request->user()->id)
            ->where('endpoint_hash', hash('sha256', $validated['endpoint']))
            ->delete();

        return response()->json(['message' => 'Notifikasi push dinonaktifkan pada perangkat ini.']);
    }
}
