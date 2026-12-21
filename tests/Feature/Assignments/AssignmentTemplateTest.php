<?php

namespace Tests\Feature\Assignments;

use App\Models\Assignment;
use App\Models\AssignmentQuestion;
use App\Models\AssignmentSection;
use App\Models\Batch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AssignmentTemplateTest extends TestCase
{
    use RefreshDatabase;

    private function sourceFor(User $teacher): Assignment
    {
        $batch = Batch::factory()->create(['teacher_id' => $teacher->id]);
        $assignment = Assignment::factory()->published()->create([
            'batch_id' => $batch->id,
            'created_by' => $teacher->id,
            'title' => 'Greetings',
        ]);
        $section = AssignmentSection::factory()->create(['assignment_id' => $assignment->id, 'label' => 'A']);
        AssignmentQuestion::factory()->create([
            'assignment_id' => $assignment->id,
            'section_id' => $section->id,
            'type' => 'mcq',
            'config' => ['options' => ['Ja', 'Nein'], 'correct_index' => 0],
        ]);

        return $assignment->fresh();
    }

    public function test_teacher_can_save_template_and_it_stays_out_of_normal_lists(): void
    {
        $teacher = User::factory()->teacher()->create();
        $source = $this->sourceFor($teacher);

        $this->actingAs($teacher)
            ->post(route('teacher.assignments.template.store', $source))
            ->assertRedirect(route('teacher.assignments.index', ['status' => 'template']));

        $template = Assignment::withoutGlobalScopes()->where('is_template', true)->firstOrFail();
        $this->assertSame(1, $template->questions()->count());
        $this->assertSame(1, Assignment::query()->count());
        $this->assertSame(0, $source->batch->assignments()->where('is_template', true)->count());

        $this->actingAs($teacher)
            ->get(route('teacher.assignments.index'))
            ->assertInertia(fn ($page) => $page->has('assignments', 2));
    }

    public function test_template_is_private_to_its_creator(): void
    {
        $teacher = User::factory()->teacher()->create();
        $other = User::factory()->teacher()->create();
        $this->actingAs($teacher)->post(route('teacher.assignments.template.store', $this->sourceFor($teacher)));
        $template = Assignment::withoutGlobalScopes()->where('is_template', true)->firstOrFail();

        $this->actingAs($other)->get(route('teacher.assignments.show', $template))->assertForbidden();
        $this->actingAs($other)->delete(route('teacher.assignments.template.destroy', $template))->assertForbidden();
        $this->actingAs($other)
            ->get(route('teacher.assignments.index'))
            ->assertInertia(fn ($page) => $page->has('assignments', 0));
    }

    public function test_teacher_can_use_and_delete_template(): void
    {
        $teacher = User::factory()->teacher()->create();
        $this->actingAs($teacher)->post(route('teacher.assignments.template.store', $this->sourceFor($teacher)));
        $template = Assignment::withoutGlobalScopes()->where('is_template', true)->firstOrFail();

        $this->actingAs($teacher)->get(route('teacher.assignments.duplicate', $template))->assertOk();

        $this->actingAs($teacher)
            ->delete(route('teacher.assignments.template.destroy', $template))
            ->assertRedirect();
        $this->assertNull(Assignment::withoutGlobalScopes()->find($template->id));
    }
}
