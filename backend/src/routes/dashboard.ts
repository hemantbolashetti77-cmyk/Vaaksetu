import { Router, type IRouter } from "express";
import { getStartOfToday, syncOverdueStatuses } from "../lib/automation";
import { getAllowedWorkerIds, requireAuth } from "../middleware/auth";
import { ActivityLogModel } from "../models/ActivityLog";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HomeVisitModel } from "../models/HomeVisit";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel } from "../models/User";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  try {
    await syncOverdueStatuses();
    const user = req.currentUser!;
    const allowedWorkerIds = await getAllowedWorkerIds(user);

    const hhFilter: Record<string, unknown> = allowedWorkerIds ? { assignedWorkerId: { $in: allowedWorkerIds } } : {};
    const households = await HouseholdModel.find(hhFilter).select("_id");
    const householdObjectIds = households.map((h) => h._id);

    const memberFilter: Record<string, unknown> = allowedWorkerIds ? { householdId: { $in: householdObjectIds } } : {};
    const workerFilter: Record<string, unknown> = allowedWorkerIds ? { assignedWorkerId: { $in: allowedWorkerIds } } : {};
    const visitFilter: Record<string, unknown> = allowedWorkerIds ? { ashaWorkerId: { $in: allowedWorkerIds } } : {};

    const today = getStartOfToday();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const in14Days = new Date(today);
    in14Days.setDate(in14Days.getDate() + 14);

    const childCutoff = new Date();
    childCutoff.setFullYear(childCutoff.getFullYear() - 18);
    const under5Cutoff = new Date();
    under5Cutoff.setFullYear(under5Cutoff.getFullYear() - 5);
    const newbornCutoff = new Date();
    newbornCutoff.setDate(newbornCutoff.getDate() - 28);

    const [
      totalHouseholds,
      totalFamilyMembers,
      totalAshaWorkers,
      totalPregnantWomen,
      totalChildren,
      childrenUnder5,
      totalNewborns,
      totalHouseholdVisits,
      todayHomeVisits,
      pendingHomeVisits,
      missedHomeVisits,
      pendingFollowUps,
      completedFollowUps,
      pendingReferrals,
      overdueImmunizations,
      upcomingVaccinations,
      completedVaccinations,
      missedVaccinations,
      openComplaints,
      medicinesDistributed,
      activePregnancies,
    ] = await Promise.all([
      HouseholdModel.countDocuments(hhFilter),
      FamilyMemberModel.countDocuments({ ...memberFilter, isActive: true }),
      UserModel.countDocuments(
        user.role === "supervisor"
          ? { role: "asha", assignedSupervisorId: user._id, isActive: true }
          : { role: "asha", isActive: true },
      ),
      PregnancyRecordModel.countDocuments({ ...workerFilter, status: "active" }),
      FamilyMemberModel.countDocuments({ ...memberFilter, isActive: true, dateOfBirth: { $gte: childCutoff } }),
      FamilyMemberModel.countDocuments({ ...memberFilter, isActive: true, dateOfBirth: { $gte: under5Cutoff } }),
      FamilyMemberModel.countDocuments({ ...memberFilter, isActive: true, dateOfBirth: { $gte: newbornCutoff } }),
      HomeVisitModel.countDocuments(visitFilter),
      HomeVisitModel.countDocuments({ ...visitFilter, visitDate: { $gte: today, $lt: tomorrow } }),
      HomeVisitModel.countDocuments({ ...visitFilter, status: { $in: ["pending", "rescheduled"] } }),
      HomeVisitModel.countDocuments({ ...visitFilter, status: "missed" }),
      FollowUpModel.countDocuments({ ...workerFilter, status: { $in: ["pending", "overdue"] } }),
      FollowUpModel.countDocuments({ ...workerFilter, status: "completed" }),
      HospitalReferralModel.countDocuments({ ...workerFilter, status: "pending" }),
      ImmunizationRecordModel.countDocuments({ ...workerFilter, status: "overdue" }),
      ImmunizationRecordModel.countDocuments({ ...workerFilter, status: "upcoming" }),
      ImmunizationRecordModel.countDocuments({ ...workerFilter, status: "completed" }),
      ImmunizationRecordModel.countDocuments({ ...workerFilter, status: "missed" }),
      HealthComplaintModel.countDocuments({ ...workerFilter, followUpStatus: { $in: ["open", "follow_up_pending", "referred"] } }),
      MedicineDistributionModel.countDocuments(allowedWorkerIds ? { householdId: { $in: householdObjectIds } } : {}),
      PregnancyRecordModel.find({ ...workerFilter, status: "active" }).select("ancCheckups"),
    ]);

    const upcomingAncAppointments = activePregnancies.reduce((acc, p) => {
      const hasUpcoming = p.ancCheckups.some(
        (c) => c.nextCheckupDate && c.nextCheckupDate >= today && c.nextCheckupDate <= in14Days,
      );
      return acc + (hasUpcoming ? 1 : 0);
    }, 0);

    const monthLabels: Array<{ key: string; label: string }> = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthLabels.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        label: d.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
      });
    }
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [visitMonthlyAgg, hhMonthlyAgg, prgMonthlyAgg, workerList] = await Promise.all([
      HomeVisitModel.aggregate([
        { $match: { ...visitFilter, visitDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$visitDate" } },
            total: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          },
        },
      ]),
      HouseholdModel.aggregate([
        { $match: { ...hhFilter, registrationDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$registrationDate" } },
            registrations: { $sum: 1 },
          },
        },
      ]),
      PregnancyRecordModel.aggregate([
        { $match: { ...workerFilter, registrationDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$registrationDate" } },
            registrations: { $sum: 1 },
          },
        },
      ]),
      UserModel.find(
        allowedWorkerIds ? { _id: { $in: allowedWorkerIds }, role: "asha" } : { role: "asha", isActive: true },
      ).select("fullName userCode"),
    ]);

    const visitMap = new Map(visitMonthlyAgg.map((v) => [v._id as string, { total: v.total as number, completed: v.completed as number }]));
    const hhMonthMap = new Map(hhMonthlyAgg.map((h) => [h._id as string, h.registrations as number]));
    const prgMonthMap = new Map(prgMonthlyAgg.map((p) => [p._id as string, p.registrations as number]));

    const monthlyVisitsChart = monthLabels.map((m) => ({
      month: m.label,
      visits: visitMap.get(m.key)?.total ?? 0,
      completed: visitMap.get(m.key)?.completed ?? 0,
    }));

    const householdRegistrationChart = monthLabels.map((m) => ({
      month: m.label,
      households: hhMonthMap.get(m.key) ?? 0,
      pregnancies: prgMonthMap.get(m.key) ?? 0,
    }));

    const vaccinationStatusChart = [
      { name: "Completed", value: completedVaccinations, color: "#2D6A4F" },
      { name: "Upcoming", value: upcomingVaccinations, color: "#BA7517" },
      { name: "Overdue", value: overdueImmunizations, color: "#D85A30" },
      { name: "Missed", value: missedVaccinations, color: "#993C1D" },
    ];

    const workerActivityCounts = await HomeVisitModel.aggregate([
      { $match: visitFilter },
      {
        $group: {
          _id: "$ashaWorkerId",
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        },
      },
    ]);
    const workerAggMap = new Map(workerActivityCounts.map((w) => [String(w._id), w]));
    const workerActivityChart = workerList.map((w) => ({
      worker: w.fullName.split(" ")[0],
      visits: workerAggMap.get(String(w._id))?.total ?? 0,
      completed: workerAggMap.get(String(w._id))?.completed ?? 0,
    }));

    const upcomingFollowUps = await FollowUpModel.find({
      ...workerFilter,
      status: { $in: ["pending", "overdue"] },
    })
      .sort({ dueDate: 1 })
      .limit(8)
      .populate("householdId", "householdId headOfFamily village")
      .populate("memberId", "fullName memberId")
      .populate("assignedWorkerId", "fullName userCode");

    const activityQuery = user.role === "asha" ? { actorId: user._id } : {};
    const recentActivities = await ActivityLogModel.find(activityQuery).sort({ createdAt: -1 }).limit(10);

    const villageAgg = await HouseholdModel.aggregate([
      { $match: hhFilter },
      { $group: { _id: "$village", households: { $sum: 1 }, members: { $sum: "$familyMemberCount" } } },
      { $sort: { households: -1 } },
      { $limit: 8 },
    ]);

    res.json({
      stats: {
        totalHouseholds,
        totalFamilyMembers,
        totalAshaWorkers,
        totalPregnantWomen,
        totalChildren,
        childrenUnder5,
        totalNewborns,
        totalHouseholdVisits,
        todayHomeVisits,
        pendingHomeVisits,
        missedHomeVisits,
        pendingFollowUps,
        completedFollowUps,
        pendingReferrals,
        overdueImmunizations,
        upcomingVaccinations,
        completedVaccinations,
        upcomingAncAppointments,
        openComplaints,
        medicinesDistributed,
      },
      monthlyVisitsChart,
      householdRegistrationChart,
      vaccinationStatusChart,
      workerActivityChart,
      upcomingFollowUps,
      recentActivities,
      villageCoverage: villageAgg.map((v) => ({
        village: v._id as string,
        households: v.households as number,
        members: v.members as number,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Failed to load dashboard data" });
  }
});

export default router;
