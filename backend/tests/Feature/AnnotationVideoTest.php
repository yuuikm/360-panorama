<?php

use App\Models\Annotation;
use App\Models\PanoramaObject;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('public');

    $this->admin = User::factory()->create();
    $this->object = PanoramaObject::create(['title' => 'Sample Building']);
    $this->panorama = $this->object->panoramas()->create([
        'title' => 'Living Room',
        'image_path' => 'panoramas/test.jpg',
        'image_mime_type' => 'image/jpeg',
        'image_size' => 1024,
    ]);
    $this->annotation = $this->panorama->annotations()->create([
        'type' => 'video',
        'template_key' => 'video',
        'position' => ['yaw' => 10, 'pitch' => 0],
        'content' => ['title' => 'Обзор кухни'],
    ]);
});

test('admin can create a video annotation', function () {
    $this->actingAs($this->admin)->postJson("/api/admin/panoramas/{$this->panorama->id}/annotations", [
        'type' => 'video',
        'template_key' => 'video',
        'position' => ['yaw' => 45, 'pitch' => -5],
        'content' => ['title' => 'Видео'],
    ])->assertStatus(201)
        ->assertJsonPath('data.type', 'video')
        ->assertJsonPath('data.video_url', null);
});

test('admin can upload an mp4 video to a video annotation', function () {
    $file = UploadedFile::fake()->create('tour.mp4', 2048, 'video/mp4');

    $response = $this->actingAs($this->admin)
        ->post("/api/admin/annotations/{$this->annotation->id}/video", ['video' => $file], ['Accept' => 'application/json']);

    $response->assertOk()->assertJsonPath('data.video_mime_type', 'video/mp4');

    $annotation = $this->annotation->fresh();
    expect($annotation->video_path)->toStartWith("annotation-videos/{$this->panorama->id}/")
        ->and($annotation->video_path)->toEndWith('.mp4')
        ->and($response->json('data.video_url'))->toBe(\Illuminate\Support\Facades\Storage::disk('public')->url($annotation->video_path));
    Storage::disk('public')->assertExists($annotation->video_path);
});

test('non mp4 videos are rejected', function (string $name, string $mime) {
    $file = UploadedFile::fake()->create($name, 1024, $mime);

    $this->actingAs($this->admin)
        ->post("/api/admin/annotations/{$this->annotation->id}/video", ['video' => $file], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['video']);

    expect($this->annotation->fresh()->video_path)->toBeNull();
})->with([
    ['clip.mov', 'video/quicktime'],
    ['clip.webm', 'video/webm'],
    ['clip.avi', 'video/x-msvideo'],
]);

test('video larger than limit is rejected', function () {
    $file = UploadedFile::fake()->create('big.mp4', 102401, 'video/mp4');

    $this->actingAs($this->admin)
        ->post("/api/admin/annotations/{$this->annotation->id}/video", ['video' => $file], ['Accept' => 'application/json'])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['video']);
});

test('video can only be attached to video annotations', function () {
    $label = $this->panorama->annotations()->create([
        'type' => 'label',
        'template_key' => 'simple-label',
        'position' => ['yaw' => 0, 'pitch' => 0],
        'content' => ['title' => 'Label'],
    ]);

    $this->actingAs($this->admin)
        ->post("/api/admin/annotations/{$label->id}/video", [
            'video' => UploadedFile::fake()->create('tour.mp4', 100, 'video/mp4'),
        ], ['Accept' => 'application/json'])
        ->assertStatus(422);
});

test('replacing a video removes the previous file', function () {
    $this->actingAs($this->admin)->post("/api/admin/annotations/{$this->annotation->id}/video", [
        'video' => UploadedFile::fake()->create('first.mp4', 100, 'video/mp4'),
    ], ['Accept' => 'application/json'])->assertOk();
    $firstPath = $this->annotation->fresh()->video_path;

    $this->actingAs($this->admin)->post("/api/admin/annotations/{$this->annotation->id}/video", [
        'video' => UploadedFile::fake()->create('second.mp4', 100, 'video/mp4'),
    ], ['Accept' => 'application/json'])->assertOk();

    Storage::disk('public')->assertMissing($firstPath);
    Storage::disk('public')->assertExists($this->annotation->fresh()->video_path);
});

test('admin can remove a video from an annotation', function () {
    Storage::disk('public')->put('annotation-videos/1/a.mp4', 'x');
    $this->annotation->update(['video_path' => 'annotation-videos/1/a.mp4', 'video_mime_type' => 'video/mp4', 'video_size' => 1]);

    $this->actingAs($this->admin)
        ->deleteJson("/api/admin/annotations/{$this->annotation->id}/video")
        ->assertOk()
        ->assertJsonPath('data.video_url', null);

    Storage::disk('public')->assertMissing('annotation-videos/1/a.mp4');
});

test('deleting a video annotation removes the video file', function () {
    Storage::disk('public')->put('annotation-videos/1/b.mp4', 'x');
    $this->annotation->update(['video_path' => 'annotation-videos/1/b.mp4']);

    $this->actingAs($this->admin)
        ->deleteJson("/api/admin/annotations/{$this->annotation->id}")
        ->assertOk();

    Storage::disk('public')->assertMissing('annotation-videos/1/b.mp4');
    expect(Annotation::find($this->annotation->id))->toBeNull();
});

test('deleting a panorama removes its annotation videos', function () {
    Storage::disk('public')->put('annotation-videos/1/c.mp4', 'x');
    $this->annotation->update(['video_path' => 'annotation-videos/1/c.mp4']);

    $this->actingAs($this->admin)
        ->deleteJson("/api/admin/panoramas/{$this->panorama->id}")
        ->assertOk();

    Storage::disk('public')->assertMissing('annotation-videos/1/c.mp4');
});

test('video upload requires authentication', function () {
    $this->post("/api/admin/annotations/{$this->annotation->id}/video", [
        'video' => UploadedFile::fake()->create('tour.mp4', 100, 'video/mp4'),
    ], ['Accept' => 'application/json'])->assertStatus(401);
});

test('public api exposes video url of video annotations', function () {
    $this->annotation->update(['video_path' => 'annotation-videos/1/d.mp4']);
    $this->object->update(['status' => 'published', 'published_at' => now()]);
    $token = $this->object->generatePublicToken();

    $this->getJson("/api/public/objects/{$token}")
        ->assertOk()
        ->assertJsonPath('data.panoramas.0.annotations.0.type', 'video')
        ->assertJsonPath('data.panoramas.0.annotations.0.video_url', \Illuminate\Support\Facades\Storage::disk('public')->url('annotation-videos/1/d.mp4'));
});
