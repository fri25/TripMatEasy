<?php

namespace App\Http\Controllers\Api\Partner;

use App\Models\Partner;
use App\Models\Photo;
use App\Services\Partners\PhotoCompressor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Photos de l'établissement (façade, chambres, salle de bain).
 * La première vraie photo remplace les photos d'illustration de la fiche de prospection.
 */
class PhotoController extends PartnerController
{
    public const MAX_PHOTOS = 12;

    private const ILLUSTRATIONS = 'illustrations/%';

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->partner($request)->photos()->get());
    }

    public function store(Request $request, PhotoCompressor $compressor): JsonResponse
    {
        $partner = $this->partner($request);
        $request->validate(['photo' => ['required', 'file', 'mimes:jpg,jpeg,png,webp', 'max:15360']], [
            'photo.mimes' => 'Envoyez une photo JPEG, PNG ou WebP.',
            'photo.max' => 'Photo trop lourde (15 Mo au plus).',
        ]);

        if ($this->ownPhotos($partner)->count() >= self::MAX_PHOTOS) {
            throw ValidationException::withMessages(['photo' => 'Vous avez déjà '.self::MAX_PHOTOS.' photos. Supprimez-en une pour en ajouter une autre.']);
        }

        $path = $compressor->store($request->file('photo'), "partners/{$partner->id}");

        $photo = DB::transaction(function () use ($partner, $path) {
            $partner->photos()->where('path', 'like', self::ILLUSTRATIONS)->delete();

            return $partner->photos()->create([
                'path' => $path,
                'alt' => $partner->name,
                'position' => ($partner->photos()->max('position') ?? -1) + 1,
            ]);
        });

        return response()->json($photo, 201);
    }

    /** Met la photo en tête : c'est elle que les agents voient dans les résultats. */
    public function cover(Request $request, int $photo): JsonResponse
    {
        $partner = $this->partner($request);
        $cover = $partner->photos()->findOrFail($photo);

        DB::transaction(function () use ($partner, $cover) {
            $others = $partner->photos()->whereKeyNot($cover->id)->get();
            $cover->update(['position' => 0]);
            $others->each(fn (Photo $p, int $i) => $p->update(['position' => $i + 1]));
        });

        return response()->json($partner->photos()->get());
    }

    public function destroy(Request $request, int $photo): JsonResponse
    {
        $partner = $this->partner($request);
        $target = $partner->photos()->findOrFail($photo);

        // Les illustrations sont partagées entre établissements : on ne supprime jamais le fichier.
        if (! str_starts_with($target->path, 'illustrations/')) {
            Storage::disk('public')->delete($target->path);
        }
        $target->delete();

        return response()->json($partner->photos()->get());
    }

    private function ownPhotos(Partner $partner)
    {
        return $partner->photos()->where('path', 'not like', self::ILLUSTRATIONS);
    }
}
