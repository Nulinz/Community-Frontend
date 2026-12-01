import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { createCompany, getAllCpmpanies } from "../services/admin/adminServices";
import FormLayout from "../layout/FormLayout";
import { useTitle } from "../context/AdminTitle";
import { useMain } from "../context/MainContext";
import { useEffect, useMemo, useState } from "react";

/**
 * Standardized domain options for company specialization.
 * Deduplicated and structured with shortest domain names.
 */
export const domainOptions = [
  "Software & IT",
  "AI & ML",
  "Data Science & Analytics",
  "Cybersecurity",
  "Cloud & DevOps",
  "Electronics",
  "Embedded & IoT",
  "Robotics",
  "VLSI",
  "Telecom & Networking",
  "Design & Creative",
  "Marketing & Advertising",
  "Media & Communications",
  "E-commerce & Retail",
  "Finance & FinTech",
  "Banking & Investment",
  "Insurance",
  "Consulting",
  "Sales & BD",
  "HR & Recruitment",
  "Education & EdTech",
  "Healthcare",
  "Pharma & Biotech",
  "Science & Research",
  "Engineering & Manufacturing",
  "Automotive & Mobility",
  "Aerospace & Defence",
  "Construction & Infrastructure",
  "Real Estate",
  "Energy & Utilities",
  "Agritech",
  "Logistics & Supply Chain",
  "Food & Beverage",
  "Travel & Hospitality",
  "Entertainment & Gaming",
  "Sustainability",
  "Government",
  "Social Impact",
  "Professional Services",
  "Other",
];

const companyFormConfig = [
  {
    title: "Company Details",
    type: "static",
    fields: [
      { name: "companyName", label: "Company Name", type: "text", sanitize: "noSpecialChars" },
      {
        name: "companyType",
        label: "Company Type",
        type: "select",
        options: ["Startup", "Small & Medium Business (SMB/SME)", "MNC", "Agency", "Enterprise", "Non-Profit / NGO", "Government Organization", "Educational Institution","Joint Ventures" ,"Research Organization", "Private Limited(Pvt.Ltd.)", "Public Limited (Ltd.)", "Other"],
      },
      {
        name: "industry",
        label: "Industry / Sector",
        type: "select",
        options: [
          "Technology & Software",
          "AI, Data & Cybersecurity",
          "Electronics & Semiconductors",
          "Telecommunications",
          "Finance, Banking & FinTech",
          "Healthcare & Pharmaceuticals",
          "Biotechnology & Life Sciences",
          "Education & EdTech",
          "Engineering & Manufacturing",
          "Automotive & Mobility",
          "Aerospace & Defence",
          "Construction & Infrastructure",
          "Energy & Utilities",
          "Agriculture & Agritech",
          "E-commerce & Retail",
          "Logistics & Transportation",
          "Food & Beverage",
          "Media, Entertainment & Gaming",
          "Marketing, Consulting & Professional Services",
          "Real Estate, Hospitality & Travel",
          "Government, NGO & Social Impact",
          "Consumer Product and Service",
          "Other",
        ],
      },
      {
        showWhen: { field: "industry", value: "Other" },
        name: "otherIndustry",
        label: "Specify Industry / Sector",
        type: "text",
        placeholder: "e.g. Renewable Energy, Nanotechnology",
        required: true,
      },
      {
        name: "domains",
        label: "Domains",
        type: "multiselect",
        searchable: true,
        options: domainOptions,
        placeholder: "Select domains",
        // required: false,
      },
      {
        showWhen: { field: "domains", value: "Other" },
        name: "otherDomain",
        label: "Specify Other Domain",
        type: "text",
        placeholder: "e.g. Blockchain & Web3, Quantum Computing",
        required: true,
      },
      { name: "companyTagLine", label: "Company Tagline", type: "text", required: false },
      {
        name: "companyCultureTags",
        label: "Company Culture Tags",
        type: "multiselect",
        options: ["Remote Friendly", "Fast Paced", "Inclusive", "Learning Focused"],
        required: false,
      },
      { name: "yearFounded", label: "Year Founded", type: "year", required: false },
      {
        name: "employees",
        label: "Employee Size",
        type: "select",
        options: ["1-10", "11-50", "51-100", "101-500", "500+", "1000+", "5000+", "10000+", "25000+", "50000+", "1.5L+", "2L+"],
        required: false,
      },
    ],
  },
  {
    title: "Online Presence",
    type: "static",
    fields: [
      {
        name: "websiteLink",
        label: "Website",
        type: "text",
        placeholder: "https://www.example.com",
        required: false,
      },
      // {
      //   name: "linkedinUrl",
      //   label: "LinkedIn Company Page",
      //   type: "text",
      //   placeholder: "https://linkedin.com/company/companyname",
      //   required: false,
      // },
      {
        name: "companyLogo",
        label: "Company Logo",
        type: "file",
        dimensions: { width: 512, height: 512 },
        hint: "Required dimensions: 512 × 512 px (Square format).",
      },
      {
        name: "coverImage",
        label: "Cover Image",
        type: "file",
        required: false,
        dimensions: { width: 1200, height: 400 },
        hint: "Recommended dimensions: 1200 × 400 px (Banner format).",
      },
    ],
  },
  {
    title: "Company Overview",
    type: "static",
    fields: [
      { name: "aboutUs", label: "About the Company", type: "textarea", span: 2 },
    ],
  },
  {
    title: "Core Services / Area",
    itemLabel: "Core Area",
    type: "dynamic",
    key: "what_we_do",
    payloadKey: "whatWeDo",
    dynamicStyle: "grid-6",
    initialRows: 1,
    fields: [{ name: "whatWeDo", label: "Core Area", type: "text", colSpan: "md:col-span-11" }],
  },
  {
    title: "Technologies / Tools",
    itemLabel: "Technology",
    type: "dynamic",
    key: "technologies",
    payloadKey: "technologies",
    dynamicStyle: "grid-6",
    initialRows: 1,
    fields: [{ name: "technology", label: "Technology", type: "text", colSpan: "md:col-span-11" }],
  },
  {
    title: "Contact Information",
    type: "static",
    fields: [
      { name: "contactPersonName", label: "Contact Person Name", type: "text" },
      { name: "mailId", label: "Official Contact Email", type: "text", sanitize: "validMail" },
      { name: "phoneNumber", label: "Phone Number", type: "tel" },
      { name: "address", label: "Company Address", type: "text" },
      { name: "city", label: "City", type: "text" },
      { name: "state", label: "State", type: "text" },
      { name: "pincode", label: "Pincode", type: "text", sanitize: "noExtraNum" },
    ],
  },
  {
    title: "Verification",
    type: "static",
    fields: [
      {
        name: "verificationStatus",
        label: "Verification Status",
        type: "select",
        options: ["Pending", "Verified", "Unverified", "Rejected"],
        required: false,
      },
    ],
  },
  {
    title: "Payment & Payout",
    type: "static",
    fields: [
      {
        name: "accountHolderName",
        label: "Account Holder Name",
        type: "text",
        required: false,
      },
      {
        name: "bankName",
        label: "Bank Name",
        type: "text",
        required: false
      },
      {
        name: "accountNumber",
        label: "Account Number",
        type: "text",
        sanitize: "noAlphabets",
        required: false
      },
      {
        name: "ifscCode",
        label: "IFSC",
        type: "text",
        sanitize: "ifsc",
        required: false
      },
    ],
  },
  {
    title: "Certificate Settings",
    type: "static",
    fields: [
      { name: "certificateAvailability", label: "Certificate Availability", type: "text", required: false, placeholder: "e.g. Provided upon program completion" },
      { name: "signatoryName", label: "Authorized Signatory Name", type: "text", required: false },
      { name: "signatoryDesignation", label: "Authorized Signatory Designation", type: "text", required: false },
      { name: "signatureUrl", label: "Authorized Signature Image", type: "file", span: 1, required: false },
      { name: "certificateContentBody", label: "Custom Certificate Body Text", type: "textarea", span: 2, placeholder: "e.g., has successfully completed the internship program in...", required: false },
    ],
  },
];

const CompanyForm = ({ module }) => {
  const { user, fetchCurrentUser } = useMain();
  const isStrictAdmin = String(user?.role || "").trim().toLowerCase() === "admin";
  const isAdmin = isStrictAdmin || (module !== "company" && user?.role !== "company");
  const location = useLocation();
  const navigate = useNavigate();
  const editData = location.state?.editData;
  const isEdit = Boolean(editData?._id || editData?.id || editData);
  const { setTitle } = useTitle();
  const [existingCompanies, setExistingCompanies] = useState([]);

  useEffect(() => {
    setTitle("Company Form");
  }, []);

  // Fetch all existing companies to determine which order_count positions are already taken (admin only)
  useEffect(() => {
    if (!isAdmin) return;
    getAllCpmpanies()
      .then((res) => {
        const list = res?.data || (Array.isArray(res) ? res : []);
        setExistingCompanies(list);
      })
      .catch((err) => {
        console.error("Failed to load existing companies for order check:", err);
      });
  }, [isAdmin]);

  // Generate 1 to 500, excluding order_count numbers already taken by other companies
  const orderCountOptions = useMemo(() => {
    if (!isAdmin) return [];
    const currentCompanyId = editData?._id || editData?.id;

    const takenOrders = new Set(
      existingCompanies
        .filter((c) => {
          const cId = c._id || c.id;
          const isCurrent = currentCompanyId && String(cId) === String(currentCompanyId);
          return !isCurrent && c.order_count !== null && c.order_count !== undefined && Number(c.order_count) > 0;
        })
        .map((c) => Number(c.order_count))
    );

    const available = [];
    for (let i = 1; i <= 500; i++) {
      if (!takenOrders.has(i)) {
        available.push(String(i));
      }
    }
    return available;
  }, [existingCompanies, editData, isAdmin]);

  /**
   * Dynamically configure field permissions and order options based on operation mode.
   * When in edit mode, primary contact coordinates (Official Email and Phone Number)
   * are locked to read-only to prevent unauthorized identity alteration.
   */
  const formConfig = useMemo(() => {
    return companyFormConfig
      .filter((section) => section.title !== "Verification" || isStrictAdmin)
      .map((section) => {
        if (section.title === "Company Details") {
          return {
            ...section,
            fields: isAdmin
              ? [
                  ...section.fields,
                  {
                    name: "order_count",
                    label: "Display Order Priority",
                    type: "select",
                    options: orderCountOptions,
                    defaultValue: "",
                    placeholder: "Select display order (1 is top priority)",
                    searchable: true,
                    required: false,
                  },
                ]
              : section.fields,
          };
        }
        if (section.title === "Contact Information") {
          return {
            ...section,
            fields: section.fields.map((field) =>
              field.name === "phoneNumber" || field.name === "mailId"
                ? { ...field, readOnly: isEdit }
                : field
            ),
          };
        }
        return section;
      });
  }, [isEdit, orderCountOptions, isAdmin, isStrictAdmin]);

  // ✅ Remap email/phone aliases, domain tags, and custom "Other [industry/domain]" formats from editData
  const normalizedEditData = useMemo(() => {
    if (!editData) return undefined;

    const rawIndustry = editData.industry || "";
    // Detect "Other [Custom Industry]" pattern and extract custom industry text
    const isOtherCustomIndustry = typeof rawIndustry === "string" && rawIndustry.startsWith("Other [") && rawIndustry.endsWith("]");
    const customIndustry = isOtherCustomIndustry
      ? rawIndustry.slice(7, -1).trim()
      : (rawIndustry === "Other" ? "" : "");

    // Detect "Other [Custom Domain]" in domains multiselect array
    const rawDomains = Array.isArray(editData.domains)
      ? editData.domains
      : (Array.isArray(editData.domain) ? editData.domain : []);

    const otherDomainItem = rawDomains.find(
      (d) => typeof d === "string" && d.startsWith("Other [") && d.endsWith("]")
    );
    const customDomain = otherDomainItem ? otherDomainItem.slice(7, -1).trim() : "";
    const mappedDomains = rawDomains.map((d) => (d === otherDomainItem ? "Other" : d));

    return {
      ...editData,
      industry: isOtherCustomIndustry ? "Other" : rawIndustry,
      otherIndustry: customIndustry,
      domains: mappedDomains,
      otherDomain: customDomain,
      order_count: editData.order_count !== null && editData.order_count !== undefined && editData.order_count !== ""
        ? String(editData.order_count)
        : "",
      mailId: editData.mailId || editData.email || "",
      phoneNumber: editData.phoneNumber || editData.phone || "",
    };
  }, [editData]);

  const handleSubmit = async (formData, payload) => {
    try {
      // 1. When "Other" is chosen as industry, format it as "Other [<entered value>]"
      const rawIndustry = payload?.industry || formData.get("industry");
      const customIndustry = (payload?.otherIndustry || formData.get("otherIndustry") || "").trim();

      if (rawIndustry === "Other" && customIndustry) {
        formData.set("industry", `Other [${customIndustry}]`);
      }
      formData.delete("otherIndustry");

      // 2. When "Other" is selected in domains multiselect, format as "Other [<entered value>]"
      let selectedDomains = Array.isArray(payload?.domains) ? [...payload.domains] : [];
      if (!selectedDomains.length && typeof formData.get("domains") === "string") {
        try {
          selectedDomains = JSON.parse(formData.get("domains"));
        } catch (_e) {
          selectedDomains = [];
        }
      }
      const customDomain = (payload?.otherDomain || formData.get("otherDomain") || "").trim();

      if (selectedDomains.includes("Other") && customDomain) {
        const updatedDomains = selectedDomains.map((d) =>
          d === "Other" ? `Other [${customDomain}]` : d
        );
        formData.set("domains", JSON.stringify(updatedDomains));
      }
      formData.delete("otherDomain");

      const res = await createCompany(formData);

      // Check API success flag
      if (res?.success) {
        if (user?.role === "company") {
          await fetchCurrentUser({ silent: true });
        }
        toast.success(res.message || "Company updated successfully");
        window.dispatchEvent(new CustomEvent("companyProfileUpdated"));

        if (window.history.length > 2 && document.referrer.includes(window.location.host)) {
          navigate(-1);
        } else {
          navigate(module === "company" ? "/company/dashboard" : "/admin/company");
        }
      } else {
        // API responded but failed
        toast.error(res?.message || "Something went wrong");
      }
    } catch (error) {
      // Network / server error
      console.error("Error:", error);

      toast.error(
        error?.response?.data?.message || "Server error. Please try again"
      );
    }
  };

  return (
    <FormLayout
      config={formConfig}
      editData={normalizedEditData}
      onSubmit={handleSubmit}
    />
  );
};

export default CompanyForm;