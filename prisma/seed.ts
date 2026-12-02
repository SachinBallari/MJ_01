import { BOOKING_PREFIX } from "../lib/config";
import "../scripts/load-env";
import { BookingStatus, PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { DEFAULT_ADMIN_EMAILS, parseAdminEmails } from "../lib/admins";
import { syncAdmins } from "../lib/admins-sync";
import { addDays, startOfDay } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { pricing } from "@/features/booking/pricing";
import { categories, eventTypes, styleTags, zone, ist } from "../lib/format";
const db = new PrismaClient();
const names = [
  "Mira Kapoor",
  "Arjun Mehta",
  "Isha Kulkarni",
  "Dev Shah",
  "Ananya Rao",
  "Kabir Sethi",
  "Niyati Joshi",
  "Ayaan Khan",
  "Tara Desai",
  "Rohan Naik",
  "Leela Nair",
  "Neel Patil",
  "Pia Jain",
  "Sameer Gupta",
  "Diya Reddy",
  "Aditi Roy",
];
const cities = ["Bengaluru", "Hubballi-Dharwad", "Mumbai", "Pune", "Hyderabad"];
const titles = [
  "Editorial portrait session",
  "Brand film session",
  "Short film edit",
  "Brand identity workshop",
  "Social reel session",
];
async function seed() {
  const emails = parseAdminEmails(
    process.env.ADMIN_EMAILS || DEFAULT_ADMIN_EMAILS.join(","),
  );
  await syncAdmins(db, emails, process.env.ADMIN_SEED_PASSWORD ?? "");
  const demo = await hash("Demo@1234", 12);
  for (const [key, value] of Object.entries({
    commissionPercent: 10,
    taxPercent: 18,
    holdMinutes: 10,
    cancellationWindowHours: 24,
    categories,
    eventTypes,
    styleTags,
  }))
    await db.platformSetting.upsert({
      where: { key },
      create: { key, value },
      update: {},
    });
  const creators = [];
  for (const [i, name] of names.entries()) {
    const handle = name.toLowerCase().replace(" ", "-"),
      category = categories[i % categories.length];
    const email = i === 0 ? "creator@demo.app" : handle + "@demo.app";
    const avatarUrl =
      "https://i.pravatar.cc/160?img=" +
      [47, 12, 44, 11, 49, 13, 45, 14, 48, 15, 46, 33, 43, 17, 32, 36][i];
    const user = await db.user.upsert({
      where: { email },
      create: {
        email,
        name,
        passwordHash: demo,
        role: "CREATOR",
        avatarUrl,
        onboardingCompletedAt: new Date(),
        onboardingStep: 6,
      },
      update: {},
    });
    const creator = await db.creatorProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        handle,
        city: cities[i % 5],
        headline: [
          "Editorial & lifestyle photographer",
          "Independent filmmaker",
          "Film & colour editor",
          "Visual identity designer",
          "Social-first video creator",
        ][i % 5],
        bio: "I work with people and independent brands to create thoughtful, character-led work. Each project begins with a conversation about your story.",
        categories: [category],
        skills: ["Art direction", "Storytelling"],
        languages: ["English", "Hindi"],
        yearsExperience: (i % 8) + 3,
        status: i < 12 ? "APPROVED" : i < 15 ? "PENDING_REVIEW" : "REJECTED",
        featured: i < 4,
        rejectionReason:
          i === 15 ? "Please add more recent project work." : null,
        payoutUpiId: handle + "@demo",
      },
      update: {},
    });
    const services = [];
    for (let j = 0; j < 2 + (i % 3); j++) {
      const id = "seed-service-" + i + "-" + j;
      services.push(
        await db.service.upsert({
          where: { id },
          create: {
            id,
            creatorId: creator.id,
            title: j
              ? [
                  "",
                  "Studio package",
                  "Campaign package",
                  "Full-day production",
                ][j]
              : titles[i % 5],
            description:
              "A planned creative session with a personal consultation and edited deliverables.",
            category,
            priceInPaise: (1500 + i * 500 + j * 2200) * 100,
            durationMinutes: 60 + j * 30,
            deliveryDays: 3 + j,
            inclusions: ["Creative consultation", "Edited final files"],
            order: j,
          },
          update: {},
        }),
      );
    }
    for (let j = 0; j < 4 + (i % 3); j++) {
      const id = "seed-work-" + i + "-" + j;
      await db.portfolioItem.upsert({
        where: { id },
        create: {
          id,
          creatorId: creator.id,
          mediaUrl:
            "https://picsum.photos/seed/tagx-" + i + "-" + j + "/800/600",
          title: [
            "Light studies",
            "In the city",
            "Personal work",
            "Field notes",
            "After hours",
            "Form & colour",
          ][j],
          order: j,
        },
        update: {},
      });
    }
    for (let day = 0; day < 7; day++) {
      const id = "seed-rule-" + i + "-" + day;
      await db.availabilityRule.upsert({
        where: { id },
        create: {
          id,
          creatorId: creator.id,
          weekday: day,
          startMinute: 540,
          endMinute: 1080,
        },
        update: {},
      });
    }
    creators.push({ creator, service: services[0] });
  }
  const clients = [];
  for (let i = 0; i < 8; i++) {
    const email = i ? "client" + i + "@demo.app" : "client@demo.app";
    const user = await db.user.upsert({
      where: { email },
      create: {
        email,
        name: [
          "Riya Sharma",
          "Varun Rao",
          "Sneha Das",
          "Rahul Bose",
          "Asha Shah",
          "Meera Jain",
          "Adil Malik",
          "Nina Sinha",
        ][i],
        role: "CLIENT",
        passwordHash: demo,
        phone: "9876543210",
        onboardingStep: 3,
        onboardingCompletedAt: new Date(),
      },
      update: {},
    });
    if (!user.avatarUrl)
      await db.user.update({
        where: { id: user.id },
        data: {
          avatarUrl:
            "https://i.pravatar.cc/160?img=" +
            [5, 60, 9, 59, 24, 26, 51, 29][i],
        },
      });
    clients.push(
      await db.clientProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          city: cities[i % 5],
          interests: [categories[i % categories.length]],
        },
        update: {},
      }),
    );
  }
  const statuses: BookingStatus[] = [
    "CONFIRMED",
    "COMPLETED",
    "DELIVERED",
    "COMPLETED",
    "IN_PROGRESS",
    "CANCELLED",
    "REFUNDED",
    "DISPUTED",
    "PENDING_PAYMENT",
    "COMPLETED",
  ];
  const now = new Date();
  for (let i = 0; i < 40; i++) {
    const code = (BOOKING_PREFIX + "DEMO") + String(i + 1).padStart(2, "0");
    if (await db.booking.findUnique({ where: { code } })) continue;
    const { creator, service } = creators[i < 10 ? 0 : i % 12];
    const client = clients[i < 10 ? 0 : i % 8],
      status = statuses[i % 10];
    const future = ["CONFIRMED", "PENDING_PAYMENT"].includes(status);
    const day = addDays(startOfDay(now), future ? 1 + (i % 12) : -1 - i * 2);
    const startAt = fromZonedTime(
      ist(day, "yyyy-MM-dd") +
        "T" +
        String(9 + (i % 7)).padStart(2, "0") +
        ":00:00",
      zone,
    );
    const createdAt = addDays(startAt, -4);
    const amounts = pricing(service.priceInPaise, 10, 18);
    await db.$transaction(async (tx) => {
      const booking = await tx.booking.create({
        data: {
          code,
          clientId: client.id,
          creatorId: creator.id,
          serviceId: service.id,
          serviceTitle: service.title,
          createdAt,
          startAt,
          endAt: new Date(+startAt + 3600000),
          status,
          ...amounts,
          holdExpiresAt:
            status === "PENDING_PAYMENT" ? new Date(+now + 600000) : null,
          completedAt: status === "COMPLETED" ? startAt : null,
          deliveredAt: status === "DELIVERED" ? now : null,
          payment: {
            create: {
              provider: "MOCK",
              status:
                status === "REFUNDED"
                  ? "REFUNDED"
                  : status === "CANCELLED"
                    ? "FAILED"
                    : status === "PENDING_PAYMENT"
                      ? "CREATED"
                      : "CAPTURED",
              amountInPaise: amounts.totalInPaise,
              createdAt,
            },
          },
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: "seed",
          action: status,
          entityType: "Booking",
          entityId: booking.id,
          meta: { code },
          createdAt,
        },
      });
      if (status === "COMPLETED") {
        await tx.payout.create({
          data: {
            bookingId: booking.id,
            creatorId: creator.id,
            amountInPaise: amounts.subtotalInPaise - amounts.platformFeeInPaise,
            status: i % 3 ? "PENDING" : "PAID",
            paidAt: i % 3 ? null : startAt,
            createdAt: startAt,
          },
        });
        await tx.review.create({
          data: {
            bookingId: booking.id,
            clientId: client.id,
            creatorId: creator.id,
            rating: i % 4 ? 5 : 4,
            comment: [
              "The final work captured exactly what we had in mind.",
              "A thoughtful collaborator from the first conversation.",
              "Beautiful detail and a really relaxed session.",
            ][i % 3],
          },
        });
      }
    });
  }
  for (const { creator } of creators) {
    const r = await db.review.aggregate({
      where: { creatorId: creator.id, isHidden: false },
      _avg: { rating: true },
      _count: true,
    });
    await db.creatorProfile.update({
      where: { id: creator.id },
      data: { ratingAvg: r._avg.rating ?? 0, ratingCount: r._count },
    });
  }
  console.log(
    "Seed ready. Client: client@demo.app / Demo@1234. Creator: creator@demo.app / Demo@1234. Admin: " +
      emails.join(", ") +
      " (ADMIN_SEED_PASSWORD).",
  );
}
seed()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
