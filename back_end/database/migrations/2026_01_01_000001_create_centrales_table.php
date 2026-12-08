<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('centrales', function (Blueprint $table) {
            $table->id();
            $table->string('nom', 150);
            $table->string('localisation', 255);
            $table->decimal('puissance_installee_kw', 10, 2);
            $table->decimal('seuil_production_faible_kwh', 12, 3);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('centrales');
    }
};
