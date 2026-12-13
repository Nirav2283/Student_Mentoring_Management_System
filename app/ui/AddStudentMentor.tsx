"use client";
import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { Input } from "@/app/components/ui/input";
import { Label } from "@/app/components/ui/label";
import { Textarea } from "@/app/components/ui/textarea";
import { Card, CardContent } from "@/app/components/ui/card";
import { Separator } from "@/app/components/ui/separator";
import { CheckCircle, ChevronDown, Loader2 } from "lucide-react";

interface SelectOption {
  label: string;
  value: string;
}

interface Field {
  id: string;
  label: string;
  icon: string;
  placeholder: string;
  type?: string;
  isTextArea?: boolean;
  options?: Array<string | SelectOption>;
  maxLength?: number;
  min?: number;
  max?: number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  showCharCount?: boolean;
  required?: boolean;
}

interface FormSection {
  sectionTitle: string;
  fields: Field[];
}

interface UniversalFormProps {
  title: string;
  subtitle: string;
  breadcrumbLabel: string;
  breadcrumbHref: string;
  sidebarIcon: string;
  sidebarTitle: string;
  sidebarDesc: string;
  sections: FormSection[];
  submitLabel: string;
  onSubmit: (data: any) => void;
  errors?: string[];
  fieldErrors?: Record<string, string>;
  isLoading?: boolean;
  initialData?: any;
  footerSlot?: React.ReactNode;
}

const InputField = ({
  label,
  id,
  placeholder,
  type = "text",
  isTextArea,
  options,
  isError,
  errorMessage,
  defaultValue,
  maxLength,
  min,
  max,
  inputMode,
  showCharCount,
  required,
}: Field & {
  isError: boolean;
  errorMessage?: string;
  defaultValue?: string;
}) => {
  const [editedCount, setEditedCount] = useState<number | null>(null);
  const charCount = editedCount ?? (defaultValue ?? "").length;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className={isError ? "text-destructive" : ""}>
          {label}
          {required && (
            <span className="text-red-500 ml-0.5" aria-hidden="true">*</span>
          )}
        </Label>
        {isTextArea && showCharCount && maxLength && (
          <span
            className={`text-[11px] font-medium ${
              charCount > maxLength ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {charCount} / {maxLength}
          </span>
        )}
      </div>
      {isTextArea ? (
        <Textarea
          id={id}
          name={id}
          rows={3}
          defaultValue={defaultValue}
          maxLength={maxLength}
          onChange={(e) => setEditedCount(e.target.value.length)}
          className={
            isError
              ? "border-destructive focus-visible:ring-destructive bg-destructive/5"
              : ""
          }
          placeholder={placeholder}
        />
      ) : options ? (
        <div className="relative">
          <select
            id={id}
            name={id}
            defaultValue={defaultValue ?? ""}
            className={`flex h-11 w-full appearance-none rounded-md border bg-background px-3 pr-9 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
              isError
                ? "border-destructive focus-visible:ring-destructive bg-destructive/5"
                : "border-input"
            }`}
          >
            <option value="">{placeholder}</option>
            {options.map((opt) => {
              const value = typeof opt === "string" ? opt : opt.value;
              const optLabel = typeof opt === "string" ? opt : opt.label;
              return (
                <option key={value} value={value}>
                  {optLabel}
                </option>
              );
            })}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        </div>
      ) : (
        <Input
          id={id}
          name={id}
          placeholder={placeholder}
          type={type}
          inputMode={inputMode}
          min={min}
          max={max}
          maxLength={maxLength}
          defaultValue={defaultValue}
          className={`h-11 ${
            isError
              ? "border-destructive focus-visible:ring-destructive bg-destructive/5"
              : ""
          }`}
        />
      )}
      {errorMessage && (
        <p className="text-xs font-medium text-destructive">{errorMessage}</p>
      )}
    </div>
  );
};

export default function AddStudentMentor({
  title,
  subtitle,
  breadcrumbLabel,
  breadcrumbHref,
  sidebarIcon,
  sidebarTitle,
  sidebarDesc,
  sections,
  submitLabel,
  onSubmit,
  errors = [],
  fieldErrors = {},
  isLoading = false,
  initialData = {},
  footerSlot,
}: UniversalFormProps) {
  return (
    <div className="bg-background text-foreground font-sans min-h-screen flex flex-col">
      <main className="flex-grow flex flex-col items-center justify-center p-4 py-8 sm:py-12 relative">
        {/* Background blobs */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
          <div className="absolute -top-[20%] -right-[10%] w-[600px] h-[600px] rounded-full bg-muted blur-3xl" />
          <div className="absolute top-[40%] -left-[10%] w-[500px] h-[500px] rounded-full bg-muted/50 blur-3xl" />
        </div>

        <div className="w-full max-w-[1000px] relative z-10 flex flex-col md:flex-row overflow-hidden">
          {/* Sidebar */}
          <Card className="hidden md:flex flex-col w-1/3 rounded-r-none border-r-0">
            <CardContent className="p-8 flex flex-col justify-between h-full">
              <div>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-primary text-primary-foreground mb-6 shadow-sm">
                  <CheckCircle className="size-5" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-3">{sidebarTitle}</h2>
                <p className="text-muted-foreground text-sm leading-relaxed">{sidebarDesc}</p>
              </div>
            </CardContent>
          </Card>

          {/* Form */}
          <Card className="flex-1 md:rounded-l-none md:border-l-0">
            <CardContent className="p-6 sm:p-10">
              <div className="mb-8">
                <div className="flex items-center gap-2 mb-2">
                  <Link href={breadcrumbHref} className="text-xs font-bold text-muted-foreground uppercase tracking-widest hover:underline hover:text-foreground">
                    {breadcrumbLabel}
                  </Link>
                  <span className="text-muted-foreground/50 text-xs">/</span>
                  <span className="text-xs font-bold text-muted-foreground/50 uppercase tracking-widest">New Entry</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">{title}</h1>
                <p className="text-muted-foreground">{subtitle}</p>
              </div>

              <form
                noValidate
                className="space-y-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (isLoading) return;
                  const form = e.currentTarget;
                  const formData = new FormData(form);
                  const data = Object.fromEntries(formData.entries());
                  onSubmit(data);
                }}
              >
                {sections.map((section, idx) => (
                  <div key={idx} className="space-y-4">
                    <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary" />
                      {section.sectionTitle}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {section.fields.map((field) => {
                        const errMsg = fieldErrors[field.id];
                        const hasErr = Boolean(errMsg) || errors.includes(field.id);
                        return (
                          <div key={field.id} className={field.isTextArea ? "md:col-span-2" : ""}>
                            <InputField
                              {...field}
                              isError={hasErr}
                              errorMessage={errMsg}
                              defaultValue={initialData[field.id]}
                            />
                          </div>
                        );
                      })}
                    </div>
                    {idx !== sections.length - 1 && <Separator />}
                  </div>
                ))}

                {footerSlot}

                <div className="pt-4 flex gap-3">
                  <Button variant="outline" type="button" disabled={isLoading} className="flex-1">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isLoading} className="flex-[2] gap-2">
                    {isLoading ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Confirming...
                      </>
                    ) : (
                      <>
                        {submitLabel}
                        <CheckCircle className="size-4" />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}