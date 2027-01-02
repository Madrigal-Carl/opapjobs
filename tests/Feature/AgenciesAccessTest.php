<?php

use App\Models\Agency;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests can visit the agencies directory', function () {
    $this->get(route('agencies.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('agencies/index'));
});

test('guests are redirected to login from an agency profile', function () {
    $this->get(route('agencies.show', 'some-slug'))
        ->assertRedirect(route('login'));
});

test('applicants can visit the agencies directory', function () {
    $this->actingAs(User::factory()->applicant()->create())
        ->get(route('agencies.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('agencies/index'));
});

test('applicants can visit an agency profile', function () {
    $agency = Agency::factory()->create(['agency_name' => 'Kalinaw Overseas Staffing']);

    $this->actingAs(User::factory()->applicant()->create())
        ->get(route('agencies.show', $agency->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('agencies/show')
            ->where('agency.slug', $agency->slug)
            ->where('agency.name', 'Kalinaw Overseas Staffing'));
});

test('applicants see the not found state for an unknown agency slug', function () {
    $this->actingAs(User::factory()->applicant()->create())
        ->get(route('agencies.show', 'some-slug'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('agencies/show')
            ->where('agency', null));
});

test('staff are redirected from the agencies directory to their own home', function (string $state, string $home) {
    $this->actingAs(User::factory()->{$state}()->create())
        ->get(route('agencies.index'))
        ->assertRedirect(route($home, absolute: false));
})->with([
    'agency' => ['agency', 'dashboard.overview'],
    'admin' => ['admin', 'dashboard.overview'],
    'superadmin' => ['superadmin', 'dashboard.overview'],
]);

test('staff are redirected from another agency\'s profile to their own home', function (string $state, string $home) {
    $this->actingAs(User::factory()->{$state}()->create())
        ->get(route('agencies.show', Agency::factory()->create()->slug))
        ->assertRedirect(route($home, absolute: false));
})->with([
    'agency' => ['agency', 'dashboard.overview'],
    'admin' => ['admin', 'dashboard.overview'],
]);

test('staff can open the public page of their own agency, and superadmins any of them', function (string $state) {
    $agency = Agency::factory()->create();
    $user = $state === 'superadmin'
        ? User::factory()->superadmin()->create()
        : User::factory()->{$state}()->forAgency($agency)->create();

    $this->actingAs($user)
        ->get(route('agencies.show', $agency->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('agencies/show')->where('agency.slug', $agency->slug));
})->with(['agency', 'admin', 'superadmin']);

test('authenticated users without a role can visit the agencies directory but not an agency profile', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get(route('agencies.index'))
        ->assertOk();

    $this->actingAs($user)
        ->get(route('agencies.show', 'some-slug'))
        ->assertForbidden();
});

test('a guest opening an agency profile returns to it after logging in as an applicant', function () {
    $url = route('agencies.show', 'some-slug');
    $applicant = User::factory()->applicant()->create();

    $this->get($url)->assertRedirect(route('login'));

    $this->post(route('login.store'), [
        'email' => $applicant->email,
        'password' => 'password',
    ])->assertRedirect($url);

    $this->get($url)->assertOk();
});

test('a guest opening an agency profile ends up on the dashboard after logging in as staff', function () {
    $url = route('agencies.show', 'some-slug');
    $agency = User::factory()->agency()->create();

    $this->get($url)->assertRedirect(route('login'));

    $this->post(route('login.store'), [
        'email' => $agency->email,
        'password' => 'password',
    ])->assertRedirect($url);

    $this->get($url)->assertRedirect(route('dashboard.overview', absolute: false));
});
