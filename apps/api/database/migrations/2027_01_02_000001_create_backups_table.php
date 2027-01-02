<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Le journal des sauvegardes (ADR-09) : une ligne par sauvegarde, avec ce qu'elle est devenue sur le
 * serveur et dans Google Drive. Le fichier lui-même est dans storage/app/private/sauvegardes.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('backups', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // nuit, manuelle (bouton « Sauvegarder maintenant ») ou restauration (l'état d'avant).
            $table->string('declenchee', 12);
            $table->string('fichier', 120)->nullable();
            $table->unsignedInteger('taille')->nullable();
            $table->unsignedInteger('elements')->nullable();
            // ok ou echec.
            $table->string('serveur', 8);
            // ok ou echec ; null quand Google Drive n'est pas relié.
            $table->string('google', 8)->nullable();
            $table->text('erreur')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('backups');
    }
};
