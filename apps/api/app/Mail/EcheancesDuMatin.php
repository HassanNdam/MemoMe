<?php

namespace App\Mail;

use App\Rappels\Resume;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** L'e-mail du matin : les échéances du jour et celles en retard, chacune avec son lien. */
final class EcheancesDuMatin extends Mailable
{
    use Queueable;

    /**
     * @param  array{aujourdhui: list<array{id: string, titre: string, categorie: string, echeance: string}>, enRetard: list<array{id: string, titre: string, categorie: string, echeance: string}>}  $echeances
     */
    public function __construct(public readonly array $echeances) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: Resume::titre($this->echeances));
    }

    public function content(): Content
    {
        $appli = rtrim((string) config('app.url'), '/');
        $lien = fn (array $n) => $n + ['lien' => $appli.'/notes/'.rawurlencode($n['id']), 'retard' => Resume::retard($n['echeance'])];

        return new Content(view: 'mail.echeances', text: 'mail.echeances-texte', with: [
            'titre' => Resume::titre($this->echeances),
            'aujourdhui' => array_map($lien, $this->echeances['aujourdhui']),
            'enRetard' => array_map($lien, $this->echeances['enRetard']),
            'toutes' => $appli.'/echeances',
            'reglages' => $appli.'/reglages/rappels',
        ]);
    }
}
