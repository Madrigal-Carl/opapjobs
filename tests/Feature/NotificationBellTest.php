<?php

use App\Models\User;
use Illuminate\Support\Str;

/** Stores bell rows the way Laravel's database channel does. */
function bellNotify(User $user, string $title, ?string $readAt = null, ?string $createdAt = null): string
{
    $id = (string) Str::uuid();
    $user->notifications()->create([
        'id' => $id, 'type' => 'test', 'read_at' => $readAt,
        'data' => ['icon' => 'check', 'tone' => 'green', 'title' => $title, 'body' => 'Body', 'url' => '/applications'],
        'created_at' => $createdAt ?? now(), 'updated_at' => now(),
    ]);

    return $id;
}

beforeEach(function () {
    $this->user = User::factory()->applicant()->create();
});

test('the bell lists only your own notifications, newest first, with the unread count', function () {
    bellNotify($this->user, 'Older', createdAt: now()->subHour()->toDateTimeString());
    bellNotify($this->user, 'Newer');
    bellNotify($this->user, 'Read', readAt: now()->toDateTimeString(), createdAt: now()->subDay()->toDateTimeString());
    bellNotify(User::factory()->applicant()->create(), 'Someone else');

    $this->actingAs($this->user)->getJson(route('notifications.index'))
        ->assertOk()
        ->assertJsonPath('unread', 2)
        ->assertJsonPath('next_cursor', null)
        ->assertJsonPath('data.*.title', ['Newer', 'Older', 'Read'])
        ->assertJsonPath('data.0.read', false)
        ->assertJsonPath('data.2.read', true);
});

test('see more pages through with a cursor, and the unread tab hides read ones', function () {
    foreach (range(1, 7) as $minute) {
        bellNotify($this->user, "Item {$minute}", $minute <= 2 ? now()->toDateTimeString() : null, now()->subMinutes(10 - $minute)->toDateTimeString());
    }

    $first = $this->actingAs($this->user)->getJson(route('notifications.index'))->assertJsonCount(5, 'data');
    $this->getJson(route('notifications.index', ['cursor' => $first->json('next_cursor')]))
        ->assertJsonPath('data.*.title', ['Item 2', 'Item 1'])
        ->assertJsonPath('next_cursor', null);

    $this->getJson(route('notifications.index', ['filter' => 'unread']))
        ->assertJsonPath('data.*.title', ['Item 7', 'Item 6', 'Item 5', 'Item 4', 'Item 3']);
});

test('marking one read touches only your own, and mark all reads the rest', function () {
    $mine = bellNotify($this->user, 'Mine');
    bellNotify($this->user, 'Also mine');
    $theirs = bellNotify($other = User::factory()->applicant()->create(), 'Theirs');

    $this->actingAs($this->user)->postJson(route('notifications.read', $mine))->assertOk();
    $this->postJson(route('notifications.read', $theirs))->assertOk();

    expect($this->user->unreadNotifications()->count())->toBe(1)
        ->and($other->unreadNotifications()->count())->toBe(1);

    $this->postJson(route('notifications.read-all'))->assertOk();
    expect($this->user->unreadNotifications()->count())->toBe(0);
});

test('every page shares the unread count for the bell', function () {
    bellNotify($this->user, 'Unread');

    $this->actingAs($this->user)->get(route('settings.emails'))
        ->assertInertia(fn ($page) => $page->where('unreadNotifications', 1));
});

test('signed-out visitors cannot read notifications', function () {
    $this->getJson(route('notifications.index'))->assertUnauthorized();
});

test('old notifications are pruned after 90 days', function () {
    bellNotify($this->user, 'Old', createdAt: now()->subDays(91)->toDateTimeString());
    bellNotify($this->user, 'Recent', createdAt: now()->subDays(89)->toDateTimeString());

    $this->artisan('opap:prune-notifications')->assertSuccessful();

    expect($this->user->notifications()->pluck('data')->pluck('title')->all())->toBe(['Recent']);
});
