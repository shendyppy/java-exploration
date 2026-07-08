import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** cn — gabung class conditional (clsx) lalu buang konflik utility Tailwind
 *  (tailwind-merge, mis. "p-2 p-4" → "p-4"). Standar shadcn/ui; dipakai semua
 *  komponen di components/ui. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
