<?php

namespace App\Http\Requests\Admin;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UploadAnnotationVideoRequest extends FormRequest
{
    /**
     * Maximum video size in kilobytes (100MB, matches nginx / PHP upload limits).
     */
    public const MAX_SIZE_KB = 102400;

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
            'video' => [
                'required',
                'file',
                'mimes:mp4',
                'mimetypes:video/mp4',
                'max:'.self::MAX_SIZE_KB,
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'video.required' => 'Выберите видеофайл.',
            'video.mimes' => 'Допускается только формат MP4.',
            'video.mimetypes' => 'Допускается только формат MP4.',
            'video.max' => 'Размер видео не должен превышать 100 МБ.',
            'video.uploaded' => 'Не удалось загрузить видео. Возможно, файл слишком большой.',
        ];
    }
}
