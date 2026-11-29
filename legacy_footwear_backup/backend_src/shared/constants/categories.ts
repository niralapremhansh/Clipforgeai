export const marketplaceCategories = [
  "Electronics",
  "Fashion",
  "Shoes",
  "Watches",
  "Beauty",
  "Home & Kitchen",
  "Furniture",
  "Books",
  "Sports",
  "Appliances",
  "Toys",
  "Accessories",
] as const;

export type MarketplaceCategory = (typeof marketplaceCategories)[number];
