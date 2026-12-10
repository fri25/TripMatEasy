<?php

namespace App\Services\Partners;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Photos envoyées depuis un téléphone : redressées, réduites et recompressées en JPEG
 * pour rester légères sur les réseaux mobiles (CDC 6 : images compressées).
 */
class PhotoCompressor
{
    public const MAX_SIDE = 1280;

    public const QUALITY = 75;

    /** Enregistre la photo sur le disque public et renvoie son chemin (ex. partners/12/uuid.jpg). */
    public function store(UploadedFile $file, string $directory): string
    {
        $source = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        if (! $source instanceof GdImage) {
            throw ValidationException::withMessages(['photo' => 'Image illisible. Envoyez une photo JPEG, PNG ou WebP.']);
        }
        $source = $this->orient($source, $file);

        [$width, $height] = [imagesx($source), imagesy($source)];
        $ratio = min(1, self::MAX_SIDE / max($width, $height));
        [$w, $h] = [max(1, (int) round($width * $ratio)), max(1, (int) round($height * $ratio))];

        // Fond blanc : les PNG transparents ne deviennent pas noirs en JPEG
        $target = imagecreatetruecolor($w, $h);
        imagefill($target, 0, 0, imagecolorallocate($target, 255, 255, 255));
        imagecopyresampled($target, $source, 0, 0, 0, 0, $w, $h, $width, $height);

        ob_start();
        imagejpeg($target, null, self::QUALITY);
        $bytes = (string) ob_get_clean();

        $path = trim($directory, '/').'/'.Str::uuid().'.jpg';
        Storage::disk('public')->put($path, $bytes);

        return $path;
    }

    /** Les téléphones enregistrent souvent la rotation dans l'EXIF au lieu de tourner l'image. */
    private function orient(GdImage $image, UploadedFile $file): GdImage
    {
        if (! function_exists('exif_read_data') || $file->getMimeType() !== 'image/jpeg') {
            return $image;
        }
        $orientation = (@exif_read_data($file->getRealPath()) ?: [])['Orientation'] ?? 1;

        return match ((int) $orientation) {
            3 => imagerotate($image, 180, 0),
            6 => imagerotate($image, -90, 0),
            8 => imagerotate($image, 90, 0),
            default => $image,
        };
    }
}
