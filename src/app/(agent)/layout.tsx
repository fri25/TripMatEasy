import { MobileFrame } from "@/components/ui";

/** Application agent : PWA mobile (écrans 1 à 4 de la maquette). */
export default function AgentLayout({ children }: LayoutProps<"/">) {
  return <MobileFrame>{children}</MobileFrame>;
}
