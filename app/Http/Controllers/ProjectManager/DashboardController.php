<?php

namespace App\Http\Controllers\ProjectManager;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(): Response
    {
        return Inertia::render('app/project-manager/dashboard');
    }
}
