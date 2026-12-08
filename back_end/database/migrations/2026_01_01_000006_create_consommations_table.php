<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('consommations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('contrat_id')->constrained('contrats')->restrictOnDelete();
            $table->date('periode');                             // first day of the month (RG16)
            $table->decimal('energie_kwh', 12, 3);               // never negative (RG6)
            $table->foreignId('enregistree_par')->constrained('users')->restrictOnDelete();
            $table->timestamps();

            $table->unique(['contrat_id', 'periode']);           // RG16
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consommations');
    }
};
