<?php

use App\Enums\Pathway;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

test('a hidden review is left off the public agency page and its rating', function () {
    $agency = PublicCatalog::agency(Pathway::Landbased);
    PublicCatalog::reviews($agency, [5, 1]);
    AgencyReview::query()->where('agency_id', $agency->id)->where('rating', 1)->update(['hidden_at' => now(), 'hidden_reason' => 'Mentions a staff member.']);

    $this->actingAs(User::factory()->applicant()->create())->get(route('agencies.show', $agency->slug))
        ->assertInertia(fn (Assert $page) => $page
            ->where('ratingSummary.total', 1)
            ->where('ratingSummary.average', fn ($average) => (float) $average === 5.0)
            ->where('reviews.total', 1));
});

test('the superadmin agencies list ignores hidden reviews in the rating', function () {
    $agency = PublicCatalog::agency(Pathway::Landbased);
    PublicCatalog::reviews($agency, [5, 1]);
    AgencyReview::query()->where('agency_id', $agency->id)->where('rating', 1)->update(['hidden_at' => now()]);

    $this->actingAs(User::factory()->superadmin()->create())->get(route('dashboard.system.agencies'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('agencies.data.0.rating', 5)
            ->where('agencies.data.0.reviewCount', 1));
});

test('an archived review does not block a new live one from the same applicant', function () {
    $agency = Agency::factory()->create();
    $applicant = User::factory()->applicant()->create();
    AgencyReview::query()->create(['agency_id' => $agency->id, 'applicant_user_id' => $applicant->id, 'rating' => 2])->delete();

    AgencyReview::query()->create(['agency_id' => $agency->id, 'applicant_user_id' => $applicant->id, 'rating' => 5]);

    expect(AgencyReview::query()->withTrashed()->where('agency_id', $agency->id)->count())->toBe(2);
});
