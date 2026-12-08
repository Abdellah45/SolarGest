<?php

namespace App\Http\Requests;

use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreContratRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'client_id' => ['required', 'integer', 'min:1', Rule::exists('users', 'id')->where('role', 'CLIENT')],
            'centrale_id' => ['required', 'integer', 'min:1', Rule::exists('centrales', 'id')],
            'date_debut' => ['required', 'date_format:Y-m-d'],
            'date_fin' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_debut'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $dateFin = $this->input('date_fin');

                if (! is_string($dateFin) || $validator->errors()->has('date_fin')) {
                    return;
                }

                if (CarbonImmutable::parse($dateFin)->endOfMonth()->toDateString() !== $dateFin) {
                    $validator->errors()->add('date_fin', 'La date de fin doit être le dernier jour du mois.');
                }
            },
        ];
    }

    public function messages(): array
    {
        return [
            'date_fin.after_or_equal' => 'La date de fin ne peut pas être antérieure à la date de début.',
        ];
    }
}
