<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreEquipementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nom' => ['required', 'string', 'max:150'],
            'numero_serie' => ['required', 'string', 'max:100', Rule::unique('equipements', 'numero_serie')],
            'centrale_id' => ['required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
        ];
    }
}
