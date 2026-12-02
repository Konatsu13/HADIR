<?php

namespace App\Services\Hadir;

use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class WebPushNotificationService
{
    /**
     * Send a privacy-safe push notification to each active subscription for the user.
     *
     * @param  array{title: string, body: string, url: string}  $payload
     */
    public function sendToUser(User $user, array $payload): void
    {
        $publicKey = config('services.webpush.public_key');
        $privateKey = config('services.webpush.private_key');

        if (blank($publicKey) || blank($privateKey)) {
            return;
        }

        try {
            $webPush = new WebPush([
                'VAPID' => [
                    'subject' => config('services.webpush.subject'),
                    'publicKey' => $publicKey,
                    'privateKey' => $privateKey,
                ],
            ], ['TTL' => 300, 'urgency' => 'normal']);

            $body = json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            PushSubscription::query()
                ->where('user_id', $user->id)
                ->each(function (PushSubscription $subscription) use ($webPush, $body): void {
                    try {
                        $report = $webPush->sendOneNotification(Subscription::create([
                            'endpoint' => $subscription->endpoint,
                            'keys' => [
                                'p256dh' => $subscription->public_key,
                                'auth' => $subscription->auth_token,
                            ],
                            'contentEncoding' => $subscription->content_encoding,
                        ]), $body);

                        if ($report->isSubscriptionExpired()) {
                            $subscription->delete();
                        }
                    } catch (Throwable $exception) {
                        Log::warning('Web push delivery failed.', [
                            'subscription_id' => $subscription->id,
                            'exception' => $exception::class,
                        ]);
                    }
                });
        } catch (Throwable $exception) {
            Log::warning('Web push could not be prepared.', ['exception' => $exception::class]);
        }
    }
}
