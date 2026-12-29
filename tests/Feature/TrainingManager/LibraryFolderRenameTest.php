<?php

namespace Tests\Feature\TrainingManager;

use App\Models\Batch;
use App\Models\MaterialFolder;
use App\Models\User;
use App\Services\MaterialAssignmentService;
use App\Services\MaterialLibraryService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LibraryFolderRenameTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    private MaterialLibraryService $library;

    protected function setUp(): void
    {
        parent::setUp();

        $this->manager = User::factory()->trainingManager()->create();
        $this->library = app(MaterialLibraryService::class);
    }

    private function rename(MaterialFolder $folder, string $name)
    {
        return $this->actingAs($this->manager)
            ->put(route('training-manager.library.folders.rename', $folder), ['name' => $name]);
    }

    public function test_a_root_folder_can_be_renamed(): void
    {
        $folder = $this->library->createFolder($this->manager, 'A1');

        $this->rename($folder, '  A1 Basics ')->assertRedirect(route('training-manager.library.index'));

        $this->assertSame('A1 Basics', $folder->fresh()->name);
    }

    public function test_a_subfolder_can_be_renamed_and_returns_to_its_parent(): void
    {
        $parent = $this->library->createFolder($this->manager, 'A1');
        $child = $this->library->createFolder($this->manager, 'Week 1', $parent->id);

        $this->rename($child, 'Week One')->assertRedirect(route('training-manager.library.index', ['folder' => $parent->id]));

        $this->assertSame('Week One', $child->fresh()->name);
        $this->assertSame($parent->id, $child->fresh()->parent_id);
    }

    public function test_a_sibling_with_the_same_name_is_rejected(): void
    {
        $this->library->createFolder($this->manager, 'A1');
        $other = $this->library->createFolder($this->manager, 'B1');

        $this->rename($other, 'A1')->assertSessionHasErrors('name');

        $this->assertSame('B1', $other->fresh()->name);
    }

    public function test_the_same_name_is_allowed_under_a_different_parent(): void
    {
        $a = $this->library->createFolder($this->manager, 'A1');
        $b = $this->library->createFolder($this->manager, 'B1');
        $this->library->createFolder($this->manager, 'Week 1', $a->id);
        $other = $this->library->createFolder($this->manager, 'Week 2', $b->id);

        $this->rename($other, 'Week 1')->assertSessionHasNoErrors();

        $this->assertSame('Week 1', $other->fresh()->name);
    }

    public function test_keeping_the_name_or_changing_only_its_case_is_accepted(): void
    {
        $folder = $this->library->createFolder($this->manager, 'a1');

        $this->rename($folder, 'a1')->assertSessionHasNoErrors();
        $this->rename($folder, 'A1')->assertSessionHasNoErrors();

        $this->assertSame('A1', $folder->fresh()->name);
    }

    public function test_blank_and_overlong_names_are_rejected(): void
    {
        $folder = $this->library->createFolder($this->manager, 'A1');

        $this->rename($folder, '')->assertSessionHasErrors('name');
        $this->rename($folder, str_repeat('x', 256))->assertSessionHasErrors('name');

        $this->assertSame('A1', $folder->fresh()->name);
    }

    public function test_renaming_keeps_trainer_access(): void
    {
        $trainer = User::factory()->teacher()->create();
        $folder = $this->library->createFolder($this->manager, 'A1');
        $batch = Batch::factory()->create(['teacher_id' => $trainer->id, 'is_active' => true]);
        app(MaterialAssignmentService::class)->shareFolderWithBatches($this->manager, $folder, [$batch->id]);

        $this->rename($folder, 'A1 Renamed');

        $this->assertTrue(app(MaterialAssignmentService::class)->trainerCanAccessFolder($trainer, $folder->fresh()));
    }

    public function test_trainers_and_students_cannot_rename_folders(): void
    {
        $folder = $this->library->createFolder($this->manager, 'A1');

        foreach ([User::factory()->teacher()->create(), User::factory()->student()->paid()->create()] as $user) {
            $this->actingAs($user)
                ->put(route('training-manager.library.folders.rename', $folder), ['name' => 'Hacked'])
                ->assertForbidden();
        }

        $this->assertSame('A1', $folder->fresh()->name);
    }
}
