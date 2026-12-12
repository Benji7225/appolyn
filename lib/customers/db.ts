'use client';
// Accès base des sections Utilisateurs et Paywalls. Tables récentes (sdk_*, app_store_events, tables de la
// migration du 12/12) absentes des types générés : accès non typé, comme les autres pages.
// Un seul point d'entrée : la copie figée de vérification le remplace par des données en mémoire.
import { supabase } from '@/lib/supabase';

export const udb = supabase as unknown as { from: (t: string) => any };
