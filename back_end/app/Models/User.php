<?php

namespace App\Models;

use App\Enums\Role;
use App\Enums\StatutCompte;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory;

    protected $table = 'users';

    protected $fillable = [
        'nom', 'email', 'password', 'role', 'statut',
        'doit_changer_mot_de_passe', 'telephone', 'adresse', 'reference',
    ];

    protected $hidden = ['password'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'role' => Role::class,
            'statut' => StatutCompte::class,
            'doit_changer_mot_de_passe' => 'boolean',
        ];
    }

    public function scopeClients(Builder $query): Builder
    {
        return $query->where('role', Role::CLIENT->value);
    }

    public function isAdmin(): bool
    {
        return $this->role === Role::ADMINISTRATEUR;
    }

    public function isActif(): bool
    {
        return $this->statut === StatutCompte::ACTIF;
    }

    public function contrats(): HasMany
    {
        return $this->hasMany(Contrat::class, 'client_id');
    }
}
