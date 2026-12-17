<?php

use App\Events\StaffAccountCreated;
use App\Listeners\SendStaffSetUpLink;
use App\Models\Agency;
use App\Models\User;
use App\Notifications\QueuedResetPassword;
use App\Notifications\SetUpAccountNotification;
use Illuminate\Notifications\ChannelManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    Notification::fake();
    $this->admin = User::factory()->admin()->forAgency(Agency::factory()->create())->create();
});

function addStaff(string $email): User
{
    test()->actingAs(test()->admin)->post(route('dashboard.accounts.store'), ['name' => 'New Staff', 'email' => $email])
        ->assertSessionHasNoErrors();

    return User::query()->where('email', $email)->sole();
}

/** What the person does with the emailed link, signed out. */
function choosePassword(string $email, string $token)
{
    auth()->logout();

    return test()->post(route('password.update'), [
        'token' => $token, 'email' => $email, 'password' => 'my-own-password-1', 'password_confirmation' => 'my-own-password-1',
    ]);
}

test('a new staff member chooses their own password from the emailed link, then signs in', function () {
    $staff = addStaff('new.staff@example.test');
    $sent = Notification::sent($staff, SetUpAccountNotification::class)->sole();
    $link = $sent->toMail($staff)->actionUrl;

    auth()->logout();
    $this->get($link)->assertOk();
    choosePassword($staff->email, $sent->token)->assertSessionHasNoErrors()->assertRedirect(route('login'));

    $this->post(route('login.store'), ['email' => $staff->email, 'password' => 'my-own-password-1'])->assertSessionHasNoErrors();
    $this->get(route('dashboard.overview'))->assertOk();
});

test('correcting the email before they set up kills the old link and sends a new one', function () {
    $staff = addStaff('wrong.person@example.test');
    $oldToken = Notification::sent($staff, SetUpAccountNotification::class)->sole()->token;

    $this->put(route('dashboard.accounts.update', $staff), ['name' => $staff->name, 'email' => 'right.person@example.test'])
        ->assertSessionHasNoErrors();

    Notification::assertSentToTimes($staff, SetUpAccountNotification::class, 2);
    $newToken = Notification::sent($staff, SetUpAccountNotification::class)->last()->token;

    choosePassword('wrong.person@example.test', $oldToken)->assertSessionHasErrors('email');
    choosePassword('right.person@example.test', $oldToken)->assertSessionHasErrors('email');
    choosePassword('right.person@example.test', $newToken)->assertSessionHasNoErrors();
});

test('changing the email locks out whoever had the old address, even if they set the account up', function () {
    $staff = User::factory()->agency()->forAgency($this->admin->agency)->create([
        'email' => 'wrong.person@example.test', 'password' => 'their-password-1', 'remember_token' => 'old-token',
        'two_factor_secret' => encrypt('secret'), 'two_factor_confirmed_at' => now(),
    ]);
    DB::table('sessions')->insert(['id' => 'their-session', 'user_id' => $staff->id, 'payload' => '', 'last_activity' => time()]);
    $this->post(route('password.email'), ['email' => $staff->email]);
    $oldToken = Notification::sent($staff, QueuedResetPassword::class)->sole()->token;

    $this->actingAs($this->admin)->put(route('dashboard.accounts.update', $staff), ['name' => $staff->name, 'email' => 'right.person@example.test'])
        ->assertSessionHasNoErrors();

    $staff->refresh();
    expect(Hash::check('their-password-1', $staff->password))->toBeFalse()
        ->and($staff->email_verified_at)->toBeNull()
        ->and($staff->remember_token)->toBeNull()
        ->and($staff->two_factor_secret)->toBeNull()
        ->and(DB::table('sessions')->where('id', 'their-session')->exists())->toBeFalse();
    choosePassword('wrong.person@example.test', $oldToken)->assertSessionHasErrors('email');

    $token = Notification::sent($staff, SetUpAccountNotification::class)->sole()->token;
    choosePassword('right.person@example.test', $token)->assertSessionHasNoErrors();
});

test('other changes leave the password and sessions alone', function () {
    $staff = User::factory()->agency()->forAgency($this->admin->agency)->create(['email' => 'same@example.test']);

    $this->actingAs($this->admin)->put(route('dashboard.accounts.update', $staff), ['name' => 'New Name', 'email' => 'SAME@example.test'])
        ->assertSessionHasNoErrors();

    Notification::assertNothingSent();
    expect(Hash::check('password', $staff->fresh()->password))->toBeTrue()
        ->and($staff->fresh()->email_verified_at)->not->toBeNull();
});

test('a retry after the mail server fails still sends a working link', function () {
    $staff = addStaff('new.staff@example.test');

    (new SendStaffSetUpLink)->handle(new StaffAccountCreated($staff));

    Notification::assertSentToTimes($staff, SetUpAccountNotification::class, 2);
    choosePassword($staff->email, Notification::sent($staff, SetUpAccountNotification::class)->last()->token)->assertSessionHasNoErrors();
});

test('verification and forgot-password emails wait in the queue, without a readable token', function () {
    Notification::swap(new ChannelManager(app()));
    config(['queue.default' => 'database']);
    $user = User::factory()->unverified()->create();

    $user->sendEmailVerificationNotification();
    $user->sendPasswordResetNotification('plain-token');

    $jobs = DB::table('jobs')->pluck('payload');
    expect($jobs)->toHaveCount(2)->and($jobs->implode(''))->not->toContain('plain-token');
});
