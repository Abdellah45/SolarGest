<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('releves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('equipement_id')->constrained('equipements')->restrictOnDelete();
            $table->dateTime('horodatage');                      // stored in UTC
            $table->decimal('energie_kwh', 12, 3);               // never negative (RG6)
            $table->timestamps();

            $table->unique(['equipement_id', 'horodatage']);     // RG17
            $table->index('horodatage');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('releves');
    }
};
