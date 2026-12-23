<?php

namespace App\Support;

use Illuminate\Support\Str;
use RuntimeException;

/**
 * Lecture d'un CSV saisi à la main (Excel, LibreOffice, Google Sheets) :
 * séparateur « ; » ou « , » détecté, BOM retiré, fichier Windows-1252 converti en UTF-8,
 * en-têtes normalisés (minuscules, sans accents : « Téléphone » devient « telephone »).
 */
class CsvReader
{
    /**
     * @return list<array{line: int, data: array<string, ?string>}> cellules vides → null
     */
    public static function read(string $path): array
    {
        $content = @file_get_contents($path);
        if ($content === false) {
            throw new RuntimeException("Fichier illisible : {$path}");
        }
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
        if (! mb_check_encoding($content, 'UTF-8')) {
            $content = mb_convert_encoding($content, 'UTF-8', 'Windows-1252');
        }

        $firstLine = strtok($content, "\r\n") ?: '';
        $delimiter = substr_count($firstLine, ';') >= substr_count($firstLine, ',') ? ';' : ',';

        $stream = fopen('php://temp', 'r+');
        fwrite($stream, $content);
        rewind($stream);

        $headers = null;
        $rows = [];
        $line = 0;
        while (($cells = fgetcsv($stream, null, $delimiter, '"', '')) !== false) {
            $line++;
            if ($cells === [null] || trim(implode('', $cells)) === '') {
                continue; // ligne vide
            }
            if ($headers === null) {
                $headers = array_map(fn ($h) => Str::of((string) $h)->ascii()->lower()->trim()->replace([' ', '-'], '_')->toString(), $cells);

                continue;
            }
            $data = [];
            foreach ($headers as $i => $header) {
                $value = isset($cells[$i]) ? trim($cells[$i]) : '';
                $data[$header] = $value === '' ? null : $value;
            }
            $rows[] = ['line' => $line, 'data' => $data];
        }
        fclose($stream);

        if ($headers === null) {
            throw new RuntimeException('Fichier vide : la première ligne doit contenir les en-têtes.');
        }

        return $rows;
    }

    /**
     * Numéro béninois au format +229XXXXXXXX(XX). Accepte espaces, points, tirets, 00229.
     * Renvoie null si vide, false si invalide.
     */
    public static function phone(?string $value): string|false|null
    {
        if ($value === null) {
            return null;
        }
        $digits = preg_replace('/[\s.\-()]/', '', $value);
        $digits = preg_replace('/^00/', '+', $digits);
        if (preg_match('/^\d{8}$|^\d{10}$/', $digits)) {
            $digits = '+229'.$digits;
        }

        return preg_match('/^\+229\d{8,10}$/', $digits) ? $digits : false;
    }
}
