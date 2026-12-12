<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\Overview\BuildPlatformOverviewAction;
use App\Actions\Overview\BuildSystemOverviewAction;
use App\Http\Controllers\Controller;
use App\Support\DashboardOverview;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OverviewController extends Controller
{
    public function __construct(
        private BuildPlatformOverviewAction $overview,
        private BuildSystemOverviewAction $systemOverview,
    ) {}

    public function index(Request $request): Response
    {
        $user = $request->user();

        if ($user === null) {
            abort(403);
        }

        $component = DashboardOverview::componentFor($user);

        if ($component === null) {
            abort(403);
        }

        $props = $component === 'dashboard/overview/system'
            ? ['overview' => $this->systemOverview->execute()]
            : ['overview' => $this->overview->execute($user, $request->integer('period', BuildPlatformOverviewAction::DEFAULT_PERIOD))];

        return Inertia::render($component, $props);
    }
}
