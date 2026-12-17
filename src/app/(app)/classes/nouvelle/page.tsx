import { Suspense } from "react";
import { ClasseForm } from "@/components/ClasseForm";
import { Chargement } from "@/components/Coquille";

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <ClasseForm />
    </Suspense>
  );
}
