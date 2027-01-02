<?php

namespace App\Mail;

use App\Models\Backup;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** La sauvegarde de la nuit a échoué, sur le serveur ou seulement dans Google Drive. */
final class SauvegardeEchouee extends Mailable
{
    use Queueable;

    public function __construct(public readonly Backup $backup) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->titre());
    }

    public function content(): Content
    {
        return new Content(view: 'mail.sauvegarde-echouee', text: 'mail.sauvegarde-echouee-texte', with: [
            'titre' => $this->titre(),
            'raison' => (string) $this->backup->erreur,
            'surLeServeur' => $this->backup->estSurLeServeur(),
            'lien' => rtrim((string) config('app.url'), '/').'/reglages/sauvegardes',
        ]);
    }

    private function titre(): string
    {
        return $this->backup->estSurLeServeur()
            ? 'Sauvegarde de cette nuit : pas dans Google Drive'
            : 'La sauvegarde de cette nuit a échoué';
    }
}
