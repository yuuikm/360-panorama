<?php

namespace App\Http\Resources\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AnnotationResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'panorama_id' => $this->panorama_id,
            'type' => $this->type,
            'template_key' => $this->template_key,
            'position' => $this->position,
            'content' => $this->content,
            'style' => $this->style ?? (object) [],
            'video_url' => $this->video_url,
            'video_mime_type' => $this->video_mime_type,
            'video_size' => $this->video_size,
            'sort_order' => $this->sort_order,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
