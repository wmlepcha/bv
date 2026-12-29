<?php

namespace App\Services;

use App\Models\Batch;
use App\Models\BatchEnrollment;
use App\Models\MaterialBatchAssignment;
use App\Models\MaterialFile;
use App\Models\MaterialFolder;
use App\Models\User;
use App\Notifications\MaterialSharedWithBatch;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class MaterialAssignmentService
{
    /**
     * Share a folder with batches (students in those batches), not individual students.
     *
     * @param  list<int>  $batchIds
     */
    public function shareFolderWithBatches(User $actor, MaterialFolder $folder, array $batchIds): void
    {
        $this->assertCanShare($actor);
        $this->syncBatchAssignments($actor, $folder, $batchIds);
    }

    /**
     * Share a file with batches (students in those batches), not individual students.
     *
     * @param  list<int>  $batchIds
     */
    public function shareFileWithBatches(User $actor, MaterialFile $file, array $batchIds): void
    {
        $this->assertCanShare($actor);
        $this->syncBatchAssignments($actor, $file, $batchIds);
    }

    /**
     * Batches the training manager may give materials to.
     *
     * @return list<array{id: int, name: string}>
     */
    public function shareableBatchesFor(User $actor): array
    {
        if ($actor->isTrainingManager()) {
            return Batch::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn (Batch $batch): array => [
                    'id' => $batch->id,
                    'name' => $batch->name,
                ])
                ->all();
        }

        return [];
    }

    /**
     * @return list<int>
     */
    public function sharedBatchIds(MaterialFolder|MaterialFile $assignable): array
    {
        return MaterialBatchAssignment::query()
            ->where('assignable_type', $assignable::class)
            ->where('assignable_id', $assignable->id)
            ->pluck('batch_id')
            ->map(fn ($id): int => (int) $id)
            ->all();
    }

    public function trainerCanAccessFile(User $trainer, MaterialFile $file): bool
    {
        return $trainer->isTeacher() && $this->fileReaches($file, $this->batchIdsFor($trainer));
    }

    public function trainerCanAccessFolder(User $trainer, MaterialFolder $folder): bool
    {
        return $trainer->isTeacher() && $this->folderReaches($folder, $this->batchIdsFor($trainer));
    }

    public function studentCanAccessFolder(User $student, MaterialFolder $folder): bool
    {
        return $student->isStudent() && $this->folderReaches($folder, $this->batchIdsFor($student));
    }

    public function studentCanAccessFile(User $student, MaterialFile $file): bool
    {
        return $student->isStudent() && $this->fileReaches($file, $this->batchIdsFor($student));
    }

    /**
     * Tell the batches that can see a folder that something new is in it, at most once an hour per shared folder.
     */
    public function announceNewContent(MaterialFolder $folder): void
    {
        $current = $folder;

        while ($current !== null) {
            foreach ($this->sharedBatchIds($current) as $batchId) {
                if (Cache::add($this->noticeKey($batchId, $current), true, now()->addHour())) {
                    $this->notifyBatches($current, [$batchId], added: true);
                }
            }

            $current = $current->parent;
        }
    }

    /**
     * @return array{enrolled: bool, folders: list<array<string, mixed>>, files: list<array<string, mixed>>}
     */
    public function materialsForStudent(User $student): array
    {
        $batchIds = $this->batchIdsFor($student);

        if ($batchIds === []) {
            return [
                'enrolled' => false,
                'folders' => [],
                'files' => [],
            ];
        }

        [$folders, $files] = $this->sharedWith($batchIds);

        return [
            'enrolled' => true,
            'folders' => $folders->map(fn (MaterialFolder $folder): array => [
                'id' => $folder->id,
                'name' => $folder->name,
                'type' => 'folder',
            ])->all(),
            'files' => $files->map(fn (MaterialFile $file): array => $this->presentStudentFile($file))->all(),
        ];
    }

    /**
     * @return array{folders: list<array<string, mixed>>, files: list<array<string, mixed>>}
     */
    public function materialsForTrainer(User $trainer): array
    {
        [$folders, $files] = $this->sharedWith($this->batchIdsFor($trainer));

        return [
            'folders' => $folders->map(fn (MaterialFolder $folder): array => [
                'id' => $folder->id,
                'name' => $folder->name,
                'type' => 'folder',
            ])->all(),
            'files' => $files->map(fn (MaterialFile $file): array => [
                'id' => $file->id,
                'name' => $file->display_name,
                'extension' => $file->extension,
                'kind' => $file->kind ?? MaterialFile::KIND_FILE,
                'url' => $file->url,
                'embed_url' => $file->embedUrl(),
                'playlist_items' => $file->isYoutubePlaylist()
                    ? ($file->playlist_items ?? [])
                    : null,
                'folder_name' => $file->folder?->name,
                'created_at' => $file->created_at?->toIso8601String(),
                'type' => 'file',
            ])->all(),
        ];
    }

    /**
     * Folders and loose files shared with any of these batches.
     *
     * @param  list<int>  $batchIds
     * @return array{0: Collection<int, MaterialFolder>, 1: Collection<int, MaterialFile>}
     */
    private function sharedWith(array $batchIds): array
    {
        $assigned = MaterialBatchAssignment::query()
            ->whereIn('batch_id', $batchIds)
            ->with('assignable')
            ->get()
            ->map(fn (MaterialBatchAssignment $assignment) => $assignment->assignable)
            ->filter();

        /** @var Collection<int, MaterialFolder> $folders */
        $folders = $assigned->filter(fn ($item): bool => $item instanceof MaterialFolder)->unique('id')->values();
        $folderIds = $folders->pluck('id')->all();

        /** @var Collection<int, MaterialFile> $files */
        $files = $assigned
            ->filter(function ($item) use ($folderIds): bool {
                if (! $item instanceof MaterialFile) {
                    return false;
                }

                // Hide files already covered by a shared ancestor folder.
                for ($folder = $item->folder; $folder !== null; $folder = $folder->parent) {
                    if (in_array($folder->id, $folderIds, true)) {
                        return false;
                    }
                }

                return true;
            })
            ->unique('id')
            ->values();

        return [$folders, $files];
    }

    private function assertCanShare(User $actor): void
    {
        abort_unless($actor->isTrainingManager(), 403);
    }

    /**
     * @param  list<int>  $batchIds
     */
    private function syncBatchAssignments(User $actor, MaterialFolder|MaterialFile $assignable, array $batchIds): void
    {
        $batchIds = array_values(array_unique(array_map('intval', $batchIds)));

        $validCount = Batch::query()->whereIn('id', $batchIds)->where('is_active', true)->count();

        if ($validCount !== count($batchIds)) {
            throw ValidationException::withMessages([
                'batch_ids' => 'One or more selected batches are invalid.',
            ]);
        }

        $existing = MaterialBatchAssignment::query()
            ->where('assignable_type', $assignable::class)
            ->where('assignable_id', $assignable->id)
            ->pluck('batch_id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        $toAdd = array_diff($batchIds, $existing);
        $toRemove = array_diff($existing, $batchIds);

        if ($toRemove !== []) {
            MaterialBatchAssignment::query()
                ->where('assignable_type', $assignable::class)
                ->where('assignable_id', $assignable->id)
                ->whereIn('batch_id', $toRemove)
                ->delete();
        }

        foreach ($toAdd as $batchId) {
            MaterialBatchAssignment::query()->create([
                'assignable_type' => $assignable::class,
                'assignable_id' => $assignable->id,
                'batch_id' => $batchId,
                'assigned_by' => $actor->id,
            ]);
        }

        if ($toAdd !== []) {
            foreach ($toAdd as $batchId) {
                Cache::put($this->noticeKey($batchId, $assignable), true, now()->addHour());
            }

            $this->notifyBatches($assignable, array_values($toAdd));
        }
    }

    /**
     * Notify the students and trainer of each batch.
     *
     * @param  list<int>  $batchIds
     */
    private function notifyBatches(MaterialFolder|MaterialFile $assignable, array $batchIds, bool $added = false): void
    {
        $title = $this->materialTitle($assignable);
        $type = $assignable instanceof MaterialFolder ? 'folder' : 'item';

        foreach (Batch::query()->whereIn('id', $batchIds)->get() as $batch) {
            $userIds = BatchEnrollment::query()
                ->where('batch_id', $batch->id)
                ->pluck('student_id')
                ->push($batch->teacher_id);

            Notification::send(
                User::query()->whereIn('id', $userIds)->get(),
                new MaterialSharedWithBatch($title, $batch->name, $type, $added),
            );
        }
    }

    private function noticeKey(int $batchId, MaterialFolder|MaterialFile $assignable): string
    {
        return 'material-notice:'.$batchId.':'.$assignable->getMorphClass().':'.$assignable->id;
    }

    private function materialTitle(MaterialFolder|MaterialFile $assignable): string
    {
        if ($assignable instanceof MaterialFolder) {
            return $assignable->name;
        }

        return $assignable->display_name ?: $assignable->original_name ?: 'Untitled';
    }

    /**
     * @param  list<int>  $batchIds
     */
    private function fileReaches(MaterialFile $file, array $batchIds): bool
    {
        return $this->isSharedDirectly($file, $batchIds)
            || ($file->folder !== null && $this->folderReaches($file->folder, $batchIds));
    }

    /**
     * Whether the folder, or any folder above it, is shared with one of the batches.
     *
     * @param  list<int>  $batchIds
     */
    private function folderReaches(MaterialFolder $folder, array $batchIds): bool
    {
        for ($current = $folder; $current !== null; $current = $current->parent) {
            if ($this->isSharedDirectly($current, $batchIds)) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  list<int>  $batchIds
     */
    private function isSharedDirectly(MaterialFolder|MaterialFile $assignable, array $batchIds): bool
    {
        return MaterialBatchAssignment::query()
            ->where('assignable_type', $assignable::class)
            ->where('assignable_id', $assignable->id)
            ->whereIn('batch_id', $batchIds)
            ->exists();
    }

    /**
     * A student sees their own batch; a trainer sees every batch they teach.
     *
     * @return list<int>
     */
    private function batchIdsFor(User $user): array
    {
        if ($user->isTeacher()) {
            return array_values($user->teachingBatches()->pluck('id')->map(fn ($id): int => (int) $id)->all());
        }

        $batchId = $user->isStudent() ? $user->batchEnrollment?->batch_id : null;

        return $batchId === null ? [] : [(int) $batchId];
    }

    /**
     * @return array<string, mixed>
     */
    public function presentStudentFile(MaterialFile $file): array
    {
        return [
            'id' => $file->id,
            'name' => $file->display_name,
            'extension' => $file->extension,
            'kind' => $file->kind ?? MaterialFile::KIND_FILE,
            'url' => $file->url,
            'embed_url' => $file->embedUrl(),
            'playlist_items' => $file->isYoutubePlaylist()
                ? ($file->playlist_items ?? [])
                : null,
            'preview_url' => $file->isFile() ? route('student.study-bank.files.preview', $file) : null,
            'folder_name' => $file->folder?->name,
            'created_at' => $file->created_at?->toIso8601String(),
            'type' => 'file',
        ];
    }
}
