<?php

namespace App\Actions\Site;

use App\Enums\ContactSubject;
use App\Models\ContactMessage;
use App\Models\User;

class SubmitContactMessageAction
{
    /** A signed-in sender always replies from their account's name and address. */
    public function execute(?User $sender, ContactSubject $subject, ?string $name, ?string $email, string $message): ContactMessage
    {
        return ContactMessage::query()->create([
            'user_id' => $sender?->id,
            'subject' => $subject,
            'name' => $sender->name ?? $name,
            'email' => $sender->email ?? $email,
            'message' => $message,
        ]);
    }
}
