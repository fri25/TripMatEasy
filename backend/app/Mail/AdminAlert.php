<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Alerte administrateur par e-mail (en plus du WhatsApp/SMS), envoyée en file. */
class AdminAlert extends Mailable implements ShouldQueue
{
    use Queueable;

    public function __construct(public readonly string $alert) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: '[Alerte '.config('platform.name').'] '.mb_strimwidth($this->alert, 0, 90, '…'));
    }

    public function content(): Content
    {
        $url = rtrim((string) config('platform.frontend_url'), '/').'/admin';

        return new Content(htmlString: '<p>'.nl2br(e($this->alert)).'</p>'
            .'<p><a href="'.e($url).'">Ouvrir le tableau de bord (bloc « À traiter »)</a></p>');
    }
}
