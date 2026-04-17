// seed-db.js
// Script to populate Firestore with initial data

const admin = require("firebase-admin");
const serviceAccount = require("./serviceAccountKey.json");

// Initialize Firebase Admin
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

async function seedDatabase() {
  console.log("🌱 Starting database seeding...\n");

  try {
    // 1. CONFIG COLLECTION
    console.log("📝 Setting up config collection...");
    await db.collection("config").doc("admins").set({
      names: ["priyanshu@oneorigin.us", "oneorigin.reports@gmail.com"],
    });

    await db.collection("config").doc("timeConfig").set({
      reviewer: {
        average: 3,
        clients: {},
      },
      validator: {
        average: 1.5,
        clients: {},
      },
      both: {
        average: 4,
        clients: {},
      },
    });

    await db.collection("config").doc("goals").set({
      monthlyGoal: 1000,
      weeklyGoal: 250,
    });

    await db.collection("config").doc("clients").set({
      names: ["Bridge Port", "CONCORDIA HS & CLG", "NOVA CLG & HS"],
    });

    await db.collection("config").doc("users").set({
      names: ["Priyanshu Pathak", "Nethra V Prameya"],
      emails: {
        "0": "priyanshu@oneorigin.us",
        "1": "oneorigin.reports@gmail.com",
      },
    });

    await db.collection("config").doc("time").set({
      reviewer: {
        average: 3,
        clients: {},
      },
      validator: {
        average: 1.5,
        clients: {},
      },
      both: {
        average: 4,
        clients: {},
      },
    });

    // 2. MONTHLY REPORTS COLLECTION
    console.log("📊 Setting up monthlyReports collection...");
    await db.collection("monthlyReports").doc("report_001").set({
      userName: "priyanshu@oneorigin.us",
      month: "2026-04",
      mode: "both",
      fileCount: 150,
      accuracy: 98.5,
      performance: 45,
      status: "submitted",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      clientData: {
        "Client A": { files: 50, accuracy: 99, hours: 3 },
        "Client B": { files: 100, accuracy: 98, hours: 2 },
      },
    });

    await db.collection("monthlyReports").doc("report_002").set({
      userName: "oneorigin.reports@gmail.com",
      month: "2026-04",
      mode: "reviewer",
      fileCount: 120,
      accuracy: 97.8,
      performance: 40,
      status: "draft",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      clientData: {
        "Client C": { files: 70, accuracy: 97, hours: 2.5 },
        "Client D": { files: 50, accuracy: 99, hours: 1.5 },
      },
    });

    // 3. LEAVE TRACKER COLLECTION
    console.log("🏖️  Setting up leaveTracker collection...");
    await db.collection("leaveTracker").doc("leave_001").set({
      userName: "priyanshu@oneorigin.us",
      startDate: "2026-04-15",
      endDate: "2026-04-20",
      type: "vacation",
      status: "pending",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 4. STANDUPS COLLECTION
    console.log("🎯 Setting up standups collection...");
    await db.collection("standups").doc("standup_001").set({
      userName: "priyanshu@oneorigin.us",
      date: "2026-04-10",
      completed: true,
      fileCount: 25,
      accuracy: 99,
      notes: "Completed 3 documents for Client A",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await db.collection("standups").doc("standup_002").set({
      userName: "oneorigin.reports@gmail.com",
      date: "2026-04-10",
      completed: true,
      fileCount: 20,
      accuracy: 98,
      notes: "Started Client B project",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 5. AUDIT LOG COLLECTION
    console.log("📋 Setting up auditLog collection...");
    await db.collection("auditLog").doc("audit_001").set({
      action: "CREATE",
      collection: "monthlyReports",
      documentId: "report_001",
      userName: "priyanshu@oneorigin.us",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
      changes: {
        fileCount: 150,
        accuracy: 98.5,
      },
    });

    // 6. NOTES COLLECTION
    console.log("📝 Setting up notes collection...");
    await db.collection("notes").doc("note_001").set({
      userName: "priyanshu@oneorigin.us",
      content: "Need to review Client A submissions",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 7. KUDOS COLLECTION
    console.log("🌟 Setting up kudos collection...");
    await db.collection("kudos").doc("kudo_001").set({
      fromUser: "priyanshu@oneorigin.us",
      toUser: "oneorigin.reports@gmail.com",
      message: "Great work on the Client B project!",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 8. GOALS COLLECTION
    console.log("🎯 Setting up goals collection...");
    await db.collection("goals").doc("goal_001").set({
      userName: "priyanshu@oneorigin.us",
      goal: "Improve accuracy to 99.5%",
      target: "2026-05-31",
      progress: 70,
      status: "in-progress",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    await db.collection("goals").doc("goal_002").set({
      userName: "oneorigin.reports@gmail.com",
      goal: "Complete 500 files per month",
      target: "2026-05-30",
      progress: 55,
      status: "in-progress",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // 9. PUBLIC SUMMARIES COLLECTION
    console.log("📊 Setting up publicSummaries collection...");
    await db.collection("publicSummaries").doc("summary_2026_04").set({
      month: "2026-04",
      totalFileCount: 5000,
      averageAccuracy: 98.2,
      teamSize: 2,
      topPerformers: ["priyanshu@oneorigin.us"],
      lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log(
        "\n✅ Database seeding completed successfully!\n" +
        "📦 Collections created:\n" +
        "   ✓ config (with admins, timeConfig, goals, clients)\n" +
        "   ✓ monthlyReports\n" +
        "   ✓ leaveTracker\n" +
        "   ✓ standups\n" +
        "   ✓ auditLog\n" +
        "   ✓ notes\n" +
        "   ✓ kudos\n" +
        "   ✓ goals\n" +
        "   ✓ publicSummaries\n"
    );
  } catch (error) {
    console.error("❌ Error seeding database:", error);
  }

  // Close the connection
  await admin.app().delete();
  process.exit(0);
}

seedDatabase();
