<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('annotations', function (Blueprint $table) {
            $table->string('video_path')->nullable()->after('style');
            $table->string('video_mime_type', 64)->nullable()->after('video_path');
            $table->unsignedBigInteger('video_size')->nullable()->after('video_mime_type');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('annotations', function (Blueprint $table) {
            $table->dropColumn(['video_path', 'video_mime_type', 'video_size']);
        });
    }
};
