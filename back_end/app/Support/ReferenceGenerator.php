<?php

namespace App\Support;

final class ReferenceGenerator
{
    public static function client(int $id): string
    {
        return self::sequence('CLI', $id);
    }

    public static function centrale(int $id): string
    {
        return self::sequence('CTR', $id);
    }

    public static function equipement(int $id, int $suffix = 0): string
    {
        $reference = self::sequence('INV', $id);

        return $suffix === 0 ? $reference : "{$reference}-{$suffix}";
    }

    public static function contrat(int $id, ?int $year = null, int $suffix = 0): string
    {
        $reference = sprintf('CONT-%d-%s', $year ?? now()->year, self::number($id));

        return $suffix === 0 ? $reference : "{$reference}-{$suffix}";
    }

    private static function sequence(string $prefix, int $id): string
    {
        return "{$prefix}-".self::number($id);
    }

    private static function number(int $id): string
    {
        return str_pad((string) $id, 4, '0', STR_PAD_LEFT);
    }
}
