<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Database\Seeders\AdminSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeder_creates_admin_with_temporary_password_flag(): void
    {
        config(['solargest.admin' => ['nom' => 'Admin', 'email' => 'Admin@Test.ma', 'password' => 'Secret-12345']]);

        $this->seed(AdminSeeder::class);

        $admin = User::where('email', 'admin@test.ma')->firstOrFail();
        $this->assertSame(Role::ADMINISTRATEUR, $admin->role);
        $this->assertTrue($admin->doit_changer_mot_de_passe);
        $this->assertTrue(Hash::check('Secret-12345', $admin->password));
    }

    public function test_seeder_fails_without_env_values(): void
    {
        config(['solargest.admin' => ['nom' => 'Admin', 'email' => null, 'password' => null]]);

        $this->expectException(\RuntimeException::class);
        $this->seed(AdminSeeder::class);
    }
}
