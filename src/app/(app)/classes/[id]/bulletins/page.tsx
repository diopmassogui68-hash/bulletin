import { Suspense } from "react";
import { BulletinsVue } from "@/components/BulletinsVue";
import { Chargement } from "@/components/Coquille";

export default function Page() {
  return (
    <Suspense fallback={<Chargement />}>
      <BulletinsVue />
    </Suspense>
  );
}
