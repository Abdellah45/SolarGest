<?php

namespace App\Models;

use Database\Factories\ContratFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Contrat extends Model
{
    /** @use HasFactory<ContratFactory> */
    use HasFactory;

    protected $table = 'contrats';

    protected $fillable = ['reference', 'client_id', 'centrale_id', 'date_debut', 'date_fin'];

    protected function casts(): array
    {
        return ['date_debut' => 'date:Y-m-d', 'date_fin' => 'date:Y-m-d'];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    public function centrale(): BelongsTo
    {
        return $this->belongsTo(Centrale::class);
    }

    public function consommations(): HasMany
    {
        return $this->hasMany(Consommation::class);
    }
}
