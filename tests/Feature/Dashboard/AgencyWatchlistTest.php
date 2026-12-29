<?php

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use App\Models\Agency;
use App\Models\AgencyReview;
use App\Models\ContactMessage;
use App\Models\User;
use Tests\Support\PublicCatalog;

test('lists agencies with a licence ending, open job reports or a low rating', function () {
    $this->travelTo('2026-12-29 04:00:00');
    $agency = fn (string $name, array $values = []): Agency => Agency::factory()->create(['agency_name' => $name, 'verified_at' => now(), 'licence_expires_on' => '2027-12-01', ...$values]);
    $review = function (int $count, Agency $of, int $rating, array $values = []): void {
        foreach (range(1, $count) as $_) {
            AgencyReview::query()->create(['agency_id' => $of->id, 'applicant_user_id' => User::factory()->applicant()->create()->id, 'rating' => $rating, ...$values]);
        }
    };
    $agency('Fine');
    $agency('Just outside', ['licence_expires_on' => '2027-01-29']);
    $agency('Suspended', ['licence_expires_on' => '2026-01-01', 'suspended_at' => now()]);
    $agency('Expired', ['licence_expires_on' => '2026-12-28']);
    $agency('Expiring', ['licence_expires_on' => '2027-01-28']);
    $reported = $agency('Reported', ['licence_expires_on' => '2026-12-28']);
    $post = PublicCatalog::post($reported);
    foreach ([ContactMessageStatus::New, ContactMessageStatus::Resolved] as $status) {
        ContactMessage::factory()->create(['subject' => ContactSubject::Listing, 'status' => $status])->forceFill(['job_post_id' => $post->id])->save();
    }
    $low = $agency('Low rating');
    $review(3, $low, 2);
    $review(1, $low, 5, ['hidden_at' => now()]);
    $review(2, $agency('Too few'), 1);

    $rows = $this->actingAs(User::factory()->superadmin()->create())->get(route('dashboard.system.watchlist'))->assertOk()->inertiaProps('agencies');

    expect(collect($rows)->mapWithKeys(fn (array $row) => [$row['name'] => array_column($row['reasons'], 'text')])->all())->toBe([
        'Reported' => ['Licence expired on Dec 28, 2026', '1 open job report'],
        'Expired' => ['Licence expired on Dec 28, 2026'],
        'Expiring' => ['Licence expires on Jan 28, 2027'],
        'Low rating' => ['Rated 2.0 of 5 by 3 people'],
    ]);
});
