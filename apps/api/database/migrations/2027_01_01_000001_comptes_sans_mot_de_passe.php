<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Connexion sans mot de passe (ADR-0006) : la table users perd le mot de passe de Laravel et gagne
 * ce que la synchronisation demande. `revision` numérote chaque écriture du compte (le curseur de
 * GET /sync) ; `generation` change quand tout est effacé, pour que chaque appareil efface aussi.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['password', 'remember_token']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->renameColumn('name', 'prenom');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->string('prenom')->nullable()->change();
            $table->string('fuseau', 64)->default('Europe/Paris');
            $table->json('reglages')->nullable();
            $table->unsignedBigInteger('revision')->default(0);
            $table->unsignedInteger('generation')->default(1);
        });
        Schema::dropIfExists('password_reset_tokens');
    }

    public function down(): void
    {
        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['fuseau', 'reglages', 'revision', 'generation']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->renameColumn('prenom', 'name');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->string('name')->default('')->change();
            $table->string('password')->default('');
            $table->rememberToken();
        });
    }
};
