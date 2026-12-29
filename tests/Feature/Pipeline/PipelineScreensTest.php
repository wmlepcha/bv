<?php

namespace Tests\Feature\Pipeline;

use App\Enums\PipelineStage;
use App\Models\RecruiterProject;
use App\Models\RecruiterProjectCandidate;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PipelineScreensTest extends TestCase
{
    use RefreshDatabase;

    private function mis(string $path): string
    {
        return 'https://'.config('mis.domain').$path;
    }

    private function approved(?RecruiterProject $project = null): RecruiterProjectCandidate
    {
        return RecruiterProjectCandidate::factory()
            ->for($project ?? RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')
            ->approved()
            ->create();
    }

    public function test_only_approved_candidates_of_finalized_projects_are_listed(): void
    {
        $listed = $this->approved();
        RecruiterProjectCandidate::factory()->for(RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')->create();
        RecruiterProjectCandidate::factory()->approved()->create();

        $this->actingAs(User::factory()->projectManager()->create())
            ->get($this->mis('/pipeline'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/pipeline/index')
                ->has('rows', 1)
                ->where('rows.0.id', $listed->id)
                ->where('rows.0.stage_label', 'Shortlisted')
                ->where('urls.index', route('mis.pipeline.index')));
    }

    public function test_list_filters_by_stage_project_and_search(): void
    {
        $first = $this->approved();
        $second = $this->approved();
        $second->update(['pipeline_stage' => PipelineStage::Joined]);
        $first->studentProfile->user->update(['name' => 'Anita Rai']);

        $manager = User::factory()->projectManager()->create();

        $this->actingAs($manager)->get($this->mis('/pipeline?stage=joined'))
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $second->id));

        $this->actingAs($manager)->get($this->mis('/pipeline?stage=none'))
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $first->id));

        $this->actingAs($manager)->get($this->mis('/pipeline?project='.$second->recruiter_project_id))
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $second->id));

        $this->actingAs($manager)->get($this->mis('/pipeline?search=Anita'))
            ->assertInertia(fn (Assert $page) => $page->has('rows', 1)->where('rows.0.id', $first->id));
    }

    public function test_stage_tab_counts_ignore_the_stage_filter(): void
    {
        $this->approved();
        $this->approved()->update(['pipeline_stage' => PipelineStage::Joined]);

        $this->actingAs(User::factory()->projectManager()->create())->get($this->mis('/pipeline?stage=joined'))
            ->assertInertia(fn (Assert $page) => $page
                ->has('rows', 1)
                ->where('counts.none', 1)
                ->where('counts.joined', 1));
    }

    public function test_screens_never_carry_contact_or_identity_details(): void
    {
        $candidate = $this->approved();
        $user = $candidate->studentProfile->user;
        $candidate->studentProfile->update(['mobile_whatsapp' => '9876500011', 'passport_or_id_number' => 'ZZ1234567']);
        $user->update(['email' => 'private.person@example.test']);

        $manager = User::factory()->projectManager()->create();

        foreach (['/pipeline', '/pipeline/'.$candidate->id] as $path) {
            $body = $this->actingAs($manager)->get($this->mis($path))->assertOk()->getContent();

            $this->assertStringNotContainsString('9876500011', $body);
            $this->assertStringNotContainsString('ZZ1234567', $body);
            $this->assertStringNotContainsString('private.person@example.test', $body);
        }
    }

    public function test_project_manager_records_and_removes_a_stage(): void
    {
        $candidate = $this->approved();
        $manager = User::factory()->projectManager()->create();

        $this->actingAs($manager)
            ->put($this->mis('/pipeline/'.$candidate->id.'/stages/interview_done'), ['occurred_on' => '2026-11-03', 'outcome' => 'passed', 'notes' => 'Strong interview'])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $this->assertSame(PipelineStage::InterviewDone, $candidate->fresh()->pipeline_stage);

        $this->actingAs($manager)->get($this->mis('/pipeline/'.$candidate->id))
            ->assertInertia(fn (Assert $page) => $page
                ->component('app/pipeline/show')
                ->has('timeline', 1)
                ->where('timeline.0.stage', 'interview_done')
                ->where('timeline.0.recorded_by', $manager->name)
                ->where('urls.stage_base', route('mis.pipeline.show', $candidate)));

        $this->actingAs($manager)->delete($this->mis('/pipeline/'.$candidate->id.'/stages/interview_done'))->assertRedirect();

        $this->assertNull($candidate->fresh()->pipeline_stage);
    }

    public function test_rule_violations_come_back_as_a_form_error(): void
    {
        $candidate = $this->approved();

        $this->actingAs(User::factory()->projectManager()->create())
            ->put($this->mis('/pipeline/'.$candidate->id.'/stages/joined'), ['occurred_on' => '2026-11-03'])
            ->assertSessionHasErrors('stage');

        $this->assertNull($candidate->fresh()->pipeline_stage);
    }

    public function test_input_is_validated(): void
    {
        $candidate = $this->approved();
        $manager = User::factory()->projectManager()->create();
        $url = $this->mis('/pipeline/'.$candidate->id.'/stages/interview_done');

        $this->actingAs($manager)->put($url, [])->assertSessionHasErrors('occurred_on');
        $this->actingAs($manager)->put($url, ['occurred_on' => 'tomorrow-ish'])->assertSessionHasErrors('occurred_on');
        $this->actingAs($manager)->put($url, ['occurred_on' => '2026-11-03', 'outcome' => 'maybe'])->assertSessionHasErrors('outcome');
        $this->actingAs($manager)->put($url, ['occurred_on' => '2026-11-03', 'notes' => str_repeat('x', 1001)])->assertSessionHasErrors('notes');
    }

    public function test_unknown_stage_and_unapproved_candidate_are_not_found(): void
    {
        $candidate = $this->approved();
        $unapproved = RecruiterProjectCandidate::factory()->for(RecruiterProject::factory()->state(['finalized_at' => now()]), 'project')->create();
        $manager = User::factory()->projectManager()->create();

        $this->actingAs($manager)->put($this->mis('/pipeline/'.$candidate->id.'/stages/teleported'), ['occurred_on' => '2026-11-03'])->assertNotFound();
        $this->actingAs($manager)->get($this->mis('/pipeline/'.$unapproved->id))->assertNotFound();
    }

    public function test_recruitment_manager_uses_the_same_screens_on_the_main_site(): void
    {
        $candidate = $this->approved();
        $manager = User::factory()->recruitmentManager()->create();

        $this->actingAs($manager)->get('https://bilingualvitae.test/recruitment-manager/pipeline')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('app/pipeline/index')->where('urls.index', route('recruitment-manager.pipeline.index')));

        $this->actingAs($manager)
            ->put('https://bilingualvitae.test/recruitment-manager/pipeline/'.$candidate->id.'/stages/interview_scheduled', ['occurred_on' => '2026-11-10'])
            ->assertSessionHasNoErrors();

        $this->assertSame(PipelineStage::InterviewScheduled, $candidate->fresh()->pipeline_stage);
        $this->assertSame($manager->id, $candidate->stages()->first()->recorded_by);
    }

    public function test_other_roles_and_guests_are_kept_out(): void
    {
        $candidate = $this->approved();

        $this->get($this->mis('/pipeline'))->assertRedirect(route('mis.login'));

        foreach ([User::factory()->recruiter()->create(), User::factory()->admin()->create(), User::factory()->teacher()->create(), User::factory()->student()->create(), User::factory()->trainingManager()->create()] as $user) {
            $this->actingAs($user)->get('https://bilingualvitae.test/recruitment-manager/pipeline')->assertForbidden();
            $this->actingAs($user)->get($this->mis('/pipeline'))->assertForbidden();
            $this->actingAs($user)->put($this->mis('/pipeline/'.$candidate->id.'/stages/interview_scheduled'), ['occurred_on' => '2026-11-03'])->assertForbidden();
        }

        $this->assertNull($candidate->fresh()->pipeline_stage);
        $this->get('https://bilingualvitae.test/pipeline')->assertNotFound();
    }
}
