export const REGIONS = ["CENTRAL", "EAST", "NORTH", "SOUTH"] as const;
export type Region = (typeof REGIONS)[number];

export const REGION_EN: Record<Region, string> = {
  CENTRAL: "Central",
  EAST: "East",
  NORTH: "North",
  SOUTH: "South",
};
export const REGION_BN: Record<Region, string> = {
  CENTRAL: "সেন্ট্রাল",
  EAST: "ইস্ট",
  NORTH: "নর্থ",
  SOUTH: "সাউথ",
};

export const DAY_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"]; // index = JS getUTCDay()
export const MONTH_BN = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

export const TIMEZONE = "Asia/Dhaka";
