<?php

namespace App\Http\Controllers\TrainingManager;

use App\Http\Controllers\Controller;
use App\Support\TrainingManagerDashboardPresenter;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(TrainingManagerDashboardPresenter $dashboard): Response
    {
        return Inertia::render('app/training-manager/dashboard', $dashboard->present());
    }
}
