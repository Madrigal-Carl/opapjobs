<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    private const STAGES = "'pending', 'reviewed', 'shortlisted', 'for_interview', 'endorsed', 'not_selected'";

    /** Applicants can withdraw, which is a stage of its own. */
    public function up(): void
    {
        $this->allowStages(self::STAGES.", 'withdrawn'");
    }

    /** Fails while withdrawn applications exist, rather than rewriting what applicants chose. */
    public function down(): void
    {
        $this->allowStages(self::STAGES);
    }

    private function allowStages(string $stages): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }

        foreach ([['applications', 'stage'], ['application_stage_history', 'from_stage'], ['application_stage_history', 'to_stage']] as [$table, $column]) {
            DB::statement("ALTER TABLE {$table} DROP CONSTRAINT {$table}_{$column}_check, ADD CONSTRAINT {$table}_{$column}_check CHECK ({$column} IN ({$stages}))");
        }
    }
};
