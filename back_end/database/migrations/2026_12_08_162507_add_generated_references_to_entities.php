<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('reference', 32)->nullable();
            $table->unique('reference', 'users_reference_unique');
        });

        Schema::table('centrales', function (Blueprint $table) {
            $table->string('reference', 32)->nullable();
            $table->unique('reference', 'centrales_reference_unique');
        });

        DB::table('users')
            ->where('role', 'CLIENT')
            ->orderBy('id')
            ->chunkById(100, function (Collection $clients): void {
                foreach ($clients as $client) {
                    DB::table('users')
                        ->where('id', $client->id)
                        ->update(['reference' => 'CLI-'.str_pad((string) $client->id, 4, '0', STR_PAD_LEFT)]);
                }
            });

        DB::table('centrales')
            ->orderBy('id')
            ->chunkById(100, function (Collection $centrales): void {
                foreach ($centrales as $centrale) {
                    DB::table('centrales')
                        ->where('id', $centrale->id)
                        ->update(['reference' => 'CTR-'.str_pad((string) $centrale->id, 4, '0', STR_PAD_LEFT)]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique('users_reference_unique');
            $table->dropColumn('reference');
        });

        Schema::table('centrales', function (Blueprint $table) {
            $table->dropUnique('centrales_reference_unique');
            $table->dropColumn('reference');
        });
    }
};
