<?php

namespace App\Models;

use App\Enums\TypeEquipement;
use Database\Factories\EquipementFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Equipement extends Model
{
    /** @use HasFactory<EquipementFactory> */
    use HasFactory;

    protected $table = 'equipements';

    protected $fillable = ['centrale_id', 'nom', 'numero_serie', 'type'];

    protected function casts(): array
    {
        return ['type' => TypeEquipement::class];
    }

    public function centrale(): BelongsTo
    {
        return $this->belongsTo(Centrale::class);
    }

    public function releves(): HasMany
    {
        return $this->hasMany(Releve::class);
    }

    public function alertes(): HasMany
    {
        return $this->hasMany(Alerte::class);
    }
}
