<?php

use App\Models\User;
use App\Notifications\SiteProblemNotification;
use App\Services\Health\AlertService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;

beforeEach(function () {
    config(['cache.stores.file' => ['driver' => 'array']]);
    Cache::forgetDriver('file');
    $this->superadmin = User::factory()->superadmin()->create();
    User::factory()->superadmin()->create(['suspended_at' => now()]);
    Route::get('breaks/{secret}', fn () => throw new RuntimeException('maria@example.test is broken'));
});

test('an error on the live site is sent once to active superadmins, without the address or its message', function () {
    Notification::fake();
    app()->detectEnvironment(fn (): string => 'production');

    $this->get('breaks/reset-token');
    $this->get('breaks/reset-token');

    Notification::assertSentToTimes($this->superadmin, SiteProblemNotification::class, 2);
    Notification::assertCount(2);
    Notification::assertSentTo($this->superadmin, SiteProblemNotification::class, function (SiteProblemNotification $alert): bool {
        $text = implode(' ', $alert->lines);

        return str_contains($text, 'GET /breaks/{secret}') && ! str_contains($text, 'reset-token') && ! str_contains($text, 'maria@');
    });
});

test('nothing is sent for a missing page or outside the live site', function () {
    Notification::fake();
    $this->get('breaks/x');
    app()->detectEnvironment(fn (): string => 'production');
    $this->get('no-such-page')->assertNotFound();

    Notification::assertNothingSent();
});

test('many different errors stop at the hourly limit', function () {
    Notification::fake();
    app()->detectEnvironment(fn (): string => 'production');
    foreach (range(1, AlertService::ERRORS_PER_HOUR + 5) as $number) {
        app(AlertService::class)->error(eval('return new class extends Exception {};'), "GET /{$number}");
    }

    Notification::assertCount(AlertService::ERRORS_PER_HOUR * 2);
});

test('with email down the bell still gets the alert and the page still answers', function () {
    config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);
    app()->detectEnvironment(fn (): string => 'production');

    $this->get('breaks/x')->assertInternalServerError();

    expect($this->superadmin->notifications()->sole()->data['title'])->toBe('Something broke on the site');
});

test('a failing health check is sent once a day', function () {
    Notification::fake();
    app()->detectEnvironment(fn (): string => 'production');
    config(['app.backup_dir' => sys_get_temp_dir().DIRECTORY_SEPARATOR.'no-backups-'.getmypid()]);
    mkdir(config('app.backup_dir'));

    $this->artisan('opap:health-alert')->assertSuccessful();
    $this->artisan('opap:health-alert')->expectsOutput('0 new problems sent to superadmins.');
    rmdir(config('app.backup_dir'));

    Notification::assertSentToTimes($this->superadmin, SiteProblemNotification::class, 2);
    Notification::assertSentTo($this->superadmin, SiteProblemNotification::class, fn (SiteProblemNotification $alert): bool => str_contains(implode(' ', $alert->lines), 'Last backup'));
});
