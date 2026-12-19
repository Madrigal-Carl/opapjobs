<?php

use App\Events\ApplicationSubmitted;
use App\Listeners\SendAgencyApplicationEmail;
use App\Models\Agency;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\JobPost;
use App\Models\User;
use App\Notifications\AgencyApplicationNotification;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    Notification::fake();
    $this->agency = Agency::factory()->create();
    $this->admin = User::factory()->admin()->forAgency($this->agency)->create();
    $this->agency->update(['admin_user_id' => $this->admin->id]);
    $this->poster = User::factory()->agency()->forAgency($this->agency)->create(['name' => 'Paolo Reyes']);
    $this->post = JobPost::factory()->forPoster($this->poster)->create(['job_title' => 'Welder']);
    $this->application = Application::factory()->for($this->post)
        ->for(User::factory()->applicant()->create(['name' => 'Maria Santos']), 'applicant')->create();
});

test('the person who posted the job is emailed about a new application', function () {
    ApplicationSubmitted::dispatch($this->application);

    Notification::assertSentToTimes($this->poster, AgencyApplicationNotification::class, 1);
    // The admin gets a bell copy, not an email.
    Notification::assertSentTo($this->admin, AgencyApplicationNotification::class,
        fn (AgencyApplicationNotification $notification, array $channels) => $channels === ['database', 'broadcast']);
    Notification::assertSentTo($this->poster, AgencyApplicationNotification::class,
        fn (AgencyApplicationNotification $notification, array $channels) => in_array('mail', $channels, true));

    $mail = Notification::sent($this->poster, AgencyApplicationNotification::class)->sole()->toMail($this->poster);
    expect($mail->subject)->toBe('New application: Welder')
        ->and($mail->greeting)->toBe('Hello Paolo Reyes,')
        ->and($mail->introLines)->toBe(['Maria Santos has applied for Welder.'])
        ->and($mail->actionUrl)->toBe(route('dashboard.applications.show', $this->application));
});

test('withdrawing emails the agency and mentions an interview it cancelled', function (bool $booked, array $lines) {
    if ($booked) {
        $this->application->update(['stage' => 'for_interview']);
        ApplicationInterview::factory()->for($this->application)->create();
    }

    $this->actingAs($this->application->applicant)->patch(route('jobs.withdraw', $this->post->id));

    $mail = Notification::sent($this->poster, AgencyApplicationNotification::class)->sole()->toMail($this->poster);
    expect($mail->subject)->toBe('Application withdrawn: Welder')->and($mail->introLines)->toBe($lines);
})->with([
    'no interview' => [false, ['Maria Santos has withdrawn their application for Welder.']],
    'booked interview' => [true, ['Maria Santos has withdrawn their application for Welder.', 'Their scheduled interview has been cancelled.']],
]);

test('the agency admin is emailed when the poster is not active agency staff', function (string $case) {
    match ($case) {
        'suspended' => $this->poster->update(['suspended_at' => now()]),
        'archived' => $this->poster->delete(),
        'superadmin' => $this->post->forceFill(['posted_by_user_id' => User::factory()->superadmin()->create()->id])->save(),
    };

    ApplicationSubmitted::dispatch($this->application);

    Notification::assertSentToTimes($this->admin, AgencyApplicationNotification::class, 1);
    Notification::assertCount(2); // The admin's email and the applicant's own confirmation.
})->with(['suspended', 'archived', 'superadmin']);

test('nobody is emailed when neither the poster nor the admin is active', function () {
    $this->poster->delete();
    $this->admin->update(['suspended_at' => now()]);

    ApplicationSubmitted::dispatch($this->application);

    Notification::assertSentTimes(AgencyApplicationNotification::class, 0);
});

test('agency emails are queued and only after the application is saved', function () {
    expect(new SendAgencyApplicationEmail)->toBeInstanceOf(ShouldQueueAfterCommit::class);
});
