<?php

namespace App\Repositories\Maintenance;

use App\Enums\ApplicationStage;
use App\Enums\ContactMessageStatus;
use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\AuditLog;
use App\Models\ContactMessage;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/** Deletes records the site no longer needs. */
class CleanUpRepository
{
    /** Their replies go with them. */
    public function deleteMessagesResolvedBefore(CarbonInterface $before): int
    {
        return ContactMessage::query()->where('status', ContactMessageStatus::Resolved)->where('resolved_at', '<', $before)->delete();
    }

    /** Only sign-ins and opened profiles or files; the record of changes stays. */
    public function deleteRoutineAuditEntriesBefore(CarbonInterface $before): int
    {
        return AuditLog::query()->whereIn('action', AuditLog::ROUTINE_ACTIONS)->where('created_at', '<', $before)->delete();
    }

    /**
     * Files an applicant removed that were only kept for the applications they were sent with. One still
     * used by an application in progress stays.
     *
     * @return list<string> Where the files are on the disk.
     */
    public function deleteDocumentsRemovedBefore(CarbonInterface $before): array
    {
        $ended = array_map(fn (ApplicationStage $stage): string => $stage->value, array_filter(
            ApplicationStage::cases(), fn (ApplicationStage $stage): bool => $stage->isTerminal(),
        ));
        $inProgress = fn (Builder $applications) => $applications->whereNotIn('stage', $ended);

        $documents = ApplicantDocument::onlyTrashed()->where('deleted_at', '<', $before)
            ->whereDoesntHave('applications', $inProgress)->whereDoesntHave('supportingApplications', $inProgress)
            ->lockForUpdate()->pluck('storage_path', 'id');

        Application::query()->whereIn('resume_document_id', $documents->keys())->update(['resume_document_id' => null]);
        DB::table('application_documents')->whereIn('applicant_document_id', $documents->keys())->delete();
        ApplicantDocument::onlyTrashed()->whereKey($documents->keys())->forceDelete();

        return array_values($documents->all());
    }
}
