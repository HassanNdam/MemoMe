<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Le code à 6 chiffres et le lien envoyés dans le même e-mail. Rien n'est gardé en clair :
 * le code est haché comme un mot de passe, le lien (48 caractères au hasard) par SHA-256.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('login_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('code_hash');
            $table->char('lien_hash', 64)->unique();
            $table->unsignedTinyInteger('essais')->default(0);
            $table->timestamp('expire_le');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('login_codes');
    }
};
