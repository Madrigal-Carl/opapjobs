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
        Schema::create('job_post_required_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_post_id')->constrained()->cascadeOnDelete();
            $table->string('document_name');
            $table->unsignedInteger('sort_order');

            $table->unique(['job_post_id', 'document_name']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE job_post_required_documents ADD CONSTRAINT job_post_required_documents_sort_order_check CHECK (sort_order BETWEEN 0 AND 65535)');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_post_required_documents');
    }
};
