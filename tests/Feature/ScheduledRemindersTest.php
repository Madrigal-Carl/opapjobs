<?php

use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use App\Notifications\InterviewReminderNotification;
use App\Notifications\JobPostClosingSoonNotification;
use App\Notifications\UnverifiedLicencesNotification;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    Notification::fake();
    $this->agency = Agency::factory()->create(['verified_at' => now()]);
    $this->admin = User::factory()->admin()->forAgency($this->agency)->create();
    $this->agency->update(['admin_user_id' => $this->admin->id]);
    $this->poster = User::factory()->agency()->forAgency($this->agency)->create();
    $this->post = JobPost::factory()->forPoster($this->poster)->create(['job_title' => 'Welder']);
});

test('tomorrow’s interviews remind the applicant by email and the poster and admin in the bell', function () {
    $this->travelTo(now('Asia/Manila')->setTime(8, 0)->utc());
    $applicant = User::factory()->applicant()->create();
    $application = Application::factory()->for($this->post)->for($applicant, 'applicant')->create(['stage' => 'for_interview']);
    ApplicationInterview::factory()->for($application)->create(['scheduled_at' => now('Asia/Manila')->addDay()->setTime(10, 0)->utc()]);
    ApplicationInterview::factory()->for($application)->create(['scheduled_at' => now('Asia/Manila')->addDays(2)->setTime(10, 0)->utc()]);
    ApplicationInterview::factory()->for($application)->cancelled()->create(['scheduled_at' => now('Asia/Manila')->addDay()->setTime(11, 0)->utc()]);

    $this->artisan('opap:interview-reminders')->expectsOutput('1 interviews tomorrow.');

    Notification::assertSentTo($applicant, InterviewReminderNotification::class,
        fn (InterviewReminderNotification $notification, array $channels) => in_array('mail', $channels, true));
    foreach ([$this->poster, $this->admin] as $staff) {
        Notification::assertSentTo($staff, InterviewReminderNotification::class,
            fn (InterviewReminderNotification $notification, array $channels) => $channels === ['database', 'broadcast']);
    }
    Notification::assertSentTimes(InterviewReminderNotification::class, 3);
});

test('posts closing in 3 days tell the poster and admin', function () {
    $this->post->update(['closing_date' => now('Asia/Manila')->addDays(3)->toDateString()]);
    JobPost::factory()->forPoster($this->poster)->create(['closing_date' => now('Asia/Manila')->addDays(4)->toDateString()]);

    $this->artisan('opap:closing-soon')->expectsOutput('1 job posts close in 3 days.');

    Notification::assertSentTo([$this->poster, $this->admin], JobPostClosingSoonNotification::class);
    Notification::assertSentTimes(JobPostClosingSoonNotification::class, 2);
});

test('superadmins hear about unchecked licences, and nothing when all are checked', function () {
    $superadmin = User::factory()->superadmin()->create();
    Agency::query()->update(['verified_at' => now()]);

    $this->artisan('opap:unverified-licences')->expectsOutput('0 agencies need a licence check.');
    Notification::assertNothingSent();

    Agency::factory()->create(['verified_at' => null]);
    $this->artisan('opap:unverified-licences')->expectsOutput('1 agencies need a licence check.');
    Notification::assertSentTo($superadmin, UnverifiedLicencesNotification::class,
        fn (UnverifiedLicencesNotification $notification) => $notification->toArray($superadmin)['title'] === '1 licence to check');
});

test('an early morning interview is reminded the day before in the Philippines, not in UTC', function () {
    $this->travelTo(now('Asia/Manila')->setTime(8, 0)->utc());
    $application = Application::factory()->for($this->post)->create(['stage' => 'for_interview']);
    ApplicationInterview::factory()->for($application)->create(['scheduled_at' => now('Asia/Manila')->addDay()->setTime(6, 0)->utc()]);
    ApplicationInterview::factory()->for($application)->create(['scheduled_at' => now('Asia/Manila')->addDays(2)->setTime(6, 0)->utc()]);

    $this->artisan('opap:interview-reminders')->expectsOutput('1 interviews tomorrow.');
});
