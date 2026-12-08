<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PeriodeFacultativeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $au = ['sometimes', 'nullable', 'date_format:Y-m-d'];

        if ($this->filled('du')) {
            $au[] = 'after_or_equal:du';
        }

        return [
            'du' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'au' => $au,
        ];
    }
}
