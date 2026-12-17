import { Suspense } from "react";
import { Chargement, Coquille } from "@/components/Coquille";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Chargement />}>
      <Coquille>{children}</Coquille>
    </Suspense>
  );
}
