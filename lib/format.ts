import { formatInTimeZone } from "date-fns-tz";
export const zone = "Asia/Kolkata";
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
export const ist = (d: Date | string, pattern = "d MMM yyyy · h:mm a") =>
  formatInTimeZone(d, zone, pattern);
export const categories = [
  "Photographer", "Videographer", "Cinematographer", "Video Editor", "Artist / Illustrator",
  "Makeup Artist", "Graphic / UI Designer", "Musician", "DJ", "Drone Operator",
  "Event Host / Anchor", "Content Creator",
];
export const eventTypes = ["Wedding", "Pre-wedding", "Birthday", "Corporate Event", "College Fest", "Product Shoot", "Brand Campaign", "Concert / Live Show", "Real Estate", "Portrait / Personal", "Social Media Content", "Other"];
export const styleTags = ["Candid", "Traditional", "Cinematic", "Documentary", "Minimal", "Editorial", "Vintage", "Bold / Colourful", "Fine Art", "Drone Aerial"];
