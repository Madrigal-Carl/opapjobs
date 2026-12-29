<?php

use App\Models\Agency;
use App\Models\AuditLog;
use App\Models\User;
use App\Notifications\TwoFactorResetNotification;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    $this->agency = Agency::factory()->create();
    $this->admin = User::factory()->admin()->forAgency($this->agency)->withTwoFactor()
        ->create(['email' => 'ana@example.test', 'password' => 'their-password', 'remember_token' => 'remembered']);
    $this->agency->forceFill(['admin_user_id' => $this->admin->id])->save();
    $this->superadmin = User::factory()->superadmin()->withTwoFactor()->create(['email' => 'root@example.test']);
});

function insertSessionFor(User $user): void
{
    DB::table('sessions')->insert([
        'id' => 'session-'.$user->id, 'user_id' => $user->id, 'ip_address' => '127.0.0.1',
        'user_agent' => 'test', 'payload' => 'payload', 'last_activity' => time(),
    ]);
}

function expectTwoFactorReset(User $user, User $actor): void
{
    $fresh = $user->fresh();
    expect($fresh->two_factor_secret)->toBeNull()
        ->and($fresh->two_factor_recovery_codes)->toBeNull()
        ->and($fresh->two_factor_confirmed_at)->toBeNull()
        ->and($fresh->remember_token)->toBeNull()
        ->and($fresh->password)->toBe($user->password)
        ->and(DB::table('sessions')->where('user_id', $user->id)->exists())->toBeFalse();

    $log = AuditLog::query()->where('action', 'account.two_factor_reset')->sole();
    expect($log->actor_user_id)->toBe($actor->id)->and($log->subject_id)->toBe($user->id);
    Notification::assertSentToTimes($user, TwoFactorResetNotification::class, 1);
}

function expectNoTwoFactorReset(): void
{
    expect(AuditLog::query()->where('action', 'account.two_factor_reset')->exists())->toBeFalse();
    Notification::assertNothingSent();
}

test('a superadmin resets an agency admin, who signs in with the same password and sets it up again', function () {
    config(['auth.require_staff_two_factor' => true]);
    insertSessionFor($this->admin);
    insertSessionFor($this->superadmin);

    $this->actingAs($this->superadmin)->from(route('dashboard.system.accounts'))
        ->post(route('dashboard.system.accounts.reset-two-factor', $this->admin))
        ->assertRedirect(route('dashboard.system.accounts'))
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Two-factor sign-in reset.']);

    expectTwoFactorReset($this->admin, $this->superadmin);
    expect(DB::table('sessions')->where('user_id', $this->superadmin->id)->exists())->toBeTrue()
        ->and(Hash::check('their-password', $this->admin->fresh()->password))->toBeTrue();

    $this->get(route('dashboard.system.agencies.show', $this->agency))->assertInertia(fn (Assert $page) => $page
        ->where('activity.0.text', "{$this->superadmin->name} reset two-factor sign-in for {$this->admin->name}"));

    auth()->logout();
    $this->post(route('login.store'), ['email' => 'ana@example.test', 'password' => 'their-password'])->assertRedirect();
    $this->assertAuthenticatedAs($this->admin);
    $this->get(route('dashboard.overview'))->assertRedirect(route('security.edit'));
});

test('an account without two-factor on is refused', function () {
    $staff = User::factory()->agency()->forAgency($this->agency)->create();

    $this->actingAs($this->superadmin)->post(route('dashboard.system.accounts.reset-two-factor', $staff))
        ->assertSessionHasErrors('two_factor');

    expectNoTwoFactorReset();
});

test('superadmins, applicants and archived accounts cannot be reset from the page', function (string $who) {
    $target = match ($who) {
        'self' => $this->superadmin,
        'another superadmin' => User::factory()->superadmin()->withTwoFactor()->create(),
        'applicant' => User::factory()->applicant()->withTwoFactor()->create(),
        'archived' => tap(User::factory()->agency()->forAgency($this->agency)->withTwoFactor()->create())->delete(),
    };

    $this->actingAs($this->superadmin)->post(route('dashboard.system.accounts.reset-two-factor', $target->id))->assertNotFound();

    expect(User::withTrashed()->find($target->id)->hasEnabledTwoFactorAuthentication())->toBeTrue();
    expectNoTwoFactorReset();
})->with(['self', 'another superadmin', 'applicant', 'archived']);

test('only a superadmin can reset two-factor', function (string $role, int $status) {
    $actor = $role === 'admin' ? $this->admin : User::factory()->{$role}()->create(['agency_id' => $role === 'agency' ? $this->agency->id : null]);
    $staff = User::factory()->agency()->forAgency($this->agency)->withTwoFactor()->create();

    $this->actingAs($actor)->post(route('dashboard.system.accounts.reset-two-factor', $staff))->assertStatus($status);

    expect($staff->fresh()->hasEnabledTwoFactorAuthentication())->toBeTrue();
    expectNoTwoFactorReset();
})->with([
    'admin' => ['admin', 403],
    'agency' => ['agency', 403],
    'applicant, sent away from the dashboard' => ['applicant', 302],
]);

test('the list tells a superadmin who has two-factor on, never the secrets', function () {
    $staff = User::factory()->agency()->forAgency($this->agency)->create();

    $this->actingAs($this->superadmin)->get(route('dashboard.system.accounts'))->assertInertia(fn (Assert $page) => $page
        ->where('staff.data', fn ($rows) => $rows->firstWhere('id', $this->admin->id)['two_factor_enabled'] === true
            && $rows->firstWhere('id', $staff->id)['two_factor_enabled'] === false
            && $rows->every(fn ($row) => ! array_key_exists('two_factor_secret', $row) && ! array_key_exists('two_factor_recovery_codes', $row))));
});

test('an agency admin is not told who has two-factor on', function () {
    User::factory()->agency()->forAgency($this->agency)->withTwoFactor()->create();

    $this->actingAs($this->admin)->get(route('dashboard.accounts'))->assertInertia(fn (Assert $page) => $page
        ->has('staff.data.0')->missing('staff.data.0.two_factor_enabled'));
});

test('the command resets a locked-out superadmin', function () {
    insertSessionFor($this->superadmin);

    $this->artisan('opap:reset-two-factor', ['email' => 'Root@example.test'])
        ->expectsConfirmation('Check who is asking first. Reset two-factor sign-in for Root@example.test?', 'yes')
        ->assertExitCode(0);

    expectTwoFactorReset($this->superadmin, $this->superadmin);
});

test('the command changes nothing when declined, for an unknown email or without two-factor', function (string $email, string $answer, ?string $message) {
    User::factory()->superadmin()->create(['email' => 'plain@example.test']);

    $command = $this->artisan('opap:reset-two-factor', ['email' => $email])
        ->expectsConfirmation("Check who is asking first. Reset two-factor sign-in for {$email}?", $answer);
    if ($message !== null) {
        $command->expectsOutput($message);
    }
    $command->assertExitCode(1)->run();

    expect($this->superadmin->fresh()->hasEnabledTwoFactorAuthentication())->toBeTrue();
    expectNoTwoFactorReset();
})->with([
    'declined' => ['root@example.test', 'no', null],
    'unknown email' => ['nobody@example.test', 'yes', 'No account uses that email.'],
    'two-factor off' => ['plain@example.test', 'yes', 'Two-factor sign-in is not on for this account.'],
]);
