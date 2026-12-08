<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Contract schema "Client" = Utilisateur + telephone + adresse */
class ClientResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'nom' => $this->nom,
            'email' => $this->email,
            'role' => $this->role->value,
            'statut' => $this->statut->value,
            'doit_changer_mot_de_passe' => (bool) $this->doit_changer_mot_de_passe,
            'telephone' => $this->telephone,
            'adresse' => $this->adresse,
        ];
    }
}
