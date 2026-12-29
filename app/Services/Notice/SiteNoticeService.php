<?php

namespace App\Services\Notice;

use App\Models\User;
use App\Repositories\AuditLogRepository;
use App\Repositories\Notice\SiteNoticeRepository;
use Carbon\CarbonImmutable;

/** Tells everyone about planned work before it starts. */
class SiteNoticeService
{
    public function __construct(private SiteNoticeRepository $notices, private AuditLogRepository $audit) {}

    /** @return array{message: string, until: string}|null */
    public function current(): ?array
    {
        return $this->notices->current();
    }

    public function show(User $actor, string $message, CarbonImmutable $until, ?string $ipAddress): void
    {
        $this->notices->save($message, $until);
        $this->audit->record($actor, 'system.notice_set', $actor, ['message' => $message], $ipAddress);
    }

    public function remove(User $actor, ?string $ipAddress): void
    {
        if ($this->notices->current() === null) {
            return;
        }

        $this->notices->delete();
        $this->audit->record($actor, 'system.notice_removed', $actor, [], $ipAddress);
    }
}
