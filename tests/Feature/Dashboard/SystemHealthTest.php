<?php

use App\Models\AuditLog;
use App\Models\User;
use App\Repositories\Health\SystemHealthRepository;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Response;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Console\Events\ScheduledTaskFailed;
use Illuminate\Console\Events\ScheduledTaskFinished;
use Illuminate\Console\Scheduling\Event as ScheduledEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\Console\Input\ArrayInput;
use Symfony\Component\Console\Output\NullOutput;

beforeEach(function () {
    $this->freezeSecond();
    $this->withoutVite();
    $this->superadmin = User::factory()->superadmin()->create();
    config(['queue.default' => 'database', 'app.backup_dir' => null]);
});

/** @return array{checks: Collection, tasks: Collection, failedJobs: mixed, body: string} */
function loadHealth(array $query = []): array
{
    $props = [];
    $response = test()->actingAs(test()->superadmin)->get(route('dashboard.system.health', $query))->assertOk();
    $response->assertInertia(function (Assert $page) use (&$props) {
        $page->component('dashboard/system/health')->missing('health')->missing('failedJobs')
            ->loadDeferredProps(function (Assert $reload) use (&$props) {
                $props = $reload->toArray()['props'];
            });
    });

    return [
        'checks' => collect($props['health']['checks'])->keyBy('key'),
        'tasks' => collect($props['health']['tasks'])->keyBy('name'),
        'failedJobs' => $props['failedJobs'],
        'body' => json_encode($props, JSON_UNESCAPED_SLASHES),
    ];
}

function queueJob(int $availableAt, ?int $reservedAt = null): void
{
    DB::table('jobs')->insert([
        'queue' => 'default', 'payload' => '{}', 'attempts' => 0,
        'reserved_at' => $reservedAt, 'available_at' => $availableAt, 'created_at' => $availableAt,
    ]);
}

function failJob(string $exception = 'RuntimeException: Boom in /var/www/app/Mail.php:10', string $name = 'App\Listeners\SendApplicationSubmittedEmail', mixed $failedAt = null): string
{
    $uuid = (string) Str::uuid();
    DB::table('failed_jobs')->insert([
        'uuid' => $uuid, 'connection' => 'database', 'queue' => 'default', 'exception' => $exception, 'failed_at' => $failedAt ?? now(),
        'payload' => json_encode(['uuid' => $uuid, 'displayName' => $name, 'attempts' => 3, 'data' => ['note' => 'payload-secret']]),
    ]);

    return $uuid;
}

function scheduledTask(string $command, ?int $exitCode = null): ScheduledEvent
{
    Artisan::all();
    $task = collect(app(Schedule::class)->events())->first(fn (ScheduledEvent $event) => str_contains((string) $event->command, $command));
    $task->exitCode = $exitCode;

    return $task;
}

function schedulerRuns(): void
{
    event(new CommandStarting('schedule:run', new ArrayInput([]), new NullOutput));
}

test('the queue check looks only at jobs that are due', function (array $jobs, string $status, string $text) {
    foreach ($jobs as [$available, $reserved]) {
        queueJob(now()->addMinutes($available)->getTimestamp(), $reserved === null ? null : now()->addMinutes($reserved)->getTimestamp());
    }

    expect(loadHealth()['checks']['queue'])->status->toBe($status)->message->toContain($text);
})->with([
    'empty' => [[], 'ok', 'No jobs are waiting'],
    'delayed job' => [[[60, null]], 'ok', 'No jobs are waiting'],
    'job being worked on' => [[[-30, 0]], 'ok', 'No jobs are waiting'],
    'short wait' => [[[-2, null], [-1, null]], 'ok', '2 jobs are waiting, the oldest for 2 minutes'],
    'worker stopped' => [[[-11, null]], 'attention', '1 job is waiting'],
    'worker died holding a job' => [[[-30, -20]], 'attention', '1 job is waiting'],
]);

test('other queue drivers are not checked', function () {
    config(['queue.default' => 'sync']);

    expect(loadHealth()['checks']['queue']['status'])->toBe('not_set_up');
});

test('live updates are off, answering or unreachable', function () {
    expect(loadHealth()['checks']['live_updates']['status'])->toBe('not_set_up');

    config([
        'broadcasting.default' => 'reverb',
        'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => 'a',
        'broadcasting.connections.reverb.options' => ['host' => '127.0.0.1', 'port' => 1, 'scheme' => 'http', 'useTLS' => false],
    ]);
    $down = loadHealth();
    expect($down['checks']['live_updates']['status'])->toBe('attention')
        ->and($down['body'])->not->toContain('127.0.0.1');

    config(['broadcasting.connections.reverb.client_options.handler' => new MockHandler([new Response(200, [], '{"channels":{}}')])]);
    expect(loadHealth()['checks']['live_updates']['status'])->toBe('ok');
});

test('storage needs attention under 10 percent', function (float $free, string $status) {
    $this->partialMock(SystemHealthRepository::class)->shouldReceive('freeDiskPercent')->andReturn($free);

    expect(loadHealth()['checks']['storage']['status'])->toBe($status);
})->with([[9.9, 'attention'], [10.0, 'ok']]);

test('the backup check reads the newest folder name', function (?array $folders, string $status) {
    $directory = storage_path('framework/testing/backups-'.Str::random(8));
    config(['app.backup_dir' => $directory]);

    if ($folders !== null) {
        File::makeDirectory($directory, recursive: true);
    }

    foreach ($folders ?? [] as $folder) {
        File::makeDirectory($directory.'/'.(is_int($folder) ? now()->subHours($folder)->format('Y-m-d_His') : $folder));
    }

    $health = loadHealth();
    File::deleteDirectory($directory);

    expect($health['checks']['backup']['status'])->toBe($status)
        ->and($health['body'])->not->toContain(basename($directory));
})->with([
    'missing folder' => [null, 'not_set_up'],
    'empty folder' => [[], 'attention'],
    'only an unfinished backup' => [['.2026-01-01_013000.partial'], 'attention'],
    'recent' => [[50, 25], 'ok'],
    'late' => [[50, 27], 'attention'],
]);

test('the backup check is not set up without a folder', function () {
    expect(loadHealth()['checks']['backup']['status'])->toBe('not_set_up');
});

test('scheduled tasks have no record until they run, and results are recorded', function () {
    $before = loadHealth();
    expect($before['checks']['schedule']['status'])->toBe('not_set_up')
        ->and($before['tasks']['Closing soon'])->status->toBe('no_record')->last_ran_at->toBeNull();

    schedulerRuns();
    event(new ScheduledTaskFinished(scheduledTask('opap:closing-soon', 0), 0.1));
    $ok = loadHealth();
    expect($ok['checks']['schedule']['status'])->toBe('ok')
        ->and($ok['tasks']['Closing soon'])->status->toBe('ok')->last_ran_at->toBe(now()->toISOString());

    // The framework sends both events for a non-zero exit code.
    $failed = scheduledTask('opap:closing-soon', 1);
    event(new ScheduledTaskFinished($failed, 0.1));
    event(new ScheduledTaskFailed($failed, new RuntimeException('secret detail')));
    $bad = loadHealth();
    expect($bad['checks']['schedule']['status'])->toBe('attention')
        ->and($bad['tasks']['Closing soon']['status'])->toBe('attention')
        ->and($bad['body'])->not->toContain('secret detail');
});

test('a run skipped because the last one is still going is not recorded', function () {
    event(new ScheduledTaskFinished(scheduledTask('opap:jobs-for-you'), 0.1));

    expect(loadHealth()['tasks']['Jobs for you']['status'])->toBe('no_record');
});

test('late tasks need attention: daily after 26 hours, weekly after 8 days', function (string $command, string $name, int $hours, string $status) {
    event(new ScheduledTaskFinished(scheduledTask($command, 0), 0.1));
    $this->travel($hours)->hours();
    schedulerRuns();
    $health = loadHealth();

    expect($health['tasks'][$name]['status'])->toBe($status)
        ->and($health['checks']['schedule']['status'])->toBe($status);
})->with([
    ['opap:closing-soon', 'Closing soon', 25, 'ok'],
    ['opap:closing-soon', 'Closing soon', 27, 'attention'],
    ['opap:jobs-for-you', 'Jobs for you', 190, 'ok'],
    ['opap:jobs-for-you', 'Jobs for you', 193, 'attention'],
]);

test('a stopped scheduler needs attention', function () {
    schedulerRuns();
    $this->travel(11)->minutes();

    expect(loadHealth()['checks']['schedule'])->status->toBe('attention')->message->toContain('11 minutes ago');
});

test('one broken check does not break the others or show its error', function () {
    $mock = $this->partialMock(SystemHealthRepository::class);
    foreach (['pingDatabase', 'dueJobs', 'freeDiskPercent', 'backupNames', 'lastTaskRun', 'failedJobs'] as $method) {
        $mock->shouldReceive($method)->andThrow(new RuntimeException('raw-error host=db.internal'));
    }
    schedulerRuns();
    $health = loadHealth();

    expect($health['checks']->pluck('status', 'key')->all())->toBe([
        'database' => 'attention', 'queue' => 'attention', 'failed_jobs' => 'ok', 'live_updates' => 'not_set_up',
        'storage' => 'attention', 'backup' => 'attention', 'schedule' => 'attention',
    ])->and($health['failedJobs'])->toBeNull()
        ->and($health['body'])->not->toContain('raw-error');
});

test('failed jobs show a plain name and one safe line, newest first', function () {
    failJob(failedAt: now()->subDay());
    failJob("Symfony\\Component\\Mailer\\Exception\\TransportException: Failed to authenticate on SMTP server with username \"mailer@opap.test\" at ssl://smtp.opap.test:465 password=hunter2 token: abc123 in /var/www/opapjobs/vendor/x.php:44\nStack trace:\n#0 /var/www/trace-line", 'App\Notifications\JobPostClosingSoonNotification');
    $health = loadHealth();

    expect($health['checks']['failed_jobs']['status'])->toBe('attention')
        ->and($health['failedJobs']['meta']['total'])->toBe(2)
        ->and($health['failedJobs']['data'][0])->toHaveKeys(['uuid', 'job', 'error', 'failed_at'])->toHaveCount(4)
        ->job->toBe('Job post closing soon')
        ->error->toStartWith('Transport exception: Failed to authenticate on SMTP server')
        ->failed_at->toBe(now()->format(DATE_ATOM))
        ->and($health['failedJobs']['data'][1])
        ->job->toBe('Send application submitted email')
        ->error->toBe('Runtime exception: Boom');

    foreach (['payload-secret', 'trace-line', '/var/www', 'hunter2', 'abc123', 'opap.test'] as $secret) {
        expect($health['body'])->not->toContain($secret);
    }
});

test('database errors never show the connection or the values', function () {
    failJob('Illuminate\Database\QueryException: SQLSTATE[23505]: Unique violation (Connection: pgsql, Host: 10.0.0.5, Port: 5432, Database: opap, SQL: insert into x values (private-value)) in /srv/a.php:1');
    failJob('PDOException: SQLSTATE[08006] [7] connection to server at "10.0.0.5", port 5432 failed: FATAL: password authentication failed for user "dbowner"');
    $health = loadHealth();

    expect($health['failedJobs']['data'][1]['error'])->toBe('Query exception: SQLSTATE[23505]: Unique violation')
        ->and($health['failedJobs']['data'][0]['error'])->toContain('password authentication failed')
        ->and($health['body'])->not->toContain('10.0.0.5')->not->toContain('dbowner');
});

test('a page past the end shows the last page', function () {
    foreach (range(1, 11) as $ignored) {
        failJob();
    }

    expect(loadHealth(['page' => 5])['failedJobs'])->data->toHaveCount(1)->meta->current_page->toBe(2);
});

test('retrying queues the job once, and a second click is told it is gone', function () {
    $uuid = failJob();
    $url = route('dashboard.system.health.retry', $uuid);

    $this->actingAs($this->superadmin)->post($url)->assertRedirect()->assertSessionHasNoErrors()
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Job added back to the queue.']);
    $this->post($url)->assertSessionHasErrors(['job' => 'That job is no longer in the list. It was already retried or deleted.']);

    expect(DB::table('jobs')->count())->toBe(1)
        ->and(json_decode(DB::table('jobs')->value('payload'), true))->uuid->toBe($uuid)->attempts->toBe(0)
        ->and(DB::table('failed_jobs')->count())->toBe(0)
        ->and(AuditLog::query()->where('action', 'system.job_retried')->sole())
        ->actor_user_id->toBe($this->superadmin->id)
        ->changes->toBe(['job' => 'Send application submitted email']);
});

test('deleting removes only that job, and a missing one is explained', function () {
    $uuid = failJob();
    $other = failJob();

    $this->actingAs($this->superadmin)->delete(route('dashboard.system.health.destroy', $uuid))->assertSessionHasNoErrors();
    $this->delete(route('dashboard.system.health.destroy', $uuid))->assertSessionHasErrors('job');

    expect(DB::table('failed_jobs')->pluck('uuid')->all())->toBe([$other])
        ->and(DB::table('jobs')->count())->toBe(0)
        ->and(AuditLog::query()->where('action', 'system.job_deleted')->count())->toBe(1);
});

test('other roles cannot see or change anything', function (string $role) {
    $uuid = failJob();

    $this->actingAs(User::factory()->{$role}()->create())->get(route('dashboard.system.health'))->assertStatus($role === 'applicant' ? 302 : 403);
    $this->post(route('dashboard.system.health.retry', $uuid))->assertStatus($role === 'applicant' ? 302 : 403);
    $this->delete(route('dashboard.system.health.destroy', $uuid))->assertStatus($role === 'applicant' ? 302 : 403);

    expect(DB::table('failed_jobs')->where('uuid', $uuid)->exists())->toBeTrue()
        ->and(DB::table('jobs')->count())->toBe(0);
})->with(['agency', 'admin', 'applicant']);
