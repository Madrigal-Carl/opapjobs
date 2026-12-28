<?php

use App\Models\Agency;
use App\Models\JobPost;
use App\Models\User;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
});

function statusRoute(JobPost $post): string
{
    return route('dashboard.system.job-posts.status', $post->id);
}

test('each status change saves and writes an audit entry', function (string $from, string $action, string $status, string $audit) {
    $post = JobPost::factory()->{$from}()->create();

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => $action])
        ->assertRedirect()->assertSessionHasNoErrors();

    expect($post->fresh()->status->value)->toBe($status);
    $this->assertDatabaseHas('audit_logs', ['actor_user_id' => $this->superadmin->id, 'subject_id' => $post->id, 'action' => "job_post.{$audit}"]);
})->with([
    'close an active post' => ['neverExpires', 'close', 'closed', 'closed'],
    'close an expired post' => ['expiredByDate', 'close', 'closed', 'closed'],
    'reopen a closed post' => ['closed', 'reopen', 'pending', 'opened'],
    'archive an active post' => ['neverExpires', 'archive', 'archived', 'archived'],
    'archive a closed post' => ['closed', 'archive', 'archived', 'archived'],
    'restore an archived post' => ['archived', 'restore', 'pending', 'restored'],
]);

test('reopening an expired post needs a new closing date in the future', function (?string $date) {
    $post = JobPost::factory()->expiredByDate()->create();

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => 'reopen', 'closing_date' => $date])
        ->assertInvalid(['closing_date']);

    expect($post->fresh()->closing_date->toDateString())->toBe(now(config('app.local_timezone'))->subDay()->toDateString());
})->with([null, '2000-01-01']);

test('reopening an expired post with a new date sets it', function () {
    $post = JobPost::factory()->expiredByDate()->create();
    $date = now()->addMonth()->toDateString();

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => 'reopen', 'closing_date' => $date])
        ->assertSessionHasNoErrors();

    expect($post->fresh()->closing_date->toDateString())->toBe($date)
        ->and($post->fresh()->display_status->value)->toBe('active');
});

test('a closed post whose date has passed also needs a new date to reopen', function () {
    $post = JobPost::factory()->closed()->create(['closing_date' => now()->subWeek()->toDateString()]);

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => 'reopen'])
        ->assertInvalid(['closing_date']);
    expect($post->fresh()->status->value)->toBe('closed');
});

test('status changes work when the agency is suspended', function () {
    $post = JobPost::factory()->neverExpires()->create(['agency_id' => Agency::factory()->create(['suspended_at' => now()])->id]);

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => 'close'])->assertSessionHasNoErrors();

    expect($post->fresh()->status->value)->toBe('closed');
});

test('a change that does not fit the current status is rejected', function (string $from, string $action) {
    $post = JobPost::factory()->{$from}()->create();
    $before = $post->status->value;

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => $action])->assertInvalid(['action']);

    expect($post->fresh()->status->value)->toBe($before);
})->with([
    ['neverExpires', 'restore'],
    ['neverExpires', 'reopen'],
    ['closed', 'close'],
    ['archived', 'archive'],
    ['archived', 'close'],
]);

test('an unknown action or job post is rejected', function () {
    $post = JobPost::factory()->create();

    $this->actingAs($this->superadmin)->post(statusRoute($post), ['action' => 'delete'])->assertInvalid(['action']);
    $this->actingAs($this->superadmin)->post(route('dashboard.system.job-posts.status', 999999), ['action' => 'close'])->assertNotFound();
});
