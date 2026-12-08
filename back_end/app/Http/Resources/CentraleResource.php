<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CentraleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'nom' => $this->nom,
            'localisation' => $this->localisation,
            'puissance_installee_kw' => (float) $this->puissance_installee_kw,
            'seuil_production_faible_kwh' => (float) $this->seuil_production_faible_kwh,
        ];
    }
}
