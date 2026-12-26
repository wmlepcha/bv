<?php

namespace Tests\Feature\Assignments;

use App\Models\Assignment;
use App\Models\AssignmentBankQuestion;
use App\Models\Batch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class QuestionBankTest extends TestCase
{
    use RefreshDatabase;

    public function test_every_question_type_can_be_saved_to_the_bank(): void
    {
        Storage::fake('local');
        $teacher = User::factory()->teacher()->create();
        $post = fn (array $data) => $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), $data)->assertSessionHasNoErrors();

        $post(['type' => 'mcq', 'prompt' => 'Hallo?', 'points' => 2, 'options' => ['Ja', 'Nein'], 'correct_index' => 1]);
        $post(['type' => 'short_text', 'prompt' => 'Schreiben Sie.']);
        $post(['type' => 'fill_in_blank', 'prompt' => 'Ich ___ Anna.', 'template' => 'Ich ___ Anna.', 'hints' => ['sein'], 'model_answers' => [['bin']]]);
        $post(['type' => 'word_reorder', 'prompt' => 'Ordnen', 'tokens' => ['Ich', 'bin', 'Anna'], 'model_sentence' => 'Ich bin Anna']);
        $post(['type' => 'link', 'prompt' => 'Video', 'url' => 'https://example.com/v']);
        $post(['type' => 'pdf', 'prompt' => 'Lesen', 'media' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf')]);
        $post(['type' => 'image', 'prompt' => 'Bild', 'media' => UploadedFile::fake()->image('a.png')]);
        $post(['type' => 'audio', 'prompt' => 'Hören', 'media' => UploadedFile::fake()->create('a.mp3', 10, 'audio/mpeg')]);

        $this->assertSame(8, AssignmentBankQuestion::query()->count());
        $this->assertSame(['bin'], AssignmentBankQuestion::query()->where('type', 'fill_in_blank')->first()->config['model_answers'][0]);

        $media = AssignmentBankQuestion::query()->whereIn('type', ['pdf', 'image', 'audio'])->get();
        $this->assertCount(3, $media);
        foreach ($media as $item) {
            Storage::disk('local')->assertExists($item->config['path']);
            $this->assertStringStartsWith("assignments/bank-{$teacher->id}/questions/", $item->config['path']);
        }
    }

    public function test_invalid_questions_are_rejected(): void
    {
        $teacher = User::factory()->teacher()->create();

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), ['type' => 'mcq', 'prompt' => 'x', 'options' => ['only one'], 'correct_index' => 0])
            ->assertSessionHasErrors('options');
        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), ['type' => 'audio', 'prompt' => 'x'])
            ->assertSessionHasErrors('media');
        $this->assertSame(0, AssignmentBankQuestion::query()->count());
    }

    public function test_bank_is_offered_on_the_assignment_form_and_stays_private(): void
    {
        $teacher = User::factory()->teacher()->create();
        AssignmentBankQuestion::factory()->create(['user_id' => $teacher->id]);
        AssignmentBankQuestion::factory()->create();

        $this->actingAs($teacher)->get(route('teacher.assignments.create'))
            ->assertInertia(fn ($page) => $page->has('questionBank', 1)->where('questionBank.0.type', 'mcq')->has('questionBank.0.bank_id'));
        $this->actingAs($teacher)->get(route('teacher.assignments.question-bank'))
            ->assertInertia(fn ($page) => $page->component('app/teacher/assignments/question-bank')->has('questionBank', 1));
    }

    public function test_a_trainer_can_edit_their_own_banked_question_but_not_anothers(): void
    {
        Storage::fake('local');
        $teacher = User::factory()->teacher()->create();
        $mcq = AssignmentBankQuestion::factory()->create(['user_id' => $teacher->id]);
        $other = AssignmentBankQuestion::factory()->create();

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.update', $mcq), [
            'type' => 'mcq', 'prompt' => 'Neu', 'points' => 3, 'options' => ['x', 'y', 'z'], 'correct_index' => 2,
        ])->assertSessionHasNoErrors();

        $mcq->refresh();
        $this->assertSame('Neu', $mcq->prompt);
        $this->assertSame(3, $mcq->points);
        $this->assertSame(['x', 'y', 'z'], $mcq->config['options']);
        $this->assertSame(2, $mcq->config['correct_index']);

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.update', $other), [
            'type' => 'mcq', 'prompt' => 'Hack', 'options' => ['a', 'b'], 'correct_index' => 0,
        ])->assertForbidden();

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), [
            'type' => 'audio', 'prompt' => 'Hören', 'media' => UploadedFile::fake()->create('a.mp3', 10, 'audio/mpeg'),
        ]);
        $audio = AssignmentBankQuestion::query()->where('type', 'audio')->firstOrFail();
        $oldPath = $audio->config['path'];

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.update', $audio), [
            'type' => 'audio', 'prompt' => 'Hören 2', 'existing_media_path' => $oldPath,
        ])->assertSessionHasNoErrors();
        $this->assertSame($oldPath, $audio->refresh()->config['path']);

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.update', $audio), [
            'type' => 'audio', 'prompt' => 'Hören 3', 'media' => UploadedFile::fake()->create('b.mp3', 10, 'audio/mpeg'),
        ])->assertSessionHasNoErrors();
        $audio->refresh();
        $this->assertNotSame($oldPath, $audio->config['path']);
        Storage::disk('local')->assertMissing($oldPath);
        Storage::disk('local')->assertExists($audio->config['path']);
    }

    public function test_a_banked_media_question_is_copied_into_a_new_assignment(): void
    {
        Storage::fake('local');
        $teacher = User::factory()->teacher()->create();
        $batch = Batch::factory()->create(['teacher_id' => $teacher->id]);

        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), [
            'type' => 'audio', 'prompt' => 'Hören', 'media' => UploadedFile::fake()->create('a.mp3', 10, 'audio/mpeg'),
        ]);
        $banked = AssignmentBankQuestion::query()->firstOrFail();

        $this->actingAs($teacher)->post(route('teacher.assignments.store'), [
            'batch_id' => $batch->id,
            'title' => 'From bank',
            'target_type' => 'batch',
            'publish' => false,
            'sections' => [['label' => 'A', 'questions' => [[
                'type' => 'audio',
                'prompt' => 'Hören',
                'points' => 1,
                'existing_media_path' => $banked->config['path'],
                'media_original_name' => $banked->config['original_name'],
            ]]]],
        ])->assertSessionHasNoErrors();

        $question = Assignment::query()->where('title', 'From bank')->firstOrFail()->questions()->firstOrFail();
        $this->assertNotSame($banked->config['path'], $question->mediaPath());
        Storage::disk('local')->assertExists($question->mediaPath());
        Storage::disk('local')->assertExists($banked->config['path']);
    }

    public function test_deleting_removes_the_file_and_only_the_owner_can_delete(): void
    {
        Storage::fake('local');
        $teacher = User::factory()->teacher()->create();
        $this->actingAs($teacher)->post(route('teacher.assignments.question-bank.store'), [
            'type' => 'pdf', 'prompt' => 'Lesen', 'media' => UploadedFile::fake()->create('a.pdf', 10, 'application/pdf'),
        ]);
        $banked = AssignmentBankQuestion::query()->firstOrFail();

        $this->actingAs(User::factory()->teacher()->create())
            ->delete(route('teacher.assignments.question-bank.destroy', $banked))->assertForbidden();

        $this->actingAs($teacher)->delete(route('teacher.assignments.question-bank.destroy', $banked))->assertRedirect();
        $this->assertSame(0, AssignmentBankQuestion::query()->count());
        Storage::disk('local')->assertMissing($banked->config['path']);
    }
}
