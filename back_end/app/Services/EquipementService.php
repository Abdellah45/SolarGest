<?php

namespace App\Services;

use App\Enums\TypeEquipement;
use App\Models\Equipement;
use App\Support\ReferenceGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EquipementService
{
    /** @return Collection<int, Equipement> */
    public function lister(): Collection
    {
        return Equipement::with('centrale:id,reference,nom')->orderBy('nom')->get();
    }

    /** RG2: an inverter belongs to one plant. RG4: only inverters exist. */
    public function creer(array $data): Equipement
    {
        $equipement = DB::transaction(function () use ($data): Equipement {
            $equipement = Equipement::create([
                'nom' => $data['nom'],
                'numero_serie' => 'TMP-'.Str::uuid(),
                'centrale_id' => $data['centrale_id'],
                'type' => TypeEquipement::ONDULEUR,
            ]);

            $suffix = 0;
            do {
                $reference = ReferenceGenerator::equipement($equipement->id, $suffix);
                $suffix++;
            } while (Equipement::where('numero_serie', $reference)->where('id', '!=', $equipement->id)->exists());

            $equipement->numero_serie = $reference;
            $equipement->save();

            return $equipement;
        });

        return $equipement->load('centrale:id,reference,nom');
    }

    public function modifier(Equipement $equipement, array $data): Equipement
    {
        return DB::transaction(function () use ($equipement, $data): Equipement {
            $equipement = Equipement::query()->lockForUpdate()->findOrFail($equipement->id);

            if (
                isset($data['centrale_id'])
                && (int) $data['centrale_id'] !== $equipement->centrale_id
                && ($equipement->releves()->exists() || $equipement->alertes()->exists())
            ) {
                throw ValidationException::withMessages([
                    'centrale_id' => ['Un onduleur ayant un historique ne peut pas être déplacé vers une autre centrale.'],
                ]);
            }

            $equipement->update($data);

            return $equipement->refresh()->load('centrale:id,reference,nom');
        });
    }
}
