<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Agency staff shortlists: each staff member's own saved applicants.
     */
    public function up(): void
    {
        Schema::create('saved_applicants', function (Blueprint $table) {
            $table->foreignId('staff_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('applicant_user_id')->constrained('users')->cascadeOnDelete();
            $table->primary(['staff_user_id', 'applicant_user_id']);
            $table->timestamp('created_at');
            $table->index('applicant_user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_applicants');
    }
};
