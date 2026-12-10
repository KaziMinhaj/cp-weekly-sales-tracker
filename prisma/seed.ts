import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { addDays, todayDhaka, weekStart } from "../src/lib/dates";
import { REGIONS } from "../src/lib/constants";

const prisma = new PrismaClient();

const EMPLOYEES = [
  ["E001", "Nazmul Hossain", "নাজমুল হোসেন", "RSI", "EAST", "কুমিল্লা", ""],
  ["E002", "Rezaul Karim", "রেজাউল করিম", "ASM", "CENTRAL", "সাভার", ""],
  ["E003", "Kamal Uddin", "কামাল উদ্দিন", "ASM", "NORTH", "রংপুর", ""],
  ["E004", "Jahid Hasan", "জাহিদ হাসান", "AMM", "SOUTH", "খুলনা", ""],
  ["E005", "Abdus Salam", "আব্দুস সালাম", "TSO", "CENTRAL", "সাভার", "সাভার"],
  ["E006", "Alhaj Uddin", "আলহাজ্ব উদ্দিন", "TSO", "EAST", "কুমিল্লা", "কুমিল্লা সদর"],
  ["E007", "Shafiq Ahmed", "শফিক আহমেদ", "TSO", "NORTH", "বগুড়া", "বগুড়া সদর"],
  ["E008", "Tanvir Rahman", "তানভীর রহমান", "TSO", "SOUTH", "যশোর", "যশোর সদর"],
] as const;

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@captain.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
  await prisma.user.upsert({
    where: { email }, update: {},
    create: { email, name: "Admin", role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) },
  });
  await prisma.user.upsert({
    where: { email: "editor@captain.local" }, update: {},
    create: { email: "editor@captain.local", name: "Editor", role: "EDITOR", passwordHash: await bcrypt.hash("Editor@12345", 10) },
  });

  await prisma.employee.deleteMany();
  await prisma.employee.createMany({
    data: EMPLOYEES.map(([employeeId, nameEnglish, nameBengali, role, region, area, territory]) => ({
      employeeId, nameEnglish, nameBengali, role, region, area, territory, alias: "", status: "Active",
    })),
  });

  // Two weeks of sample data: the previous week (complete, with one holiday) and the current week (up to yesterday).
  const today = todayDhaka();
  const thisWeek = weekStart(today);
  const lastWeek = addDays(thisWeek, -7);
  await prisma.dailyEntry.deleteMany();
  await prisma.holiday.deleteMany();
  const asm = ["রেজাউল করিম", "নাজমুল হোসেন", "কামাল উদ্দিন", "জাহিদ হাসান"];
  const tso = ["আব্দুস সালাম", "আলহাজ্ব উদ্দিন", "শফিক আহমেদ", "তানভীর রহমান"];
  let n = 7;
  const rnd = (lo: number, hi: number) => { n = (n * 9301 + 49297) % 233280; return lo + Math.floor((n / 233280) * (hi - lo + 1)); };
  for (const ws of [lastWeek, thisWeek]) {
    for (let i = 0; i < 6; i++) {
      const date = addDays(ws, i);
      if (date >= today) continue;
      if (ws === lastWeek && i === 3) { await prisma.holiday.create({ data: { date, note: "Sample holiday" } }); continue; }
      for (let r = 0; r < 4; r++) {
        await prisma.dailyEntry.create({
          data: {
            date, region: REGIONS[r], supplementSales: rnd(5, 40), collegeSales: rnd(20, 120),
            bestAsmName: asm[r], bestAsmSales: rnd(30, 100), bestTsoName: tso[r], bestTsoSales: rnd(15, 60), createdBy: email,
          },
        });
      }
    }
  }
  console.log(`Seeded. Admin login: ${email} / ${password}`);
}
main().finally(() => prisma.$disconnect());
