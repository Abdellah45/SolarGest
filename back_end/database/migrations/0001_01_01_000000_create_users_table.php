<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('nom', 150);
            $table->string('email')->unique();
            $table->string('password');
            $table->string('role', 20);                                  // ADMINISTRATEUR | CLIENT
            $table->string('statut', 20)->default('ACTIF');              // EN_ATTENTE_CONTRAT | ACTIF | DESACTIVE
            $table->boolean('doit_changer_mot_de_passe')->default(false);
            $table->string('telephone', 30)->nullable();                 // clients only
            $table->string('adresse', 255)->nullable();                  // clients only
            $table->timestamps();

            $table->index('role');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
