<?php

namespace App\Models\Scopes;

use App\Models\AgencyReview;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

/**
 * Leaves out reviews a moderator hid, so every rating and public list skips them by default.
 *
 * @implements Scope<AgencyReview>
 */
class VisibleReviewScope implements Scope
{
    /**
     * @param  Builder<covariant AgencyReview>  $builder
     * @param  AgencyReview  $model
     */
    public function apply(Builder $builder, Model $model): void
    {
        $builder->whereNull($model->qualifyColumn('hidden_at'));
    }
}
