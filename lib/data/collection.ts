import type { SupabaseClient } from "@supabase/supabase-js";
import type { Game } from "@/types/game";
import type { Console } from "@/types/console";

/** Lit tous les jeux (lecture seule) */
export async function fetchGames(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("games")
    .select("*")
    .order("id", { ascending: true });

  return { data: data as Game[] | null, error };
}

/** Lit toutes les consoles (lecture seule, une seule requête) */
export async function fetchConsoles(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("consoles")
    .select("*")
    .order("display_order", { ascending: true });

  return { data: data as Console[] | null, error };
}

/**
 * Synchronise la table "consoles" avec les consoles réellement utilisées par les jeux :
 * crée les consoles manquantes et supprime (BDD + Storage) celles qui n'ont plus de jeu.
 * À appeler uniquement après une modification (ajout / édition / suppression d'un jeu).
 */
export async function syncConsoles(supabase: SupabaseClient) {
  const { data: gamesData, error: gamesError } = await supabase
    .from("games")
    .select("console");

  if (gamesError) {
    return { data: null, error: gamesError };
  }

  const consolesInGames = Array.from(
    new Set(gamesData.map((game) => game.console).filter(Boolean)),
  );

  const { data: consolesInDb, error: consolesError } =
    await fetchConsoles(supabase);

  if (consolesError || !consolesInDb) {
    return { data: null, error: consolesError };
  }

  const consolesToAdd = consolesInGames.filter(
    (shortName) => !consolesInDb.some((c) => c.short_name === shortName),
  );

  const consolesToDelete = consolesInDb.filter(
    (c) => !consolesInGames.some((shortName) => shortName === c.short_name),
  );

  if (consolesToAdd.length === 0 && consolesToDelete.length === 0) {
    return { data: consolesInDb, error: null };
  }

  if (consolesToDelete.length > 0) {
    // Suppression des logos orphelins dans le Storage
    for (const consoleItem of consolesToDelete) {
      if (!consoleItem.logo_url) continue;

      try {
        const cleanUrl = consoleItem.logo_url.split("?")[0];
        const match = cleanUrl.match(
          /\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/,
        );

        if (match) {
          const targetBucket = match[1];
          const filePath = decodeURIComponent(match[2]);

          const { error: removeError } = await supabase.storage
            .from(targetBucket)
            .remove([filePath]);

          if (removeError) {
            console.error(
              `[Sync consoles] Suppression ${targetBucket}/${filePath} :`,
              removeError.message,
            );
          }
        }
      } catch (err) {
        console.warn("[Sync consoles] Erreur lors du nettoyage Storage :", err);
      }
    }

    const { error: deleteError } = await supabase
      .from("consoles")
      .delete()
      .in(
        "id",
        consolesToDelete.map((c) => c.id),
      );

    if (deleteError) {
      console.error("Erreur Supabase (delete) :", deleteError.message);
    }
  }

  if (consolesToAdd.length > 0) {
    const { error: insertError } = await supabase.from("consoles").insert(
      consolesToAdd.map((shortName, index) => ({
        short_name: shortName,
        full_name: shortName,
        is_bw: false,
        display_order: consolesInDb.length + index + 1,
      })),
    );

    if (insertError) {
      console.error("Erreur Supabase (insert) :", insertError.message);
    }
  }

  return fetchConsoles(supabase);
}
