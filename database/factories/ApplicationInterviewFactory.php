<?php

namespace Database\Factories;

use App\Enums\InterviewMode;
use App\Enums\InterviewStatus;
use App\Models\Application;
use App\Models\ApplicationInterview;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ApplicationInterview>
 */
class ApplicationInterviewFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'application_id' => Application::factory()->forInterview(),
            'scheduled_at' => now()->addDays(3)->startOfHour(),
            'timezone' => 'Asia/Manila',
            'duration_minutes' => 60,
            'mode' => InterviewMode::InPerson,
            'location' => fake()->address(),
            'status' => InterviewStatus::Scheduled,
        ];
    }

    public function online(): static
    {
        return $this->state(['mode' => InterviewMode::Online, 'location' => null, 'meeting_link' => 'https://meet.example.test/abc']);
    }

    public function attended(): static
    {
        return $this->state(['status' => InterviewStatus::Attended]);
    }

    public function notAttended(): static
    {
        return $this->state(['status' => InterviewStatus::NotAttended]);
    }

    public function cancelled(): static
    {
        return $this->state(['status' => InterviewStatus::Cancelled]);
    }

    public function rescheduled(): static
    {
        return $this->state(['status' => InterviewStatus::Rescheduled]);
    }
}
