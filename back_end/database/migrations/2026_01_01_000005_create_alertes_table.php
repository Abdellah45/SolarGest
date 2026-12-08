<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alertes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('equipement_id')->constrained('equipements')->restrictOnDelete();
            $table->string('type', 30);                          // PANNE | PRODUCTION_FAIBLE
            $table->string('statut', 20)->default('NON_TRAITEE'); // NON_TRAITEE | TRAITEE
            $table->dateTime('date_creation');
            $table->dateTime('date_traitement')->nullable();
            $table->foreignId('traitee_par')->nullable()->constrained('users')->restrictOnDelete();

            $table->index(['equipement_id', 'type', 'statut']);
            $table->index('statut');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alertes');
    }
};
