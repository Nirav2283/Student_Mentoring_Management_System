import "dotenv/config";
import pg from "pg";

const pool = new pg.Pool({
  connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
});

async function main() {
  await pool.query(
    `INSERT INTO "Roles" ("RoleID", "Code") VALUES (1, 'ADMIN'), (2, 'MENTOR'), (3, 'STUDENT'), (4, 'SUPER_ADMIN') ON CONFLICT DO NOTHING`
  );
  await pool.query(
    `INSERT INTO "AccountStatuses" ("AccountStatusID", "Code") VALUES (1, 'INVITED'), (2, 'ACTIVE'), (3, 'SUSPENDED') ON CONFLICT DO NOTHING`
  );
  await pool.query(
    `INSERT INTO "ActivityStatuses" ("ActivityStatusID", "Code") VALUES (0, 'INACTIVE'), (1, 'ACTIVE') ON CONFLICT DO NOTHING`
  );
  await pool.query(
    `INSERT INTO "AttendanceStatuses" ("AttendanceStatusID", "Code") VALUES (1, 'PRESENT'), (2, 'ABSENT') ON CONFLICT DO NOTHING`
  );
  await pool.query(
    `INSERT INTO "StressLevels" ("StressLevelID", "Code") VALUES (1, 'LOW'), (2, 'MEDIUM'), (3, 'HIGH') ON CONFLICT DO NOTHING`
  );
  await pool.query(
    `INSERT INTO "LearnerTypes" ("LearnerTypeID", "Code") VALUES (1, 'FAST'), (2, 'AVERAGE'), (3, 'ADVANCED') ON CONFLICT DO NOTHING`
  );
  console.log("All 6 lookup tables seeded successfully.");
}

main()
  .catch((err) => {
    console.error("Lookup seed failed:", err);
    process.exit(1);
  })
  .finally(() => pool.end());
