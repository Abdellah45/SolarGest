<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreCentraleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:150'],
            'localisation' => ['required', 'string', 'max:255'],
            'puissance_installee_kw' => ['required', 'numeric', 'gt:0', 'max:99999999'],
            'seuil_production_faible_kwh' => ['required', 'numeric', 'min:0', 'max:999999999'],
        ];
    }
}
