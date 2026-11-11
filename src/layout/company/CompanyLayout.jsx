import React, { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "react-toastify";
import AppLayout from "../AppLayout";
import { assets } from "../../assets/assets";
import { useMain } from "../../context/MainContext";
import AddCompanyPostModal from "../../components/AddCompanyPostModal";

/**
 * CompanyLayout Component
 *
 * Primary layout wrapper for company portal routes (/company/*).
 * Features a dedicated "Add Post" action button directly in the navigation sidebar,
 * allowing companies to upload posters from anywhere across the portal.
 */
const CompanyLayout = () => {
  const { user, logout, changePassword } = useMain();
  const [isAddPostModalOpen, setIsAddPostModalOpen] = useState(false);

  const menuItems = [
    { name: "Dashboard", path: "/company/dashboard", icon: assets.dash_i },
    { name: 'Jobs / Hiring', path: '/company/jobs/job', icon: assets.jobs_i },
    { name: 'Internship', path: '/company/jobs/internship', icon: assets.internship },
    { name: 'Projects', path: '/company/jobs/freelance', icon: assets.project },
    { name: 'Events', path: '/company/events', icon: assets.event_i },
    { name: 'Competition / Hackathon', path: '/company/competition', icon: assets.competition_i },
    { name: 'Companies', path: '/company/companies', icon: assets.partners },
    { name: 'Profile', path: '/company/company', icon: assets.comp_i },
  ];

  const isProfileIncomplete = user?.role === "company" && user?.details_comp === false;

  const sidebarAction = (
    <button
      type="button"
      aria-disabled={isProfileIncomplete}
      onClick={() => {
        if (isProfileIncomplete) {
          toast.warning("Profile needs to be completed to post.", { toastId: "incomplete-profile-post" });
          return;
        }
        setIsAddPostModalOpen(true);
      }}
      title={isProfileIncomplete ? "Profile needs to be completed to post." : "Add Post"}
      className={`w-full flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl text-[15px] font-bold border border-dashed transition-all ${
        isProfileIncomplete
          ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed opacity-60"
          : "bg-white text-[#171717] border-gray-300 active:scale-95 cursor-pointer hover:bg-gray-50"
      }`}
    >
      <Plus size={18} />
      <span>Add Post</span>
    </button>
  );

  return (
    <>
      <AppLayout
        menuItems={menuItems}
        logo={assets.gradEnvyLogo}
        user={user}
        onLogout={logout}
        onChangePassword={changePassword}
        sidebarAction={sidebarAction}
      />
      <AddCompanyPostModal
        isOpen={isAddPostModalOpen}
        onClose={() => setIsAddPostModalOpen(false)}
      />
    </>
  );
};

export default CompanyLayout;
