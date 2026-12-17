import { Suspense } from "react";
import { Accueil } from "@/components/Accueil";
import { Chargement } from "@/components/Coquille";

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <Accueil />
    </Suspense>
  );
}
