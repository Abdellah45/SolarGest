<?php

namespace Tests;

use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Sanctum\Sanctum;

abstract class TestCase extends BaseTestCase
{
    protected function actingAsAdmin(array $attributes = []): User
    {
        $user = User::factory()->admin()->create($attributes);
        Sanctum::actingAs($user);

        return $user;
    }

    protected function actingAsClient(array $attributes = []): User
    {
        $user = User::factory()->client()->create($attributes);
        Sanctum::actingAs($user);

        return $user;
    }
}
