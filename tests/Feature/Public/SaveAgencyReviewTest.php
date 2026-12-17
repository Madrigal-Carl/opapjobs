<?php

use App\Enums\Pathway;
use App\Models\AgencyReview;
use App\Models\Application;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\PublicCatalog;

beforeEach(function () {
    $this->agency = PublicCatalog::agency(Pathway::Landbased);
    $this->applicant = User::factory()->applicant()->create(['name' => 'Mariel Santos']);
    $this->url = route('agencies.review', $this->agency->slug);
    $this->page = route('agencies.show', [$this->agency->slug, 'tab' => 'reviews']);
});

function applyTo(User $applicant, mixed $agency, string $status = 'pending'): void
{
    Application::factory()->for(PublicCatalog::post($agency, ['status' => $status]), 'jobPost')->create(['applicant_user_id' => $applicant->id]);
}

test('an applicant who applied writes a review, then changes the same one', function () {
    // The job being archived since doesn't take the right to review away.
    applyTo($this->applicant, $this->agency, 'archived');

    $this->actingAs($this->applicant)->from($this->page)->put($this->url, ['rating' => 5, 'comment' => 'Kind and clear.'])
        ->assertRedirect($this->page)->assertSessionHasNoErrors()
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Your review is saved.']);
    $this->get($this->page)->assertInertia(fn (Assert $page) => $page
        ->where('ownReview', ['canReview' => true, 'hidden' => false, 'rating' => 5, 'comment' => 'Kind and clear.'])
        ->where('reviews.data.0.reviewer', 'Mariel S.')->where('reviews.data.0.comment', 'Kind and clear.')
        ->where('ratingSummary.total', 1));

    $this->put($this->url, ['rating' => 2, 'comment' => 'Slow to reply later on.'])->assertSessionHasNoErrors();

    $review = AgencyReview::query()->sole();
    expect($review->only(['agency_id', 'applicant_user_id', 'rating', 'review_text']))->toBe([
        'agency_id' => $this->agency->id, 'applicant_user_id' => $this->applicant->id,
        'rating' => 2, 'review_text' => 'Slow to reply later on.',
    ]);
});

test('an applicant who never applied to the agency cannot review it', function () {
    applyTo($this->applicant, PublicCatalog::agency());

    $this->actingAs($this->applicant)->get($this->page)
        ->assertInertia(fn (Assert $page) => $page->where('ownReview.canReview', false));
    $this->put($this->url, ['rating' => 5, 'comment' => 'Great.'])
        ->assertSessionHasErrors(['comment' => 'You can review this agency after you apply to one of its jobs.']);

    $this->assertDatabaseCount('agency_reviews', 0);
});

test('a review needs one to five stars and a comment within the limit', function (array $input, string $field) {
    applyTo($this->applicant, $this->agency);

    $this->actingAs($this->applicant)->put($this->url, ['rating' => 4, 'comment' => 'Good.', ...$input])->assertSessionHasErrors($field);

    $this->assertDatabaseCount('agency_reviews', 0);
})->with([
    'no stars' => [['rating' => 0], 'rating'],
    'six stars' => [['rating' => 6], 'rating'],
    'blank comment' => [['comment' => '   '], 'comment'],
    'long comment' => [['comment' => str_repeat('a', 1001)], 'comment'],
]);

test('a review hidden by a moderator stays hidden and unchanged', function () {
    applyTo($this->applicant, $this->agency);
    $review = AgencyReview::query()->create([
        'agency_id' => $this->agency->id, 'applicant_user_id' => $this->applicant->id,
        'rating' => 1, 'review_text' => 'Call Ana.', 'hidden_at' => now(),
    ]);

    $this->actingAs($this->applicant)->get($this->page)
        ->assertInertia(fn (Assert $page) => $page->where('ownReview.hidden', true));
    $this->put($this->url, ['rating' => 5, 'comment' => 'New text.'])->assertSessionHasErrors('comment');

    $this->assertDatabaseHas('agency_reviews', ['id' => $review->id, 'rating' => 1, 'review_text' => 'Call Ana.']);
    $this->assertDatabaseCount('agency_reviews', 1);
});

test('guests and staff cannot review, and a suspended agency is not found', function () {
    $this->put($this->url, ['rating' => 5, 'comment' => 'Great.'])->assertRedirect(route('login'));

    $this->actingAs(User::factory()->agency()->forAgency($this->agency)->create())->put($this->url, ['rating' => 5, 'comment' => 'Great.']);
    $this->assertDatabaseCount('agency_reviews', 0);

    applyTo($this->applicant, $this->agency);
    $this->agency->forceFill(['suspended_at' => now()])->save();
    $this->actingAs($this->applicant)->put($this->url, ['rating' => 5, 'comment' => 'Great.'])->assertNotFound();
    $this->assertDatabaseCount('agency_reviews', 0);
});
