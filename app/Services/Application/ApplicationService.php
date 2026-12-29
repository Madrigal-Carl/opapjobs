<?php

namespace App\Services\Application;

use App\Enums\ApplicationStage;
use App\Enums\DataScope;
use App\Enums\InterviewReply;
use App\Enums\InterviewStatus;
use App\Events\ApplicationStageChanged;
use App\Events\ApplicationWithdrawn;
use App\Events\InterviewReplied;
use App\Events\InterviewUpdated;
use App\Exceptions\Application\IllegalApplicationTransitionException;
use App\Models\ApplicantDocument;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ApplicationStageHistory;
use App\Models\User;
use App\Repositories\Application\ApplicationRepository;
use App\Repositories\Application\InterviewRepository;
use App\Repositories\AuditLogRepository;
use App\Support\ApplicationIndexFilters;
use App\Support\DataScopeResolver;
use App\Support\InterviewIndexFilters;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\LazyCollection;
use InvalidArgumentException;

/**
 * @phpstan-import-type InterviewData from \App\Http\Requests\Dashboard\ScheduleInterviewRequest
 */
class ApplicationService
{
    public function __construct(
        private ApplicationRepository $applications,
        private InterviewRepository $interviews,
        private AuditLogRepository $audit,
    ) {}

    /** @return array{interviews: ?LengthAwarePaginator<int, ApplicationInterview>, kpis: ?array{today: int, upcoming: int, attended: int, not_attended: int}} */
    public function listInterviews(User $user, InterviewIndexFilters $filters, bool $includeInterviews, bool $includeKpis): array
    {
        return [
            'interviews' => $includeInterviews ? $this->interviews->paginateForUser($user, $filters) : null,
            'kpis' => $includeKpis ? $this->interviews->kpisForUser($user) : null,
        ];
    }

    /** @return array{applications: ?LengthAwarePaginator<int, Application>, kpis: ?array{total_applicants: int, new_today: int, reviewed: int, shortlisted: int}} */
    public function list(User $user, ApplicationIndexFilters $filters, bool $includeApplications, bool $includeKpis): array
    {
        return [
            'applications' => $includeApplications ? $this->applications->paginateForUser($user, $filters) : null,
            'kpis' => $includeKpis ? $this->applications->kpisForUser($user) : null,
        ];
    }

    /** Who opened it is recorded: the page shows the applicant's details, letter and answers. */
    public function show(User $user, int $id, ?string $ipAddress): Application
    {
        $application = $this->applications->findVisibleOrFail($user, $id);
        $this->audit->recordView($user, 'application.viewed', $application, $ipAddress);

        return $application;
    }

    /**
     * The applications either side of this one in the default (newest first) list.
     *
     * @return array{previous: int|null, next: int|null}
     */
    public function neighbours(User $user, Application $application): array
    {
        return $this->applications->neighbourIds($user, $application);
    }

    public function proceed(User $user, int $id, string $ipAddress, ?string $note = null): ApplicationStage
    {
        $application = $this->applications->findVisibleForUpdate($user, $id);
        $next = $application->stage->next();

        if ($next === null) {
            throw IllegalApplicationTransitionException::terminal($application->stage);
        }

        // For Interview is only reached by booking the interview, so the slot always exists.
        if ($next === ApplicationStage::ForInterview) {
            throw IllegalApplicationTransitionException::interviewRequired();
        }

        if ($next === ApplicationStage::Endorsed) {
            $this->settleInterviews($application, $user, $ipAddress);
        }

        return $this->transition($application, $user, $next, $note, $ipAddress);
    }

    /** Endorsing ends the interview step: a slot that has passed was attended, one still ahead is cancelled. */
    private function settleInterviews(Application $application, User $user, string $ipAddress): void
    {
        foreach ($this->interviews->scheduledFor($application) as $interview) {
            $isUpcoming = $interview->scheduled_at->isFuture();

            $this->interviews->setStatus(
                $interview, $user,
                $isUpcoming ? InterviewStatus::Cancelled : InterviewStatus::Attended,
                $isUpcoming ? 'You have been endorsed to the employer, so this interview is no longer needed.' : null,
            );
            $this->audit->recordInterviewChange($interview, $user, 'status_changed', $ipAddress);

            if ($isUpcoming) {
                InterviewUpdated::dispatch($interview, InterviewStatus::Cancelled);
            }
        }
    }

    /**
     * Books an interview. A shortlisted application moves to For Interview; one already there is
     * rescheduled: its still-scheduled slot is kept as Rescheduled and the applicant is emailed the new one.
     *
     * @param  InterviewData  $data
     */
    public function scheduleInterview(User $user, int $id, array $data, string $ipAddress): ApplicationInterview
    {
        $application = $this->applications->findVisibleForUpdate($user, $id);
        $stage = $application->stage;

        if ($stage !== ApplicationStage::Shortlisted && $stage !== ApplicationStage::ForInterview) {
            throw IllegalApplicationTransitionException::cannotSchedule($stage);
        }

        $replaced = $stage === ApplicationStage::ForInterview
            ? $this->interviews->closeScheduled($application, $user, InterviewStatus::Rescheduled)
            : 0;
        $interview = $this->interviews->create($application, $user, $data);
        $this->audit->recordInterviewChange($interview, $user, $replaced > 0 ? 'rescheduled' : 'scheduled', $ipAddress);

        if ($stage === ApplicationStage::Shortlisted) {
            // The For Interview email carries the new slot's details.
            $this->transition($application, $user, ApplicationStage::ForInterview, null, $ipAddress);
        } else {
            InterviewUpdated::dispatch($interview, InterviewStatus::Rescheduled);
        }

        return $interview;
    }

    public function updateInterviewStatus(User $user, int $interviewId, InterviewStatus $to, ?string $reason, string $ipAddress): ApplicationInterview
    {
        $interview = $this->interviews->findVisibleForUpdate($user, $interviewId);

        if ($interview->status !== InterviewStatus::Scheduled) {
            throw IllegalApplicationTransitionException::interviewClosed($interview->status);
        }

        if (! in_array($to, InterviewStatus::manualOutcomes(), true)) {
            throw new InvalidArgumentException("Interviews cannot be marked {$to->value} by hand.");
        }

        if ($to === InterviewStatus::Cancelled && ($reason === null || trim($reason) === '')) {
            throw new InvalidArgumentException('Cancelling an interview needs a reason.');
        }

        $this->interviews->setStatus($interview, $user, $to, $to === InterviewStatus::Cancelled ? $reason : null);
        $this->audit->recordInterviewChange($interview, $user, 'status_changed', $ipAddress);

        if ($to->notifiesApplicant()) {
            InterviewUpdated::dispatch($interview, $to);
        }

        return $interview;
    }

    /**
     * Moves a pending application to Reviewed when an eligible viewer opens it. Anything
     * else (another stage, an ineligible viewer, a repeated open) is a silent no-op.
     */
    public function autoReview(User $user, int $id, string $ipAddress): bool
    {
        $application = $this->applications->findVisibleForUpdate($user, $id);
        $application->loadMissing('jobPost.poster');

        if (! $this->canAutoReview($application, $user)) {
            return false;
        }

        $this->transition($application, $user, ApplicationStage::Reviewed, null, $ipAddress);

        return true;
    }

    public function reject(User $user, int $id, string $ipAddress, ?string $note): ApplicationStage
    {
        $application = $this->applications->findVisibleForUpdate($user, $id);

        if ($application->stage->isTerminal()) {
            throw IllegalApplicationTransitionException::terminal($application->stage);
        }

        // No interview email: the Not Selected email already tells the applicant.
        $this->interviews->closeScheduled($application, $user, InterviewStatus::Cancelled);

        return $this->transition($application, $user, ApplicationStage::NotSelected, $note, $ipAddress);
    }

    /** The applicant ends their own application. It stays on record, so they cannot apply to the job again. */
    public function withdraw(User $applicant, int $jobId, string $ipAddress): void
    {
        $application = $this->applications->findOwnForUpdate($applicant, $jobId);

        if ($application->stage->isTerminal()) {
            throw IllegalApplicationTransitionException::terminal($application->stage);
        }

        $cancelled = $this->interviews->closeScheduled($application, $applicant, InterviewStatus::Cancelled);
        $this->transition($application, $applicant, ApplicationStage::Withdrawn, null, $ipAddress);
        ApplicationWithdrawn::dispatch($application, $cancelled > 0);
    }

    /** The applicant confirms, declines or asks to move their own interview. The agency decides what happens next. */
    public function replyToInterview(User $applicant, int $interviewId, InterviewReply $reply, ?string $note, string $ipAddress): void
    {
        $interview = $this->interviews->findOwnForUpdate($applicant, $interviewId);
        if (! $interview->canBeAnswered()) {
            throw IllegalApplicationTransitionException::interviewNotAnswerable();
        }

        $this->interviews->recordReply($interview, $reply, $note);
        $this->audit->recordInterviewChange($interview, $applicant, 'replied', $ipAddress);
        InterviewReplied::dispatch($interview, $reply, $note);
    }

    /**
     * Every application matching the list's filters. Logged, because it takes applicants' details out of the system.
     *
     * @return LazyCollection<int, Application>
     */
    public function export(User $user, ApplicationIndexFilters $filters, string $ipAddress): LazyCollection
    {
        $this->audit->log($user, 'applications.exported', $user, array_keys(array_filter($filters->toArray())), $ipAddress);

        return $this->applications->exportForUser($user, $filters);
    }

    public function document(User $user, int $id, int $documentId, ?string $ipAddress): ApplicantDocument
    {
        $application = $this->applications->findVisibleOrFail($user, $id);
        $document = $this->applications->findVisibleDocument($application, $documentId);

        if ($document === null) {
            throw (new ModelNotFoundException)->setModel(ApplicantDocument::class, [$documentId]);
        }

        // The type, not the file's name: people put their own name in it.
        $this->audit->record($user, 'application.document_opened', $application, ['document' => $document->document_type->value], $ipAddress);

        return $document;
    }

    /**
     * Only pending applications are auto-reviewed, and only by the job post's poster or,
     * when an Agency-role user posted it, by an admin (agency-scoped staff) of that same
     * agency. Posts by admins and superadmins are auto-reviewed by their poster alone.
     */
    private function canAutoReview(Application $application, User $user): bool
    {
        if ($application->stage !== ApplicationStage::Pending) {
            return false;
        }

        $post = $application->jobPost;

        if ($post->posted_by_user_id === $user->id) {
            return true;
        }

        return DataScopeResolver::for($user) === DataScope::Agency
            && $user->agency_id === $post->agency_id
            && $post->isPostedByAgencyStaff();
    }

    private function transition(Application $application, User $user, ApplicationStage $to, ?string $note, string $ipAddress): ApplicationStage
    {
        $from = $application->stage;

        $application->update(['stage' => $to]);
        ApplicationStageHistory::create([
            'application_id' => $application->id,
            'from_stage' => $from,
            'to_stage' => $to,
            'changed_by_user_id' => $user->id,
            'note' => $note,
            'created_at' => now(),
        ]);
        $this->audit->recordApplicationStageChange($application, $user, $from, $to, $ipAddress);

        // The applicant withdrew themselves, so there is nothing to email them.
        if ($to !== ApplicationStage::Withdrawn) {
            ApplicationStageChanged::dispatch($application, $to);
        }

        return $to;
    }
}
