<?php

use App\Enums\ContactMessageStatus;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use App\Models\ContactMessageReply;
use App\Models\User;
use App\Notifications\ContactReplyNotification;
use App\Services\Account\AccountErasureService;
use Illuminate\Support\Facades\Notification;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Notification::fake();
    $this->superadmin = User::factory()->superadmin()->create(['name' => 'Olivia Reyes']);
    $this->message = ContactMessage::factory()->create(['email' => 'rosa@example.test', 'name' => '[win](https://evil.test)']);
});

test('a reply is emailed, kept with the message and logged', function () {
    $this->actingAs($this->superadmin)
        ->post(route('dashboard.system.contact-messages.reply', $this->message), ['body' => "Hi <b>Rosa</b>\nLine two\n\nOPAP"])
        ->assertSessionHasNoErrors();

    Notification::assertSentOnDemand(ContactReplyNotification::class, function (ContactReplyNotification $mail, array $channels, object $to): bool {
        $html = (string) $mail->toMail($to)->render();

        return $to->routes['mail'] === 'rosa@example.test'
            && str_contains($html, 'Hi &lt;b&gt;Rosa&lt;/b&gt;<br>Line two')
            && ! str_contains($html, 'evil.test');
    });
    expect($this->message->fresh()->status)->toBe(ContactMessageStatus::Open)
        ->and(AuditLog::query()->sole()->action)->toBe('contact_message.answered');
    $this->get(route('dashboard.system.contact-messages'))->assertInertia(fn (Assert $page) => $page
        ->where('messages.data.0.replies.0.author', 'Olivia Reyes')->where('messages.data.0.can_reply', true));
});

test('an empty reply sends nothing', function () {
    $this->actingAs($this->superadmin)->post(route('dashboard.system.contact-messages.reply', $this->message), ['body' => ' '])->assertSessionHasErrors('body');

    Notification::assertNothingSent();
});

test('deleting an account removes the replies and closes the message to new ones', function () {
    $applicant = User::factory()->applicant()->create();
    $other = ContactMessage::factory()->create();
    $this->message->forceFill(['user_id' => $applicant->id])->save();
    foreach ([$this->message, $other] as $message) {
        $message->replies()->create(['user_id' => $this->superadmin->id, 'body' => 'Hi']);
    }

    app(AccountErasureService::class)->erase($applicant, '127.0.0.1');

    expect(ContactMessageReply::query()->pluck('contact_message_id')->all())->toBe([$other->id]);
    $this->actingAs($this->superadmin)->post(route('dashboard.system.contact-messages.reply', $this->message), ['body' => 'Hi'])->assertSessionHasErrors('body');
    Notification::assertNothingSent();
});

test('resolving and reopening are logged with who did it', function () {
    $this->actingAs($this->superadmin);
    foreach (['open', 'resolve', 'reopen'] as $action) {
        $this->post(route('dashboard.system.contact-messages.status', $this->message), ['action' => $action]);
    }

    expect(AuditLog::query()->orderBy('id')->get(['action', 'actor_user_id'])->toArray())->toBe([
        ['action' => 'contact_message.resolved', 'actor_user_id' => $this->superadmin->id],
        ['action' => 'contact_message.reopened', 'actor_user_id' => $this->superadmin->id],
    ]);
});
