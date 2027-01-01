<?php

namespace App\Services\Notifications;

use Illuminate\Database\Eloquent\Model;

/**
 * Message sortant, indépendant du canal.
 *
 * - WhatsApp : modèle Meta `template` avec `params` et boutons de réponse rapide
 *   (`buttons` : [payload, libellé]) ; le payload revient dans le webhook WhatsApp.
 * - SMS : `body` suivi du lien `link`.
 */
final class Message
{
    /**
     * @param  list<string>  $params  variables du modèle WhatsApp, dans l'ordre {{1}}, {{2}}…
     * @param  list<array{0:string,1:string}>  $buttons
     */
    public function __construct(
        public readonly string $template,
        public readonly string $body,
        public readonly array $params = [],
        public readonly array $buttons = [],
        public readonly ?string $link = null,
        public readonly ?string $notifiableType = null,
        public readonly ?int $notifiableId = null,
        public readonly ?string $email = null,
    ) {}

    public static function make(string $template, string $body, ?Model $about = null, array $params = [], array $buttons = [], ?string $link = null): self
    {
        return new self($template, $body, $params, $buttons, $link, $about?->getMorphClass(), $about?->getKey());
    }

    /** Texte complet pour SMS ou message WhatsApp libre. */
    public function text(): string
    {
        return $this->link ? "{$this->body}\n{$this->link}" : $this->body;
    }
}
