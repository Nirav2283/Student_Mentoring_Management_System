"use client";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
import { useRouter } from "next/navigation";
import { useState, useEffect, use } from "react";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import { ProfilePhotoUploader } from "@/app/components/ProfilePhotoUploader";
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

export default function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { navigate } = useNavProgress();
  const { id: studentSid } = use(params);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [initialData, setInitialData] = useState<any>(null);
  const [studentUserSid, setStudentUserSid] = useState<string | undefined>(undefined);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);
  const [departmentOptions, setDepartmentOptions] = useState<
    Array<{ label: string; value: string }>
  >([]);

  const studentSections = [
    {
      sectionTitle: "Academic Profile",
      fields: [
        { id: "student-name", label: "Full Name", icon: "person", placeholder: "e.g. John Doe", maxLength: 100, required: true },
        { id: "enrollment", label: "Enrollment Number", icon: "id_card", placeholder: "e.g. BT2024001", maxLength: 50, required: true },
        { id: "department", label: "Department", icon: "account_tree", placeholder: "Select department...", options: departmentOptions, required: true },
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

  useEffect(() => {
    const fetchStudent = async () => {
      try {
        const [studentRes, deptRes] = await Promise.all([
          trackedFetch(`/api/students-details?sid=${encodeURIComponent(studentSid)}`),
          trackedFetch("/api/departments"),
        ]);
        const data = await studentRes.json();
        const deptData = await deptRes.json();

        if (deptData.success && Array.isArray(deptData.departments)) {
          const activeOrAssigned = deptData.departments.filter(
            (d: any) =>
              d.IsActive ||
              (data.success && d.DepartmentSID === data.student?.DepartmentSID)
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
          const s = data.student;
          setStudentUserSid(s.UserSID);
          setProfileImageUrl(data.profileImageUrl ?? null);
          setInitialData({
            "student-name": s.StudentName ?? "",
            "enrollment": s.EnrollmentNo ?? "",
            "department": s.DepartmentSID ?? "",
            "year": s.CurrentSem !== null && s.CurrentSem !== undefined ? String(s.CurrentSem) : "",
            "email": s.EmailAddress ?? "",
            "phone": s.MobileNo ?? "",
            "parent-phone": s.ParentMobileNo ?? "",
            "notes": s.Description ?? "",
          });
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to load student data.");
      } finally {
        setFetching(false);
      }
    };

    fetchStudent();
  }, [studentSid]);

  const handleSubmit = async (formData: any) => {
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
      const res = await trackedFetch(`/api/students/${studentSid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (data.success) {
        toast.success("Student updated successfully!");
        router.refresh();
        navigate(`/admin/students/${studentSid}`);
      } else {
        const msg = data.message || "Failed to update student.";
        if (data.field && STUDENT_FIELD_MAP[data.field]) {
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

  if (fetching) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

  return (
    <AddStudentMentor
      title="Edit Student"
      subtitle="Update the personal and academic details below."
      breadcrumbLabel="Student Directory"
      breadcrumbHref="/admin/students"
      sidebarIcon="edit"
      sidebarTitle="Update Student"
      sidebarDesc="Modify student information in the database."
      sections={studentSections}
      submitLabel="Update Details"
      onSubmit={handleSubmit}
      fieldErrors={fieldErrors}
      isLoading={loading}
      initialData={initialData}
      photoSlot={
        studentUserSid ? (
          <ProfilePhotoUploader
            name={initialData?.["student-name"] || "Student"}
            userSid={studentUserSid}
            initialImageUrl={profileImageUrl}
            onUploaded={setProfileImageUrl}
          />
        ) : null
      }
    />
  );
}
