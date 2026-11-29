import { OrderType } from "../models/orderModel";

// Generate a random numeric OTP code
export function generateOTP(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Mock emailing/SMS system
export function sendMockOTP(emailOrPhone: string, otp: string) {
  console.log(`\n======================================================`);
  console.log(`✉️  MOCK OTP DISPATCH SYSTEM`);
  console.log(`➡️  Recipient: ${emailOrPhone}`);
  console.log(`➡️  Verification Code: ${otp}`);
  console.log(`➡️  Valid for: 5 minutes`);
  console.log(`======================================================\n`);
  return true;
}

// Simple rule-based sentiment analyzer representing AI Review Sentiment Analysis
export function analyzeSentiment(text: string): "positive" | "negative" | "neutral" {
  const lower = text.toLowerCase();
  const positiveWords = ["good", "great", "excellent", "comfortable", "perfect", "love", "amazing", "quality", "nice", "premium"];
  const negativeWords = ["bad", "poor", "uncomfortable", "broken", "cheap", "hate", "worst", "fake", "damage", "hurt"];

  let positiveCount = 0;
  let negativeCount = 0;

  positiveWords.forEach((word) => {
    if (lower.includes(word)) positiveCount++;
  });

  negativeWords.forEach((word) => {
    if (lower.includes(word)) negativeCount++;
  });

  if (positiveCount > negativeCount) return "positive";
  if (negativeCount > positiveCount) return "negative";
  return "neutral";
}

// AI description generator placeholder
export function generateAIDescription(productName: string, brand: string, category: string): string {
  const descriptions = [
    `Experience ultimate comfort with the all-new ${productName} by ${brand}. Masterfully crafted for high-performance and daily lifestyle, these ${category} shoes integrate breathable tech with a sleek profile to keep your stride light and energetic.`,
    `Step up your style game with ${brand}'s signature ${productName}. Designed with premium materials and ergonomic cushioning, this pair of ${category} footwear delivers elite traction and timeless elegance suitable for any occasion.`,
    `Engineered for durability, the ${productName} from ${brand} represents the intersection of luxury and utility. Designed with modern design aesthetics, they provide a snug fit, soft step-in feel, and outstanding responsiveness for active lifestyles.`
  ];
  return descriptions[Math.floor(Math.random() * descriptions.length)];
}

// Generate GST invoice structure
export interface GSTInvoice {
  invoiceNumber: string;
  orderId: string;
  date: string;
  sellerGSTIN: string;
  companyName: string;
  buyerName: string;
  subTotal: number;
  cgst: number; // 9%
  sgst: number; // 9%
  igst: number; // 0% (intra-state assumed)
  grandTotal: number;
}

export function generateGSTInvoice(order: OrderType, sellerId: string, companyName: string, gstin: string): GSTInvoice {
  const itemsSubtotal = order.items
    .filter((i) => i.sellerId === sellerId)
    .reduce((sum, item) => sum + item.price * item.quantity, 0);

  const cgst = parseFloat((itemsSubtotal * 0.09).toFixed(2));
  const sgst = parseFloat((itemsSubtotal * 0.09).toFixed(2));
  
  return {
    invoiceNumber: "SLX-GST-" + order.id.replace("ORD", "") + "-" + sellerId.substring(0, 3).toUpperCase(),
    orderId: order.id,
    date: new Date(order.createdAt).toLocaleDateString(),
    sellerGSTIN: gstin,
    companyName: companyName,
    buyerName: order.shippingAddress.name,
    subTotal: itemsSubtotal,
    cgst: cgst,
    sgst: sgst,
    igst: 0,
    grandTotal: parseFloat((itemsSubtotal + cgst + sgst).toFixed(2)),
  };
}

// Sales forecasting (simulate forecast algorithm)
export function forecastSales(pastSales: { date: string; amount: number }[]): { date: string; forecastedAmount: number }[] {
  // Simple moving average + trend simulation
  const forecast: { date: string; forecastedAmount: number }[] = [];
  const baseDate = new Date();
  
  for (let i = 1; i <= 6; i++) {
    const date = new Date(baseDate.getFullYear(), baseDate.getMonth() + i, 1);
    const dateStr = date.toLocaleString("default", { month: "short", year: "numeric" });
    const lastAmount = pastSales.length > 0 ? pastSales[pastSales.length - 1].amount : 50000;
    
    // Simulate positive marketplace trend (e.g. 5-10% monthly increase + seasonality)
    const factor = 1.05 + Math.random() * 0.05;
    const forecastedAmount = Math.round(lastAmount * factor);
    
    forecast.push({ date: dateStr, forecastedAmount });
    pastSales.push({ date: dateStr, amount: forecastedAmount }); // Feed forward
  }

  return forecast;
}
