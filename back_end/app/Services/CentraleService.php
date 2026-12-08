<?php

namespace App\Services;

use App\Models\Centrale;
use App\Support\ReferenceGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CentraleService
{
    /** @return Collection<int, Centrale> */
    public function lister(): Collection
    {
        return Centrale::orderBy('nom')->get();
    }

    public function creer(array $data): Centrale
    {
        return DB::transaction(function () use ($data): Centrale {
            $centrale = Centrale::create([...$data, 'reference' => null]);
            $centrale->reference = ReferenceGenerator::centrale($centrale->id);
            $centrale->save();

            return $centrale->refresh();
        });
    }

    public function modifier(Centrale $centrale, array $data): Centrale
    {
        $centrale->update($data);

        return $centrale->refresh();
    }
}
