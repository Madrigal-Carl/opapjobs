<?php

use App\Actions\Notification\SendRemindersAction;
use App\Actions\Site\SendJobsForYouAction;
use App\Services\Account\AccountService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('opap:create-superadmin {name} {email}', function (AccountService $accounts) {
    $input = [
        'name' => $this->argument('name'), 'email' => $this->argument('email'),
        'password' => $this->secret('Password'), 'password_confirmation' => $this->secret('Password again'),
    ];
    $validator = Validator::make($input, [
        'name' => ['required', 'string', 'max:255'],
        'email' => ['required', 'lowercase', 'email', 'max:255', Rule::unique('users', 'email')],
        'password' => ['required', 'confirmed', Password::defaults()],
    ]);

    if ($validator->fails()) {
        foreach ($validator->errors()->all() as $message) {
            $this->error($message);
        }

        return 1;
    }

    DB::transaction(fn () => $accounts->createSuperadmin(...$validator->safe(['name', 'email', 'password'])));
    $this->info('Superadmin created. Sign in and turn on two-factor sign-in.');

    return 0;
})->purpose('Create a superadmin account; the password is asked for, never passed as an argument');

Artisan::command('opap:jobs-for-you', function (SendJobsForYouAction $action) {
    $this->info($action->execute().' Jobs for you emails sent.');
})->purpose('Email opted-in applicants up to 6 new jobs from the last 7 days');

Artisan::command('opap:interview-reminders', function (SendRemindersAction $action) {
    $this->info($action->interviewsTomorrow().' interviews tomorrow.');
})->purpose('Remind applicants and agency staff about tomorrow\'s interviews');

Artisan::command('opap:closing-soon', function (SendRemindersAction $action) {
    $this->info($action->postsClosingSoon().' job posts close in 3 days.');
})->purpose('Tell job posters and agency admins about posts closing in 3 days');

Artisan::command('opap:unverified-licences', function (SendRemindersAction $action) {
    $this->info($action->unverifiedLicences().' agencies need a licence check.');
})->purpose('Remind superadmins about agencies with unchecked DMW licences');

Artisan::command('opap:licence-expiry', function (SendRemindersAction $action) {
    $this->info($action->licencesExpiring().' licence expiry reminders sent.');
})->purpose('Remind superadmins 30 and 7 days before a DMW licence expires, and once it has');

Artisan::command('opap:prune-notifications', function (SendRemindersAction $action) {
    $this->info($action->pruneNotifications().' old notifications deleted.');
})->purpose('Delete bell notifications older than 90 days');

// The app clock runs on UTC; these run on Philippine time.
Schedule::command('opap:jobs-for-you')->weeklyOn(1, '00:00')->timezone(config('app.local_timezone'))->withoutOverlapping()->onOneServer();
Schedule::command('opap:interview-reminders')->dailyAt('08:00')->timezone(config('app.local_timezone'))->onOneServer();
Schedule::command('opap:closing-soon')->dailyAt('08:00')->timezone(config('app.local_timezone'))->onOneServer();
Schedule::command('opap:unverified-licences')->weeklyOn(1, '09:00')->timezone(config('app.local_timezone'))->onOneServer();
Schedule::command('opap:licence-expiry')->dailyAt('08:00')->timezone(config('app.local_timezone'))->onOneServer();
Schedule::command('opap:prune-notifications')->dailyAt('03:00')->timezone(config('app.local_timezone'))->onOneServer();
