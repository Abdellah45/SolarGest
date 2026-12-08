<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Date helpers. Database timestamps are UTC; business days are in Africa/Casablanca.
 */
final class Periode
{
    public static function tz(): string
    {
        return config('solargest.timezone');
    }

    /** Start of the local day `$date` (YYYY-MM-DD), expressed in UTC. Use with ">=". */
    public static function debutUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::tz())->startOfDay()->utc();
    }

    /** Start of the local day AFTER `$date`, expressed in UTC. Use with "<" (exclusive upper bound). */
    public static function finExclueUtc(string $date): CarbonImmutable
    {
        return CarbonImmutable::createFromFormat('!Y-m-d', $date, self::tz())->addDay()->startOfDay()->utc();
    }

    /** [first day, last day] of the current month in the business timezone, as YYYY-MM-DD. */
    public static function moisCourant(): array
    {
        $now = CarbonImmutable::now(self::tz());

        return [$now->startOfMonth()->toDateString(), $now->endOfMonth()->toDateString()];
    }

    /** Number of days from $du to $au, both included. */
    public static function nbJours(string $du, string $au): int
    {
        return (int) CarbonImmutable::parse($du)->diffInDays(CarbonImmutable::parse($au)) + 1;
    }
}
