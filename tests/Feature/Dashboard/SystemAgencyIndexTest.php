<?php

use App\Enums\Pathway;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\AuditLog;
use App\Models\JobPost;
use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function consoleSuperadmin(): User
{
    return User::factory()->superadmin()->create();
}

function agencyWithPosts(int $posts, array $attributes = []): Agency
{
    $agency = Agency::factory()->create($attributes);
    $poster = User::factory()->admin()->forAgency($agency)->create();
    JobPost::factory()->count($posts)->forPoster($poster)->create();

    return $agency;
}

test('lists every agency, archived included, by default', function () {
    Agency::factory()->create(['agency_name' => 'Alpha']);
    Agency::factory()->create(['agency_name' => 'Bravo', 'suspended_at' => now()]);
    Agency::factory()->create(['agency_name' => 'Charlie'])->delete();

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies'))
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/agencies/index')
            ->where('agencies.meta.total', 3)
            ->where('agencies.data.0.status', 'active')
            ->where('agencies.data.1.status', 'suspended')
            ->where('agencies.data.2.status', 'archived')
            ->where('filters.status', 'all'));
});

test('filters by status archived', function () {
    Agency::factory()->create(['agency_name' => 'Alpha']);
    Agency::factory()->create(['agency_name' => 'Charlie'])->delete();

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['status' => 'archived']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.meta.total', 1)
            ->where('agencies.data.0.name', 'Charlie')
            ->where('agencies.data.0.status', 'archived'));
});

test('searches name, slug, licence and city', function (string $term) {
    Agency::factory()->create([
        'agency_name' => 'Kalinaw Staffing', 'slug' => 'kalinaw-staffing',
        'dmw_license_number' => 'DMW-123-LB', 'headquarters_city' => 'Makati',
    ]);
    Agency::factory()->create(['agency_name' => 'Other', 'headquarters_city' => 'Cebu']);

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['q' => $term]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.meta.total', 1)
            ->where('agencies.data.0.name', 'Kalinaw Staffing'));
})->with(['kalinaw', 'kalinaw-staff', 'dmw-123', 'makati']);

test('a percent sign in the search is matched literally', function () {
    Agency::factory()->count(2)->create();

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['q' => '%']))
        ->assertInertia(fn (Assert $page) => $page->where('agencies.meta.total', 0));
});

test('filters by pathway', function () {
    Agency::factory()->create(['agency_name' => 'Land', 'pathway' => Pathway::Landbased]);
    Agency::factory()->create(['agency_name' => 'Sea', 'pathway' => Pathway::Seabased]);

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['pathway' => 'seabased']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.meta.total', 1)
            ->where('agencies.data.0.name', 'Sea'));
});

test('sorts by most job posts', function () {
    agencyWithPosts(1, ['agency_name' => 'Alpha']);
    agencyWithPosts(3, ['agency_name' => 'Zulu']);

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['sort' => 'posts']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.data.0.name', 'Zulu')
            ->where('agencies.data.0.posts', 3));
});

test('a row reports seats used, the seat limit and non-archived posts', function () {
    $agency = agencyWithPosts(2, ['agency_user_limit' => 5, 'verified_at' => now()]);
    $poster = $agency->staffUsers()->sole();
    JobPost::factory()->archived()->forPoster($poster)->create();
    User::factory()->count(2)->agency()->forAgency($agency)->create();

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.data.0.id', $agency->id)
            ->where('agencies.data.0.staff', 3)
            ->where('agencies.data.0.seats', 5)
            ->where('agencies.data.0.posts', 2)
            ->where('agencies.data.0.verified', true)
            ->where('agencies.data.0.logoUrl', null));
});

test('kpis count non-archived agencies', function () {
    $verified = Agency::factory()->create(['verified_at' => now(), 'agency_user_limit' => 4]);
    Agency::factory()->create(['suspended_at' => now(), 'agency_user_limit' => 6]);
    Agency::factory()->create(['agency_user_limit' => 50])->delete();
    User::factory()->agency()->forAgency($verified)->create();
    User::factory()->admin()->forAgency($verified)->create();

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload->where('kpis', [
                'total' => 2, 'verified' => 1, 'suspended' => 1, 'seatsUsed' => 2, 'seatsLimit' => 10,
            ])));
});

test('admins and agency staff cannot open the list', function (string $role) {
    $user = User::factory()->{$role}()->forAgency(Agency::factory()->create())->create();

    $this->actingAs($user)->get(route('dashboard.system.agencies'))->assertForbidden();
})->with(['admin', 'agency']);

test('suspend, reactivate, archive and restore change the agency and write an audit row', function () {
    $superadmin = consoleSuperadmin();
    $agency = Agency::factory()->create();
    $this->actingAs($superadmin);

    $this->post(route('dashboard.system.agencies.suspend', $agency))->assertRedirect();
    expect($agency->fresh()->suspended_at)->not->toBeNull();

    $this->post(route('dashboard.system.agencies.reactivate', $agency))->assertRedirect();
    expect($agency->fresh()->suspended_at)->toBeNull();

    $this->post(route('dashboard.system.agencies.archive', $agency))->assertRedirect();
    expect(Agency::withTrashed()->find($agency->id)->trashed())->toBeTrue();

    $this->post(route('dashboard.system.agencies.restore', $agency))->assertRedirect();
    expect($agency->fresh()->trashed())->toBeFalse();

    expect(AuditLog::query()->where('subject_type', Agency::class)->where('subject_id', $agency->id)
        ->where('actor_user_id', $superadmin->id)->orderBy('id')->pluck('action')->all())
        ->toBe(['agency.suspended', 'agency.reactivated', 'agency.archived', 'agency.restored']);
});

test('repeating a status change does nothing and writes no audit row', function () {
    $agency = Agency::factory()->create(['suspended_at' => now()]);

    $this->actingAs(consoleSuperadmin())->post(route('dashboard.system.agencies.suspend', $agency))->assertRedirect();

    expect(AuditLog::query()->where('subject_type', Agency::class)->count())->toBe(0);
});

test('bulk archive archives only the given non-archived agencies', function () {
    [$first, $second, $kept] = Agency::factory()->count(3)->create()->all();

    $this->actingAs(consoleSuperadmin())
        ->post(route('dashboard.system.agencies.bulk-archive'), ['ids' => [$first->id, $second->id]])
        ->assertRedirect();

    expect(Agency::onlyTrashed()->pluck('id')->sort()->values()->all())->toBe([$first->id, $second->id])
        ->and($kept->fresh()->trashed())->toBeFalse()
        ->and(AuditLog::query()->where('action', 'agency.archived')->count())->toBe(2);
});

test('bulk archive rejects more than 100 ids', function () {
    $this->actingAs(consoleSuperadmin())
        ->post(route('dashboard.system.agencies.bulk-archive'), ['ids' => range(1, 101)])
        ->assertSessionHasErrors('ids');
});

test('agency staff cannot change an agency status', function () {
    $agency = Agency::factory()->create();
    $admin = User::factory()->admin()->forAgency($agency)->create();

    $this->actingAs($admin)->post(route('dashboard.system.agencies.suspend', $agency))->assertForbidden();
    expect($agency->fresh()->suspended_at)->toBeNull();
});

test('the logo link streams an uploaded logo to anyone and 404s without one', function () {
    Storage::fake('local');
    Storage::disk('local')->put('agencies/1/logo/mark.png', 'png-bytes');
    $withLogo = Agency::factory()->create(['logo_path' => 'agencies/1/logo/mark.png']);
    $withoutLogo = Agency::factory()->create();

    expect($withLogo->logoUrl())->toContain('/agency-logos/'.$withLogo->id.'?v=');
    $this->get(route('agencies.logo', $withLogo))->assertOk()->assertHeader('Cache-Control', 'max-age=86400, public');
    $this->get(route('agencies.logo', $withoutLogo))->assertNotFound();
});

test('each row carries its average rating and review count', function () {
    $rated = Agency::factory()->create(['agency_name' => 'Alpha']);
    Agency::factory()->create(['agency_name' => 'Bravo']);
    foreach ([5, 4, 4] as $stars) {
        AgencyReview::query()->create([
            'agency_id' => $rated->id, 'applicant_user_id' => User::factory()->applicant()->create()->id,
            'rating' => $stars, 'review_text' => 'Helpful.',
        ]);
    }

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.data.0.rating', 4.3)
            ->where('agencies.data.0.reviewCount', 3)
            ->where('agencies.data.1.rating', null)
            ->where('agencies.data.1.reviewCount', 0));
});

test('sorts by highest rating, unrated agencies last', function () {
    $low = Agency::factory()->create(['agency_name' => 'Alpha']);
    Agency::factory()->create(['agency_name' => 'Bravo']);
    $high = Agency::factory()->create(['agency_name' => 'Charlie']);
    foreach ([[$low, 2], [$high, 5]] as [$agency, $stars]) {
        AgencyReview::query()->create([
            'agency_id' => $agency->id, 'applicant_user_id' => User::factory()->applicant()->create()->id,
            'rating' => $stars, 'review_text' => 'Fine.',
        ]);
    }

    $this->actingAs(consoleSuperadmin())->get(route('dashboard.system.agencies', ['sort' => 'rating']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.data.0.name', 'Charlie')
            ->where('agencies.data.1.name', 'Alpha')
            ->where('agencies.data.2.name', 'Bravo'));
});
