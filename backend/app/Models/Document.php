<?php

namespace App\Models;

use App\Enums\DocumentType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Reçu, devis ou facture (PDF) utilisable pour les remboursements de frais de mission.
 */
class Document extends Model
{
    protected $fillable = ['number', 'type', 'user_id', 'structure_id', 'amount', 'pdf_path', 'issued_at'];

    protected function casts(): array
    {
        return ['type' => DocumentType::class, 'issued_at' => 'datetime'];
    }

    public function documentable(): MorphTo
    {
        return $this->morphTo();
    }
}
