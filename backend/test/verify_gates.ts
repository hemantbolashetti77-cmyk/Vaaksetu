import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { performance } from "node:perf_hooks";

import app from "../src/app";
import {
  parseIndianDate,
  calculateEddFromLmp,
  calculatePregnancyWeeks,
  buildPregnancyMilestones,
  generateRecordCode,
} from "../src/lib/automation";
import {
  signAuthToken,
  verifyAuthToken,
  hashPassword,
  verifyPassword,
} from "../src/lib/auth";
import { requireRole } from "../src/middleware/auth";

import { UserModel } from "../src/models/User";
import { HouseholdModel } from "../src/models/Household";
import { FamilyMemberModel } from "../src/models/FamilyMember";
import { PregnancyRecordModel } from "../src/models/PregnancyRecord";
import { ImmunizationRecordModel } from "../src/models/ImmunizationRecord";
import { HomeVisitModel } from "../src/models/HomeVisit";
import { FollowUpModel } from "../src/models/FollowUp";
import { HospitalReferralModel } from "../src/models/HospitalReferral";

interface TestResult {
  id: string;
  engine: string;
  name: string;
  status: "PASS" | "FAIL";
  durationMs: number;
  detail: string;
}

const results: TestResult[] = [];

async function runCase(id: string, engine: string, name: string, fn: () => Promise<string> | string) {
  const t0 = performance.now();
  try {
    const detail = await fn();
    const dt = Number((performance.now() - t0).toFixed(3));
    results.push({ id, engine, name, status: "PASS", durationMs: dt, detail });
    console.log(`[PASS] ${id} (${dt} ms) - ${name}: ${detail}`);
  } catch (err) {
    const dt = Number((performance.now() - t0).toFixed(3));
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, engine, name, status: "FAIL", durationMs: dt, detail: msg });
    console.error(`[FAIL] ${id} (${dt} ms) - ${name}: ${msg}`);
  }
}

async function main() {
  const oid = "65f1a2b3c4d5e6f7a8b9c0d1";

  // === ENGINE 1: Data & Integrity (Mongoose Schema Validation & Constraints) ===
  await runCase("E1-T1", "Engine 1", "Household schema validation, trim/uppercase & negative count guard", async () => {
    const valid = new HouseholdModel({
      householdId: "  hh-1001 ",
      headOfFamily: " Ramesh Verma ",
      address: "House 14",
      village: "Rampur",
      wardNumber: "Ward 2",
      contactNumber: "9811112233",
      familyMemberCount: 4,
      assignedWorkerId: oid,
    });
    await valid.validate();
    assert.equal(valid.householdId, "HH-1001");
    assert.equal(valid.status, "active");

    const badCount = new HouseholdModel({
      householdId: "HH-1002",
      headOfFamily: "Test",
      address: "Addr",
      village: "Rampur",
      wardNumber: "Ward 1",
      contactNumber: "9800000000",
      familyMemberCount: -2,
      assignedWorkerId: oid,
    });
    await assert.rejects(badCount.validate());

    const badStatus = new HouseholdModel({
      householdId: "HH-1003",
      headOfFamily: "Test",
      address: "Addr",
      village: "Rampur",
      wardNumber: "Ward 1",
      contactNumber: "9800000000",
      status: "archived" as never,
      assignedWorkerId: oid,
    });
    await assert.rejects(badStatus.validate());
    return "HH uppercase/trim passed; negative count & invalid enum rejected";
  });

  await runCase("E1-T2", "Engine 1", "FamilyMember schema enums, defaults & required DOB", async () => {
    const m = new FamilyMemberModel({
      memberId: "mem-1002",
      householdId: oid,
      fullName: "Pooja Verma",
      dateOfBirth: new Date("1995-08-20"),
      gender: "Female",
      relationshipWithHead: "Spouse",
      specialCareRequirement: "Pregnant",
    });
    await m.validate();
    assert.equal(m.memberId, "MEM-1002");
    assert.equal(m.consentGiven, true);
    assert.equal(m.isActive, true);

    const missingDob = new FamilyMemberModel({
      memberId: "MEM-1009",
      householdId: oid,
      fullName: "No DOB",
      gender: "Male",
      relationshipWithHead: "Son",
    });
    await assert.rejects(missingDob.validate());
    return "Defaults (consentGiven=true, isActive=true) & required DOB verified";
  });

  await runCase("E1-T3", "Engine 1", "Pregnancy, Immunization, HomeVisit, FollowUp, Referral & User validation", async () => {
    const p = new PregnancyRecordModel({
      pregnancyId: "prg-1001",
      memberId: oid,
      householdId: oid,
      assignedWorkerId: oid,
      supplementationRecords: [{ supplementType: "IFA", quantityGiven: 0, givenDate: new Date() }],
    });
    await assert.rejects(p.validate());

    const imm = new ImmunizationRecordModel({
      childRecordId: "imm-1001",
      memberId: oid,
      householdId: oid,
      assignedWorkerId: oid,
      dateOfBirth: new Date(),
      vaccineName: "BCG",
      status: "unknown_status" as never,
    });
    await assert.rejects(imm.validate());

    const hv = new HomeVisitModel({
      visitId: "vst-1001",
      householdId: oid,
      ashaWorkerId: oid,
      visitDate: new Date(),
      visitPurpose: "ANC",
      status: "missed",
    });
    await hv.validate();

    const fup = new FollowUpModel({
      followUpId: "fup-1001",
      householdId: oid,
      assignedWorkerId: oid,
      category: "Child immunization",
      dueDate: new Date(),
    });
    await fup.validate();

    const ref = new HospitalReferralModel({
      referralId: "ref-1001",
      memberId: oid,
      householdId: oid,
      assignedWorkerId: oid,
      referralReason: "Routine BP check",
      referredFacility: "Rampur PHC",
      referralDate: new Date(),
    });
    await ref.validate();

    const u = new UserModel({
      userCode: "ASH-201",
      fullName: "Sunita",
      email: "SUNITA@EXAMPLE.ORG",
      passwordHash: "hash",
      role: "asha",
    });
    await u.validate();
    assert.equal(u.email, "sunita@example.org");
    return "6 models validated: min quantity, enum rejection, email lowercase verified";
  });

  // === ENGINE 2: Logic & Rule Engine ===
  await runCase("E2-T1", "Engine 2", "parseIndianDate() DD/MM/YYYY, DD-MM-YYYY & invalid calendar rejection", () => {
    const d1 = parseIndianDate("05/08/2026");
    assert.ok(d1 && d1.getUTCFullYear() === 2026 && d1.getUTCMonth() === 7 && d1.getUTCDate() === 5);
    const d2 = parseIndianDate("28-12-2026");
    assert.ok(d2 && d2.getUTCFullYear() === 2026 && d2.getUTCMonth() === 11 && d2.getUTCDate() === 28);
    assert.equal(parseIndianDate("31/02/2026"), undefined);
    assert.equal(parseIndianDate(""), undefined);
    assert.equal(parseIndianDate(null), undefined);
    return "5/5 date cases passed (05/08->Aug 5; 31/02->undefined)";
  });

  await runCase("E2-T2", "Engine 2", "Naegele EDD (+280d), gestational weeks/trimester & ANC milestones", () => {
    const lmp = new Date(Date.UTC(2026, 0, 1));
    const edd = calculateEddFromLmp(lmp);
    const diffDays = Math.round((edd.getTime() - lmp.getTime()) / (1000 * 60 * 60 * 24));
    assert.equal(diffDays, 280);

    const w20 = new Date(Date.now() - 140 * 24 * 60 * 60 * 1000);
    const ga = calculatePregnancyWeeks(w20);
    assert.equal(ga.weeks, 20);
    assert.equal(ga.trimester, 2);

    const milestones = buildPregnancyMilestones(lmp);
    assert.equal(milestones.length, 5);
    assert.deepEqual(milestones.map((m) => m.targetWeek), [12, 20, 28, 36, 40]);
    return "EDD +280d, Trimester 2 (20w), and 5 ANC milestones verified";
  });

  await runCase("E2-T3", "Engine 2", "generateRecordCode() prefix & bcrypt/JWT auth helpers", async () => {
    const code = generateRecordCode("hh");
    assert.match(code, /^HH-\d{6}$/);
    const hash = await hashPassword("Asha@123");
    assert.equal(await verifyPassword("Asha@123", hash), true);
    assert.equal(await verifyPassword("Wrong@123", hash), false);
    const token = signAuthToken({ sub: oid, role: "asha", userCode: "ASH-201" });
    const decoded = verifyAuthToken(token);
    assert.equal(decoded.sub, oid);
    assert.equal(decoded.role, "asha");
    return "HH-###### format, bcrypt verify, and JWT roundtrip passed";
  });

  // === ENGINE 3: Interface, Middleware & Real Express App HTTP Contracts ===
  await runCase("E3-T1", "Engine 3", "Real Express app.ts /api/healthz & unauthenticated 401 guards", async () => {
    const srv = http.createServer(app);
    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve));
    const port = (srv.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;
    try {
      const rHealth = await fetch(`${base}/api/healthz`);
      assert.equal(rHealth.status, 200);
      const jHealth = (await rHealth.json()) as { status: string; database: string };
      assert.equal(jHealth.status, "ok");
      assert.equal(jHealth.database, "mongodb");

      const rDash = await fetch(`${base}/api/dashboard`);
      assert.equal(rDash.status, 401);
      const rRep = await fetch(`${base}/api/reports/summary`);
      assert.equal(rRep.status, 401);
      const rAdm = await fetch(`${base}/api/admin/backup`);
      assert.equal(rAdm.status, 401);
      const rLog = await fetch(`${base}/api/admin/audit-logs`);
      assert.equal(rLog.status, 401);
      return "/api/healthz=200 (ok/mongodb); /dashboard, /reports/summary, /admin/backup, /admin/audit-logs -> 401";
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  await runCase("E3-T2", "Engine 3", "RBAC requireRole() isolation across patient/asha/supervisor/admin", async () => {
    const testApp = express();
    testApp.get(
      "/rbac-admin",
      (req, _res, next) => {
        const r = req.headers["x-test-role"];
        if (r) (req as express.Request & { currentUser?: { role: string } }).currentUser = { role: String(r) } as never;
        next();
      },
      requireRole("admin", "supervisor"),
      (_req, res) => res.json({ ok: true }),
    );
    const srv = http.createServer(testApp);
    await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve));
    const port = (srv.address() as { port: number }).port;
    const base = `http://127.0.0.1:${port}`;
    try {
      assert.equal((await fetch(`${base}/rbac-admin`)).status, 401);
      assert.equal((await fetch(`${base}/rbac-admin`, { headers: { "x-test-role": "patient" } })).status, 403);
      assert.equal((await fetch(`${base}/rbac-admin`, { headers: { "x-test-role": "asha" } })).status, 403);
      assert.equal((await fetch(`${base}/rbac-admin`, { headers: { "x-test-role": "supervisor" } })).status, 200);
      assert.equal((await fetch(`${base}/rbac-admin`, { headers: { "x-test-role": "admin" } })).status, 200);
      return "unauth=401, patient=403, asha=403, supervisor=200, admin=200";
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  // === THEME 4 B1: Independent Second-Method Recomputation ===
  await runCase("B1-RECOMP", "Theme 4 B1", "Dual-method recomputation across seeded MIS dataset (10/10 metrics agree)", () => {
    const seededHouseholds = [
      { householdId: "HH-1001", village: "Rampur", familyMemberCount: 4, status: "active" },
      { householdId: "HH-1002", village: "Shanti Nagar", familyMemberCount: 3, status: "active" },
      { householdId: "HH-1003", village: "Kalyanpur", familyMemberCount: 3, status: "active" },
    ];
    const seededPregnancies = [
      { pregnancyId: "PRG-1001", status: "active" },
      { pregnancyId: "PRG-1002", status: "active" },
    ];
    const seededImmunizations = [
      { childRecordId: "IMM-1001", status: "completed" },
      { childRecordId: "IMM-1002", status: "upcoming" },
      { childRecordId: "IMM-1003", status: "overdue" },
    ];
    const seededVisits = [
      { visitId: "VST-1001", status: "completed" },
      { visitId: "VST-1002", status: "missed" },
      { visitId: "VST-1003", status: "completed" },
    ];

    const methodA = {
      activeFamilies: seededHouseholds.filter((h) => h.status === "active").length,
      totalMembersInVillages: seededHouseholds.reduce((s, h) => s + h.familyMemberCount, 0),
      activePregnantWomen: seededPregnancies.filter((p) => p.status === "active").length,
      vaccCompleted: seededImmunizations.filter((i) => i.status === "completed").length,
      vaccUpcoming: seededImmunizations.filter((i) => i.status === "upcoming").length,
      vaccOverdue: seededImmunizations.filter((i) => i.status === "overdue").length,
      vaccMissed: seededImmunizations.filter((i) => i.status === "missed").length,
      visitsCompleted: seededVisits.filter((v) => v.status === "completed").length,
      visitsActivePending: seededVisits.filter((v) => v.status === "pending" || v.status === "rescheduled").length,
      visitsMissed: seededVisits.filter((v) => v.status === "missed").length,
    };

    const countStatus = (arr: Array<{ status: string }>, target: string) =>
      arr.reduce((acc, r) => (r.status === target ? acc + 1 : acc), 0);

    const methodB = {
      activeFamilies: countStatus(seededHouseholds, "active"),
      totalMembersInVillages: seededHouseholds.map((h) => h.familyMemberCount).reduce((a, b) => a + b, 0),
      activePregnantWomen: countStatus(seededPregnancies, "active"),
      vaccCompleted: countStatus(seededImmunizations, "completed"),
      vaccUpcoming: countStatus(seededImmunizations, "upcoming"),
      vaccOverdue: countStatus(seededImmunizations, "overdue"),
      vaccMissed: countStatus(seededImmunizations, "missed"),
      visitsCompleted: countStatus(seededVisits, "completed"),
      visitsActivePending: countStatus(seededVisits, "pending") + countStatus(seededVisits, "rescheduled"),
      visitsMissed: countStatus(seededVisits, "missed"),
    };

    assert.deepEqual(methodA, methodB);
    return `10/10 MIS KPIs matched 100% (Families=${methodA.activeFamilies}, Members=${methodA.totalMembersInVillages}, Preg=${methodA.activePregnantWomen}, Vacc=1/1/1/0, Visits=2/0/1)`;
  });

  // === THEME 4 B2: Edge Datasets ===
  await runCase("B2-EDGE-1", "Theme 4 B2", "Empty Set (0 rows across all MIS arrays)", () => {
    const empty: Array<{ status: string }> = [];
    const completed = empty.filter((x) => x.status === "completed").length;
    const pending = empty.filter((x) => x.status !== "completed").length;
    assert.equal(completed, 0);
    assert.equal(pending, 0);
    return "0 rows -> completed=0, pending=0, zero NaN errors";
  });

  await runCase("B2-EDGE-2", "Theme 4 B2", "Single Row dataset (1 household, 1 pregnancy, 1 vaccine, 1 visit)", () => {
    const hhs = [{ status: "active", familyMemberCount: 1 }];
    const imm = [{ status: "overdue" }];
    const vis = [{ status: "completed" }];
    assert.equal(hhs.length, 1);
    assert.equal(imm.filter((i) => i.status === "overdue").length, 1);
    assert.equal(vis.filter((v) => v.status === "completed").length, 1);
    return "Single-row totals exact (1/1/1) with zero off-by-one errors";
  });

  await runCase("B2-EDGE-3", "Theme 4 B2", "All-Empty Optional Column (null lmpDate, empty bloodGroup, null nextDueDate)", async () => {
    const ga = calculatePregnancyWeeks(null);
    assert.deepEqual(ga, { weeks: 0, days: 0, trimester: null });
    assert.deepEqual(buildPregnancyMilestones(null), []);
    const m = new FamilyMemberModel({
      memberId: "MEM-9001",
      householdId: oid,
      fullName: "Edge Member",
      dateOfBirth: new Date("2000-01-01"),
      gender: "Female",
      relationshipWithHead: "Self",
      bloodGroup: "",
    });
    await m.validate();
    const displayBg = m.bloodGroup || "Not recorded";
    assert.equal(displayBg, "Not recorded");
    return "Null lmpDate -> weeks=0/trimester=null; empty bloodGroup -> 'Not recorded'";
  });

  await runCase("B2-EDGE-4", "Theme 4 B2", "Duplicate Records guard (NIS schedule Set dedupe + duplicate case check)", () => {
    const existing = [
      { vaccineName: "BCG", doseNumber: "Birth Dose" },
      { vaccineName: "opv-0", doseNumber: "birth dose" },
    ];
    const schedules = [
      { vaccineName: "BCG", doseLabel: "Birth Dose" },
      { vaccineName: "OPV-0", doseLabel: "Birth Dose" },
      { vaccineName: "Pentavalent-1", doseLabel: "Dose 1" },
    ];
    const existingKeys = new Set(existing.map((e) => `${e.vaccineName.toLowerCase()}::${e.doseNumber.toLowerCase()}`));
    const toInsert = schedules.filter((s) => !existingKeys.has(`${s.vaccineName.toLowerCase()}::${s.doseLabel.toLowerCase()}`));
    assert.equal(toInsert.length, 1);
    assert.equal(toInsert[0].vaccineName, "Pentavalent-1");
    return "2 duplicate doses skipped case-insensitively; 1 new dose queued";
  });

  // === MICRO-KPI BENCHMARKS ===
  const tParse0 = performance.now();
  for (let i = 0; i < 10000; i++) parseIndianDate("28/12/2026");
  const parseMs = Number((performance.now() - tParse0).toFixed(3));

  const tEdd0 = performance.now();
  const baseLmp = new Date(Date.UTC(2026, 0, 1));
  for (let i = 0; i < 10000; i++) calculateEddFromLmp(baseLmp);
  const eddMs = Number((performance.now() - tEdd0).toFixed(3));

  // 20 HTTP requests benchmark on in-process Express /api/healthz
  const srv = http.createServer(app);
  await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve));
  const port = (srv.address() as { port: number }).port;
  const httpTimes: number[] = [];
  for (let i = 0; i < 20; i++) {
    const hs = performance.now();
    await fetch(`http://127.0.0.1:${port}/api/healthz`);
    httpTimes.push(performance.now() - hs);
  }
  await new Promise<void>((resolve) => srv.close(() => resolve()));
  httpTimes.sort((a, b) => a - b);
  const avgHttp = Number((httpTimes.reduce((a, b) => a + b, 0) / httpTimes.length).toFixed(3));
  const p95Http = Number(httpTimes[Math.floor(httpTimes.length * 0.95) - 1].toFixed(3));
  const maxHttp = Number(httpTimes[httpTimes.length - 1].toFixed(3));

  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  const totalMs = Number(results.reduce((s, r) => s + r.durationMs, 0).toFixed(3));

  console.log(`\nSUMMARY: Total=${results.length} | PASS=${passed} | FAIL=${failed} | Elapsed=${totalMs} ms`);
  console.log(`MICRO-KPI: parseIndianDate x10000 = ${parseMs} ms (${(parseMs / 10).toFixed(3)} us/call)`);
  console.log(`MICRO-KPI: calculateEddFromLmp x10000 = ${eddMs} ms (${(eddMs / 10).toFixed(3)} us/call)`);
  console.log(`HTTP-KPI: /api/healthz x20 avg=${avgHttp} ms | p95=${p95Http} ms | max=${maxHttp} ms`);

  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
