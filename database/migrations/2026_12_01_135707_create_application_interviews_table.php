<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('application_interviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->dateTime('scheduled_at');
            $table->string('timezone', 64);
            $table->unsignedSmallInteger('duration_minutes')->nullable();
            $table->string('mode');
            $table->string('location')->nullable();
            $table->string('meeting_link', 2048)->nullable();
            $table->string('interviewer_name')->nullable();
            $table->string('contact_person_name')->nullable();
            $table->string('contact_phone', 32)->nullable();
            $table->text('notes')->nullable();
            $table->string('cancellation_reason', 500)->nullable();
            $table->string('status')->default('scheduled');
            $table->foreignId('scheduled_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('status_changed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('status_changed_at')->nullable();
            $table->string('applicant_reply', 30)->nullable();
            $table->string('applicant_reply_note', 500)->nullable();
            $table->timestamp('applicant_replied_at')->nullable();
            $table->timestamps();

            $table->index(['status', 'scheduled_at']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE application_interviews ADD CONSTRAINT application_interviews_mode_check CHECK (mode IN ('in_person', 'online', 'phone'))");
            DB::statement("ALTER TABLE application_interviews ADD CONSTRAINT application_interviews_status_check CHECK (status IN ('scheduled', 'attended', 'not_attended', 'cancelled', 'rescheduled'))");
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('application_interviews');
    }
};
