<?php

use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\QueuedVerifyEmail;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    $this->applicant = User::factory()->applicant()->unverified()->create(['email' => 'rosa@example.test']);
    $this->superadmin = User::factory()->superadmin()->create();
});

test('a superadmin finds an unconfirmed applicant by email and sends the email again', function () {
    User::factory()->applicant()->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.applicants', ['status' => 'unverified', 'q' => 'ROSA@']))
        ->assertInertia(fn (Assert $page) => $page->has('applicants.data', 1)->where('applicants.data.0.email', 'rosa@example.test'));
    $this->post(route('dashboard.system.applicants.verification-email', $this->applicant))->assertSessionHasNoErrors();

    Notification::assertSentToTimes($this->applicant, QueuedVerifyEmail::class, 1);
    expect(AuditLog::query()->sole()->action)->toBe('account.verification_resent');
});

test('a confirmed applicant gets no second email', function () {
    $confirmed = User::factory()->applicant()->create();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.applicants.verification-email', $confirmed))->assertSessionHasErrors('email');

    Notification::assertNothingSent();
});

test('agency staff can not send it or see applicant emails in the list', function () {
    $staff = User::factory()->agency()->forAgency(Agency::factory()->create())->create();
    $visible = User::factory()->applicant()->create(['email' => 'seen@example.test']);
    $visible->applicantProfile()->updateOrCreate([], ['is_visible_to_agencies' => true]);

    $this->actingAs($staff)->post(route('dashboard.system.applicants.verification-email', $this->applicant))->assertForbidden();
    $this->get(route('dashboard.applicants'))->assertInertia(fn (Assert $page) => $page->has('applicants.data', 1)->missing('applicants.data.0.email'));
    $this->get(route('dashboard.applicants', ['q' => 'seen@']))->assertInertia(fn (Assert $page) => $page->has('applicants.data', 0));
});
