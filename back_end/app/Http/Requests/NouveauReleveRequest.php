<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class NouveauReleveRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'numero_serie' => ['required', 'string', 'max:100'],
            'horodatage' => ['required', 'string', 'date'],
            'energie_kwh' => ['required', 'numeric', 'min:0', 'max:999999999'],
        ];
    }
}
