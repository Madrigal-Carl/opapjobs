<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/** @property array<string, mixed>|null $changes */
class AuditLog extends Model
{
    public const UPDATED_AT = null;

    /** Frequent entries that change nothing. Lists of changes leave them out, and the clean-up deletes them first. */
    public const ROUTINE_ACTIONS = [
        'account.signed_in', 'account.sign_in_failed',
        'applicant.viewed', 'application.viewed', 'application.document_opened',
    ];

    protected $fillable = ['actor_user_id', 'action', 'subject_type', 'subject_id', 'changes', 'ip_address', 'created_at'];

    protected function casts(): array
    {
        return ['changes' => 'array'];
    }

    /** @param Builder<AuditLog> $query */
    #[Scope]
    protected function changesOnly(Builder $query): void
    {
        $query->whereNotIn('action', self::ROUTINE_ACTIONS);
    }

    /** @return BelongsTo<User, $this> */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_user_id')->withTrashed();
    }

    /** @return MorphTo<Model, $this> */
    public function subject(): MorphTo
    {
        return $this->morphTo()->withTrashed();
    }
}
