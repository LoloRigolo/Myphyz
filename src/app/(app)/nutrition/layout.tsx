import { NutritionTabs } from "@/components/nutrition/nutrition-tabs";

export default function NutritionLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <NutritionTabs />
      {children}
    </>
  );
}
