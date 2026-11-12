<?php

namespace App\Support;

use App\Enums\CourseLevel;
use App\Enums\PipelineStage;
use App\Enums\Profession;
use App\Enums\UserRole;
use App\Models\ProjectCandidateStage;
use App\Models\RecruiterProjectCandidate;
use App\Models\StudentLevelHistory;
use App\Models\StudentProfile;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/**
 * Students who have finished a language level, are not placed, and have never been selected for a project,
 * grouped by their highest completed level and by profession.
 */
class WaitingForOfferPresenter
{
    public const PROFESSIONS = ['nursing' => 'Nursing', 'physiotherapy' => 'Physiotherapy', 'other' => 'Other'];

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function all(): Collection
    {
        $shortlisted = RecruiterProjectCandidate::query()->whereNotNull('approved_at')->pluck('student_profile_id')->flip();
        $selected = RecruiterProjectCandidate::query()
            ->whereIn('id', ProjectCandidateStage::query()->where('stage', PipelineStage::Selected)->select('recruiter_project_candidate_id'))
            ->pluck('student_profile_id')->flip();

        return User::query()
            ->where('role', UserRole::Student)
            ->whereHas('studentProfile', fn ($profile) => $profile->where(fn ($q) => $q->whereNull('placement_status')->orWhere('placement_status', '!=', 'hired')))
            ->with(['studentProfile:id,user_id,professions', 'levelHistories' => fn ($histories) => $histories->whereNotNull('completed_on')])
            ->get()
            ->filter(fn (User $user): bool => $user->levelHistories->isNotEmpty() && ! isset($selected[$user->studentProfile->id]))
            ->map(function (User $user) use ($shortlisted): array {
                /** @var StudentLevelHistory $latest */
                $latest = $user->levelHistories->sortByDesc(fn (StudentLevelHistory $history): int => $history->level->rank())->first();
                $isShortlisted = isset($shortlisted[$user->studentProfile->id]);

                return [
                    'id' => $user->studentProfile->id,
                    'name' => $user->name,
                    'student_number' => $user->student_number,
                    'level' => $latest->level->value,
                    'completed_on' => $latest->completed_on->toDateString(),
                    'profession' => $this->profession($user->studentProfile),
                    'status' => $isShortlisted ? 'shortlisted' : 'not_shortlisted',
                ];
            })
            ->sortBy([['level', 'desc'], ['completed_on', 'asc']])
            ->values();
    }

    /**
     * @return array<string, mixed>
     */
    public function index(Request $request): array
    {
        $all = $this->all();
        $filters = [
            'level' => (string) $request->query('level', ''),
            'profession' => (string) $request->query('profession', ''),
            'status' => (string) $request->query('status', ''),
        ];

        return [
            'rows' => $this->filter($all, $filters),
            'filters' => $filters,
            'counts' => collect(CourseLevel::cases())->map(fn (CourseLevel $level): array => [
                'level' => $level->value,
                ...collect(array_keys(self::PROFESSIONS))->mapWithKeys(fn (string $key): array => [
                    $key => $all->where('level', $level->value)->where('profession', $key)->count(),
                ])->all(),
                'total' => $all->where('level', $level->value)->count(),
            ])->values(),
            'professions' => self::PROFESSIONS,
            'total' => $all->count(),
        ];
    }

    /**
     * @return \Generator<int, list<string|null>>
     */
    public function exportRows(Request $request): \Generator
    {
        yield ['Name', 'Student number', 'Level completed', 'Completed on', 'Profession', 'Status'];

        $filters = ['level' => (string) $request->query('level', ''), 'profession' => (string) $request->query('profession', ''), 'status' => (string) $request->query('status', '')];

        foreach ($this->filter($this->all(), $filters) as $row) {
            yield [$row['name'], $row['student_number'], $row['level'], $row['completed_on'], self::PROFESSIONS[$row['profession']], $row['status'] === 'shortlisted' ? 'Shortlisted, no offer' : 'Not shortlisted'];
        }
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $rows
     * @param  array<string, string>  $filters
     * @return Collection<int, array<string, mixed>>
     */
    private function filter(Collection $rows, array $filters): Collection
    {
        return $rows
            ->when($filters['level'] !== '', fn (Collection $c) => $c->where('level', $filters['level']))
            ->when($filters['profession'] !== '', fn (Collection $c) => $c->where('profession', $filters['profession']))
            ->when($filters['status'] !== '', fn (Collection $c) => $c->where('status', $filters['status']))
            ->values();
    }

    private function profession(StudentProfile $profile): string
    {
        $professions = $profile->professions ?? [];

        return match (true) {
            in_array(Profession::NurseRegistration->value, $professions, true) => 'nursing',
            in_array(Profession::Physiotherapist->value, $professions, true) => 'physiotherapy',
            default => 'other',
        };
    }
}
