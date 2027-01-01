<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Les données du compte, une ligne par élément (ADR-0005). Chaque ligne garde l'identifiant créé
 * sur l'appareil et sa date de modification : la synchronisation ne crée jamais de doublon et la
 * version la plus récente gagne. `revision` dit quand le serveur l'a reçue : GET /sync envoie tout
 * ce qui a une révision plus grande que celle de l'appareil.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->table('categories', function (Blueprint $table) {
            $table->string('nom', 120);
            $table->string('couleur', 9);
            $table->string('vue', 10);
            $table->integer('ordre');
        });

        $this->table('notes', function (Blueprint $table) {
            $table->string('categorie_id', 64);
            $table->string('titre', 1000);
            $table->mediumText('texte');
            $table->json('cases');
            $table->date('echeance')->nullable();
            $table->string('statut', 10);
            $table->date('fait_le')->nullable();
            $table->boolean('objectif');
            $table->boolean('archive');
            $table->json('sources');
            $table->dateTime('cree_le', 3);
            $table->index(['user_id', 'echeance']);
        });

        $this->table('budgets', function (Blueprint $table) {
            $table->unsignedSmallInteger('annee');
            $table->string('titre', 120);
            $table->json('cibles');
            $table->unsignedBigInteger('epargne');
            $table->boolean('archive');
        });

        $this->table('budget_lines', function (Blueprint $table) {
            $table->char('mois', 7);
            $table->string('libelle', 255);
            $table->string('valeur', 255);
            $table->bigInteger('centimes');
            $table->bigInteger('fcfa');
            $table->string('genre', 10);
            $table->unsignedTinyInteger('groupe');
            $table->integer('ordre');
            $table->index(['user_id', 'mois']);
        });

        $this->table('label_dictionary', function (Blueprint $table) {
            $table->string('rubrique', 10);
            $table->string('cle', 191);
            $table->string('genre', 10);
            $table->unsignedTinyInteger('groupe');
        });
    }

    public function down(): void
    {
        foreach (['label_dictionary', 'budget_lines', 'budgets', 'notes', 'categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }

    /** Une table de données : ses colonnes, et ce que toutes partagent pour la synchronisation. */
    private function table(string $nom, Closure $colonnes): void
    {
        Schema::create($nom, function (Blueprint $table) use ($colonnes) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $id = $table->string('id', 64);
            // Sur MySQL, comparer les identifiants octet par octet : « Famille » n'est pas « famille ».
            if (Schema::getConnection()->getDriverName() === 'mysql') {
                $id->collation('utf8mb4_bin');
            }
            $colonnes($table);
            $table->dateTime('modifie_le', 3);
            $table->dateTime('supprime_le', 3)->nullable();
            $table->unsignedBigInteger('revision');
            $table->primary(['user_id', 'id']);
            $table->index(['user_id', 'revision']);
        });
    }
};
