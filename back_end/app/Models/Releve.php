<?php

namespace App\Models;

use Database\Factories\ReleveFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Releve extends Model
{
    /** @use HasFactory<ReleveFactory> */
    use HasFactory;

    protected $table = 'releves';

    protected $fillable = ['equipement_id', 'horodatage', 'energie_kwh'];

    protected function casts(): array
    {
        return ['horodatage' => 'datetime'];
    }

    public function equipement(): BelongsTo
    {
        return $this->belongsTo(Equipement::class);
    }
}
