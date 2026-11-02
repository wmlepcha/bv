<?php

namespace App\Services;

use App\Models\StudentProfile;
use App\Models\User;
use App\Support\VitaeData;

/**
 * How complete a student's CV is, as the eight sections of the CV editor. The editor shows the same score live
 * while typing (`completionPercent` in resources/js/app/pages/student/cv.tsx), so keep the two in step.
 */
class CvCompletionService
{
    /**
     * @return array{percent: int, sections: list<array{label: string, done: bool}>}
     */
    public function for(User $user, ?StudentProfile $profile): array
    {
        $vitae = VitaeData::normalize($profile?->vitae_data);

        $activity = collect([...$vitae['seminars'], ...$vitae['presentations'], ...$vitae['publications']]);

        $sections = [
            'Personal details' => filled($user->first_name) && filled($user->last_name)
                && filled($profile?->date_of_birth) && filled($profile?->place_of_birth)
                && filled($profile?->civil_status) && filled($profile?->gender)
                && filled($profile?->passport_photo_path),
            'Contact' => filled($profile?->mobile_whatsapp) && filled($profile?->current_address) && filled($profile?->permanent_address),
            'Certification' => collect($vitae['certifications'])->contains(fn (array $item): bool => filled($item['name'] ?? null))
                || collect($vitae['licenses'])->contains(fn (array $item): bool => filled($item['title'] ?? null)),
            'Experience' => $vitae['is_newbie']
                || collect($vitae['experiences'])->contains(fn (array $job): bool => filled($job['organization'] ?? null) && filled($job['designation'] ?? null)),
            'Languages' => collect($vitae['bilingual'])->filter(fn (array $entry): bool => filled($entry['language'] ?? null))->count() >= 2,
            'Qualification' => collect($vitae['qualifications'])->contains(fn (array $item): bool => filled($item['title'] ?? null)),
            'Seminars and training' => $activity->contains(fn (array $item): bool => filled($item['topic'] ?? null))
                || collect($vitae['trainings'])->contains(fn (array $item): bool => filled($item['topic'] ?? null)),
            'Introduction and skills' => filled($profile?->introduction) && ! empty($profile?->skills),
        ];

        $done = count(array_filter($sections));

        return [
            'percent' => (int) round($done / count($sections) * 100),
            'sections' => array_map(
                fn (string $label, bool $isDone): array => ['label' => $label, 'done' => $isDone],
                array_keys($sections),
                array_values($sections),
            ),
        ];
    }

    /**
     * Remember the day the CV first reached 100%, and forget it again if it later drops below.
     */
    public function syncCompletedAt(User $user, StudentProfile $profile): void
    {
        $complete = $this->for($user, $profile)['percent'] === 100;

        if ($complete && $profile->cv_completed_at === null) {
            $profile->forceFill(['cv_completed_at' => now()])->save();
        } elseif (! $complete && $profile->cv_completed_at !== null) {
            $profile->forceFill(['cv_completed_at' => null])->save();
        }
    }
}
