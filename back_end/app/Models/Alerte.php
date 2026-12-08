<?php

namespace App\Models;

use App\Enums\StatutAlerte;
use App\Enums\TypeAlerte;
use Database\Factories\AlerteFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Alerte extends Model
{
    /** @use HasFactory<AlerteFactory> */
    use HasFactory;

    public const CREATED_AT = 'date_creation';

    public const UPDATED_AT = null;

    protected $table = 'alertes';

    protected $fillable = ['equipement_id', 'type', 'statut', 'date_creation', 'date_traitement', 'traitee_par'];

    protected function casts(): array
    {
        return [
            'type' => TypeAlerte::class,
            'statut' => StatutAlerte::class,
            'date_creation' => 'datetime',
            'date_traitement' => 'datetime',
        ];
    }

    public function equipement(): BelongsTo
    {
        return $this->belongsTo(Equipement::class);
    }

    public function traitePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'traitee_par');
    }
}
