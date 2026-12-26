<?php

namespace App\Services;

use App\Enums\AssignmentQuestionType;
use App\Models\AssignmentBankQuestion;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AssignmentQuestionBankService
{
    public function __construct(
        private readonly AssignmentService $assignments,
        private readonly AssignmentQuestionMediaService $media,
    ) {}

    /**
     * @param  array<string, mixed>  $data  A validated question, as the worksheet builder submits it.
     */
    public function save(User $user, array $data, ?UploadedFile $upload = null): AssignmentBankQuestion
    {
        $type = AssignmentQuestionType::from($data['type']);

        return AssignmentBankQuestion::query()->create([
            'user_id' => $user->id,
            'type' => $type,
            'prompt' => $data['prompt'],
            'points' => (int) ($data['points'] ?? 1),
            'config' => $type->isMediaItem()
                ? $this->mediaConfig($user->id, $type, $data, $upload)
                : $this->assignments->plainQuestionConfig($type, $data),
        ]);
    }

    /**
     * Edit a saved question. Its type is fixed; a media file is only replaced when a new one is uploaded.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(AssignmentBankQuestion $question, array $data, ?UploadedFile $upload = null): void
    {
        $type = $question->type;
        $oldPath = $question->asQuestion()->mediaPath();

        if ($type->isMediaFile() && $upload === null) {
            $config = $question->config;
        } elseif ($type->isMediaItem()) {
            $config = $this->mediaConfig($question->user_id, $type, $data, $upload);
        } else {
            $config = $this->assignments->plainQuestionConfig($type, $data);
        }

        $question->update([
            'prompt' => $data['prompt'],
            'points' => (int) ($data['points'] ?? 1),
            'config' => $config,
        ]);

        $newPath = $question->asQuestion()->mediaPath();

        if ($oldPath !== null && $oldPath !== $newPath) {
            Storage::disk('local')->delete($oldPath);
        }
    }

    public function delete(AssignmentBankQuestion $question): void
    {
        $path = $question->asQuestion()->mediaPath();

        if ($path !== null) {
            Storage::disk('local')->delete($path);
        }

        $question->delete();
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function mediaConfig(int $userId, AssignmentQuestionType $type, array $data, ?UploadedFile $upload): array
    {
        if ($type === AssignmentQuestionType::Link) {
            return ['url' => trim((string) ($data['url'] ?? ''))];
        }

        $directory = "assignments/bank-{$userId}/questions";

        if ($upload !== null) {
            $extension = strtolower($upload->getClientOriginalExtension());

            if (! in_array($extension, $this->media->allowedExtensions($type), true)) {
                throw ValidationException::withMessages(['media' => 'This file type is not allowed for this item.']);
            }

            return [
                'disk' => 'local',
                'path' => $upload->storeAs($directory, Str::uuid().'.'.$extension, 'local'),
                'original_name' => $upload->getClientOriginalName(),
            ];
        }

        $existing = (string) ($data['existing_media_path'] ?? '');
        $disk = Storage::disk('local');

        if (! $this->media->isAllowedQuestionMediaPath($existing) || ! $disk->exists($existing)) {
            throw ValidationException::withMessages(['media' => 'The media file is missing. Upload it again.']);
        }

        $path = $directory.'/'.Str::uuid().'.'.pathinfo($existing, PATHINFO_EXTENSION);
        $disk->makeDirectory($directory);
        $disk->copy($existing, $path);

        return [
            'disk' => 'local',
            'path' => $path,
            'original_name' => (string) ($data['media_original_name'] ?? basename($existing)),
        ];
    }
}
