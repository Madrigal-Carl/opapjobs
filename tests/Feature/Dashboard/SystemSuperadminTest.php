<?php

use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\SetUpAccountNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    $this->superadmin = User::factory()->superadmin()->create();
    $this->colleague = User::factory()->superadmin()->create();
    $this->actingAs($this->superadmin)->withSession(['auth.password_confirmed_at' => time()]);
});

test('asks for the password again before showing the page or changing anything', function () {
    $this->withSession(['auth.password_confirmed_at' => 0]);

    $this->get(route('dashboard.system.superadmins'))->assertRedirect(route('password.confirm'));
    $this->post(route('dashboard.system.superadmins.store'), ['name' => 'Ana', 'email' => 'ana@example.test'])->assertRedirect(route('password.confirm'));
    $this->patch(route('dashboard.system.superadmins.status', $this->colleague), ['status' => 'suspended'])->assertRedirect(route('password.confirm'));

    expect(User::query()->where('email', 'ana@example.test')->exists())->toBeFalse()
        ->and($this->colleague->fresh()->suspended_at)->toBeNull();
});

test('lists superadmins only and marks the signed-in one', function () {
    $agency = Agency::factory()->create(['created_by_user_id' => $this->superadmin->id]);
    User::factory()->admin()->forAgency($agency)->create();

    $this->get(route('dashboard.system.superadmins'))->assertInertia(fn (Assert $page) => $page
        ->has('superadmins', 2)
        ->where('superadmins.0.id', $this->superadmin->id)->where('superadmins.0.is_self', true)
        ->where('superadmins.1.is_self', false)->where('superadmins.1.status', 'active'));
});

test('adding one emails a link to choose a password', function () {
    $this->post(route('dashboard.system.superadmins.store'), ['name' => 'Ana Cruz', 'email' => 'Ana@Example.test'])->assertSessionHasNoErrors();

    $ana = User::query()->where('email', 'ana@example.test')->sole();
    expect($ana->hasRole('superadmin'))->toBeTrue()->and($ana->email_verified_at)->toBeNull()
        ->and(AuditLog::query()->where('action', 'account.superadmin_created')->sole()->actor_user_id)->toBe($this->superadmin->id);
    Notification::assertSentTo($ana, SetUpAccountNotification::class, fn (SetUpAccountNotification $mail): bool => str_contains(
        implode(' ', $mail->toMail($ana)->introLines), 'OPAP superadmin console',
    ));
});

test('an email that already has an account can not be added', function () {
    $this->post(route('dashboard.system.superadmins.store'), ['name' => 'Ana', 'email' => strtoupper($this->colleague->email)])->assertSessionHasErrors('email');

    expect(User::query()->count())->toBe(2);
    Notification::assertNothingSent();
});

test('suspending one signs them out and restoring lets them back in', function () {
    DB::table('sessions')->insert(['id' => 's', 'user_id' => $this->colleague->id, 'payload' => 'x', 'last_activity' => time()]);

    $this->patch(route('dashboard.system.superadmins.status', $this->colleague), ['status' => 'suspended'])->assertSessionHasNoErrors();
    expect($this->colleague->fresh()->suspended_at)->not->toBeNull()
        ->and(DB::table('sessions')->where('user_id', $this->colleague->id)->exists())->toBeFalse();

    $this->patch(route('dashboard.system.superadmins.status', $this->colleague), ['status' => 'active']);
    expect($this->colleague->fresh()->suspended_at)->toBeNull()
        ->and(AuditLog::query()->orderBy('id')->pluck('action')->all())->toBe(['account.suspended', 'account.reactivated']);
});

test('nobody suspends themselves, and other accounts are out of reach', function () {
    $applicant = User::factory()->applicant()->create();

    $this->patch(route('dashboard.system.superadmins.status', $this->superadmin), ['status' => 'suspended'])->assertSessionHasErrors('status');
    $this->patch(route('dashboard.system.superadmins.status', $applicant), ['status' => 'suspended'])->assertNotFound();

    expect($this->superadmin->fresh()->suspended_at)->toBeNull()->and($applicant->fresh()->suspended_at)->toBeNull();
});
