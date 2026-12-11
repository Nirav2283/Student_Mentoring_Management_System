"use client";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import {
  DEPARTMENT_OPTIONS,
  DESCRIPTION_MAX_LENGTH,
  StudentFormSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";

const STUDENT_FIELD_MAP: Record<string, string> = {
  StudentName: "student-name",
  EnrollmentNo: "enrollment",
  Department: "department",
  CurrentSem: "year",
  EmailAddress: "email",
  MobileNo: "phone",
  Description: "notes",
};

export default function AddStudentPage() {
  const router = useRouter();
  const { navigate } = useNavProgress();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const studentSections = [
    {
      sectionTitle: "Academic Profile",
      fields: [
        { id: "student-name", label: "Full Name", icon: "person", placeholder: "e.g. John Doe", maxLength: 100, required: true },
        { id: "enrollment", label: "Enrollment Number", icon: "id_card", placeholder: "e.g. BT2024001", maxLength: 50, required: true },
        { id: "department", label: "Department", icon: "account_tree", placeholder: "Select department...", options: [...DEPARTMENT_OPTIONS], required: true },
        { id: "year", label: "Current Semester (1-12)", icon: "event_note", placeholder: "e.g. 5", type: "number", min: 1, max: 12, required: true },
      ],
    },
    {
      sectionTitle: "Communication",
      fields: [
        { id: "email", label: "Student Email", icon: "mail", placeholder: "john.doe@college.edu", type: "email", maxLength: 255, required: true },
        { id: "phone", label: "Mobile Number (10 digits)", icon: "call", placeholder: "e.g. 9876543210", type: "tel", inputMode: "numeric" as const, required: true },
        { id: "notes", label: "Additional Notes", icon: "description", placeholder: "Description (optional, max 4000 characters)...", isTextArea: true, maxLength: DESCRIPTION_MAX_LENGTH, showCharCount: true },
      ],
    },
  ];

  const handleSubmit = async (formData: any) => {
    setLoading(true);
    setFieldErrors({});

    const payload = {
      StudentName: String(formData["student-name"] ?? ""),
      EnrollmentNo: String(formData["enrollment"] ?? ""),
      Department: String(formData["department"] ?? ""),
      CurrentSem: formData["year"],
      EmailAddress: String(formData["email"] ?? ""),
      MobileNo: String(formData["phone"] ?? ""),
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
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (data.success) {
        toast.success("Student added successfully!");
        router.refresh();
        navigate("/admin/students");
      } else {
        const msg = data.message || "Failed to add student.";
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

  return (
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
    />
  );
}
