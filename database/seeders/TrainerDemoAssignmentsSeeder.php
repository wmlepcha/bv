<?php

namespace Database\Seeders;

use App\Enums\AssignmentStatus;
use App\Enums\AssignmentSubmissionStatus;
use App\Enums\LessonPlanStatus;
use App\Enums\UserRole;
use App\Models\Assignment;
use App\Models\AssignmentBankQuestion;
use App\Models\AssignmentQuestion;
use App\Models\AssignmentSection;
use App\Models\AssignmentSubmission;
use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\LessonPlanEntry;
use App\Models\TestScoreSheet;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;

/**
 * Demo assignments, students and submissions for the local trainer account.
 * Run: php artisan db:seed --class=TrainerDemoAssignmentsSeeder
 */
class TrainerDemoAssignmentsSeeder extends Seeder
{
    private const TRAINER_EMAIL = 'trainer@bilingualvitae.com';

    public function run(): void
    {
        $trainer = User::query()->where('email', self::TRAINER_EMAIL)->firstOrFail();
        $this->seedQuestionBank($trainer);
        $batches = Batch::query()->where('teacher_id', $trainer->id)->orderBy('id')->get();

        if ($batches->isEmpty()) {
            return;
        }

        $main = $batches->first();

        $students = collect(['Mira Tamang', 'Tashi Bhutia', 'Pema Sherpa', 'Dawa Lama', 'Karma Dorji', 'Sonam Rai', 'Nima Gurung', 'Lhakpa Bhutia', 'Ongmu Tamang', 'Tenzin Limbu'])->map(function (string $name, int $i): User {
            return User::query()->updateOrCreate(
                ['email' => 'trainer-demo-student'.($i + 1).'@demo.bilingualvitae.com'],
                [
                    'name' => $name,
                    'password' => Hash::make('password'),
                    'email_verified_at' => now(),
                    'role' => UserRole::Student,
                    'student_number' => 'SK-COI-2026-T'.($i + 1).'00',
                    'state_code' => 'SK',
                    'registration_paid_at' => now(),
                    'registration_expires_at' => now()->addYears(2),
                ],
            );
        });

        foreach ($students as $student) {
            BatchEnrollment::query()->firstOrCreate(['student_id' => $student->id], ['batch_id' => $main->id]);
        }

        $this->seedTestScores($trainer, $main, $students);

        $greetings = $this->assignment($trainer, $main, 'Week 1: Greetings', AssignmentStatus::Published, 'Answer all questions.');
        $this->assignment($trainer, $main, 'Week 2: Numbers and dates', AssignmentStatus::Published, 'Complete before Friday.');
        $this->assignment($trainer, $main, 'Week 3: At the restaurant (draft)', AssignmentStatus::Draft, 'Work in progress.');
        $this->assignment($trainer, $main, 'Reusable: Introduce yourself', AssignmentStatus::Draft, 'Good for any new batch.', template: true);

        if ($batches->count() > 1) {
            $this->assignment($trainer, $batches[1], 'Hiragana basics', AssignmentStatus::Published, 'Write the readings.');
        }

        $this->seedLessonPlan($trainer, $main);

        foreach ($students->take(2) as $i => $student) {
            AssignmentSubmission::query()->firstOrCreate(
                ['assignment_id' => $greetings->id, 'student_id' => $student->id],
                $i === 0
                    ? [
                        'status' => AssignmentSubmissionStatus::Graded,
                        'submitted_at' => now()->subDay(),
                        'auto_score' => 2,
                        'final_score' => 2,
                        'feedback' => 'Good work.',
                        'graded_by' => $trainer->id,
                        'graded_at' => now(),
                    ]
                    : ['status' => AssignmentSubmissionStatus::Submitted, 'submitted_at' => now()->subHours(3)],
            );
        }
    }

    /**
     * Three tests: one finalised, one in progress, one empty. Rows are [Hören, Lesen, Schreiben, Sprechen, remarks].
     *
     * @param  Collection<int, User>  $students
     */
    private function seedTestScores(User $trainer, Batch $batch, Collection $students): void
    {
        $tests = [
            'Internal Test 1' => [true, [
                [8, 9, 7, 8, 'Confident speaker.'], [6, 7, 5, 6, null], [4, 5, 3, 6, 'Needs writing practice.'],
                [9, 9, 8, 9, 'Excellent all round.'], [7, 4, 8, 6, 'Reading is weak.'], [3, 4, 2, 5, 'Extra support needed.'],
                [8, 6, 7, 3, 'Struggles to speak.'], [5, 6, 6, 7, null], [6, 5.5, 7, 8, null], [2, 3, 4, 3, 'Attendance issues.'],
            ]],
            'Internal Test 2' => [false, [
                [8, 8, 7, 9, null], [7, 7, 6, 6, null], [5, 6, 4, 7, 'Improving.'],
                [9, 8, 9, 9, null], [6, 6, 7, 7, null], [4, 3, 5, 4, null],
                [7, 8, 6, 5, null], [6, 7, 7, 8, 'Good progress.'], [5, 5, 6, 6, null], [3, 4, 3, 5, 'Needs extra classes.'],
            ]],
            'Mid-term' => [false, [
                [9, 8, 8, 9, null], [7, 6, 7, 7, null], [6, 5, 5, 7, null],
                [10, 9, 9, 9, 'Top of the class.'], [8, 6, 8, 7, 'Improved in Lesen.'], [5, 4, 4, 6, null],
                [8, 7, 8, 6, null], [6, 7, 6, 8, null], [7, 6, 8, 8, null], [4, 4, 5, 4, 'Still struggling.'],
            ]],
        ];

        foreach ($tests as $name => [$finalised, $marks]) {
            $sheet = TestScoreSheet::query()->firstOrCreate(
                ['batch_id' => $batch->id, 'name' => $name],
                ['created_by' => $trainer->id, 'finalised_at' => $finalised ? now()->subDays(3) : null],
            );

            foreach ($marks as $i => [$horen, $lesen, $schreiben, $sprechen, $remarks]) {
                if (isset($students[$i])) {
                    $sheet->scores()->updateOrCreate(['student_id' => $students[$i]->id], [
                        'horen' => $horen, 'lesen' => $lesen, 'schreiben' => $schreiben, 'sprechen' => $sprechen, 'trainer_remarks' => $remarks,
                    ]);
                }
            }
        }
    }

    private function seedLessonPlan(User $trainer, Batch $batch): void
    {
        if (LessonPlanEntry::query()->where('batch_id', $batch->id)->exists()) {
            return;
        }

        $rows = [
            ['Chapter 1: Begrüßung und Vorstellung. Greetings, introducing yourself; verb sein, W-questions', '1st Nov to 5th Nov', 'Discussion / textbook exercise', LessonPlanStatus::Completed, 'Class enjoyed the role-play.', 'Good pacing.'],
            ['Chapter 2: Zahlen und Uhrzeit. Numbers 1-100, telling the time', '8th Nov to 12th Nov', 'Chart work / ball game', LessonPlanStatus::Completed, null, null],
            ['Chapter 3: Im Restaurant. Ordering food, Akkusativ, modal verbs', '15th Nov to 19th Nov', 'Role-play / online exercises', LessonPlanStatus::NotCompleted, 'Two classes lost to a holiday. Finish modal verbs next week.', 'Please add extra listening practice.'],
            ['Chapter 4: Meine Familie. Possessive articles, family vocabulary', '22nd Nov to 26th Nov', 'Debate / textbook exercise', null, null, null],
        ];

        foreach ($rows as $i => [$chapter, $dates, $methodology, $status, $notes, $remarks]) {
            LessonPlanEntry::query()->create([
                'batch_id' => $batch->id,
                'created_by' => $trainer->id,
                'chapter_details' => $chapter,
                'planned_dates' => $dates,
                'methodology' => $methodology,
                'completion_status' => $status,
                'trainer_notes' => $notes,
                'manager_remarks' => $remarks,
                'sort_order' => $i + 1,
            ]);
        }

        LessonPlanEntry::query()->create([
            'batch_id' => null,
            'created_by' => $trainer->id,
            'chapter_details' => 'Begrüßung und Vorstellung. Greetings, introducing yourself',
            'methodology' => 'Discussion / textbook exercise',
        ]);
    }

    private function assignment(User $trainer, Batch $batch, string $title, AssignmentStatus $status, string $instructions, bool $template = false): Assignment
    {
        $published = $status === AssignmentStatus::Published;

        $assignment = Assignment::query()->withoutGlobalScopes()->firstOrCreate(
            ['batch_id' => $batch->id, 'created_by' => $trainer->id, 'title' => $title],
            [
                'instructions' => $instructions,
                'due_at' => now()->addDays(7),
                'max_score' => 2,
                'status' => $status,
                'is_template' => $template,
                'published_at' => $published ? now()->subDay() : null,
                'approved_by' => $published ? $trainer->id : null,
                'approved_at' => $published ? now()->subDay() : null,
            ],
        );

        if ($assignment->wasRecentlyCreated) {
            $assignment->targets()->create(['scope' => 'batch', 'student_id' => null]);
            $section = AssignmentSection::factory()->create(['assignment_id' => $assignment->id, 'label' => 'A']);

            foreach (['Pick the correct greeting', 'Pick the formal form'] as $order => $prompt) {
                AssignmentQuestion::factory()->create([
                    'assignment_id' => $assignment->id,
                    'section_id' => $section->id,
                    'type' => 'mcq',
                    'prompt' => $prompt,
                    'points' => 1,
                    'sort_order' => $order,
                    'config' => ['options' => ['Option A', 'Option B', 'Option C'], 'correct_index' => 0],
                ]);
            }
        }

        return $assignment;
    }

    /**
     * Reusable German practice questions (text-only types) for the trainer's question bank.
     */
    private function seedQuestionBank(User $trainer): void
    {
        $questions = [
            ['mcq', 'Wie sagt man „Good morning“ auf Deutsch?', 1, ['options' => ['Guten Morgen', 'Gute Nacht', 'Guten Abend', 'Auf Wiedersehen'], 'correct_index' => 0]],
            ['mcq', 'Welche Form ist formell: „Wie heißt du?“ oder „Wie heißen Sie?“', 1, ['options' => ['Wie heißt du?', 'Wie heißen Sie?'], 'correct_index' => 1]],
            ['mcq', 'Welcher Artikel passt: ___ Buch', 1, ['options' => ['der', 'die', 'das'], 'correct_index' => 2]],
            ['fill_in_blank', 'Ich ___ aus Indien.', 1, ['template' => 'Ich ___ aus Indien.', 'hints' => ['kommen'], 'blank_count' => 1, 'model_answers' => ['komme']]],
            ['fill_in_blank', 'Er ___ jeden Tag Deutsch und ___ viele Wörter.', 2, ['template' => 'Er ___ jeden Tag Deutsch und ___ viele Wörter.', 'hints' => ['lernen', 'schreiben'], 'blank_count' => 2, 'model_answers' => ['lernt', 'schreibt']]],
            ['word_reorder', 'Build a sentence: where do you live?', 2, ['tokens' => ['Ich', 'wohne', 'in', 'Gangtok'], 'model_sentence' => 'Ich wohne in Gangtok']],
            ['word_reorder', 'Build a sentence: what are we learning today?', 2, ['tokens' => ['Wir', 'lernen', 'heute', 'Deutsch'], 'model_sentence' => 'Wir lernen heute Deutsch']],
            ['short_text', 'Stellen Sie sich in zwei Sätzen vor (Name, Herkunft, Beruf).', 3, null],
        ];

        foreach ($questions as [$type, $prompt, $points, $config]) {
            AssignmentBankQuestion::query()->updateOrCreate(
                ['user_id' => $trainer->id, 'prompt' => $prompt],
                ['type' => $type, 'points' => $points, 'config' => $config],
            );
        }
    }
}
