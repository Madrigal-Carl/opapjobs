<?php

namespace App\Services\Maintenance;

use App\Repositories\Maintenance\CleanUpRepository;

/** How long old records stay. The Privacy Policy (resources/js/data/articles.ts) states the same periods. */
class CleanUpService
{
    /** After a Contact Us message is resolved. */
    public const MESSAGE_MONTHS = 24;

    /** For sign-ins and the record of who opened a profile or file. */
    public const ROUTINE_LOG_MONTHS = 12;

    /** After an applicant removes a file that an ended application still holds. */
    public const REMOVED_FILE_MONTHS = 24;

    public function __construct(private CleanUpRepository $records) {}

    /** @return array{messages: int, log_entries: int, files: list<string>} */
    public function run(): array
    {
        return [
            'messages' => $this->records->deleteMessagesResolvedBefore(now()->subMonths(self::MESSAGE_MONTHS)),
            'log_entries' => $this->records->deleteRoutineAuditEntriesBefore(now()->subMonths(self::ROUTINE_LOG_MONTHS)),
            'files' => $this->records->deleteDocumentsRemovedBefore(now()->subMonths(self::REMOVED_FILE_MONTHS)),
        ];
    }
}
