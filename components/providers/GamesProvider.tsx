"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { Game } from "@/types/game";
import { Console } from "@/types/console";

// =========================================================================
// 1. LE TYPAGE (Le contrat d'échange)
// - games : la liste de tous les jeux en mémoire
// - loading : l'indicateur de chargement de l'API
// - refetchGames : la fonction pour recharger la liste depuis le serveur
// - getGameById : l'outil de recherche synchrone par ID
// =========================================================================
export interface GamesContextType {
  games: Game[];
  loading: boolean;
  refetchGames: () => Promise<void>;
  // sync: true déclenche aussi la synchronisation consoles <-> jeux côté serveur (après ajout / édition / suppression d'un jeu)
  refetchConsoles: (options?: { sync?: boolean }) => Promise<void>;
  consoles: Console[];
  getGameById: (id: number) => Game | undefined;
}

// =========================================================================
// 2. CRÉATION DU CANAL (Context React)
// =========================================================================
// Initialisation du canal de communication React (non défini par défaut)
const GamesContext = createContext<GamesContextType | undefined>(undefined);

// =========================================================================
// 3. COMPOSANT PROVIDER (Émetteur de données)
// =========================================================================
/** Composant conteneur chargé de récupérer, stocker et distribuer les jeux et consoles */
export function GamesProvider({
  children,
  initialGames = null,
  initialConsoles = null,
}: {
  children: ReactNode;
  // Données pré-chargées côté serveur (null si la récupération serveur a échoué)
  initialGames?: Game[] | null;
  initialConsoles?: Console[] | null;
}) {
  const [games, setGames] = useState<Game[]>(initialGames ?? []);
  const [consoles, setConsoles] = useState<Console[]>(initialConsoles ?? []);
  const [loadingGames, setLoadingGames] = useState<boolean>(
    initialGames === null,
  );
  const [loadingConsoles, setLoadingConsoles] = useState<boolean>(
    initialConsoles === null,
  );

  // Requête HTTP des jeux. Ne touche pas à `loading` au départ : il est déjà à true
  // quand le pré-chargement serveur a échoué (utilisé par l'effet de secours).
  const loadGames = useCallback(
    () =>
      fetch("/api/games")
        .then(async (reponse) => {
          const data: Game[] = await reponse.json();
          if (reponse.ok) setGames(data);
        })
        .catch((error) =>
          console.error("Erreur lors de la récupération des jeux :", error),
        )
        .finally(() => setLoadingGames(false)),
    [],
  );

  // Requête HTTP des consoles (POST = synchronisation avec les jeux avant lecture)
  const loadConsoles = useCallback(
    (options?: { sync?: boolean }) =>
      fetch("/api/consoles", { method: options?.sync ? "POST" : "GET" })
        .then(async (reponse) => {
          const data: Console[] = await reponse.json();
          if (reponse.ok) setConsoles(data);
        })
        .catch((error) =>
          console.error("Erreur lors de la récupération des consoles :", error),
        )
        .finally(() => setLoadingConsoles(false)),
    [],
  );

  // Rechargement déclenché par l'utilisateur : repasse `loading` à true le temps de la requête
  const fetchGames = useCallback(async () => {
    setLoadingGames(true);
    await loadGames();
  }, [loadGames]);

  const fetchConsoles = useCallback(
    async (options?: { sync?: boolean }) => {
      setLoadingConsoles(true);
      await loadConsoles(options);
    },
    [loadConsoles],
  );

  // Chargement côté client uniquement en secours si le pré-chargement serveur a échoué
  useEffect(() => {
    if (initialGames === null) loadGames();
    if (initialConsoles === null) loadConsoles();
  }, [initialGames, initialConsoles, loadGames, loadConsoles]);

  // Recherche synchrone d'un jeu par son identifiant directement dans le tableau en mémoire
  const getGameById = useCallback(
    (id: number) => {
      return games.find((game) => game.id === id);
    },
    [games],
  );

  // Injection des données et fonctions d'action dans le canal React
  return (
    <GamesContext.Provider
      value={{
        games,
        consoles,
        loading: loadingGames || loadingConsoles,
        refetchGames: fetchGames,
        refetchConsoles: fetchConsoles,
        getGameById,
      }}
    >
      {children}
    </GamesContext.Provider>
  );
}

// =========================================================================
// 4. CUSTOM HOOK (Récepteur)
// =========================================================================
/** Hook consommateur permettant aux composants enfants d'accéder au GamesContext */
export function useGamesContext() {
  // 'useContext' va chercher le Provider le plus proche situé au-dessus dans l'arbre React
  const context = useContext(GamesContext);

  // Sécurité dev : si useGamesContext() est appelé dans un composant qui n'est PAS emballé par le <GamesProvider>, on indique l'erreur.
  if (!context) {
    throw new Error(
      "useGamesContext doit être utilisé à l'intérieur d'un GamesProvider",
    );
  }

  // Renvoie { games, loading, refetchGames, getGameById }
  return context;
}
