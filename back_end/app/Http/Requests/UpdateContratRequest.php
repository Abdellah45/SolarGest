<?php

namespace App\Http\Requests;

use App\Models\Contrat;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class UpdateContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'date_debut' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'date_fin' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $contrat = $this->route('contrat');
                if (! $contrat instanceof Contrat) {
                    return;
                }

                if ($validator->errors()->has('date_debut') || $validator->errors()->has('date_fin')) {
                    return;
                }

                $dateDebut = $this->input('date_debut', $contrat->date_debut->toDateString());
                $dateFin = $this->input('date_fin', $contrat->date_fin?->toDateString());

                if (! is_string($dateFin)) {
                    return;
                }

                if (CarbonImmutable::parse($dateFin)->endOfMonth()->toDateString() !== $dateFin) {
                    $validator->errors()->add('date_fin', 'La date de fin doit être le dernier jour du mois.');
                }

                if ($dateFin < $dateDebut) {
                    $validator->errors()->add('date_fin', 'La date de fin ne peut pas être antérieure à la date de début.');
                }
            },
        ];
    }
}
