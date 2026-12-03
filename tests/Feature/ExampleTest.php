<?php

use Inertia\Testing\AssertableInertia as Assert;

test('the public portal renders the HADIR Inertia page', function () {
    $response = $this->get(route('home'));

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('hadir/demo')
            ->where('auth.user', null)
        );

    $this->get('/hadir')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('hadir/demo')
            ->where('auth.user', null)
        );

    $this->get(route('login'))
        ->assertOk();
});
