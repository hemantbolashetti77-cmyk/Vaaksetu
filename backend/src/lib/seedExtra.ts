import { hashPassword } from "./auth";
import { logger } from "./logger";
import { ConsentRecordModel } from "../models/ConsentRecord";
import { FamilyMemberModel } from "../models/FamilyMember";
import { GrowthRecordModel } from "../models/GrowthRecord";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HealthRuleModel } from "../models/HealthRule";
import { HouseholdModel } from "../models/Household";
import { MedicineCatalogModel } from "../models/MedicineCatalog";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel } from "../models/User";
import { VaccineScheduleModel } from "../models/VaccineSchedule";
import { VillageModel } from "../models/Village";

function daysAgo(days: number): Date {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d;
}

function daysAhead(days: number): Date {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d;
}

/** Ensures India's National Immunisation Schedule, rules, villages, catalog, and patient demo account exist. */
export async function ensureVaaksetuSeedData(): Promise<void> {
  // 1. Full India National Immunisation Schedule (upsert by vaccineName + doseLabel)
  const nisSchedule = [
    { vaccineName: "BCG", doseLabel: "Birth Dose", recommendedAgeDays: 0, ageLabel: "At Birth", description: "Bacillus Calmette-Guerin (TB protection)" },
    { vaccineName: "Hepatitis B", doseLabel: "Birth Dose", recommendedAgeDays: 0, ageLabel: "At Birth", description: "Within 24 hours of birth" },
    { vaccineName: "OPV-0", doseLabel: "Birth Dose", recommendedAgeDays: 0, ageLabel: "At Birth", description: "Oral Polio Vaccine birth dose" },
    { vaccineName: "OPV-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "Oral Polio Vaccine dose 1" },
    { vaccineName: "Pentavalent-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "DPT + Hep-B + Hib dose 1" },
    { vaccineName: "Rotavirus-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "Rotavirus oral vaccine dose 1" },
    { vaccineName: "fIPV-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "Fractional Inactivated Polio Vaccine dose 1" },
    { vaccineName: "PCV-1", doseLabel: "Dose 1", recommendedAgeDays: 42, ageLabel: "6 Weeks", description: "Pneumococcal Conjugate Vaccine dose 1" },
    { vaccineName: "OPV-2", doseLabel: "Dose 2", recommendedAgeDays: 70, ageLabel: "10 Weeks", description: "Oral Polio Vaccine dose 2" },
    { vaccineName: "Pentavalent-2", doseLabel: "Dose 2", recommendedAgeDays: 70, ageLabel: "10 Weeks", description: "DPT + Hep-B + Hib dose 2" },
    { vaccineName: "Rotavirus-2", doseLabel: "Dose 2", recommendedAgeDays: 70, ageLabel: "10 Weeks", description: "Rotavirus oral vaccine dose 2" },
    { vaccineName: "OPV-3", doseLabel: "Dose 3", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "Oral Polio Vaccine dose 3" },
    { vaccineName: "Pentavalent-3", doseLabel: "Dose 3", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "DPT + Hep-B + Hib dose 3" },
    { vaccineName: "Rotavirus-3", doseLabel: "Dose 3", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "Rotavirus oral vaccine dose 3" },
    { vaccineName: "fIPV-2", doseLabel: "Dose 2", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "Fractional Inactivated Polio Vaccine dose 2" },
    { vaccineName: "PCV-2", doseLabel: "Dose 2", recommendedAgeDays: 98, ageLabel: "14 Weeks", description: "Pneumococcal Conjugate Vaccine dose 2" },
    { vaccineName: "MR-1", doseLabel: "Dose 1", recommendedAgeDays: 270, ageLabel: "9 Months", description: "Measles-Rubella first dose" },
    { vaccineName: "PCV-Booster", doseLabel: "Booster", recommendedAgeDays: 270, ageLabel: "9 Months", description: "PCV booster dose" },
    { vaccineName: "JE-1", doseLabel: "Dose 1", recommendedAgeDays: 270, ageLabel: "9 Months", description: "Japanese Encephalitis (where applicable)" },
    { vaccineName: "Vitamin A-1", doseLabel: "Dose 1", recommendedAgeDays: 270, ageLabel: "9 Months", description: "Vitamin A supplementation (recorded per PHC)" },
    { vaccineName: "MR-2", doseLabel: "Dose 2", recommendedAgeDays: 480, ageLabel: "16-24 Months", description: "Measles-Rubella second dose" },
    { vaccineName: "DPT Booster-1", doseLabel: "Booster 1", recommendedAgeDays: 480, ageLabel: "16-24 Months", description: "DPT first booster" },
    { vaccineName: "OPV Booster", doseLabel: "Booster", recommendedAgeDays: 480, ageLabel: "16-24 Months", description: "Oral Polio booster" },
    { vaccineName: "DPT Booster-2", doseLabel: "Booster 2", recommendedAgeDays: 1825, ageLabel: "5-6 Years", description: "DPT second booster" },
    { vaccineName: "Td-10", doseLabel: "Age 10", recommendedAgeDays: 3650, ageLabel: "10 Years", description: "Tetanus & adult Diphtheria" },
    { vaccineName: "Td-16", doseLabel: "Age 16", recommendedAgeDays: 5840, ageLabel: "16 Years", description: "Tetanus & adult Diphtheria" },
  ];

  for (const item of nisSchedule) {
    await VaccineScheduleModel.updateOne(
      { vaccineName: item.vaccineName, doseLabel: item.doseLabel },
      { $setOnInsert: { ...item, isActive: true } },
      { upsert: true },
    );
  }

  const admin = await UserModel.findOne({ role: "admin" });
  const supervisor = await UserModel.findOne({ userCode: "SUP-101" }) || await UserModel.findOne({ role: "supervisor" });

  // 1b. Ensure Supervisor controls 10 ASHA workers (ASH-201 to ASH-210), each assigned a specific area
  const ashaTeam = [
    { userCode: "ASH-201", fullName: "Sunita Devi", email: "sunita.asha@ashahealthtrack.org", phone: "9800000003", area: "Rampur - Ward 1" },
    { userCode: "ASH-202", fullName: "Kavita Patil", email: "kavita.asha@ashahealthtrack.org", phone: "9800000004", area: "Kalyanpur - Ward 1" },
    { userCode: "ASH-203", fullName: "Lakshmi Nair", email: "lakshmi.asha@vaaksetu.org", phone: "9800000005", area: "Rampur - Ward 2" },
    { userCode: "ASH-204", fullName: "Radha Kumari", email: "radha.asha@vaaksetu.org", phone: "9800000006", area: "Shanti Nagar - Ward 1" },
    { userCode: "ASH-205", fullName: "Geeta Sharma", email: "geeta.asha@vaaksetu.org", phone: "9800000007", area: "Shanti Nagar - Ward 2" },
    { userCode: "ASH-206", fullName: "Manjula Gowda", email: "manjula.asha@vaaksetu.org", phone: "9800000008", area: "Kalyanpur - Ward 2" },
    { userCode: "ASH-207", fullName: "Savita Rao", email: "savita.asha@vaaksetu.org", phone: "9800000009", area: "Devgarh - Ward 1" },
    { userCode: "ASH-208", fullName: "Rekha Joshi", email: "rekha.asha@vaaksetu.org", phone: "9800000010", area: "Lakshmi Nagar - Ward 1" },
    { userCode: "ASH-209", fullName: "Padmini Bhat", email: "padmini.asha@vaaksetu.org", phone: "9800000011", area: "Gopalpur - Ward 1" },
    { userCode: "ASH-210", fullName: "Shobha Kulkarni", email: "shobha.asha@vaaksetu.org", phone: "9800000012", area: "Nandipur - Ward 1" },
  ];

  const defaultAshaPass = await hashPassword("Asha@123");
  for (const w of ashaTeam) {
    const existing = await UserModel.findOne({ userCode: w.userCode });
    if (existing) {
      let changed = false;
      if (supervisor && String(existing.assignedSupervisorId) !== String(supervisor._id)) {
        existing.assignedSupervisorId = supervisor._id;
        changed = true;
      }
      if (!existing.assignedVillages || existing.assignedVillages.length === 0) {
        existing.assignedVillages = [w.area];
        changed = true;
      }
      if (changed) await existing.save();
    } else {
      await UserModel.create({
        userCode: w.userCode,
        fullName: w.fullName,
        email: w.email,
        phone: w.phone,
        passwordHash: defaultAshaPass,
        role: "asha",
        assignedVillages: [w.area],
        assignedSupervisorId: supervisor?._id,
        isActive: true,
      });
    }
  }
  if (supervisor) {
    supervisor.assignedVillages = ashaTeam.map((w) => w.area);
    await supervisor.save();
  }

  const asha1 = await UserModel.findOne({ userCode: "ASH-201" }) || await UserModel.findOne({ role: "asha" });
  const asha2 = await UserModel.findOne({ userCode: "ASH-202" }) || asha1;

  // 2. Villages
  if ((await VillageModel.countDocuments()) === 0) {
    await VillageModel.insertMany([
      {
        villageCode: "VIL-001",
        name: "Rampur",
        nameKn: "ರಾಂಪುರ",
        block: "North Taluk",
        district: "Bengaluru Rural",
        state: "Karnataka",
        phcName: "Rampur Primary Health Center",
        wards: ["Ward 1", "Ward 2", "Ward 3"],
        population: 3420,
        assignedWorkerIds: asha1 ? [asha1._id] : [],
        isActive: true,
      },
      {
        villageCode: "VIL-002",
        name: "Shanti Nagar",
        nameKn: "ಶಾಂತಿ ನಗರ",
        block: "North Taluk",
        district: "Bengaluru Rural",
        state: "Karnataka",
        phcName: "Rampur Primary Health Center",
        wards: ["Ward 4", "Ward 5"],
        population: 2150,
        assignedWorkerIds: asha1 ? [asha1._id] : [],
        isActive: true,
      },
      {
        villageCode: "VIL-003",
        name: "Kalyanpur",
        nameKn: "ಕಲ್ಯಾಣಪುರ",
        block: "East Taluk",
        district: "Bengaluru Rural",
        state: "Karnataka",
        phcName: "Kalyanpur Sub-Center",
        wards: ["Ward 1", "Ward 2"],
        population: 1890,
        assignedWorkerIds: asha2 ? [asha2._id] : [],
        isActive: true,
      },
    ]);
  }

  // 3. Government-Approved Healthcare Rules (configurable by Supervisor)
  if ((await HealthRuleModel.countDocuments()) === 0) {
    await HealthRuleModel.insertMany([
      {
        ruleCode: "PRG-HR-HB7",
        category: "pregnancy_high_risk",
        title: "Low Haemoglobin Referral Flag (Hb < 7 g/dL)",
        titleKn: "ಕಡಿಮೆ ಹಿಮೋಗ್ಲೋಬಿನ್ ರೆಫರಲ್ ಸೂಚನೆ (Hb < 7 g/dL)",
        description: "Per approved MoHFW guidelines, recorded haemoglobin below 7 g/dL must be flagged for urgent medical evaluation at PHC/FRU.",
        descriptionKn: "ಅನುಮೋದಿತ ಮಾರ್ಗಸೂಚಿಯ ಪ್ರಕಾರ Hb 7 g/dL ಗಿಂತ ಕಡಿಮೆ ಇದ್ದರೆ ತಕ್ಷಣ ವೈದ್ಯರ ಪರೀಕ್ಷೆಗೆ ಕಳುಹಿಸಬೇಕು.",
        conditionField: "hemoglobin",
        operator: "lt",
        thresholdValue: "7",
        severity: "urgent_referral",
        approvedSource: "MoHFW ANC Guideline",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PRG-HR-HB11",
        category: "pregnancy_high_risk",
        title: "Mild/Moderate Anaemia Watch (Hb < 11 g/dL)",
        titleKn: "ರಕ್ತಹೀನತೆ ಗಮನ (Hb < 11 g/dL)",
        description: "Haemoglobin recorded below 11 g/dL should be reviewed by the PHC doctor for IFA follow-up plan and nutrition counselling.",
        conditionField: "hemoglobin",
        operator: "lt",
        thresholdValue: "11",
        severity: "warning",
        approvedSource: "Anemia Mukt Bharat / MoHFW",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PRG-HR-BP140",
        category: "pregnancy_high_risk",
        title: "Elevated Blood Pressure Flag (Systolic ≥ 140 mmHg)",
        titleKn: "ಅಧಿಕ ರಕ್ತದೊತ್ತಡ ಸೂಚನೆ (≥ 140 mmHg)",
        description: "Systolic BP of 140 mmHg or above during pregnancy requires prompt referral to a qualified doctor for evaluation.",
        conditionField: "bp_systolic",
        operator: "gte",
        thresholdValue: "140",
        severity: "urgent_referral",
        approvedSource: "MoHFW ANC Guideline",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PRG-HR-BPD90",
        category: "pregnancy_high_risk",
        title: "Elevated Diastolic BP Flag (Diastolic ≥ 90 mmHg)",
        description: "Diastolic BP of 90 mmHg or above during pregnancy requires doctor evaluation at PHC/hospital.",
        conditionField: "bp_diastolic",
        operator: "gte",
        thresholdValue: "90",
        severity: "urgent_referral",
        approvedSource: "MoHFW ANC Guideline",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PRG-HR-AGE19",
        category: "pregnancy_high_risk",
        title: "Young Maternal Age Flag (< 19 Years)",
        description: "Pregnant women under 19 years are flagged for closer PHC ANC monitoring per NHM protocol.",
        conditionField: "mother_age_low",
        operator: "lt",
        thresholdValue: "19",
        severity: "warning",
        approvedSource: "NHM Maternal Health Protocol",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PRG-HR-AGE35",
        category: "pregnancy_high_risk",
        title: "Advanced Maternal Age Flag (> 35 Years)",
        description: "Pregnant women over 35 years are flagged for closer clinician-guided ANC supervision.",
        conditionField: "mother_age_high",
        operator: "gt",
        thresholdValue: "35",
        severity: "warning",
        approvedSource: "NHM Maternal Health Protocol",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "WARN-URGENT-01",
        category: "urgent_warning_sign",
        title: "Pregnancy & Child Urgent Referral Warning Signs",
        titleKn: "ತುರ್ತು ರೆಫರಲ್ ಎಚ್ಚರಿಕೆ ಲಕ್ಷಣಗಳು",
        description: "If any warning sign is reported (vaginal bleeding, severe headache/blurred vision, convulsions, severe abdominal pain, high fever, difficulty breathing, child unable to drink/feed, persistent vomiting, lethargy/unconsciousness), arrange IMMEDIATE referral to the nearest PHC/CHC/District Hospital. Do not delay.",
        descriptionKn: "ರಕ್ತಸ್ರಾವ, ತೀವ್ರ ತಲೆನೋವು, ಸೆಳೆತ, ತೀವ್ರ ಜ್ವರ, ಉಸಿರಾಟದ ತೊಂದರೆ, ಮಗು ಹಾಲು ಕುಡಿಯದಿರುವುದು ಮುಂತಾದ ಲಕ್ಷಣಗಳಿದ್ದರೆ ತಕ್ಷಣ ಆಸ್ಪತ್ರೆಗೆ ಕಳುಹಿಸಿ.",
        severity: "urgent_referral",
        approvedSource: "MoHFW ASHA Handbook",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "NUT-GUIDE-01",
        category: "nutrition_guidance",
        title: "Approved Maternal Nutrition & Rest Guidance",
        titleKn: "ಅನುಮೋದಿತ ಗರ್ಭಿಣಿಯರ ಪೌಷ್ಟಿಕ ಆಹಾರ ಮಾರ್ಗದರ್ಶಿ",
        description: "Encourage iron-rich locally available foods (green leafy vegetables, ragi, jaggery, pulses), adequate hydration, regular meals, and rest. Follow only clinician-prescribed IFA and Calcium schedules.",
        approvedSource: "NHM Nutrition Counselling Card",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "ANC-PROTO-01",
        category: "anc_protocol",
        title: "Minimum 4 ANC Visits Schedule",
        description: "Encourage at least 4 antenatal checkups at PHC/Sub-Center (around weeks 12, 20, 28, and 36) plus delivery preparedness and Td vaccination verification.",
        approvedSource: "MoHFW PMSMA / ANC Protocol",
        approvedBy: admin?._id,
      },
      {
        ruleCode: "PNC-PROTO-01",
        category: "postnatal_protocol",
        title: "HBNC Postnatal Home Visit Schedule",
        description: "Recommended postnatal home visit days for institutional delivery: Days 3, 7, 14, 21, 28, and 42 (plus Day 1 for home deliveries). Record mother and newborn status manually.",
        approvedSource: "NHM Home-Based Newborn Care (HBNC)",
        approvedBy: admin?._id,
      },
    ]);
  }

  // 4. Medicine & Supplement Catalog (no auto-prescribing or auto-dosing)
  if ((await MedicineCatalogModel.countDocuments()) === 0) {
    await MedicineCatalogModel.insertMany([
      {
        medicineCode: "MED-IFA",
        name: "Iron & Folic Acid (IFA) Tablets",
        nameKn: "ಕಬ್ಬಿಣ ಮತ್ತು ಫೋಲಿಕ್ ಆಸಿಡ್ (IFA) ಮಾತ್ರೆಗಳು",
        category: "Supplement",
        unit: "tablets",
        approvedGuidance: "Record distribution only per PHC/doctor schedule.",
        requiresPrescriptionRef: false,
      },
      {
        medicineCode: "MED-CALC",
        name: "Calcium + Vitamin D3 Tablets",
        nameKn: "ಕ್ಯಾಲ್ಸಿಯಂ ಮಾತ್ರೆಗಳು",
        category: "Supplement",
        unit: "tablets",
        approvedGuidance: "Record distribution only per clinician plan (do not combine with IFA at same meal).",
        requiresPrescriptionRef: false,
      },
      {
        medicineCode: "MED-FOLIC",
        name: "Folic Acid Tablets",
        nameKn: "ಫೋಲಿಕ್ ಆಸಿಡ್ ಮಾತ್ರೆಗಳು",
        category: "Supplement",
        unit: "tablets",
        approvedGuidance: "Issued during early pregnancy only as per authorised doctor guidance.",
        requiresPrescriptionRef: false,
      },
      {
        medicineCode: "MED-ORS",
        name: "ORS Packets (WHO Formula)",
        nameKn: "ಒಆರ್‌ಎಸ್ (ORS) ಪ್ಯಾಕೆಟ್",
        category: "ORS / Zinc",
        unit: "packets",
        approvedGuidance: "Hand out per approved diarrhoea management handbook; refer if severe dehydration.",
        requiresPrescriptionRef: false,
      },
      {
        medicineCode: "MED-ZINC",
        name: "Zinc Sulphate Dispersible Tablets",
        nameKn: "ಜಿಂಕ್ ಮಾತ್ರೆಗಳು",
        category: "ORS / Zinc",
        unit: "tablets",
        approvedGuidance: "Record only when prescribed by authorised health worker/PHC.",
        requiresPrescriptionRef: true,
      },
      {
        medicineCode: "MED-VITA",
        name: "Vitamin A Syrup",
        nameKn: "ವಿಟಮಿನ್ ಎ ಸಿರಪ್",
        category: "Vitamin",
        unit: "doses",
        approvedGuidance: "Administered during scheduled immunization sessions by authorised ANM/PHC staff.",
        requiresPrescriptionRef: true,
      },
      {
        medicineCode: "MED-PCM",
        name: "Paracetamol (PHC Approved Supply)",
        nameKn: "ಪ್ಯಾರಾಸಿಟಮಾಲ್",
        category: "Essential Medicine",
        unit: "tablets",
        approvedGuidance: "Log only authorised handout; refer persistent fever to PHC doctor.",
        requiresPrescriptionRef: true,
      },
    ]);
  }

  // 5. Demo Patient / Family Member Account (linked to Pooja Verma MEM-1002)
  const pooja = await FamilyMemberModel.findOne({ memberId: "MEM-1002" });
  const existingPatient = await UserModel.findOne({ userCode: "PAT-1001" });
  if (!existingPatient && pooja) {
    const patientPass = await hashPassword("Patient@123");
    await UserModel.create({
      userCode: "PAT-1001",
      fullName: pooja.fullName,
      email: "pooja.patient@vaaksetu.org",
      phone: pooja.contactNumber || "9811112234",
      passwordHash: patientPass,
      role: "patient",
      linkedMemberId: pooja._id,
      assignedVillages: ["Rampur"],
      preferredLanguage: "en",
      isActive: true,
    });
    logger.info("Created demo Patient account PAT-1001 (linked to MEM-1002)");
  }

  // 6. Ensure Pooja's pregnancy record has sample Td + supplementation entries if empty
  const prg1 = await PregnancyRecordModel.findOne({ pregnancyId: "PRG-1001" });
  if (prg1 && (!prg1.tdVaccinations || prg1.tdVaccinations.length === 0)) {
    prg1.pregnancyNumber = prg1.pregnancyNumber || 1;
    prg1.bloodGroup = prg1.bloodGroup || "O+";
    prg1.previousPregnancyHistory = prg1.previousPregnancyHistory || "First pregnancy (Primigravida)";
    prg1.tdVaccinations = [
      { doseName: "Td-1", givenDate: daysAgo(60), status: "completed", notes: "Given at Rampur PHC" },
      { doseName: "Td-2", dueDate: daysAhead(5), status: "upcoming", notes: "Scheduled at next ANC clinic" },
    ];
    prg1.supplementationRecords = [
      { supplementType: "IFA", quantityGiven: 30, givenDate: daysAgo(25), nextFollowUpDate: daysAhead(5), prescribedByRef: "PHC MO Dr. Rao", notes: "30-day supply issued" },
      { supplementType: "Calcium", quantityGiven: 60, givenDate: daysAgo(25), nextFollowUpDate: daysAhead(5), prescribedByRef: "PHC MO Dr. Rao", notes: "60-day supply issued" },
    ];
    await prg1.save();
  }

  // 7. Sample Medicine Distribution Records
  if ((await MedicineDistributionModel.countDocuments()) === 0 && pooja && asha1) {
    const ifa = await MedicineCatalogModel.findOne({ medicineCode: "MED-IFA" });
    const calc = await MedicineCatalogModel.findOne({ medicineCode: "MED-CALC" });
    if (ifa && calc) {
      await MedicineDistributionModel.insertMany([
        {
          distributionId: "DIS-1001",
          memberId: pooja._id,
          householdId: pooja.householdId,
          pregnancyId: prg1?._id,
          medicineId: ifa._id,
          medicineName: ifa.name,
          quantityGiven: 30,
          unit: ifa.unit,
          distributedDate: daysAgo(25),
          nextFollowUpDate: daysAhead(5),
          prescribedByRef: "PHC MO Dr. Rao",
          notes: "Manual handout logged during ANC visit",
          distributedBy: asha1._id,
        },
        {
          distributionId: "DIS-1002",
          memberId: pooja._id,
          householdId: pooja.householdId,
          pregnancyId: prg1?._id,
          medicineId: calc._id,
          medicineName: calc.name,
          quantityGiven: 60,
          unit: calc.unit,
          distributedDate: daysAgo(25),
          nextFollowUpDate: daysAhead(5),
          prescribedByRef: "PHC MO Dr. Rao",
          notes: "Separate timing counselling provided",
          distributedBy: asha1._id,
        },
      ]);
    }
  }

  // 8. Sample Growth & Nutrition Records
  if ((await GrowthRecordModel.countDocuments()) === 0 && asha1) {
    const aarav = await FamilyMemberModel.findOne({ memberId: "MEM-1003" });
    if (aarav && pooja) {
      await GrowthRecordModel.insertMany([
        {
          growthId: "GRW-1001",
          memberId: aarav._id,
          householdId: aarav.householdId,
          subjectType: "child",
          recordedDate: daysAgo(60),
          weightKg: 4.8,
          heightCm: 56,
          feedingInfo: "Exclusive breastfeeding",
          nutritionCounselling: "Continue exclusive breastfeeding till 6 months",
          recordedBy: asha1._id,
        },
        {
          growthId: "GRW-1002",
          memberId: aarav._id,
          householdId: aarav.householdId,
          subjectType: "child",
          recordedDate: daysAgo(30),
          weightKg: 5.5,
          heightCm: 59,
          feedingInfo: "Exclusive breastfeeding",
          nutritionCounselling: "Growth measurements logged for PHC review",
          recordedBy: asha1._id,
        },
        {
          growthId: "GRW-1003",
          memberId: aarav._id,
          householdId: aarav.householdId,
          subjectType: "child",
          recordedDate: daysAgo(2),
          weightKg: 6.1,
          heightCm: 62,
          feedingInfo: "Exclusive breastfeeding",
          nutritionCounselling: "Routine weight & length entry recorded",
          recordedBy: asha1._id,
        },
        {
          growthId: "GRW-1004",
          memberId: pooja._id,
          householdId: pooja.householdId,
          subjectType: "pregnant_woman",
          recordedDate: daysAgo(30),
          weightKg: 54,
          hemoglobinGdL: 11.2,
          nutritionCounselling: "Encouraged green leafy vegetables, pulses & rest",
          supplementationNotes: "IFA & Calcium per PHC plan",
          recordedBy: asha1._id,
        },
      ]);
    }
  }

  // 9. Sample Postnatal Care Record
  if ((await PostnatalRecordModel.countDocuments()) === 0 && asha1) {
    const hh1 = await HouseholdModel.findOne({ householdId: "HH-1001" });
    const savitri = await FamilyMemberModel.findOne({ memberId: "MEM-1004" });
    const aarav = await FamilyMemberModel.findOne({ memberId: "MEM-1003" });
    if (hh1 && savitri && aarav) {
      // Attach to Pooja only as an example completed historical check? Better to create clean active record for Pooja? No, Pooja is pregnant.
      // Let's link to Diya Solanki's household mother? Use MEM-1005? Let's keep clean: only create if a mother exists without contradicting pregnancy status.
      await PostnatalRecordModel.create({
        postnatalId: "PNC-1001",
        motherMemberId: pooja ? pooja._id : savitri._id,
        newbornMemberId: aarav._id,
        householdId: hh1._id,
        assignedWorkerId: asha1._id,
        deliveryDate: daysAgo(110),
        deliveryType: "Normal",
        deliveryLocation: "Rampur Primary Health Center",
        motherHealthStatus: "Recovering well (Routine record)",
        newbornName: aarav.fullName,
        newbornGender: aarav.gender,
        newbornBirthWeightKg: 3.1,
        newbornHealthStatus: "Active & feeding well",
        breastfeedingInfo: "Initiated within 1 hour of delivery",
        newbornVaccinationsGiven: ["BCG", "OPV-0", "Hepatitis B Birth Dose"],
        homeVisits: [
          {
            visitLabel: "Day 3 Visit",
            visitDate: daysAgo(107),
            motherHealthStatus: "Stable",
            newbornHealthStatus: "Active",
            breastfeedingStatus: "Exclusive",
            weightKg: 3.1,
            notes: "Routine HBNC check recorded",
          },
          {
            visitLabel: "Day 7 Visit",
            visitDate: daysAgo(103),
            motherHealthStatus: "Stable",
            newbornHealthStatus: "Active",
            breastfeedingStatus: "Exclusive",
            weightKg: 3.2,
            notes: "No warning signs reported",
          },
        ],
        nextFollowUpDate: daysAhead(4),
        status: "active",
      });
    }
  }

  // 10. Sample Health Complaint
  if ((await HealthComplaintModel.countDocuments()) === 0 && asha1) {
    const ramesh = await FamilyMemberModel.findOne({ memberId: "MEM-1001" });
    if (ramesh) {
      await HealthComplaintModel.create({
        complaintId: "CMP-1001",
        memberId: ramesh._id,
        householdId: ramesh.householdId,
        assignedWorkerId: asha1._id,
        category: "Weakness",
        reportedSymptoms: "Reported mild fatigue and dizziness during field work",
        reportedDate: daysAgo(3),
        warningSignsChecked: [],
        urgentGuidanceTriggered: false,
        actionTaken: "Checked BP & advised PHC consultation for medical evaluation",
        referralHospital: "Rampur Primary Health Center (PHC)",
        referralDate: daysAgo(2),
        followUpStatus: "follow_up_pending",
        notes: "No diagnosis made by system; referred for doctor review.",
      });
    }
  }

  // 11. Sample Consent Records
  if ((await ConsentRecordModel.countDocuments()) === 0 && asha1 && pooja) {
    await ConsentRecordModel.create({
      consentId: "CNS-1001",
      memberId: pooja._id,
      householdId: pooja.householdId,
      consentType: "Data Collection",
      status: "granted",
      consentDate: daysAgo(90),
      recordedBy: asha1._id,
      notes: "Verbal & signed consent recorded during household registration",
    });
  }
}
