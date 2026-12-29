<?php

namespace Tests\Feature;

use App\Models\Batch;
use App\Models\MaterialFile;
use App\Models\MaterialFolder;
use App\Models\User;
use Database\Seeders\MaterialDemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MaterialDemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeds_materials_visible_to_the_trainer_once(): void
    {
        $teacher = User::factory()->teacher()->create();
        User::factory()->trainingManager()->create(['email' => 'training-manager@demo.bilingualvitae.com']);
        Batch::factory()->create(['name' => 'German B1 · Morning · Demo', 'teacher_id' => $teacher->id]);

        $this->seed(MaterialDemoSeeder::class);
        $files = MaterialFile::query()->count();
        $folders = MaterialFolder::query()->count();
        $this->seed(MaterialDemoSeeder::class);

        $this->assertSame($files, MaterialFile::query()->count());
        $this->assertSame($folders, MaterialFolder::query()->count());
        $this->assertGreaterThan(0, $files);

        $this->actingAs($teacher)->get(route('teacher.materials.index'))->assertOk();
        $this->assertDatabaseHas('material_batch_assignments', ['batch_id' => Batch::query()->value('id')]);
    }
}
