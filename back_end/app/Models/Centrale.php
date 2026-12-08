<?php

namespace App\Models;

use Database\Factories\CentraleFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Centrale extends Model
{
    /** @use HasFactory<CentraleFactory> */
    use HasFactory;

    protected $table = 'centrales';

    protected $fillable = ['nom', 'localisation', 'puissance_installee_kw', 'seuil_production_faible_kwh', 'reference'];

    public function equipements(): HasMany
    {
        return $this->hasMany(Equipement::class);
    }

    public function contrats(): HasMany
    {
        return $this->hasMany(Contrat::class);
    }
}
