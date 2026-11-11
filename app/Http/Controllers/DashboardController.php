<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\RecruiterDashboardPresenter;
use App\Support\StudentDashboardPresenter;
use App\Support\TeacherDashboardPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, StudentDashboardPresenter $presenter, RecruiterDashboardPresenter $recruiterPresenter, TeacherDashboardPresenter $teacherPresenter): Response|RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        if ($user->isSalesTeam()) {
            return redirect('/bv-admin');
        }

        if ($user->isProjectManager()) {
            return redirect()->route('mis.dashboard');
        }

        if ($user->isRecruitmentManager()) {
            return redirect()->route('recruitment-manager.dashboard');
        }

        if ($user->isStudent()) {
            return Inertia::render(
                'app/student/dashboard',
                $presenter->present($user),
            );
        }

        if ($user->isRecruiter() || $user->isEmployee() || $user->isAdmin()) {
            return Inertia::render('app/recruiter/dashboard', $recruiterPresenter->present());
        }

        if ($user->isTeacher()) {
            return Inertia::render('app/teacher/dashboard', $teacherPresenter->present($user));
        }

        return Inertia::render('app/dashboard');
    }
}
