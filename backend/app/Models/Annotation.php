<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class Annotation extends Model
{
    use HasFactory;

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'annotations';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'panorama_id',
        'type',
        'template_key',
        'position',
        'content',
        'style',
        'video_path',
        'video_mime_type',
        'video_size',
        'sort_order',
    ];

    /**
     * Annotation types that are allowed.
     *
     * @var list<string>
     */
    public const TYPES = ['label', 'measurement', 'callout', 'marker', 'nav', 'video'];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position' => 'array',
            'content' => 'array',
            'style' => 'array',
            'video_size' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    /**
     * Get the parent panorama.
     */
    public function panorama(): BelongsTo
    {
        return $this->belongsTo(Panorama::class, 'panorama_id');
    }

    /**
     * Get the public URL for the attached video, if any.
     */
    public function getVideoUrlAttribute(): ?string
    {
        return $this->video_path ? Storage::disk('public')->url(ltrim($this->video_path, '/')) : null;
    }

    /**
     * Remove the attached video file from storage.
     */
    public function deleteVideoFile(): void
    {
        if ($this->video_path && Storage::disk('public')->exists($this->video_path)) {
            Storage::disk('public')->delete($this->video_path);
        }
    }

    /**
     * Clean up the video file whenever the annotation model is deleted.
     */
    protected static function booted(): void
    {
        static::deleting(function (Annotation $annotation) {
            $annotation->deleteVideoFile();
        });
    }
}
