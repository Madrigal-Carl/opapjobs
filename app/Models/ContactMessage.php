<?php

namespace App\Models;

use App\Enums\ContactMessageStatus;
use App\Enums\ContactSubject;
use Database\Factories\ContactMessageFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property ContactSubject $subject
 * @property string|null $name
 * @property string $email
 * @property string $message
 * @property ContactMessageStatus $status
 * @property Carbon|null $resolved_at
 * @property Carbon|null $created_at
 */
class ContactMessage extends Model
{
    /** @use HasFactory<ContactMessageFactory> */
    use HasFactory;

    protected $fillable = ['user_id', 'job_post_id', 'subject', 'name', 'email', 'message'];

    protected function casts(): array
    {
        return ['subject' => ContactSubject::class, 'status' => ContactMessageStatus::class, 'resolved_at' => 'datetime'];
    }

    /**
     * The job a "Report this job" message is about.
     *
     * @return BelongsTo<JobPost, $this>
     */
    public function jobPost(): BelongsTo
    {
        return $this->belongsTo(JobPost::class);
    }

    /** An erased account leaves a placeholder address that no mail server answers. */
    public function canBeAnswered(): bool
    {
        return ! str_ends_with($this->email, '@deleted.invalid');
    }

    /** @return HasMany<ContactMessageReply, $this> */
    public function replies(): HasMany
    {
        return $this->hasMany(ContactMessageReply::class)->orderBy('id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }
}
