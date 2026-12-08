<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('equipements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('centrale_id')->constrained('centrales')->restrictOnDelete();
            $table->string('nom', 150);
            $table->string('numero_serie', 100)->unique();
            $table->string('type', 30)->default('ONDULEUR');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('equipements');
    }
};
