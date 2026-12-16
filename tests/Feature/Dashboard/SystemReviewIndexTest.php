<?php

use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
});

/** @param array<string, mixed> $attributes */
function consoleReview(Agency $agency, array $attributes = []): AgencyReview
{
    return AgencyReview::query()->create([
        'agency_id' => $agency->id, 'applicant_user_id' => User::factory()->applicant()->create()->id,
        'rating' => 4, 'review_text' => 'Helpful coordinators.', ...$attributes,
    ]);
}

test('lists reviews newest first, hidden ones included, with the row fields', function () {
    $agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing', 'headquarters_city' => 'Makati City']);
    $older = consoleReview($agency, ['rating' => 5]);
    $older->forceFill(['created_at' => now()->subDay()])->save();
    $newer = consoleReview($agency, ['rating' => 3]);
    consoleReview($agency, ['rating' => 1, 'hidden_at' => now()])->forceFill(['created_at' => now()->subDays(2)])->save();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/reviews')
            ->where('reviews.meta.total', 3)
            ->where('filters.status', 'all')
            ->where('filters.sort', 'newest')
            ->where('reviews.data.0.id', $newer->id)
            ->where('reviews.data.0.status', 'live')
            ->where('reviews.data.0.agency.name', 'Kalinaw Staffing')
            ->where('reviews.data.0.agency.city', 'Makati City')
            ->where('reviews.data.0.agency_live', ['count' => 2, 'rating_sum' => 8])
            ->has('reviews.data.0', fn (Assert $row) => $row->hasAll(['id', 'rating', 'review_text', 'created_at', 'status',
                'edited_at', 'edited_by', 'hidden_at', 'hidden_by', 'hidden_reason', 'reviewer', 'agency', 'agency_live']))
            ->where('reviews.data.1.id', $older->id)
            ->where('reviews.data.2.status', 'hidden')
            ->missing('agencies')
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('kpis', ['average' => 4, 'live' => 2, 'five_star_share' => 50, 'hidden' => 1])));
});

test('search matches the reviewer name and email and the agency, not the review text', function (string $term, int $expected) {
    $agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing']);
    $reviewer = User::factory()->applicant()->create(['name' => 'Jomar Padilla', 'email' => 'jp@example.test']);
    consoleReview($agency, ['applicant_user_id' => $reviewer->id, 'review_text' => 'Quick medical scheduling.']);
    consoleReview(Agency::factory()->create(['agency_name' => 'Other Agency']), ['review_text' => 'Fine.']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['q' => $term]))
        ->assertInertia(fn (Assert $page) => $page->where('reviews.meta.total', $expected));
})->with([['jomar', 1], ['jp@example', 1], ['kalinaw', 1], ['medical', 0]]);

test('an underscore in the search is matched literally', function () {
    consoleReview(Agency::factory()->create(), ['review_text' => 'Fine.']);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['q' => '_']))
        ->assertInertia(fn (Assert $page) => $page->where('reviews.meta.total', 0));
});

test('the status filter returns only reviews in that state', function (string $status, string $expected) {
    $agency = Agency::factory()->create();
    consoleReview($agency, ['review_text' => 'live']);
    consoleReview($agency, ['review_text' => 'hidden', 'hidden_at' => now()]);
    consoleReview($agency, ['review_text' => 'edited', 'edited_at' => now()]);
    consoleReview($agency, ['review_text' => 'archived'])->delete();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['status' => $status]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('reviews.data', fn ($rows) => collect($rows)->pluck('review_text')->sort()->values()->all() === explode(',', $expected)));
})->with([
    'live' => ['live', 'edited,live'],
    'hidden' => ['hidden', 'hidden'],
    'edited' => ['edited', 'edited'],
    'archived' => ['archived', 'archived'],
    'all' => ['all', 'edited,hidden,live'],
]);

test('filters by rating and sorts lowest first', function () {
    $agency = Agency::factory()->create();
    consoleReview($agency, ['rating' => 5]);
    consoleReview($agency, ['rating' => 2]);
    consoleReview(Agency::factory()->create(), ['rating' => 3]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['rating' => 2]))
        ->assertInertia(fn (Assert $page) => $page->where('reviews.meta.total', 1)->where('filters.rating', 2)->missing('filters.agency'));

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['sort' => 'lowest']))
        ->assertInertia(fn (Assert $page) => $page->where('reviews.data.0.rating', 2)->where('reviews.data.2.rating', 5));
});

test('shows ten reviews per page', function () {
    $agency = Agency::factory()->create();
    foreach (range(1, 11) as $ignored) {
        consoleReview($agency);
    }

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews', ['page' => 2]))
        ->assertInertia(fn (Assert $page) => $page->has('reviews.data', 1)->where('reviews.meta.per_page', 10));
});

test('agency staff cannot open the reviews console', function () {
    $this->actingAs(User::factory()->admin()->create())->get(route('dashboard.system.reviews'))->assertForbidden();
});

test('a reviewer links to their profile only when staff can open it', function (array $user, bool $visible, bool $linked) {
    $applicant = User::factory()->applicant()->create($user);
    $applicant->applicantProfile()->create(['is_visible_to_agencies' => $visible]);
    consoleReview(Agency::factory()->create(), ['applicant_user_id' => $applicant->id]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.reviews'))
        ->assertInertia(fn (Assert $page) => $page->where('reviews.data.0.reviewer.has_profile', $linked));
    $this->get(route('dashboard.applicants.show', $applicant))->assertStatus($linked ? 200 : 404);
})->with([
    'visible' => [[], true, true],
    'hidden' => [[], false, false],
    'suspended' => [['suspended_at' => '2026-01-01'], true, false],
]);
