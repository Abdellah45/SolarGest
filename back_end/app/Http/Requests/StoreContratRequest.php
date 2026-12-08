<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reference' => ['required', 'string', 'max:100', Rule::unique('contrats', 'reference')],
            'client_id' => ['required', 'integer', 'min:1', Rule::exists('users', 'id')->where('role', 'CLIENT')],
            'centrale_id' => ['required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_debut'],
        ];
    }
}
