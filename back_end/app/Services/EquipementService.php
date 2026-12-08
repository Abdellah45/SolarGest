<?php

namespace App\Services;

use App\Enums\TypeEquipement;
use App\Models\Equipement;
use Illuminate\Support\Collection;

class EquipementService
{
    /** @return Collection<int, Equipement> */
    public function lister(): Collection
    {
        return Equipement::with('centrale:id,nom')->orderBy('nom')->get();
    }

    /** RG2: an inverter belongs to one plant. RG4: only inverters exist. */
    public function creer(array $data): Equipement
    {
        $equipement = Equipement::create([
            'nom' => $data['nom'],
            'numero_serie' => $data['numero_serie'],
            'centrale_id' => $data['centrale_id'],
            'type' => TypeEquipement::ONDULEUR,
        ]);

        return $equipement->load('centrale:id,nom');
    }

    public function modifier(Equipement $equipement, array $data): Equipement
    {
        $equipement->update($data);

        return $equipement->refresh()->load('centrale:id,nom');
    }
}
