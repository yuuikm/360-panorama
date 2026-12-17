<?php

namespace App\Http\Requests\Admin;

use App\Models\Annotation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAnnotationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'type' => ['required', 'string', Rule::in(Annotation::TYPES)],
            'template_key' => ['required', 'string', 'max:64'],
            'position' => ['required', 'array'],
            'position.x' => ['nullable', 'numeric', 'between:0,100'],
            'position.y' => ['nullable', 'numeric', 'between:0,100'],
            'position.x2' => ['nullable', 'numeric', 'between:0,100'],
            'position.y2' => ['nullable', 'numeric', 'between:0,100'],
            'position.yaw' => ['nullable', 'numeric', 'between:-360,360'],
            'position.pitch' => ['nullable', 'numeric', 'between:-90,90'],
            'position.yaw2' => ['nullable', 'numeric', 'between:-360,360'],
            'position.pitch2' => ['nullable', 'numeric', 'between:-90,90'],
            'content' => ['required', 'array'],
            'style' => ['nullable', 'array'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ];
    }
}
