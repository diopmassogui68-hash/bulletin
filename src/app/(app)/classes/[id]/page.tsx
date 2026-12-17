import { Suspense } from "react";
import { ClasseVue } from "@/components/ClasseVue";
import { Chargement } from "@/components/Coquille";

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <ClasseVue />
    </Suspense>
  );
}
