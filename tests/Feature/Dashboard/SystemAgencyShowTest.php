<?php

use App\Enums\Role;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

/** @return array{0: Agency, 1: User} */
function agencyWithAdmin(array $attributes = []): array
{
    $agency = Agency::factory()->create($attributes);
    $admin = User::factory()->admin()->forAgency($agency)->create(['name' => 'Rosa Reyes']);
    $agency->update(['admin_user_id' => $admin->id]);

    return [$agency->fresh(), $admin];
}

/** @return array<string, mixed> */
function agencyEditPayload(Agency $agency, array $overrides = []): array
{
    return array_merge([
        'agency_name' => $agency->agency_name, 'slug' => $agency->slug, 'pathway' => $agency->pathway->value,
        'dmw_license_number' => $agency->dmw_license_number, 'headquarters_city' => $agency->headquarters_city,
        'agency_user_limit' => $agency->agency_user_limit,
    ], $overrides);
}

beforeEach(function () {
    Storage::fake('local');
    $this->superadmin = User::factory()->superadmin()->create();
});

test('shows the agency with its admin, staff, posts, reviews and activity', function () {
    [$agency, $admin] = agencyWithAdmin(['agency_name' => 'Kalinaw Staffing', 'agency_user_limit' => 5]);
    User::factory()->count(2)->agency()->forAgency($agency)->create();
    $post = JobPost::factory()->forPoster($admin)->create(['job_title' => 'Welder']);
    JobPost::factory()->archived()->forPoster($admin)->create();
    Application::factory()->count(3)->create(['job_post_id' => $post->id]);
    AgencyReview::query()->create(['agency_id' => $agency->id, 'applicant_user_id' => User::factory()->applicant()->create()->id, 'rating' => 4, 'review_text' => 'Helpful.']);
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.suspend', $agency->id));

    $this->get(route('dashboard.system.agencies.show', $agency->id))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/agencies/show')
            ->where('agency.id', $agency->id)
            ->where('agency.agencyName', 'Kalinaw Staffing')
            ->where('agency.agencyUserLimit', 5)
            ->where('agency.logoUrl', null)
            ->where('admin.name', 'Rosa Reyes')
            ->has('staff', 2)
            ->where('seatsUsed', 3)
            ->has('posts', 1)
            ->where('posts.0.jobTitle', 'Welder')
            ->where('posts.0.status', 'active')
            ->where('applicationCount', 3)
            ->where('rating', 4)
            ->has('reviews', 1)
            ->where('reviews.0.reviewText', 'Helpful.')
            ->where('activity.0.subjectType', 'agency')
            ->where('activity.0.text', "{$this->superadmin->name} suspended Kalinaw Staffing"));
});

test('opens an archived agency and 404s for an unknown one', function () {
    $agency = Agency::factory()->create();
    $agency->delete();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.agencies.show', $agency->id))
        ->assertInertia(fn (Assert $page) => $page->whereNot('agency.deletedAt', null));
    $this->get(route('dashboard.system.agencies.show', 999999))->assertNotFound();
});

test('updates the fields and writes an audit row listing the changed fields', function () {
    [$agency] = agencyWithAdmin();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency, [
        'agency_name' => 'Renamed Agency', 'about' => 'New about text.',
    ]))->assertRedirect(route('dashboard.system.agencies.show', $agency->id));

    expect($agency->fresh()->agency_name)->toBe('Renamed Agency')
        ->and($agency->fresh()->about)->toBe('New about text.')
        ->and(AuditLog::query()->where('action', 'agency.updated')->value('changes'))
        ->toBe(['changed' => ['agency_name', 'about']]);
});

test('rejects a seat limit below the seats in use', function () {
    [$agency] = agencyWithAdmin(['agency_user_limit' => 5]);
    User::factory()->count(3)->agency()->forAgency($agency)->create();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency, [
        'agency_user_limit' => 3,
    ]))->assertSessionHasErrors(['agency_user_limit' => '4 seats are already in use, including the admin.']);
});

test('the pathway can change only while the agency has no job posts', function (?string $postStatus) {
    [$agency] = agencyWithAdmin(['pathway' => 'landbased']);
    if ($postStatus !== null) {
        JobPost::factory()->forPoster(User::factory()->agency()->forAgency($agency)->create())->create(['status' => $postStatus]);
    }

    $this->actingAs($this->superadmin)->get(route('dashboard.system.agencies.edit', $agency->id))
        ->assertInertia(fn (Assert $page) => $page->where('pathwayLocked', $postStatus !== null));
    $response = $this->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency, ['pathway' => 'seabased']));

    $postStatus === null ? $response->assertSessionHasNoErrors() : $response->assertSessionHasErrors('pathway');
    expect($agency->fresh()->pathway->value)->toBe($postStatus === null ? 'seabased' : 'landbased');
})->with(['no posts' => null, 'an open post' => 'pending', 'only an archived post' => 'archived']);

test('keeps its own slug and licence without a uniqueness error', function () {
    [$agency] = agencyWithAdmin();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency))
        ->assertSessionHasNoErrors();
});

test('replacing the logo deletes the old file', function () {
    Storage::disk('local')->put('agencies/old/logo.png', 'old');
    [$agency] = agencyWithAdmin(['logo_path' => 'agencies/old/logo.png']);

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency, [
        'logo' => UploadedFile::fake()->image('new.png'),
    ]))->assertSessionHasNoErrors();

    $path = $agency->fresh()->logo_path;
    expect($path)->toStartWith("agencies/{$agency->id}/logo/");
    Storage::disk('local')->assertExists($path);
    Storage::disk('local')->assertMissing('agencies/old/logo.png');
});

test('mark verified sets verified_at once', function () {
    $agency = Agency::factory()->create();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.verify', $agency->id))->assertRedirect();
    $first = $agency->fresh()->verified_at;
    $this->post(route('dashboard.system.agencies.verify', $agency->id));

    expect($first)->not->toBeNull()
        ->and($agency->fresh()->verified_at->equalTo($first))->toBeTrue()
        ->and(AuditLog::query()->where('action', 'agency.verified')->count())->toBe(1);
});

test('change admin swaps roles and the agency admin', function () {
    [$agency, $oldAdmin] = agencyWithAdmin();
    $staff = User::factory()->agency()->forAgency($agency)->create();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.admin', $agency->id), ['user_id' => $staff->id])
        ->assertSessionHasNoErrors();

    expect($agency->fresh()->admin_user_id)->toBe($staff->id)
        ->and($staff->fresh()->hasRole(Role::Admin->value))->toBeTrue()
        ->and($staff->fresh()->hasRole(Role::Agency->value))->toBeFalse()
        ->and($oldAdmin->fresh()->hasRole(Role::Agency->value))->toBeTrue()
        ->and(AuditLog::query()->where('action', 'agency.admin_changed')->exists())->toBeTrue();
});

test('change admin rejects someone who cannot take over', function (string $case) {
    [$agency, $admin] = agencyWithAdmin();
    $target = match ($case) {
        'other agency' => User::factory()->agency()->forAgency(Agency::factory()->create())->create(),
        'suspended' => User::factory()->agency()->suspended()->forAgency($agency)->create(),
        'current admin' => $admin,
    };

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.admin', $agency->id), ['user_id' => $target->id])
        ->assertSessionHasErrors('user_id');

    expect($agency->fresh()->admin_user_id)->toBe($admin->id);
})->with(['other agency', 'suspended', 'current admin']);

test('agency admins cannot edit an agency', function () {
    [$agency, $admin] = agencyWithAdmin();

    $this->actingAs($admin)->post(route('dashboard.system.agencies.update', $agency->id), agencyEditPayload($agency, ['agency_name' => 'Hijacked']))
        ->assertForbidden();
    expect($agency->fresh()->agency_name)->not->toBe('Hijacked');
});

test('the edit page opens the add agency form filled in', function () {
    [$agency] = agencyWithAdmin(['agency_user_limit' => 6]);
    User::factory()->count(2)->agency()->forAgency($agency)->create();
    JobPost::factory()->forPoster(User::factory()->agency()->forAgency($agency)->create())->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.agencies.edit', $agency->id))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/agencies/create')
            ->where('agency.id', $agency->id)
            ->where('agency.agencyName', $agency->agency_name)
            ->where('seatsUsed', 4)
            ->where('pathwayLocked', true));
});

test('agency admins cannot open the edit page', function () {
    [$agency, $admin] = agencyWithAdmin();

    $this->actingAs($admin)->get(route('dashboard.system.agencies.edit', $agency->id))->assertForbidden();
});
