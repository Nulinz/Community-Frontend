
import { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { createCompetition, getAllCompetitions } from "../services/admin/adminServices";
import FormLayout from "../layout/FormLayout";
import { useOrganizerDisplayName } from "../utils/organizer";
import { useOrderCountForm } from "../utils/useOrderCountOptions";
import { useTitle } from "../context/AdminTitle";
import {
  validateEventFieldChange,
  validateEventSubmission,
} from "../utils/dateTimeValidation";
import { usePayoutValidation } from "../utils/usePayoutValidation";
import PayoutNoticeModal from "./PayoutNoticeModal";


const departments = [
  "All",
  "CSE",
  "IT",
  "ECE",
  "EEE",
  "AI / DS",
  "Mechanical",
  "Civil",
  "Cybersecurity",
  "BME / Biotech",
  "Medical / Health",
  "Pharma",
  "Science",
  "Commerce / Finance",
  "Management",
  "Arts / Humanities",
  "Law",
  "Agri / Veterinary",
  "Architecture / Design",
  "Media / Communication",
  "Education / Social Sciences",
  "Graduates",
  "Post Graduates",
  "Professionals",
  "Other Related Departments",
];

const competitionFormConfig = [
  {
    title: "Basic Details",
    type: "static",
    fields: [
      { name: "eventName", label: "Event Name", type: "text" },
      { name: "organizer", label: "Organizer", type: "text" },
      { name: "mode", label: "Mode", type: "select", options: ["Online", "Offline", "Hybrid"] },
      {
        name: "onlinePlatformLink",
        label: "Online Platform / Meeting Link",
        type: "text",
        placeholder: "e.g. Google Meet, Zoom link, or Platform URL",
        showWhen: { field: "mode", value: ["Online", "Hybrid"] },
      },
      { name: "eventDate", label: "Event Date", type: "date", min: "today" },
      { name: "eventStartTime", label: "Event Start Time", type: "time" },
      {
        name: "eventEndDate",
        label: "Event End Date",
        type: "date",
        required: false,
        min: (data) => data.eventDate || "today",
      },
      { name: "eventEndTime", label: "Event End Time", type: "time", required: false },
      { name: "registrationType", label: "Registration Type", type: "radio", options: ["Free", "Paid"] },
      {
        name: "registrationStartDate",
        label: "Registration Start Date",
        type: "date",
        allowPast: true,
      },
      {
        name: "registrationEndDate",
        label: "Registration End Date",
        type: "date",
        min: (data) => data.registrationStartDate || "today",
        max: (data) => data.eventDate || undefined,
      },
      { name: "totalSeats", label: "Total Seats", type: "number", required: true },
      {
        name: "externalRegistrationLink",
        label: "External Registration Form (If any)",
        type: "text",
        placeholder: "e.g. https://forms.gle/... or external registration URL",
        required: false,
        hint: "If you have an external registration form (e.g. Google Form or external portal), you can provide the link here for participants to register.",
      },
      {
        name: "coverImage",
        label: "Cover Image",
        type: "file",
        dimensions: { width: 1200, height: 400 },
        hint: "Recommended dimensions: 1200 × 400 px (Banner format).",
      },
    ],
  },
  {
    title: "Round Details",
    type: "dynamic",
    key: "rounds",
    payloadKey: "rounds",
    dynamicStyle: "grid-6",
    initialRows: 1,
    fields: [{ name: "round", label: "Round", type: "text", placeholder: "e.g. Idea Submission" }],
  },
  {
    title: "Event Schedule",
    type: "dynamic",
    key: "schedule",
    dynamicStyle: "row-action",
    initialRows: 1,
    onlyFirstRowRequired: true,
    itemLabel: "Schedule Item",
    fields: [
      { name: "name", label: "Name", type: "text", placeholder: "e.g. Keynote / Pitching Session" },
      { name: "startTime", label: "Start Time", type: "text", placeholder: "e.g. 10:00 AM", required: false, deletable: true },
      { name: "endTime", label: "End Time", type: "text", placeholder: "e.g. 12:00 PM", required: false, deletable: true },
    ],
  },

  {
    title: "Opportunity",
    type: "static",
    fields: [
      {
        name: "internshipOpportunity",
        label: "Internship Opportunity",
        type: "radio",
        options: ["Yes", "No"],
        conditionalInput: {
          showWhen: "Yes",
          name: "internshipOpportunityDetails",
          label: "Internship Details",
          placeholder: "e.g. 3-Month Paid Internship for Winners",
          type: "text",
        },
      },
      {
        name: "placementOpportunity",
        label: "Placement Opportunity",
        type: "radio",
        options: ["Yes", "No"],
        conditionalInput: {
          showWhen: "Yes",
          name: "placementOpportunityDetails",
          label: "Placement Details",
          placeholder: "e.g. Direct Interview Opportunity with Partner Companies",
          type: "text",
        },
      },
      {
        name: "industryExposure",
        label: "Industry Exposure",
        type: "radio",
        options: ["Yes", "No"],
        conditionalInput: {
          showWhen: "Yes",
          name: "industryExposureDetails",
          label: "Industry Exposure Details",
          placeholder: "e.g. Mentorship from Senior Tech Leads",
          type: "text",
        },
      },
      {
        name: "industryPartners",
        label: "Industry Partners",
        type: "radio",
        options: ["Yes", "No"],
        conditionalInput: {
          showWhen: "Yes",
          name: "industryPartnersDetails",
          label: "Industry Partner Details",
          placeholder: "e.g. Google, Microsoft, AWS",
          type: "text",
        },
      },
    ],
  },
  {
    title: "Prizes & Recognition",
    type: "static",
    fields: [
      { name: "prizesAvailable", label: "Prizes Available", type: "radio", options: ["Yes", "No", "Not specified"], defaultValue: "No", required: false },
      { showWhen: { field: "prizesAvailable", value: "Yes" }, name: "firstPrize", label: "1st Prize", type: "text", required: false },
      { showWhen: { field: "prizesAvailable", value: "Yes" }, name: "secondPrize", label: "2nd Prize", type: "text", required: false, deletable: true },
      { showWhen: { field: "prizesAvailable", value: "Yes" }, name: "thirdPrize", label: "3rd Prize", type: "text", required: false, deletable: true },
      { showWhen: { field: "prizesAvailable", value: "Yes" }, name: "otherPrizes", label: "Other Prizes", type: "text", required: false },
      { name: "participationPrize", label: "Participation Certificate", type: "radio", options: ["Yes", "No"], defaultValue: "No", required: false },
    ],
  },
  {
    title: "Venue Details",
    type: "static",
    showWhen: { field: "mode", value: ["Offline", "Hybrid"] },
    fields: [
      { name: "venueName", label: "Venue Name", type: "text" },
      { name: "address", label: "Address", type: "text" },
      { name: "city", label: "City", type: "text" },
      { name: "state", label: "State", type: "text" },
      { name: "pincode", label: "Pincode", type: "text", sanitize: "noExtraNum" },
      { name: "geoLocation", label: "Geo location", type: "text", required: false },
    ],
  },
  {
    title: "Food Details",
    type: "static",
    showWhen: { field: "mode", value: ["Offline", "Hybrid"] },
    fields: [
      { name: "foodProvide", label: "Food Provide", type: "radio", options: ["Yes", "No"] },
      { showWhen: { field: "foodProvide", value: "Yes" }, name: "vegNonVeg", label: "Veg / Non-Veg", type: "radio", options: ["Veg", "Non-veg", "Both"] },
      { name: "midnightSnacks", label: "Snacks", type: "radio", options: ["Yes", "No"] },
    ],
  },
  {
    title: "Accommodation",
    type: "static",
    showWhen: { field: "mode", value: ["Offline", "Hybrid"] },
    fields: [
      { name: "accommodationProvide", label: "Accommodation Provide", type: "radio", options: ["Yes", "No"] },
      { showWhen: { field: "accommodationProvide", value: "Yes" }, name: "separatedForBoysGirls", label: "Separated for boys & girls", type: "radio", options: ["Yes", "No"] },
      { showWhen: { field: "accommodationProvide", value: "Yes" }, name: "onlyForOutstationParticipants", label: "Only For Outstation Participants", type: "radio", options: ["Yes", "No"] },
    ],
  },
  {
    title: "Event Incharge Details",
    type: "dynamic",
    key: "incharges",
    dynamicStyle: "row-action",
    initialRows: 1,
    fields: [
      { name: "type", label: "Type", type: "select", options: ["Organizer", "Volunteer", "Staff"] },
      { name: "name", label: "Name", type: "text" },
      { name: "phoneNumber", label: "Phone Number", type: "tel" },
      { name: "mailId", label: "Mail Id", type: "text" },
    ],
  },
  {
    title: "Eligibility & Team Details",
    type: "static",
    fields: [
      { name: "eligibilityDetails", label: "Eligibility Details", type: "text" },
      { name: "allowedDepartments", label: "Allowed Departments", type: "multiselect", options: departments, required: false },
      { name: "teamOrIndividualEvent", label: "Team Or Individual Event", type: "radio", options: ["Team", "Individual", "Both"] },
      {
        name: "teamSizeMinimum",
        label: "Team Size Minimum",
        type: "number",
        showWhen: { field: "teamOrIndividualEvent", value: ["Team", "Both"] }  // ← array of values
      },
      {
        name: "teamSizeMaximum",
        label: "Team Size Maximum",
        type: "number",
        showWhen: { field: "teamOrIndividualEvent", value: ["Team", "Both"] }  // ← array of values
      },
    ],
  },
  {
    title: "Fees Details",
    type: "static",
    showWhen: { field: "registrationType", value: "Paid" },
    fields: [
      { showWhen: { field: "teamOrIndividualEvent", value: ["Individual", "Both"] }, name: "individualFees", label: "Individual Fees", type: "number", min: 0, step: "1", allowDecimals: false },
      { showWhen: { field: "teamOrIndividualEvent", value: ["Team", "Both"] }, name: "teamFees", label: "Team Fees", type: "number", min: 0, step: "1", allowDecimals: false },
      { name: "lateFees", label: "Late Fees", type: "number", min: 0, step: "1", allowDecimals: false },
      {
        name: "gst",
        label: "GST",
        type: "radio",
        options: ["Yes", "No"],
        defaultValue: "No",
        required: false,
      },
      {
        showWhen: { field: "gst", value: "Yes" },
        name: "gstPercentage",
        label: "GST Percentage",
        type: "select",
        options: ["0%", "5%", "12%", "18%", "28%"],
        defaultValue: "18%",
        required: false,
      },
    ],
  },
  {
    title: "Additional Fees Details",
    subtitle: "Optionally add custom fee categories (e.g. External Participant Fees, Spot Entry)",
    type: "dynamic",
    key: "customFees",
    dynamicStyle: "row-action",
    itemLabel: "Fee Category",
    showWhen: { field: "registrationType", value: "Paid" },
    initialRows: 0,
    onlyFirstRowRequired: false,
    fields: [
      {
        name: "feeLabel",
        label: "Fee Name / Description",
        type: "text",
        placeholder: "e.g. External Participant Fees",
        colSpan: "md:col-span-7",
        required: true,
      },
      {
        name: "feeAmount",
        label: "Amount (₹)",
        type: "number",
        min: 0,
        step: "1",
        allowDecimals: false,
        placeholder: "e.g. 500",
        colSpan: "md:col-span-4",
        required: true,
      },
    ],
  },
  {
    title: "Rules",
    type: "static",
    fields: [
      { name: "ruleBook", label: "Rule Book", type: "file", required: false },
      { name: "rulesUrl", label: "Rules Link / URL", type: "text", placeholder: "e.g. https://drive.google.com/...", required: false },
    ],
  },
  {
    title: "Additional Rules",
    subtitle: "Optionally add rules or guidelines as individual points",
    type: "dynamic",
    key: "additionalRules",
    payloadKey: "additionalRules",
    itemLabel: "Rule",
    initialRows: 0,
    onlyFirstRowRequired: false,
    fields: [
      {
        name: "rule",
        payloadKey: "additionalRules",
        label: "Rule / Guideline",
        type: "text",
        placeholder: "e.g. Participants must bring valid college ID card",
        colSpan: "md:col-span-11",
        required: true,
      },
    ],
  },
  {
    title: "Event Description & Certificate",
    type: "static",
    fields: [
      { name: "description", label: "Description", type: "textarea", span: 2 },
      {
        name: "certificateAvailability",
        label: "Certificate Available?",
        type: "radio",
        options: ["Yes", "No"],
        defaultValue: "No",
      },
    ],
  },
  {
    title: "Certificate Configuration",
    type: "static",
    showWhen: { field: "certificateAvailability", value: "Yes" },
    fields: [
      { name: "signatoryName", label: "Authorized Signatory Name", type: "text", required: false, placeholder: "e.g. Dr. John Doe" },
      { name: "signatoryDesignation", label: "Authorized Signatory Designation", type: "text", required: false, placeholder: "e.g. Head of Department" },
      { name: "signatureUrl", label: "Authorized Signature Image", type: "file", span: 1, required: false },
      { name: "certificateContentBody", label: "Certificate Body Text", type: "textarea", span: 2, placeholder: "e.g. Has successfully participated and achieved distinction in...", required: false },
    ],
  },
];
const CompetitionForm = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const editData = location.state?.editData;
  const organizerName = useOrganizerDisplayName();

  const {
    organizerProfile,
    profileCertConfig,
    showPayoutModal,
    setShowPayoutModal,
    validateRegistrationType,
    validatePayoutOnSubmit,
    userRole,
  } = usePayoutValidation();

  const { setTitle } = useTitle();
  useEffect(() => {
    setTitle("Competition / Hackathon Form");
  }, []);

  const handleFieldChange = (fieldName, value, currentData) => {
    // ── Restrict Paid Registration if Payout Details Missing ────
    if (fieldName === "registrationType") {
      const payoutOverride = validateRegistrationType(value);
      if (payoutOverride) {
        return payoutOverride;
      }
    }

    // ── Certificate auto-fill when enabled ──────────────────────
    if (fieldName === "certificateAvailability" && value === "Yes" && profileCertConfig) {
      return {
        signatoryName: currentData.signatoryName || profileCertConfig.signatoryName || "",
        signatoryDesignation: currentData.signatoryDesignation || profileCertConfig.signatoryDesignation || "",
        signatureUrl: currentData.signatureUrl || profileCertConfig.signatureUrl || "",
        certificateContentBody: currentData.certificateContentBody || profileCertConfig.certificateContentBody || "",
      };
    }

    // ── Real-time Date and Time Validation ──────────────────────
    const dateValidationOverride = validateEventFieldChange(
      fieldName,
      value,
      currentData,
      !!editData?._id,
      true // competition form supports eventEndDate
    );
    if (dateValidationOverride) {
      return dateValidationOverride;
    }
  };

  const handleSubmit = async (formData, payload) => {
    try {
      // Payout validation check prior to submission
      if (!validatePayoutOnSubmit(payload)) {
        return;
      }

      // Secondary defensive validation before making the API request
      if (!validateEventSubmission(payload, !!editData?._id, true)) {
        return;
      }

      const res = await createCompetition(formData);
      console.log(res);

      // Check API response
      if (res?.success) {
        toast.success(
          editData
            ? "Competition updated successfully"
            : "Competition saved successfully"
        );
        navigate(-1);
      } else {
        toast.error(res?.message || "Failed to save competition");
      }
    } catch (error) {
      console.error("Error:", error);

      toast.error(
        error?.response?.data?.message || "Server error. Please try again"
      );
    }
  };

  // Normalize legacy string or array rules for dynamic FormLayout rows
  const sanitizedEditData = useMemo(() => {
    if (!editData) return editData;
    let rules = editData.additionalRules;
    if (typeof rules === "string") {
      rules = rules
        .split(/\r?\n/)
        .map((r) => r.replace(/^[\s\-•*]+/, "").trim())
        .filter(Boolean);
    }
    return {
      ...editData,
      additionalRules: Array.isArray(rules) ? rules : [],
    };
  }, [editData]);

  const { resolvedConfig, normalizedEditData } = useOrderCountForm(
    competitionFormConfig,
    getAllCompetitions,
    sanitizedEditData,
    userRole === "admin"
  );

  return (
    <>
      <FormLayout
        config={resolvedConfig}
        editData={normalizedEditData}
        onSubmit={handleSubmit}
        staticOverrides={{ organizer: organizerName }}
        dateFields={["eventDate", "eventEndDate", "registrationStartDate", "registrationEndDate"]}
        onFieldChange={handleFieldChange}
        isAdmin={userRole === "admin"}
      />
      <PayoutNoticeModal
        isOpen={showPayoutModal}
        onClose={() => setShowPayoutModal(false)}
        organizerProfile={organizerProfile}
        userRole={userRole}
      />
    </>
  );
};

export default CompetitionForm;