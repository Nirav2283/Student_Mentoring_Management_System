"use client";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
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
  MentorFormSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";

const MENTOR_FIELD_MAP: Record<string, string> = {
  MentorName: "mentor-name",
  DepartmentSID: "mentor-id",
  Education: "designation",
  EmailAddress: "email",
  MobileNo: "phone",
  Description: "notes",
};

export default function AddMentorPage() {
  const { navigate } = useNavProgress();
  const entitlements = usePlanEntitlements();
  const [limitModal, setLimitModal] = useState<{ open: boolean; message: string }>({
    open: false,
    message: "",
  });
  const mentorLimit = entitlements?.limits.maxMentors ?? -1;
  const mentorCurrent = entitlements?.usage.mentors ?? 0;
  const mentorLimitBlocked = entitlements
    ? !entitlements.hasActivePlan || isLimitReached(mentorCurrent, mentorLimit)
    : false;
  const mentorLimitMessage = entitlements
    ? buildLimitExceededMessage({
        resource: "mentors",
        current: mentorCurrent,
        limit: entitlements.hasActivePlan ? mentorLimit : 0,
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

  const mentorSections = [
    {
      sectionTitle: "Employment Profile",
      fields: [
        {
          id: "mentor-name",
          label: "Full Name",
          icon: "person",
          placeholder: "e.g. Dr. Sarah Smith",
          maxLength: 100,
          required: true,
        },
        {
          id: "mentor-id",
          label: "Department",
          icon: "badge",
          placeholder: loadingDepts
            ? "Loading departments..."
            : departmentOptions.length === 0
              ? "No departments found (add in Departments)"
              : "Select department...",
          options: departmentOptions,
          required: true,
        },
        {
          id: "designation",
          label: "Education",
          icon: "work",
          placeholder: "e.g. B.Tech, M.Tech",
          maxLength: 200,
          required: true,
        },
      ],
    },
    {
      sectionTitle: "Contact Info",
      fields: [
        {
          id: "email",
          label: "Work Email",
          icon: "mail",
          placeholder: "sarah@college.edu",
          type: "email",
          maxLength: 255,
          required: true,
        },
        {
          id: "phone",
          label: "Personal Mobile (10 digits)",
          icon: "call",
          placeholder: "e.g. 9876543210",
          type: "tel",
          inputMode: "numeric" as const,
          required: true,
        },
        {
          id: "notes",
          label: "Additional Notes",
          icon: "description",
          placeholder: "Description (optional, max 4000 characters)...",
          isTextArea: true,
          maxLength: DESCRIPTION_MAX_LENGTH,
          showCharCount: true,
        },
      ],
    },
  ];

  const handleSubmit = async (formData: any) => {
    if (mentorLimitBlocked) {
      setLimitModal({ open: true, message: mentorLimitMessage });
      return;
    }
    try {
      setLoading(true);
      setFieldErrors({});

      const payload = {
        MentorName: String(formData["mentor-name"] ?? ""),
        DepartmentSID: String(formData["mentor-id"] ?? ""),
        Education: String(formData["designation"] ?? ""),
        EmailAddress: String(formData["email"] ?? ""),
        MobileNo: String(formData["phone"] ?? ""),
        Description: String(formData["notes"] ?? ""),
      };

      const parsed = MentorFormSchema.safeParse(payload);
      if (!parsed.success) {
        const zodErrors = getZodFieldErrors(parsed.error);
        const mapped: Record<string, string> = {};
        for (const [k, msg] of Object.entries(zodErrors)) {
          mapped[MENTOR_FIELD_MAP[k] ?? k] = msg;
        }
        setFieldErrors(mapped);
        toast.error(Object.values(mapped)[0] || "Please fix the highlighted errors.");
        setLoading(false);
        return;
      }

      const res = await trackedFetch("/api/mentors", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...parsed.data, sendInviteEmail }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || "Failed to add mentor.";
        if (res.status === 403 && data.limitExceeded) {
          setLimitModal({ open: true, message: msg });
        } else if (data.field && MENTOR_FIELD_MAP[data.field]) {
          setFieldErrors({ [MENTOR_FIELD_MAP[data.field]]: msg });
        }
        toast.error(msg);
        return;
      }

      const createdUserSid = data.mentor?.UserSID;
      if (pendingPhoto && createdUserSid) {
        const photoData = new FormData();
        photoData.append("file", pendingPhoto);
        const photoRes = await fetch(`/api/users/${createdUserSid}/profile-image`, {
          method: "POST",
          body: photoData,
        });
        if (!photoRes.ok) {
          toast.warning("Mentor created, but profile photo upload failed.");
        }
      }

      toast.success("Mentor added successfully!");
      navigate("/admin/mentors");
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (mentorLimitBlocked) {
    return (
      <LimitReachedModal
        open={true}
        onClose={() => navigate("/admin/mentors")}
        title="Mentor Limit Reached"
        message={mentorLimitMessage}
        current={mentorCurrent}
        limit={entitlements?.hasActivePlan ? mentorLimit : 0}
        attemptedAdd={1}
        planName={entitlements?.planName}
      />
    );
  }

  return (
    <>
    <AddStudentMentor
      title="Add New Mentor"
      subtitle="Register a new faculty or administrative member."
      breadcrumbLabel="Mentor Directory"
      breadcrumbHref="/admin/mentors"
      sidebarIcon="badge"
      sidebarTitle="Mentor Onboarding"
      sidebarDesc="Provide the professional and contact details of the new Mentor member."
      sections={mentorSections}
      submitLabel="Register Mentor"
      onSubmit={handleSubmit}
      isLoading={loading}
      fieldErrors={fieldErrors}
      photoSlot={
        <ProfilePhotoUploader
          name="New Mentor"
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
      title="Mentor Limit Reached"
      message={limitModal.message || mentorLimitMessage}
      current={mentorCurrent}
      limit={entitlements?.hasActivePlan ? mentorLimit : 0}
      attemptedAdd={1}
      planName={entitlements?.planName}
    />
    </>
  );
}
