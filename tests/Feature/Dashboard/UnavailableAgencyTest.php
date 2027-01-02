<?php

use App\Enums\ApplicationStage;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->admin = User::factory()->admin()->forAgency(Agency::factory()->create())->create();
    $this->post = JobPost::factory()->forPoster($this->admin)->create();
});

test('staff of a suspended or archived agency can look but not change anything', function (string $column) {
    $application = Application::factory()->for($this->post)->pending()->create();
    $interview = ApplicationInterview::factory()->for(Application::factory()->for($this->post)->forInterview())->create();
    $staff = User::factory()->agency()->forAgency($this->admin->agency)->create();
    $this->admin->agency->forceFill([$column => now()])->save();
    $this->admin->refresh();

    $this->actingAs($this->admin)->get(route('dashboard.applications.show', $application))->assertOk();

    foreach ([
        ['PATCH', route('dashboard.applications.proceed', $application), []],
        ['PATCH', route('dashboard.applications.reject', $application), ['note' => 'No']],
        ['PATCH', route('dashboard.interviews.status', $interview), ['status' => 'attended']],
        ['POST', route('dashboard.accounts.store'), ['name' => 'New Staff', 'email' => 'new@example.test']],
        ['PATCH', route('dashboard.accounts.archive', $staff), []],
    ] as [$method, $url, $data]) {
        $this->from(route('dashboard.overview'))->call($method, $url, $data)
            ->assertRedirect(route('dashboard.overview'))->assertSessionHasErrors('error')
            ->assertInertiaFlash('toast', ['type' => 'error', 'message' => 'Your agency is unavailable. Contact your administrator.']);
    }

    expect($application->fresh()->stage)->toBe(ApplicationStage::Pending)
        ->and($interview->fresh()->status->value)->toBe('scheduled')
        ->and(User::where('email', 'new@example.test')->exists())->toBeFalse();
    $this->assertNotSoftDeleted($staff);
})->with(['suspended' => 'suspended_at', 'archived' => 'deleted_at']);

test('opening a pending application in a suspended agency leaves it pending without an error message', function () {
    $application = Application::factory()->for($this->post)->pending()->create();
    $this->admin->agency->forceFill(['suspended_at' => now()])->save();

    $this->actingAs($this->admin->refresh())->patch(route('dashboard.applications.review', $application))
        ->assertRedirect()->assertInertiaFlashMissing('toast');

    expect($application->fresh()->stage)->toBe(ApplicationStage::Pending);
});

test('a superadmin can still manage a suspended agency’s accounts', function () {
    $staff = User::factory()->agency()->forAgency($this->admin->agency)->create();
    $this->admin->agency->forceFill(['suspended_at' => now()])->save();

    $this->actingAs(User::factory()->superadmin()->create())->patch(route('dashboard.accounts.archive', $staff));

    $this->assertSoftDeleted($staff);
});

test('every page tells staff whether their agency is unavailable', function (?string $column, bool $unavailable) {
    if ($column !== null) {
        $this->admin->agency->forceFill([$column => now()])->save();
    }

    $this->actingAs($this->admin->fresh())->get(route('profile.edit'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('agencyUnavailable', $unavailable)->missing('auth.user.agency'));
})->with(['active' => [null, false], 'suspended' => ['suspended_at', true], 'archived' => ['deleted_at', true]]);

test('people without an agency never have an unavailable one', function (string $role) {
    $this->actingAs(User::factory()->{$role}()->create())->get(route('profile.edit'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('agencyUnavailable', false));
})->with(['superadmin', 'applicant']);

test('guests never have an unavailable agency', function () {
    $this->get(route('home'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('agencyUnavailable', false));
});
