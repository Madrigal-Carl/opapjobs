<?php

use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\ContactMessageReceivedNotification;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

test('the contact page offers every subject', function () {
    $this->get(route('contact'))->assertInertia(fn (Assert $page) => $page
        ->component('contact')
        ->where('subjects.1', ['value' => 'listing', 'label' => 'An agency or employer listing'])
        ->count('subjects', count(ContactSubject::cases())));
});

test('a guest message is stored with the address to reply to', function () {
    Notification::fake();
    $superadmin = User::factory()->superadmin()->create();
    $suspended = User::factory()->superadmin()->suspended()->create();

    $this->from(route('contact'))->post(route('contact.store'), [
        'subject' => 'listing', 'name' => 'Rosa Cruz', 'email' => 'rosa@example.com', 'message' => 'This listing asks for a placement fee.',
    ])->assertRedirect(route('contact'))->assertSessionHasNoErrors();

    expect(ContactMessage::sole())
        ->subject->toBe(ContactSubject::Listing)
        ->user_id->toBeNull()
        ->name->toBe('Rosa Cruz')
        ->email->toBe('rosa@example.com');

    // Superadmins see it in the bell; a listing report stands out.
    Notification::assertSentTo($superadmin, ContactMessageReceivedNotification::class,
        fn (ContactMessageReceivedNotification $notification) => $notification->toArray($superadmin)['title'] === 'New listing report');
    Notification::assertNotSentTo($suspended, ContactMessageReceivedNotification::class);
});

test('a signed-in applicant always sends from their own account', function () {
    $applicant = User::factory()->applicant()->create(['name' => 'Mariel Santos']);

    $this->actingAs($applicant)->post(route('contact.store'), [
        'subject' => 'account', 'name' => 'Someone Else', 'email' => 'other@example.com', 'message' => 'I cannot upload my resume.',
    ])->assertSessionHasNoErrors();

    expect(ContactMessage::sole())
        ->user_id->toBe($applicant->id)
        ->name->toBe('Mariel Santos')
        ->email->toBe($applicant->email);
});

test('a message needs a known subject, a message and, from a guest, an email', function () {
    $this->post(route('contact.store'), ['subject' => 'refund', 'email' => '', 'message' => ''])
        ->assertSessionHasErrors(['subject', 'email', 'message']);

    expect(ContactMessage::count())->toBe(0);
});

test('an agency admin can message OPAP from their own account', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)->get(route('contact'))->assertOk();
    $this->post(route('contact.store'), ['subject' => 'other', 'message' => 'Please update our licence number.'])
        ->assertSessionHasNoErrors();

    expect(ContactMessage::sole())->user_id->toBe($admin->id)->email->toBe($admin->email);
});
