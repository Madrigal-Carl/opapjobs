<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\JobCategory;
use App\Models\JobPost;
use App\Models\JobSubcategory;
use App\Models\User;
use App\Notifications\JobsForYouNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;

beforeEach(function () {
    Notification::fake();
    $this->agency = Agency::factory()->create(['agency_name' => 'Kalinaw Staffing']);
    // A fixed subcategory, so a random name never matches by accident.
    $this->subcategory = JobSubcategory::factory()
        ->for(JobCategory::factory()->state(['pathway' => 'landbased']), 'category')
        ->create(['subcategory_name' => 'General work']);
    $this->applicant = User::factory()->applicant()->create(['name' => 'Juan', 'jobs_for_you_email' => true]);
    $this->applicant->experiences()->create([
        'job_role' => 'Electrician', 'company_name' => 'Meralco', 'started_on' => '2020-01-01',
        'work_location' => 'Manila', 'responsibilities' => 'Wiring', 'sort_order' => 1,
    ]);
});

function recentPost(string $title, array $overrides = []): JobPost
{
    return JobPost::factory()->create([
        'agency_id' => test()->agency->id, 'job_subcategory_id' => test()->subcategory->id,
        'job_title' => $title, ...$overrides,
    ]);
}

test('matching jobs come first with a reason, then the newest others', function () {
    recentPost('Cook', ['created_at' => now()->subDay()]);
    $match = recentPost('Building Electrician', ['created_at' => now()->subDays(3)]);

    $this->artisan('opap:jobs-for-you')->expectsOutput('1 Jobs for you emails sent.');

    Notification::assertSentTo($this->applicant, JobsForYouNotification::class, function (JobsForYouNotification $notification) use ($match) {
        $mail = $notification->toMail($this->applicant);
        $html = (string) $mail->render();

        return $notification->recommended[0]['post']->is($match)
            && $notification->recommended[0]['reason'] === 'You worked as Electrician'
            && array_map(fn (JobPost $post) => $post->job_title, $notification->new) === ['Cook']
            && $mail->subject === '2 jobs for you this week, Juan'
            && str_contains($html, route('jobs.show', $match->id))
            && str_contains($html, 'jobs-for-you/stop');
    });
});

test('it sends at most 6 jobs from the last 7 days that you have not applied to', function () {
    foreach (range(1, 8) as $day) {
        recentPost("Cook {$day}", ['created_at' => now()->subHours($day)]);
    }
    recentPost('Old cook', ['created_at' => now()->subDays(8)]);
    $applied = recentPost('Applied cook', ['created_at' => now()]);
    Application::factory()->for($applied)->for($this->applicant, 'applicant')->create();

    $this->artisan('opap:jobs-for-you');

    Notification::assertSentTo($this->applicant, JobsForYouNotification::class, fn (JobsForYouNotification $notification) => array_map(fn (JobPost $post) => $post->job_title, $notification->new)
        === ['Cook 1', 'Cook 2', 'Cook 3', 'Cook 4', 'Cook 5', 'Cook 6']);
});

test('only applicants who turned it on get it, and nobody gets an empty email', function () {
    User::factory()->applicant()->create(['jobs_for_you_email' => false]);

    $this->artisan('opap:jobs-for-you')->expectsOutput('0 Jobs for you emails sent.');
    Notification::assertNothingSent();

    recentPost('Cook');
    $this->artisan('opap:jobs-for-you')->expectsOutput('1 Jobs for you emails sent.');
    Notification::assertSentTimes(JobsForYouNotification::class, 1);
});

test('the stop link works without signing in, but only when signed', function () {
    $this->get(route('jobs-for-you.stop', ['user' => $this->applicant->id]))->assertForbidden();
    expect($this->applicant->fresh()->jobs_for_you_email)->toBeTrue();

    $this->get(URL::signedRoute('jobs-for-you.stop', ['user' => $this->applicant->id]))->assertRedirect(route('jobs.index'));
    expect($this->applicant->fresh()->jobs_for_you_email)->toBeFalse();
});

test('applicants turn it on and off in Settings › Emails; staff cannot', function () {
    $applicant = User::factory()->applicant()->create();

    $this->actingAs($applicant)->get(route('settings.emails'))
        ->assertInertia(fn ($page) => $page->component('settings/emails')->where('jobsForYou', false));
    $this->patch(route('settings.emails.update'), ['jobs_for_you' => true])->assertRedirect(route('settings.emails'));
    expect($applicant->fresh()->jobs_for_you_email)->toBeTrue();

    $staff = User::factory()->agency()->forAgency($this->agency)->create();
    $this->actingAs($staff)->get(route('settings.emails'))->assertForbidden();
    $this->actingAs($staff)->patch(route('settings.emails.update'), ['jobs_for_you' => true])->assertForbidden();
});
