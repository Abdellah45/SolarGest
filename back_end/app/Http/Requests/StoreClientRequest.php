<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreClientRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        // NOTE: e-mail uniqueness is NOT a validation rule here: the contract wants 409 EMAIL_DEJA_UTILISE (done in the service).
        return [
            'nom' => ['required', 'string', 'max:150'],
            'email' => ['required', 'string', 'email', 'max:255'],
            'telephone' => ['nullable', 'string', 'max:30'],
            'adresse' => ['nullable', 'string', 'max:255'],
            'mot_de_passe_temporaire' => ['required', 'string', 'min:10'],
        ];
    }
}
