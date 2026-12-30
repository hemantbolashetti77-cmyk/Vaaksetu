import type { Types } from "mongoose";
import { getAllowedWorkerIds } from "../middleware/auth";
import { ConsentRecordModel } from "../models/ConsentRecord";
import { FamilyMemberModel } from "../models/FamilyMember";
import { FollowUpModel } from "../models/FollowUp";
import { GeneralHealthRecordModel } from "../models/GeneralHealthRecord";
import { GrowthRecordModel } from "../models/GrowthRecord";
import { HealthComplaintModel } from "../models/HealthComplaint";
import { HospitalReferralModel } from "../models/HospitalReferral";
import { HouseholdModel } from "../models/Household";
import { ImmunizationRecordModel } from "../models/ImmunizationRecord";
import { MedicineDistributionModel } from "../models/MedicineDistribution";
import { PostnatalRecordModel } from "../models/PostnatalRecord";
import { PregnancyRecordModel } from "../models/PregnancyRecord";
import { UserModel, type IUser } from "../models/User";

export async function canAccessWorkerOrHousehold(
  currentUser: IUser,
  recordWorkerId?: unknown,
  householdId?: unknown,
): Promise<boolean> {
  const allowed = await getAllowedWorkerIds(currentUser);
  if (!allowed) return true;
  if (recordWorkerId && allowed.some((w) => String(w) === String(recordWorkerId))) {
    return true;
  }
  if (householdId) {
    const hh = await HouseholdModel.findById(householdId).select("assignedWorkerId");
    if (hh && allowed.some((w) => String(w) === String(hh.assignedWorkerId))) {
      return true;
    }
  }
  return false;
}

/**
 * Deletes a FamilyMember (Patient Record) and cascades to all linked clinical,
 * pregnancy, vaccination, follow-up, referral, medicine, complaint, growth, and
 * postnatal records, then updates the parent household's active member count.
 */
export async function deleteMemberAndRelatedRecords(memberId: Types.ObjectId | string) {
  const member = await FamilyMemberModel.findById(memberId);
  if (!member) return null;

  await Promise.all([
    PregnancyRecordModel.deleteMany({ memberId: member._id }),
    ImmunizationRecordModel.deleteMany({ memberId: member._id }),
    FollowUpModel.deleteMany({ memberId: member._id }),
    GeneralHealthRecordModel.deleteMany({ memberId: member._id }),
    GrowthRecordModel.deleteMany({ memberId: member._id }),
    HealthComplaintModel.deleteMany({ memberId: member._id }),
    HospitalReferralModel.deleteMany({ memberId: member._id }),
    MedicineDistributionModel.deleteMany({ memberId: member._id }),
    ConsentRecordModel.deleteMany({ memberId: member._id }),
    PostnatalRecordModel.deleteMany({ $or: [{ motherMemberId: member._id }, { newbornMemberId: member._id }] }),
    UserModel.updateMany({ linkedMemberId: member._id }, { $unset: { linkedMemberId: "" } }),
    FamilyMemberModel.findByIdAndDelete(member._id),
  ]);

  const hh = await HouseholdModel.findById(member.householdId);
  if (hh) {
    hh.familyMemberCount = await FamilyMemberModel.countDocuments({ householdId: hh._id, isActive: true });
    await hh.save();
  }

  return {
    memberId: String(member._id),
    memberCode: member.memberId,
    fullName: member.fullName,
    householdId: member.householdId,
  };
}
