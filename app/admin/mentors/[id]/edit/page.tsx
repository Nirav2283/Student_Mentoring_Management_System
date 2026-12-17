"use client";
import { useRouter } from "next/navigation";
import { useState, useEffect, use } from "react";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import { ProfilePhotoUploader } from "@/app/components/ProfilePhotoUploader";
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

export default function EditMentorPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { navigate } = useNavProgress();
  const { id: mentorSid } = use(params);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [initialData, setInitialData] = useState<any>(null);
  const [mentorUserSid, setMentorUserSid] = useState<string | undefined>(undefined);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [departmentOptions, setDepartmentOptions] = useState<
    Array<{ label: string; value: string }>
  >([]);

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
          placeholder: "Select department...",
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

  useEffect(() => {
    const fetchMentor = async () => {
      try {
        const [mentorRes, deptRes] = await Promise.all([
          trackedFetch(`/api/mentors-details?sid=${encodeURIComponent(mentorSid)}`),
          trackedFetch("/api/departments"),
        ]);
        const data = await mentorRes.json();
        const deptData = await deptRes.json();

        if (deptData.success && Array.isArray(deptData.departments)) {
          const activeOrAssigned = deptData.departments.filter(
            (d: any) =>
              d.IsActive ||
              (data.success && d.DepartmentSID === data.mentor?.DepartmentSID)
          );
          setDepartmentOptions(
            activeOrAssigned.map((d: any) => ({
              label: d.Institute
                ? `${d.DepartmentName} (${d.Institute.InstituteCode}${
                    d.Institute.DegreeName ? ` - ${d.Institute.DegreeName}` : ""
                  })`
                : d.DepartmentName,
              value: d.DepartmentSID,
            }))
          );
        }

        if (data.success) {
          const m = data.mentor;
          setMentorUserSid(m.UserSID);
          setProfileImageUrl(data.profileImageUrl ?? null);
          setInitialData({
            "mentor-name": m.MentorName ?? "",
            "mentor-id": m.DepartmentSID ?? "",
            "designation": m.Education ?? "",
            "email": m.EmailAddress ?? "",
            "phone": m.MobileNo ?? "",
            "notes": m.Description ?? "",
          });
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load mentor data.");
      } finally {
        setFetching(false);
      }
    };
    fetchMentor();
  }, [mentorSid]);

  const handleSubmit = async (formData: any) => {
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

      const res = await trackedFetch(`/api/mentors/${mentorSid}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.message || "Failed to update mentor.";
        if (data.field && MENTOR_FIELD_MAP[data.field]) {
          setFieldErrors({ [MENTOR_FIELD_MAP[data.field]]: msg });
        }
        toast.error(msg);
        return;
      }

      toast.success("Mentor updated successfully!");
      router.refresh();
      navigate(`/admin/mentors/${mentorSid}`);
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <AddStudentMentor
      title="Edit Mentor"
      subtitle="Update faculty or administrative member details."
      breadcrumbLabel="Mentor Directory"
      breadcrumbHref="/admin/mentors"
      sidebarIcon="edit"
      sidebarTitle="Mentor Update"
      sidebarDesc="Modify the professional and contact details of the Mentor member."
      sections={mentorSections}
      submitLabel="Update Mentor"
      onSubmit={handleSubmit}
      isLoading={loading}
      fieldErrors={fieldErrors}
      initialData={initialData}
      photoSlot={
        mentorUserSid ? (
          <ProfilePhotoUploader
            name={initialData?.["mentor-name"] || "Mentor"}
            userSid={mentorUserSid}
            initialImageUrl={profileImageUrl}
            onUploaded={setProfileImageUrl}
          />
        ) : null
      }
    />
  );
}
