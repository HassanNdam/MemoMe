<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** L'e-mail de connexion : le code à taper, et le lien à toucher sur le même appareil. */
final class CodeDeConnexion extends Mailable
{
    use Queueable;

    public function __construct(
        public readonly string $code,
        public readonly string $lien,
        public readonly int $minutes,
    ) {}

    public function envelope(): Envelope
    {
        // Le code dans l'objet : il se lit dans la notification, sans ouvrir l'e-mail.
        return new Envelope(subject: "Ton code MemoMe : {$this->code}");
    }

    public function content(): Content
    {
        return new Content(view: 'mail.code', text: 'mail.code-texte');
    }
}
