export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchConsoles, syncConsoles } from "@/lib/data/collection";

/** Lecture simple des consoles (une seule requête, sans effet de bord) */
export async function GET() {
  const supabase = await createClient();
  const { data, error } = await fetchConsoles(supabase);

  if (error) {
    console.error("Erreur Supabase (consoles) :", error.message);
    return NextResponse.json(
      { error: "Impossible de récupérer la liste des consoles" },
      { status: 500 },
    );
  }

  return NextResponse.json(data);
}

/** Synchronise les consoles avec les jeux (réservé aux utilisateurs connectés) */
export async function POST() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  }

  const { data, error } = await syncConsoles(supabase);

  if (error) {
    console.error("Erreur Supabase (sync consoles) :", error.message);
    return NextResponse.json(
      { error: "Impossible de synchroniser les consoles" },
      { status: 500 },
    );
  }

  return NextResponse.json(data);
}
