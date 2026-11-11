<?php

namespace App\Http\Requests\Pipeline;

use App\Enums\PipelineStage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecordStageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'occurred_on' => ['required', 'date', 'after:2000-01-01', 'before:2100-01-01'],
            'outcome' => ['nullable', Rule::in(PipelineStage::outcomes())],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
