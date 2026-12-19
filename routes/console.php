<?php

use App\Actions\Notification\SendRemindersAction;
use App\Actions\Site\SendJobsForYouAction;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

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

Artisan::command('opap:prune-notifications', function (SendRemindersAction $action) {
    $this->info($action->pruneNotifications().' old notifications deleted.');
})->purpose('Delete bell notifications older than 90 days');

// The app clock runs on UTC; these run on Philippine time.
Schedule::command('opap:jobs-for-you')->weeklyOn(1, '00:00')->timezone('Asia/Manila')->withoutOverlapping()->onOneServer();
Schedule::command('opap:interview-reminders')->dailyAt('08:00')->timezone('Asia/Manila')->onOneServer();
Schedule::command('opap:closing-soon')->dailyAt('08:00')->timezone('Asia/Manila')->onOneServer();
Schedule::command('opap:unverified-licences')->weeklyOn(1, '09:00')->timezone('Asia/Manila')->onOneServer();
Schedule::command('opap:prune-notifications')->dailyAt('03:00')->timezone('Asia/Manila')->onOneServer();
