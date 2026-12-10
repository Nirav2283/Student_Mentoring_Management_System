"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AddStudentMentor from "@/app/ui/AddStudentMentor";
import { toast } from "sonner";
import { trackedFetch } from "@/app/lib/trackedFetch";
import { useNavProgress } from "@/app/components/NavigationProgress";
import {
  DEPARTMENT_OPTIONS,
  DESCRIPTION_MAX_LENGTH,
  MentorFormSchema,
  getZodFieldErrors,
} from "@/app/lib/validation";

const MENTOR_FIELD_MAP: Record<string, string> = {
  MentorName: "mentor-name",
  Department: "mentor-id",
  Education: "designation",
  EmailAddress: "email",
  MobileNo: "phone",
  Description: "notes",
};

export default function AddMentorPage() {
  const { navigate } = useNavProgress();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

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
        },
        {
          id: "mentor-id",
          label: "Department",
          icon: "badge",
          placeholder: "Select department...",
          options: [...DEPARTMENT_OPTIONS],
        },
        {
          id: "designation",
          label: "Education",
          icon: "work",
          placeholder: "e.g. B.Tech, M.Tech",
          maxLength: 200,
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
        },
        {
          id: "phone",
          label: "Personal Mobile (10 digits)",
          icon: "call",
          placeholder: "e.g. 9876543210",
          type: "tel",
          inputMode: "numeric" as const,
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
    try {
      setLoading(true);
      setFieldErrors({});

      const payload = {
        MentorName: String(formData["mentor-name"] ?? ""),
        Department: String(formData["mentor-id"] ?? ""),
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
        body: JSON.stringify(parsed.data),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.message || "Failed to add mentor.");
        return;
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

  return (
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
    />
  );
}
