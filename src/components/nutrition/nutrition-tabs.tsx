import { LinkTabs } from "@/components/ui";

const TABS = [
  { href: "/nutrition", label: "Journal", exact: true },
  { href: "/nutrition/foods", label: "Aliments" },
  { href: "/nutrition/meals", label: "Repas" },
  { href: "/nutrition/calculator", label: "Calcul TDEE" },
];

export function NutritionTabs() {
  return <LinkTabs tabs={TABS} label="Nutrition" />;
}
