<?php

use App\Enums\Role;
use App\Events\StaffAccountCreated;
use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Storage;

/** @return array<string, mixed> */
function newAgencyPayload(array $overrides = []): array
{
    return array_merge([
        'agency_name' => 'Kalinaw Staffing', 'slug' => 'kalinaw-staffing', 'pathway' => 'landbased',
        'dmw_license_number' => 'DMW-001-LB', 'headquarters_city' => 'Makati', 'year_established' => 2009,
        'agency_size' => '50-100 staff', 'public_email' => 'hello@kalinaw.test', 'public_phone' => '+63 917 000 0000',
        'public_address' => '1 Ayala Ave', 'website_url' => 'https://kalinaw.test', 'facebook_url' => null,
        'instagram_url' => null, 'x_url' => null, 'about' => 'We place skilled workers.',
        'agency_user_limit' => 8, 'admin_name' => 'Rosa Reyes', 'admin_email' => 'rosa@kalinaw.test',
        'licence_verified' => false, 'active_on_create' => true,
    ], $overrides);
}

beforeEach(function () {
    Storage::fake('local');
    Event::fake([StaffAccountCreated::class]);
    $this->superadmin = User::factory()->superadmin()->create();
});

test('creates the agency and its admin', function () {
    $response = $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload());

    $agency = Agency::query()->where('slug', 'kalinaw-staffing')->firstOrFail();
    $admin = User::query()->where('email', 'rosa@kalinaw.test')->firstOrFail();

    $response->assertRedirect(route('dashboard.system.agencies.show', $agency->id));
    expect($agency->created_by_user_id)->toBe($this->superadmin->id)
        ->and($agency->admin_user_id)->toBe($admin->id)
        ->and($agency->agency_user_limit)->toBe(8)
        ->and($agency->year_established)->toBe(2009)
        ->and($agency->verified_at)->toBeNull()
        ->and($agency->suspended_at)->toBeNull()
        ->and($admin->hasRole(Role::Admin->value))->toBeTrue()
        ->and($admin->agency_id)->toBe($agency->id)
        ->and($admin->email_verified_at)->not->toBeNull()
        ->and($admin->created_by_user_id)->toBe($this->superadmin->id)
        ->and(AuditLog::query()->where('action', 'agency.created')->where('subject_id', $agency->id)->exists())->toBeTrue();
    Event::assertDispatched(StaffAccountCreated::class, fn (StaffAccountCreated $event): bool => $event->user->is($admin));
});

test('stores the logo', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload([
        'logo' => UploadedFile::fake()->image('logo.png', 200, 200),
    ]));

    $agency = Agency::query()->where('slug', 'kalinaw-staffing')->firstOrFail();

    expect($agency->logo_path)->toStartWith("agencies/{$agency->id}/logo/");
    Storage::disk('local')->assertExists($agency->logo_path);
});

test('licence verified and inactive on create set verified_at and suspended_at', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload([
        'licence_verified' => true, 'active_on_create' => false,
    ]));

    $agency = Agency::query()->where('slug', 'kalinaw-staffing')->firstOrFail();

    expect($agency->verified_at)->not->toBeNull()->and($agency->suspended_at)->not->toBeNull();
});

test('rejects a slug, licence or admin email already used by an archived record', function () {
    Agency::factory()->create(['slug' => 'kalinaw-staffing', 'dmw_license_number' => 'DMW-001-LB'])->delete();
    User::factory()->create(['email' => 'rosa@kalinaw.test'])->delete();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload())
        ->assertSessionHasErrors(['slug', 'dmw_license_number', 'admin_email']);

    expect(Agency::withTrashed()->count())->toBe(1);
});

test('rejects a non-image logo', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload([
        'logo' => UploadedFile::fake()->create('logo.pdf', 10, 'application/pdf'),
    ]))->assertSessionHasErrors('logo');

    expect(Agency::query()->count())->toBe(0);
});

test('requires the identity fields and an admin', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), [])
        ->assertSessionHasErrors(['agency_name', 'slug', 'pathway', 'dmw_license_number', 'headquarters_city', 'agency_user_limit', 'admin_name', 'admin_email']);
});

test('agency admins cannot create agencies', function () {
    $admin = User::factory()->admin()->forAgency(Agency::factory()->create())->create();

    $this->actingAs($admin)->post(route('dashboard.system.agencies.store'), newAgencyPayload())->assertForbidden();
});

test('rejects a slug the public agency page cannot serve', function (string $slug) {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.agencies.store'), newAgencyPayload(['slug' => $slug]))
        ->assertSessionHasErrors('slug');

    expect(Agency::query()->count())->toBe(0);
})->with(['uppercase' => 'Kalinaw-Staffing', 'underscore' => 'kalinaw_staffing', 'edge hyphen' => '-kalinaw', 'double hyphen' => 'kalinaw--staffing']);
