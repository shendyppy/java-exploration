import { cn } from "@/lib/utils";

/** Skeleton (shadcn) — placeholder loading polos.
 *  Atom atoms/Skeleton kita pertahankan apa adanya (API h/w/style + efek shimmer
 *  via kelas .skeleton) supaya tidak memutus pemanggil lama. Primitive ini adalah
 *  versi shadcn murni untuk dipakai di komponen baru. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-lg bg-surface-soft", className)}
      {...props}
    />
  );
}

export { Skeleton };
