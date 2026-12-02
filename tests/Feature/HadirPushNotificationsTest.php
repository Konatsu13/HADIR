<?php

use App\Enums\SchoolRole;
use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\DB;

function createHadirPushAdmin(): array
{
    $user = User::factory()->create();
    $team = $user->currentTeam;
    $team->memberships()->where('user_id', $user->id)->update([
        'school_role' => SchoolRole::Admin->value,
    ]);

    return [$team, $user];
}

test('authenticated team members can register and remove an encrypted push subscription', function () {
    [$team, $user] = createHadirPushAdmin();
    $endpoint = 'https://fcm.googleapis.com/fcm/send/test-subscription';
    $url = '/'.$team->slug.'/hadir/api/push/subscriptions';

    $this->actingAs($user)->postJson($url, [
        'endpoint' => $endpoint,
        'keys' => ['p256dh' => 'public-browser-key', 'auth' => 'browser-auth-token'],
    ])->assertCreated()
        ->assertJsonPath('message', 'Notifikasi push diaktifkan pada perangkat ini.');

    $subscription = PushSubscription::query()->firstOrFail();
    expect($subscription->endpoint)->toBe($endpoint)
        ->and($subscription->public_key)->toBe('public-browser-key')
        ->and($subscription->auth_token)->toBe('browser-auth-token')
        ->and(DB::table('push_subscriptions')->value('endpoint'))->not->toBe($endpoint);

    $this->deleteJson($url, ['endpoint' => $endpoint])
        ->assertOk()
        ->assertJsonPath('message', 'Notifikasi push dinonaktifkan pada perangkat ini.');

    expect(PushSubscription::query()->count())->toBe(0);
});

test('push subscription endpoint only accepts known secure push services', function () {
    [$team, $user] = createHadirPushAdmin();

    $this->actingAs($user)->postJson('/'.$team->slug.'/hadir/api/push/subscriptions', [
        'endpoint' => 'https://attacker.example/push',
        'keys' => ['p256dh' => 'public-browser-key', 'auth' => 'browser-auth-token'],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors('endpoint');

    expect(PushSubscription::query()->count())->toBe(0);
});

test('push public key endpoint reports missing server configuration', function () {
    [$team, $user] = createHadirPushAdmin();
    config(['services.webpush.public_key' => null]);

    $this->actingAs($user)->getJson('/'.$team->slug.'/hadir/api/push/public-key')
        ->assertServiceUnavailable()
        ->assertJsonPath('message', 'Push notification belum dikonfigurasi.');
});

test('push public key endpoint only returns the configured public key', function () {
    [$team, $user] = createHadirPushAdmin();
    config(['services.webpush.public_key' => 'public-vapid-key']);

    $this->actingAs($user)->getJson('/'.$team->slug.'/hadir/api/push/public-key')
        ->assertOk()
        ->assertExactJson(['data' => ['public_key' => 'public-vapid-key']]);
});
