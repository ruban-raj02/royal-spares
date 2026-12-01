"use client";
import { useState } from "react";
import { CategoryDetail, CategoryProductItem } from "@/lib/data";
import { CategoryHero } from "./category-hero";
import { CategoryCatalog } from "./category-catalog";
import { CategoryServiceBulletin } from "./category-service-bulletin";
import { CategoryVinBanner } from "./category-vin-banner";

export function CategoryPageContainer({
  category,
  initialProducts,
}: {
  category: CategoryDetail;
  initialProducts?: CategoryProductItem[];
}) {
  const [selectedBikeFilter, setSelectedBikeFilter] = useState("all");

  return (
    <>
      {/* 1. Category Hero (Header, Status, Category Switcher & Compatibility Bar) */}
      <CategoryHero
        category={category}
        selectedBikeFilter={selectedBikeFilter}
        onSelectBikeFilter={setSelectedBikeFilter}
      />

      {/* 2. Main Products Catalog (Sub-Categories, Filters Sidebar & Product Grid / List) */}
      <CategoryCatalog
        category={category}
        selectedBikeFilter={selectedBikeFilter}
        initialProducts={initialProducts}
      />

      {/* 3. Official Workshop Service Bulletin (Bleeding & Bedding Guide, PDF Download) */}
      {/* <CategoryServiceBulletin category={category} /> */}

      {/* 4. Bottom Zero-Dispute VIN Fitment Banner & Pressure Test Guarantee */}
      <CategoryVinBanner category={category} />
    </>
  );
}
