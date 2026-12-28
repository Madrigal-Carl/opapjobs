<?php

namespace App\Support;

final class Csv
{
    /** Spreadsheet apps run a cell that starts like a formula, so those get a leading apostrophe. */
    public static function cell(?string $value): string
    {
        $value ??= '';

        return preg_match('/^[=+\-@\t\r]/', $value) === 1 ? "'".$value : $value;
    }
}
