<?php

namespace Database\Seeders;

use App\Models\Batch;
use App\Models\MaterialAssignment;
use App\Models\MaterialFile;
use App\Models\MaterialFolder;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * A small material library (folders, a subfolder, YouTube videos and links) created by the demo training
 * manager and assigned to the demo batch's trainer, so "My Materials" has something to show.
 * Links and videos only, so no files need to exist on disk. Safe to run twice.
 *
 * Run: php artisan db:seed --class=MaterialDemoSeeder
 */
class MaterialDemoSeeder extends Seeder
{
    private const BATCH_NAME = 'German B1 · Morning · Demo';

    private const MANAGER_EMAIL = 'training-manager@demo.bilingualvitae.com';

    /**
     * Folder => [youtube: [title, url], link: [title, url]] items; a nested array under 'children' is a subfolder.
     *
     * @var array<string, array<string, mixed>>
     */
    private const LIBRARY = [
        'B1 Grammar · Demo' => [
            'youtube' => [
                ['Perfekt vs Präteritum', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'],
                ['Konjunktiv II einfach erklärt', 'https://www.youtube.com/watch?v=9bZkp7q19f0'],
            ],
            'link' => [
                ['Deutsche Grammatik online', 'https://www.deutschegrammatik20.de'],
            ],
            'children' => [
                'Übungen' => [
                    'link' => [
                        ['Übungen zum Perfekt', 'https://www.schubert-verlag.de/aufgaben/'],
                        ['Goethe-Institut B1 Modelltest', 'https://www.goethe.de/ins/in/en/prf/prf/gb1.html'],
                    ],
                ],
            ],
        ],
        'Speaking Practice · Demo' => [
            'youtube' => [
                ['Alltag auf Deutsch: Dialoge', 'https://www.youtube.com/watch?v=3JZ_D3ELwOQ'],
            ],
            'link' => [
                ['Deutsche Welle: Nicos Weg', 'https://learngerman.dw.com/en/nicos-weg/c-36519687'],
            ],
        ],
        'Exam Tips · Demo' => [
            'link' => [
                ['Goethe-Zertifikat B1 overview', 'https://www.goethe.de/en/spr/prf/gzb1.html'],
            ],
        ],
    ];

    public function run(): void
    {
        $batch = Batch::query()->where('name', self::BATCH_NAME)->firstOrFail();
        $manager = User::query()->where('email', self::MANAGER_EMAIL)->firstOrFail();

        foreach (self::LIBRARY as $name => $contents) {
            $folder = $this->folder($manager, $name, null, $contents);

            MaterialAssignment::query()->firstOrCreate([
                'assignable_type' => $folder->getMorphClass(),
                'assignable_id' => $folder->id,
                'trainer_id' => $batch->teacher_id,
            ], ['assigned_by' => $manager->id]);
        }
    }

    /**
     * @param  array<string, mixed>  $contents
     */
    private function folder(User $manager, string $name, ?int $parentId, array $contents): MaterialFolder
    {
        $folder = MaterialFolder::query()->firstOrCreate(
            ['parent_id' => $parentId, 'name' => $name],
            ['created_by' => $manager->id],
        );

        foreach (['youtube' => MaterialFile::KIND_YOUTUBE, 'link' => MaterialFile::KIND_LINK] as $key => $kind) {
            foreach ($contents[$key] ?? [] as [$title, $url]) {
                MaterialFile::query()->firstOrCreate(
                    ['folder_id' => $folder->id, 'kind' => $kind, 'display_name' => $title],
                    [
                        'original_name' => $url,
                        'url' => $url,
                        'extension' => $key,
                        'size' => 0,
                        'created_by' => $manager->id,
                    ],
                );
            }
        }

        foreach ($contents['children'] ?? [] as $childName => $childContents) {
            $this->folder($manager, $childName, $folder->id, $childContents);
        }

        return $folder;
    }
}
