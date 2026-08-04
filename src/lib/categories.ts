export type Category = {
  id: string;
  label: string;
  emoji: string;
  color: string; // pastel background
  textColor: string; // readable dark tone
};

export const EXPENSE_CATEGORIES: Category[] = [
  { id: "groceries", label: "Groceries & Ration", emoji: "🛒", color: "#FFD9C7", textColor: "#8A4A21" },
  { id: "rent", label: "Rent", emoji: "🏠", color: "#CDE7F0", textColor: "#1F5B73" },
  { id: "utilities", label: "Electricity & Bills", emoji: "💡", color: "#FFE7A8", textColor: "#7A5B00" },
  { id: "mobile", label: "Mobile Recharge", emoji: "📱", color: "#D8E7FF", textColor: "#2B4F8C" },
  { id: "emi", label: "EMI & Loans", emoji: "🏦", color: "#FFD3E4", textColor: "#8C2B52" },
  { id: "fuel", label: "Fuel & Transport", emoji: "⛽", color: "#E3DDFF", textColor: "#43308C" },
  { id: "food", label: "Dining & Zomato", emoji: "🍔", color: "#FFC9C9", textColor: "#8C2B2B" },
  { id: "shopping", label: "Shopping", emoji: "🛍️", color: "#FBD9C0", textColor: "#8A4A21" },
  { id: "medical", label: "Medical & Pharmacy", emoji: "💊", color: "#D3F0D3", textColor: "#2B6B2B" },
  { id: "education", label: "Education", emoji: "📚", color: "#C9ECF5", textColor: "#1F5B6B" },
  { id: "entertainment", label: "OTT & Fun", emoji: "🎬", color: "#FFE3C2", textColor: "#7A4A1F" },
  { id: "travel", label: "Travel", emoji: "✈️", color: "#D4E0FF", textColor: "#2B3D8C" },
  { id: "insurance", label: "Insurance", emoji: "🛡️", color: "#E0DCF5", textColor: "#4A3B8C" },
  { id: "investments", label: "SIP & Investments", emoji: "📈", color: "#C8F0DE", textColor: "#1F6B45" },
  { id: "gifts", label: "Gifts & Donations", emoji: "🎁", color: "#F5D6F0", textColor: "#7A2B6B" },
  { id: "other", label: "Other", emoji: "📦", color: "#E8E4DF", textColor: "#5A514A" },
];

export const INCOME_CATEGORIES: Category[] = [
  { id: "salary", label: "Salary", emoji: "💼", color: "#D3F0D3", textColor: "#2B6B2B" },
  { id: "freelance", label: "Freelance", emoji: "🧑‍💻", color: "#D8E7FF", textColor: "#2B4F8C" },
  { id: "business", label: "Business", emoji: "🏪", color: "#FFE7A8", textColor: "#7A5B00" },
  { id: "investments_income", label: "Investments", emoji: "📊", color: "#C8F0DE", textColor: "#1F6B45" },
  { id: "other_income", label: "Other Income", emoji: "💸", color: "#E8E4DF", textColor: "#5A514A" },
];

export const PAYMENT_METHODS = [
  "UPI",
  "Cash",
  "Credit Card",
  "Debit Card",
  "Net Banking",
  "Wallet",
  "Other",
];

export type Frequency = "daily" | "weekly" | "monthly" | "yearly";

export const FREQUENCIES: Array<{ id: Frequency; label: string; hint: string }> = [
  { id: "daily", label: "Daily", hint: "e.g. chai / tiffin" },
  { id: "weekly", label: "Weekly", hint: "e.g. groceries" },
  { id: "monthly", label: "Monthly", hint: "e.g. rent, EMI, SIP" },
  { id: "yearly", label: "Yearly", hint: "e.g. insurance, taxes" },
];

const EXPENSE_MAP = new Map(EXPENSE_CATEGORIES.map((c) => [c.id, c]));
const INCOME_MAP = new Map(INCOME_CATEGORIES.map((c) => [c.id, c]));

export function categoryMeta(
  id: string,
  type: "expense" | "income" = "expense",
): Category {
  const map = type === "income" ? INCOME_MAP : EXPENSE_MAP;
  return map.get(id) ?? {
    id,
    label: "Other",
    emoji: type === "income" ? "💸" : "📦",
    color: "#E8E4DF",
    textColor: "#5A514A",
  };
}

export function categoriesForType(type: "expense" | "income"): Category[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}
