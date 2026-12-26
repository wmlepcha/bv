<?php

namespace App\Http\Requests\Assignments;

use App\Enums\AssignmentQuestionType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreBankQuestionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isTeacher() === true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'type' => ['required', Rule::enum(AssignmentQuestionType::class)],
            'prompt' => ['required', 'string', 'max:5000'],
            'points' => ['nullable', 'integer', 'min:1', 'max:100'],
            'options' => ['required_if:type,mcq', 'array', 'min:2'],
            'options.*' => ['string', 'max:500'],
            'correct_index' => ['required_if:type,mcq', 'integer', 'min:0'],
            'template' => ['required_if:type,fill_in_blank', 'string', 'max:5000'],
            'hints' => ['nullable', 'array'],
            'hints.*' => ['string', 'max:200'],
            'model_answers' => ['nullable', 'array'],
            'model_answers.*' => ['array'],
            'model_answers.*.*' => ['string', 'max:200'],
            'tokens' => ['required_if:type,word_reorder', 'array', 'min:2'],
            'tokens.*' => ['string', 'max:200'],
            'model_sentence' => ['nullable', 'string', 'max:5000'],
            'url' => ['required_if:type,link', 'nullable', 'url', 'max:2000'],
            'media' => ['nullable', 'file', 'max:20480'],
            'existing_media_path' => ['nullable', 'string', 'max:500'],
            'media_original_name' => ['nullable', 'string', 'max:255'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function ($validator): void {
            $type = AssignmentQuestionType::tryFrom((string) $this->input('type'));

            if ($type?->isMediaFile() && ! $this->hasFile('media') && blank($this->input('existing_media_path'))) {
                $validator->errors()->add('media', 'Upload a file before saving this item to the bank.');
            }
        });
    }
}
