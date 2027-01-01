<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Le compte du propriétaire (MEMOME_EMAIL), pour essayer la connexion en local avec Mailpit.
     */
    public function run(): void
    {
        $email = (string) config('memome.proprietaire');
        if ($email !== '') {
            User::firstOrCreate(['email' => $email]);
        }
    }
}
