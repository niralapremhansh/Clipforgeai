export const userRoles = ["customer", "seller", "admin", "super_admin"] as const;

export type UserRole = (typeof userRoles)[number];

export const roleHierarchy: Record<UserRole, number> = {
  customer: 10,
  seller: 20,
  admin: 80,
  super_admin: 100,
};
