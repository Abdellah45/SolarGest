<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** Contract schema "Utilisateur" */
class UtilisateurResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'nom' => $this->nom,
            'email' => $this->email,
            'role' => $this->role->value,
            'statut' => $this->statut->value,
            'doit_changer_mot_de_passe' => (bool) $this->doit_changer_mot_de_passe,
        ];
    }
}
