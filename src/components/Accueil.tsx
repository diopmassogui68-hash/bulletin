"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { CLE_DERNIERE, Chargement, useCoquille } from "./Coquille";

/** Ouvre directement la dernière classe utilisée : pas de clic inutile. */
export function Accueil() {
  const { classes } = useCoquille();
  const router = useRouter();

  useEffect(() => {
    if (!classes?.length) return;
    const derniere = localStorage.getItem(CLE_DERNIERE);
    const cible = classes.find((c) => c.id === derniere) ?? classes[0];
    router.replace(`/classes/${cible.id}`);
  }, [classes, router]);

  if (!classes || classes.length) return <Chargement />;

  return (
    <section className="mx-auto mt-6 max-w-2xl rounded-md border-[1.5px] border-trait bg-white p-8 sm:p-10">
      <h1 className="text-3xl font-bold">Bienvenue</h1>
      <p className="mt-3 max-w-prose text-lg text-crayon">
        Commencez par créer votre classe : ses matières avec leur barème, puis la liste des élèves.
        Ensuite, il suffit de taper les notes. Moyennes, rangs et moyenne annuelle se calculent seuls.
      </p>
      <Link href="/classes/nouvelle" className="btn btn-pri btn-grand mt-7">
        Créer ma classe
      </Link>
    </section>
  );
}
