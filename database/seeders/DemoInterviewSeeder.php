<?php

namespace Database\Seeders;

use App\Enums\ApplicationStage;
use App\Enums\InterviewMode;
use App\Enums\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationInterview;
use App\Models\ApplicationStageHistory;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Books interviews for every demo application that reached For Interview, so the Schedule page
 * shows each status: upcoming, today, rescheduled, cancelled, attended and not attended.
 */
class DemoInterviewSeeder extends Seeder
{
    private const TIMEZONE = 'Asia/Manila';

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        DB::transaction(function (): void {
            $now = CarbonImmutable::now();
            $applications = Application::query()
                ->whereHas('stageHistory', fn ($query) => $query->where('to_stage', ApplicationStage::ForInterview->value))
                // Leave applications that already have interviews alone, so re-seeding never duplicates or overwrites them.
                ->whereDoesntHave('interviews')
                ->with([
                    'jobPost.agency',
                    'stageHistory' => fn ($query) => $query->where('to_stage', ApplicationStage::ForInterview->value)->with('changedBy:id,name'),
                ])
                ->orderBy('id')
                ->get();

            foreach ($applications->values() as $n => $application) {
                /** @var ApplicationStageHistory $booked */
                $booked = $application->stageHistory->first();
                $bookedAt = CarbonImmutable::parse($booked->created_at);
                $base = $this->details($application, $booked, $n, $bookedAt);
                // Past slots fall two days after booking, but never later than yesterday.
                $past = $bookedAt->setTimezone(self::TIMEZONE)->addDays(2)->setTime(10, 0)->utc();
                $past = $past->isAfter($now->subDay()) ? $now->subDay()->startOfHour() : $past;
                $upcoming = $now->setTimezone(self::TIMEZONE)->startOfDay()
                    ->addDays(1 + $n % 10)->setTime(9 + $n % 6, $n % 2 === 0 ? 0 : 30)->utc();

                $slots = match ($application->stage) {
                    ApplicationStage::ForInterview => match ($n % 6) {
                        0 => [[$now->addHours(1 + $n % 3)->startOfHour(), InterviewStatus::Scheduled]],
                        1 => [[$past, InterviewStatus::Rescheduled], [$upcoming, InterviewStatus::Scheduled]],
                        2 => [[$past, InterviewStatus::NotAttended]],
                        3 => [[$past, InterviewStatus::Cancelled], [$upcoming, InterviewStatus::Scheduled]],
                        default => [[$upcoming, InterviewStatus::Scheduled]],
                    },
                    ApplicationStage::Endorsed => [[$past, InterviewStatus::Attended]],
                    // Rejecting an application cancels its booked interview.
                    default => [[$past, $n % 2 === 0 ? InterviewStatus::Attended : InterviewStatus::Cancelled]],
                };

                foreach ($slots as [$scheduledAt, $status]) {
                    $closed = $status !== InterviewStatus::Scheduled;
                    (new ApplicationInterview)->forceFill([
                        ...$base,
                        'scheduled_at' => $scheduledAt,
                        'status' => $status,
                        // Staff give a reason when they cancel; the automatic cancel on rejection has none.
                        'cancellation_reason' => $status === InterviewStatus::Cancelled && $application->stage === ApplicationStage::ForInterview
                            ? 'The employer moved the interview panel to next week. We will send a new schedule.'
                            : null,
                        'status_changed_by_user_id' => $closed ? $booked->changed_by_user_id : null,
                        'status_changed_at' => $closed ? min($scheduledAt->addHours(2), $now) : null,
                        'created_at' => $bookedAt,
                        'updated_at' => $closed ? min($scheduledAt->addHours(2), $now) : $bookedAt,
                    ])->save();
                }
            }
        });
    }

    /**
     * The slot details shared by every interview booked for one application.
     *
     * @return array<string, mixed>
     */
    private function details(Application $application, ApplicationStageHistory $booked, int $n, CarbonImmutable $bookedAt): array
    {
        $agency = $application->jobPost->agency;
        $mode = $agency->public_address === null ? InterviewMode::Online : [InterviewMode::InPerson, InterviewMode::Online, InterviewMode::Phone][$n % 3];
        $interviewer = $booked->changedBy?->name;

        return [
            'application_id' => $application->id,
            'timezone' => self::TIMEZONE,
            'duration_minutes' => [30, 45, 60, 90][$n % 4],
            'mode' => $mode,
            'location' => $mode === InterviewMode::InPerson ? $agency->public_address : null,
            'meeting_link' => $mode === InterviewMode::Online ? 'https://meet.google.com/opj-'.str_pad((string) $application->id, 4, '0', STR_PAD_LEFT).'-int' : null,
            'interviewer_name' => $interviewer,
            'contact_person_name' => $interviewer,
            'contact_phone' => $agency->public_phone,
            'notes' => match ($mode) {
                InterviewMode::InPerson => 'Please bring a valid ID, your passport and printed copies of your certificates. Arrive 15 minutes early.',
                InterviewMode::Online => 'Join from a quiet place with a stable connection. Have your passport and certificates ready to show on camera.',
                InterviewMode::Phone => 'We will call the mobile number on your profile. Keep your resume and certificates nearby.',
            },
            'scheduled_by_user_id' => $booked->changed_by_user_id,
        ];
    }
}
