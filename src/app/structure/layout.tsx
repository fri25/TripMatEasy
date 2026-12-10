import { MobileFrame } from "@/components/ui";

/** Espace structure : gestionnaires de ministère, direction ou projet (CDC 4.2). */
export default function StructureLayout({ children }: LayoutProps<"/structure">) {
  return <MobileFrame>{children}</MobileFrame>;
}
