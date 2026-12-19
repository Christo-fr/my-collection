// Force Next.js à exécuter cette route à chaque requête HTTP sans la mettre en cache statique
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchGames } from "@/lib/data/collection";

// =========================================================================
// RECUPERATION DES JEUX
// =========================================================================
/** Récupère la liste globale des jeux dans Supabase */
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await fetchGames(supabase);

  // Intercepte les erreurs réseau/BDD et renvoie une réponse HTTP 500
  if (error) {
    console.error("Erreur Supabase :", error.message);
    return NextResponse.json(
      { error: "Impossible de récupérer les jeux" },
      { status: 500 },
    );
  }

  return NextResponse.json(data);
}
