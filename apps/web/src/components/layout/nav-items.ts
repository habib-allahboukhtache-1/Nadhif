import {
  BarChart3,
  Camera,
  Info,
  Map,
  Palette,
  Sparkles,
  Home,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  key: "home" | "map" | "report" | "impact" | "about" | "brand" | "design";
  icon: LucideIcon;
}

export const PRIMARY_NAV: NavItem[] = [
  { href: "/", key: "home", icon: Home },
  { href: "/map", key: "map", icon: Map },
  { href: "/report/new", key: "report", icon: Camera },
  { href: "/impact", key: "impact", icon: BarChart3 },
  { href: "/about", key: "about", icon: Info },
];

export const SECONDARY_NAV: NavItem[] = [
  { href: "/brand", key: "brand", icon: Sparkles },
  { href: "/design", key: "design", icon: Palette },
];

export const ALL_NAV: NavItem[] = [...PRIMARY_NAV, ...SECONDARY_NAV];
