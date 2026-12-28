<?php

namespace App\Actions\Site;

use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\ContactMessageReceivedNotification;
use Illuminate\Support\Facades\Notification;

class SubmitContactMessageAction
{
    /** A signed-in sender always replies from their account's name and address. Superadmins see it in the bell. */
    public function execute(?User $sender, ContactSubject $subject, ?string $name, ?string $email, string $message, ?int $jobPostId = null): ContactMessage
    {
        $saved = ContactMessage::query()->create([
            'user_id' => $sender?->id,
            'job_post_id' => $jobPostId,
            'subject' => $subject,
            'name' => $sender->name ?? $name,
            'email' => $sender->email ?? $email,
            'message' => $message,
        ]);

        Notification::send(User::activeSuperadmins(), new ContactMessageReceivedNotification($saved));

        return $saved;
    }
}
