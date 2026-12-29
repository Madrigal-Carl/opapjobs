<?php

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->superadmin = User::factory()->superadmin()->create();
});

test('lists messages newest first with the row fields and the counts', function () {
    $applicant = User::factory()->applicant()->create();
    $older = ContactMessage::factory()->create(['subject' => ContactSubject::Listing, 'created_at' => now()->subDay()]);
    $newer = ContactMessage::factory()->create(['user_id' => $applicant->id, 'subject' => ContactSubject::Account]);
    ContactMessage::factory()->create(['subject' => ContactSubject::Other, 'status' => ContactMessageStatus::Open, 'created_at' => now()->subDays(2)]);
    ContactMessage::factory()->create(['status' => ContactMessageStatus::Resolved, 'resolved_at' => now()->subDay(), 'created_at' => now()->subDays(3)]);
    ContactMessage::factory()->create(['status' => ContactMessageStatus::Resolved, 'resolved_at' => now()->subDays(40), 'created_at' => now()->subDays(41)]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.contact-messages'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('dashboard/system/contact-messages')
            ->where('messages.meta.total', 5)
            ->where('filters', ['q' => null, 'status' => 'all', 'sort' => 'newest'])
            ->where('messages.data.0.id', $newer->id)
            ->where('messages.data.0.is_applicant', true)
            ->where('messages.data.0.status', 'new')
            ->where('messages.data.1.id', $older->id)
            ->where('messages.data.1.is_listing_report', true)
            ->has('messages.data.0', fn (Assert $row) => $row->hasAll(['id', 'name', 'email', 'message', 'is_applicant', 'is_listing_report', 'job', 'status', 'created_at', 'can_reply', 'replies']))
            ->where('newContactMessages', 2)
            ->missing('kpis')
            ->loadDeferredProps(fn (Assert $reload) => $reload
                ->where('kpis', ['new' => 2, 'listing_reports' => 1, 'open' => 1, 'resolved' => 1])));
});

test('filters by status and searches name, email and message', function (array $query, int $expected) {
    ContactMessage::factory()->create(['name' => 'Rosa Cruz', 'email' => 'rosa@example.test', 'message' => 'Placement fee question']);
    ContactMessage::factory()->create(['name' => 'Jun Villanueva', 'email' => 'jun@example.test', 'message' => 'Still pending', 'status' => ContactMessageStatus::Resolved]);

    $this->actingAs($this->superadmin)->get(route('dashboard.system.contact-messages', $query))
        ->assertInertia(fn (Assert $page) => $page->where('messages.meta.total', $expected));
})->with([
    'resolved only' => [['status' => 'resolved'], 1],
    'by name' => [['q' => 'rosa'], 1],
    'by email' => [['q' => 'jun@'], 1],
    'by message' => [['q' => 'PLACEMENT'], 1],
    'no match' => [['q' => 'seafarer'], 0],
]);

test('viewing a new message opens it, and other statuses stay as they are', function () {
    $new = ContactMessage::factory()->create();
    $resolved = ContactMessage::factory()->create(['status' => ContactMessageStatus::Resolved, 'resolved_at' => now()]);

    $this->actingAs($this->superadmin)->post(route('dashboard.system.contact-messages.status', $new), ['action' => 'open'])
        ->assertRedirect()->assertSessionHasNoErrors();
    $this->post(route('dashboard.system.contact-messages.status', $resolved), ['action' => 'open'])
        ->assertSessionHasNoErrors();

    expect($new->fresh()->status)->toBe(ContactMessageStatus::Open)
        ->and($resolved->fresh()->status)->toBe(ContactMessageStatus::Resolved);
});

test('a message is resolved by the superadmin, then reopened', function () {
    $message = ContactMessage::factory()->create(['status' => ContactMessageStatus::Open]);
    $url = route('dashboard.system.contact-messages.status', $message);

    $this->actingAs($this->superadmin)->post($url, ['action' => 'resolve'])
        ->assertSessionHasNoErrors()
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => 'Message marked resolved.']);
    expect($message->fresh())
        ->status->toBe(ContactMessageStatus::Resolved)
        ->resolved_by_user_id->toBe($this->superadmin->id)
        ->resolved_at->not->toBeNull();

    $this->post($url, ['action' => 'resolve'])->assertSessionHasErrors('action');

    $this->post($url, ['action' => 'reopen'])->assertSessionHasNoErrors();
    expect($message->fresh())
        ->status->toBe(ContactMessageStatus::Open)
        ->resolved_at->toBeNull()
        ->resolved_by_user_id->toBeNull();
});

test('only the superadmin can read or change messages, or sees the unread count', function (string $role) {
    $message = ContactMessage::factory()->create();
    $staff = User::factory()->{$role}()->create();

    $this->actingAs($staff)->get(route('dashboard.system.contact-messages'))->assertForbidden();
    $this->post(route('dashboard.system.contact-messages.status', $message), ['action' => 'resolve'])->assertForbidden();
    $this->get(route('dashboard.overview'))->assertInertia(fn (Assert $page) => $page->where('newContactMessages', null));

    expect($message->fresh()->status)->toBe(ContactMessageStatus::New);
})->with(['agency', 'admin']);
