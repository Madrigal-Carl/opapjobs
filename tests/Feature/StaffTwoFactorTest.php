<?php

use App\Models\User;
use Tests\Support\PublicCatalog;

beforeEach(fn () => config(['auth.require_staff_two_factor' => true]));

test('superadmins and agency admins set up two-factor sign-in before using the dashboard', function (string $role) {
    $user = User::factory()->{$role}()->forAgency(PublicCatalog::agency())->create();

    $this->actingAs($user)->get(route('dashboard.overview'))
        ->assertRedirect(route('security.edit'))
        ->assertInertiaFlash('toast.type', 'warning');
    $this->getJson(route('dashboard.applications'))->assertForbidden();
})->with(['superadmin', 'admin']);

test('staff with two-factor on, and plain agency staff, get in', function () {
    $agency = PublicCatalog::agency();

    $this->actingAs(User::factory()->admin()->forAgency($agency)->withTwoFactor()->create())->get(route('dashboard.overview'))->assertOk();
    $this->actingAs(User::factory()->agency()->forAgency($agency)->create())->get(route('dashboard.overview'))->assertOk();
});
