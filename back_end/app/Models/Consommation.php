<?php

namespace App\Models;

use Database\Factories\ConsommationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Consommation extends Model
{
    /** @use HasFactory<ConsommationFactory> */
    use HasFactory;

    protected $table = 'consommations';

    protected $fillable = ['contrat_id', 'periode', 'energie_kwh', 'enregistree_par'];

    protected function casts(): array
    {
        return ['periode' => 'date:Y-m-d'];
    }

    public function contrat(): BelongsTo
    {
        return $this->belongsTo(Contrat::class);
    }

    public function enregistreePar(): BelongsTo
    {
        return $this->belongsTo(User::class, 'enregistree_par');
    }
}
