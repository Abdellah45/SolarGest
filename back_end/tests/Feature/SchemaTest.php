<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class SchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_tables_and_columns_exist(): void
    {
        $this->assertTrue(Schema::hasColumns('users', ['nom', 'email', 'password', 'role', 'statut', 'doit_changer_mot_de_passe', 'telephone', 'adresse']));
        $this->assertTrue(Schema::hasColumns('centrales', ['nom', 'localisation', 'puissance_installee_kw', 'seuil_production_faible_kwh']));
        $this->assertTrue(Schema::hasColumns('equipements', ['centrale_id', 'nom', 'numero_serie', 'type']));
        $this->assertTrue(Schema::hasColumns('contrats', ['reference', 'client_id', 'centrale_id', 'date_debut', 'date_fin']));
        $this->assertTrue(Schema::hasColumns('releves', ['equipement_id', 'horodatage', 'energie_kwh']));
        $this->assertTrue(Schema::hasColumns('alertes', ['equipement_id', 'type', 'statut', 'date_creation', 'date_traitement', 'traitee_par']));
        $this->assertTrue(Schema::hasColumns('consommations', ['contrat_id', 'periode', 'energie_kwh', 'enregistree_par']));
        $this->assertTrue(Schema::hasTable('personal_access_tokens'));
    }
}
