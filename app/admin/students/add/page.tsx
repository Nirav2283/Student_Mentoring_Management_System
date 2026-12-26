"use client";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import { ProfilePhotoUploader } from "@/app/components/ProfilePhotoUploader";
import { usePlanEntitlements } from "@/app/components/PlanEntitlementsProvider";
import { LimitReachedModal } from "@/app/components/LimitReachedModal";
import {
  buildLimitExceededMessage,
  isLimitReached,
} from "@/app/lib/entitlementTypes";
import {
  DESCRIPTION_MAX_LENGTH,
  StudentFormSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";

const STUDENT_FIELD_MAP: Record<string, string> = {
  StudentName: "student-name",
  EnrollmentNo: "enrollment",
  DepartmentSID: "department",
  CurrentSem: "year",
  EmailAddress: "email",
  MobileNo: "phone",
  ParentMobileNo: "parent-phone",
  Description: "notes",
};

export default function AddStudentPage() {
  const router = useRouter();
  const { navigate } = useNavProgress();
  const entitlements = usePlanEntitlements();
  const [limitModal, setLimitModal] = useState<{ open: boolean; message: string }>({
    open: false,
    message: "",
  });
  const studentLimit = entitlements?.limits.maxStudents ?? -1;
  const studentCurrent = entitlements?.usage.students ?? 0;
  const studentLimitBlocked = entitlements
    ? !entitlements.hasActivePlan || isLimitReached(studentCurrent, studentLimit)
    : false;
  const studentLimitMessage = entitlements
    ? buildLimitExceededMessage({
        resource: "students",
        current: studentCurrent,
        limit: entitlements.hasActivePlan ? studentLimit : 0,
        addCount: 1,
        planName: entitlements.planName,
        hasActivePlan: entitlements.hasActivePlan,
      })
    : "";
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [sendInviteEmail, setSendInviteEmail] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [departmentOptions, setDepartmentOptions] = useState<
    Array<{ label: string; value: string }>
  >([]);
  const [loadingDepts, setLoadingDepts] = useState(true);

  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const res = await trackedFetch("/api/departments?activeOnly=true");
        const data = await res.json();
        if (data.success && Array.isArray(data.departments)) {
          setDepartmentOptions(
            data.departments.map((d: any) => ({
              label: d.Institute
                ? `${d.DepartmentName} (${d.Institute.InstituteCode}${
                    d.Institute.DegreeName ? ` - ${d.Institute.DegreeName}` : ""
                  })`
                : d.DepartmentName,
              value: d.DepartmentSID,
            }))
          );
        }
      } catch (err) {
        console.error("Failed to fetch departments:", err);
      } finally {
        setLoadingDepts(false);
      }
    };
    loadDepartments();
  }, []);

  const studentSections = [
    {
      sectionTitle: "Academic Profile",
      fields: [
        { id: "student-name", label: "Full Name", icon: "person", placeholder: "e.g. John Doe", maxLength: 100, required: true },
        { id: "enrollment", label: "Enrollment Number", icon: "id_card", placeholder: "e.g. BT2024001", maxLength: 50, required: true },
        {
          id: "department",
          label: "Department",
          icon: "account_tree",
          placeholder: loadingDepts
            ? "Loading departments..."
            : departmentOptions.length === 0
              ? "No departments found (add in Departments)"
              : "Select department...",
          options: departmentOptions,
          required: true,
        },
        { id: "year", label: "Current Semester (1-12)", icon: "event_note", placeholder: "e.g. 5", type: "number", min: 1, max: 12, required: true },
      ],
    },
    {
      sectionTitle: "Communication",
      fields: [
        { id: "email", label: "Student Email", icon: "mail", placeholder: "john.doe@college.edu", type: "email", maxLength: 255, required: true },
        { id: "phone", label: "Mobile Number (10 digits)", icon: "call", placeholder: "e.g. 9876543210", type: "tel", inputMode: "numeric" as const, required: true },
        { id: "parent-phone", label: "Parent Mobile Number (Optional, 10 digits)", icon: "call", placeholder: "e.g. 9876543210", type: "tel", inputMode: "numeric" as const },
        { id: "notes", label: "Additional Notes", icon: "description", placeholder: "Description (optional, max 4000 characters)...", isTextArea: true, maxLength: DESCRIPTION_MAX_LENGTH, showCharCount: true },
      ],
    },
  ];

  const handleSubmit = async (formData: any) => {
    if (studentLimitBlocked) {
      setLimitModal({ open: true, message: studentLimitMessage });
      return;
    }
    setLoading(true);
    setFieldErrors({});

    const payload = {
      StudentName: String(formData["student-name"] ?? ""),
      EnrollmentNo: String(formData["enrollment"] ?? ""),
      DepartmentSID: String(formData["department"] ?? ""),
      CurrentSem: formData["year"],
      EmailAddress: String(formData["email"] ?? ""),
      MobileNo: String(formData["phone"] ?? ""),
      ParentMobileNo: String(formData["parent-phone"] ?? ""),
      Description: String(formData["notes"] ?? ""),
    };

    const parsed = StudentFormSchema.safeParse(payload);
    if (!parsed.success) {
      const zodErrors = getZodFieldErrors(parsed.error);
      const mapped: Record<string, string> = {};
      for (const [k, msg] of Object.entries(zodErrors)) {
        mapped[STUDENT_FIELD_MAP[k] ?? k] = msg;
      }
      setFieldErrors(mapped);
      toast.error(Object.values(mapped)[0] || "Please fix the highlighted errors.");
      setLoading(false);
      return;
    }

    try {
      const res = await trackedFetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...parsed.data, sendInviteEmail }),
      });

      const data = await res.json();

      if (data.success) {
        const createdUserSid = data.student?.UserSID;
        if (pendingPhoto && createdUserSid) {
          const photoData = new FormData();
          photoData.append("file", pendingPhoto);
          const photoRes = await fetch(`/api/users/${createdUserSid}/profile-image`, {
            method: "POST",
            body: photoData,
          });
          if (!photoRes.ok) {
            toast.warning("Student created, but profile photo upload failed.");
          }
        }
        toast.success("Student added successfully!");
        router.refresh();
        navigate("/admin/students");
      } else {
        const msg = data.message || "Failed to add student.";
        if (res.status === 403 && data.limitExceeded) {
          setLimitModal({ open: true, message: msg });
        } else if (data.field && STUDENT_FIELD_MAP[data.field]) {
          setFieldErrors({ [STUDENT_FIELD_MAP[data.field]]: msg });
        }
        toast.error(msg);
        setLoading(false);
      }
    } catch (err) {
      console.error(err);
      toast.error("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  if (studentLimitBlocked) {
    return (
      <LimitReachedModal
        open={true}
        onClose={() => navigate("/admin/students")}
        title="Student Limit Reached"
        message={studentLimitMessage}
        current={studentCurrent}
        limit={entitlements?.hasActivePlan ? studentLimit : 0}
        attemptedAdd={1}
        planName={entitlements?.planName}
      />
    );
  }

  return (
    <>
    <AddStudentMentor
      title="Add New Student"
      subtitle="Please fill in the personal and academic details below."
      breadcrumbLabel="Student Directory"
      breadcrumbHref="/admin/students"
      sidebarIcon="person_add"
      sidebarTitle="Onboard Student"
      sidebarDesc="Add a new student to your database to begin their journey."
      sections={studentSections}
      submitLabel="Confirm Registration"
      onSubmit={handleSubmit}
      fieldErrors={fieldErrors}
      isLoading={loading}
      photoSlot={
        <ProfilePhotoUploader
          name="New Student"
          onPendingFileChange={setPendingPhoto}
        />
      }
      footerSlot={
        <label className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={sendInviteEmail}
            onChange={(e) => setSendInviteEmail(e.target.checked)}
            className="mt-0.5 size-4 rounded border-border accent-amber-500 cursor-pointer"
          />
          <div>
            <span className="font-semibold text-foreground">
              Send invitation email to the user
            </span>
            <p className="text-xs text-muted-foreground mt-0.5">
              If checked, sends a welcome email with the Mentora login link (no password). Unchecked creates the account silently for Google or Email OTP sign-in.
            </p>
          </div>
        </label>
      }
    />
    <LimitReachedModal
      open={limitModal.open}
      onClose={() => setLimitModal({ open: false, message: "" })}
      title="Student Limit Reached"
      message={limitModal.message || studentLimitMessage}
      current={studentCurrent}
      limit={entitlements?.hasActivePlan ? studentLimit : 0}
      attemptedAdd={1}
      planName={entitlements?.planName}
    />
    </>
  );
}
