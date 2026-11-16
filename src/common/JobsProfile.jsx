import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { assets } from '../assets/assets';
import setFileName from '../utils/setFileName';
import AppliedListSection from './AppliedListSection';
import AttendanceSection from './AttendanceSection';
import CandidateProfileSection from './CandidateProfileSection';
import PerformanceEvaluationSection from './PerformanceEvaluationSection';
import OrderCountDisplay from './OrderCountDisplay';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  getInternshipById,
  toggleInternshipStatus,
  updateJobStatus,
  getAppliedCandidateProfile,
  updateCandidateApplicationStatus,
  getSelectedCandidates,
  saveAttendance,
  getAttendanceHistory,
  getAttendanceDetails,
  getJobById,
  toggleJobStatus,
  getAppliedCandidateProfileJob,
  updateCandidateApplicationStatusJob,
} from '../services/admin/adminServices';
import ConfirmActionButton from './ConfirmActionButton';
import { useTitle } from '../context/AdminTitle';
import StatusActionButtons from './AcceptRejectButtons';
import { useMain } from '../context/MainContext';
import { Eye, AlertCircle } from 'lucide-react';
import { apiDispatchApplicationViewedNotification } from '../services/admin/adminNotificationServices';

const JobsProfile = ({ module = 'admin', jobType = 'Internship' }) => {
  const location = useLocation();
  const isJob = jobType === 'Job' || (location.pathname || window.location.pathname).includes('/job-profile');
  const [activeTab, setActiveTab] = useState('overview');
  const [attendanceSubView, setAttendanceSubView] = useState('list'); // 'list' | 'view' | 'mark'
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedCandidateProfile, setSelectedCandidateProfile] = useState(null);
  const [isEvaluatingPerformance, setIsEvaluatingPerformance] = useState(false);
  const [candidateStatuses, setCandidateStatuses] = useState({});
  const [attendanceHistory, setAttendanceHistory] = useState([
    { id: 'att-1', sNo: '01', date: '23/07/2026', presentCount: 20, absentCount: 3 },
    { id: 'att-2', sNo: '02', date: '22/07/2026', presentCount: 18, absentCount: 4 },
    { id: 'att-3', sNo: '03', date: '21/07/2026', presentCount: 23, absentCount: null },
    { id: 'att-4', sNo: '04', date: '20/07/2026', presentCount: 23, absentCount: null },
  ]);

  const [internship, setInternship] = useState(null);
  const [applications, setApplications] = useState({ count: 0, list: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [statusLoading, setStatusLoading] = useState(false);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isNotifyingViewed, setIsNotifyingViewed] = useState(false);
  const [showViewedConfirmModal, setShowViewedConfirmModal] = useState(false);
  const [viewedNotificationResult, setViewedNotificationResult] = useState(null);

  /**
   * Dispatches application viewed push and in-app alerts to all candidates
   * who applied to this specific opportunity.
   */
  const handleNotifyApplicationViewed = async () => {
    try {
      setIsNotifyingViewed(true);
      setShowViewedConfirmModal(false);
      const effectiveJobType = isJob ? 'Job' : (jobType === 'Freelance' ? 'Freelance' : 'Internship');
      const res = await apiDispatchApplicationViewedNotification(id, effectiveJobType);
      if (res.success) {
        const { sentCount } = res.data;
        setViewedNotificationResult({ sentCount });
        toast.success(
          `Application viewed alerts dispatched to ${sentCount} candidate${sentCount === 1 ? '' : 's'}!`
        );
      } else {
        toast.error(res.message || 'Failed to dispatch application viewed alerts');
      }
    } catch (err) {
      console.error('handleNotifyApplicationViewed error:', err);
      toast.error(err?.message || 'Failed to dispatch application viewed alerts');
    } finally {
      setIsNotifyingViewed(false);
    }
  };

  const { id } = useParams();
  const { user } = useMain();
  const navigate = useNavigate();
  const { setTitle } = useTitle();

  const isAttendanceView = activeTab === 'attendance' && attendanceSubView === 'view';
  const isAddAttendance = activeTab === 'attendance' && attendanceSubView === 'mark';
  const isAttendanceProfile = isAttendanceView || isAddAttendance;

  useEffect(() => {
    if (selectedCandidateProfile) {
      if (isEvaluatingPerformance) {
        setTitle('Performance Evaluation');
      } else if (activeTab === 'selected' || selectedCandidateProfile.status === 'selected') {
        setTitle('Selected Candidate Profile');
      } else {
        setTitle('Candidate Profile');
      }
    } else if (isAttendanceProfile) {
      if (attendanceSubView === 'mark') {
        setTitle('Add Attendance');
      } else {
        setTitle('Attendance Profile');
      }
    } else {
      setTitle(isJob ? 'Job Profile' : 'Internship Profile');
    }
  }, [selectedCandidateProfile, isEvaluatingPerformance, activeTab, isAttendanceProfile, attendanceSubView, setTitle, isJob]);

  // Reset scroll position to top when switching tabs or candidate subviews
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const mainElement = document.querySelector("main");
    if (mainElement) {
      mainElement.scrollTop = 0;
      if (typeof mainElement.scrollTo === "function") {
        mainElement.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    }
  }, [activeTab, selectedCandidateProfile, attendanceSubView, isEvaluatingPerformance]);

  const updateStatus = async (status, rejected_reason) => {
    try {
      setStatusLoading(true);
      const response = await updateJobStatus(id, isJob ? 'job' : 'internship', status, rejected_reason);
      if (response.success || response.status) {
        setInternship(prev => ({ ...prev, ...(response.data?.job || response.data?.internship || response.data) }));
        toast.success(response.message);
      } else {
        toast.error(response.message);
      }
    } catch (err) {
      toast.error(err.message);
      console.error(err);
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    const fetchInternship = async () => {
      if (!id) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        const fetchFn = isJob ? getJobById : getInternshipById;
        const response = await fetchFn(id);
        if (response.success || response.status) {
          const profileData = response.data?.job || response.data?.internship || response.data;
          const companyLogo = profileData?.companyLogo || profileData?.companyImage || response.data?.companyLogo || response.data?.companyImage || '';
          setInternship({ ...profileData, companyLogo });
          setApplications(response.data?.applications || { count: 0, list: [] });
        }
      } catch (error) {
        toast.error(error?.response?.data?.message || `Failed to load ${isJob ? 'job' : 'internship'} profile`);
        setInternship(null);
      } finally {
        setIsLoading(false);
      }
    };

    fetchInternship();
  }, [id, isJob]);

  // Fetch Selected Candidates API
  const [selectedCandidatesList, setSelectedCandidatesList] = useState([]);

  useEffect(() => {
    const fetchSelectedCandidates = async () => {
      if (!id) return;
      try {
        const response = await getSelectedCandidates(id);
        if (response.success && response.data) {
          setSelectedCandidatesList(response.data);
        }
      } catch (err) {
        console.warn("Could not fetch selected candidates from API:", err);
      }
    };

    if (id) {
      fetchSelectedCandidates();
    }
  }, [id, activeTab]);

  // Fetch Attendance History List
  const [attendanceHistoryList, setAttendanceHistoryList] = useState([]);

  useEffect(() => {
    const fetchHistory = async () => {
      if (!id || activeTab !== 'attendance') return;
      try {
        const res = await getAttendanceHistory(id);
        if (res.success && res.data) {
          setAttendanceHistoryList(res.data);
        }
      } catch (err) {
        console.warn("Could not fetch attendance history:", err);
      }
    };

    fetchHistory();
  }, [id, activeTab, attendanceSubView]);

  const formatDate = (value) => {
    if (!value) return '-';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleDateString('en-GB');
  };

  const displaySelectedDate = useMemo(() => {
    if (!selectedDate) return '23/07/2026';
    if (selectedDate.includes('/')) return selectedDate;
    const dateObj = new Date(selectedDate);
    if (isNaN(dateObj.getTime())) return selectedDate;
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const year = dateObj.getFullYear();
    return `${day}/${month}/${year}`;
  }, [selectedDate]);

  const statusLabel = internship?.isActive ? 'Active' : 'Inactive';
  const statusIsActive = internship?.isActive;
  const cleanList = (val) => {
    if (!Array.isArray(val)) return [];
    return val
      .map((item) => (typeof item === 'string' ? item.trim() : item))
      .filter((item) => Boolean(item) && item !== '-');
  };

  const responsibilities = cleanList(internship?.responsibilities);
  const eligibility = cleanList(internship?.eligibility);
  const skillSet = cleanList(internship?.skill_set);
  const benefits = cleanList(internship?.benefits);
  const learningOutcomes = cleanList(internship?.learning_outcomes);
  const developmentBenefits = cleanList(internship?.development_benefits);
  const developmentResources = cleanList(internship?.development_resources);
  const description = String(internship?.description || '').trim();
  const certificateAvailability = String(internship?.certificateAvailability || '').trim();
  const jobCategory = String(internship?.jobCategory || '').trim();
  const domain = String(internship?.domain || (Array.isArray(internship?.domains) ? internship.domains.join(', ') : '') || '').trim();

  const formatSalary = (data) => {
    if (!data) return '-';
    if (data.internshipType === 'Unpaid') return 'Unpaid';
    if (data.internshipType === 'Paid') {
      return data.paymentAmount ? `Fee: ₹${data.paymentAmount}` : (data.salary ? `Fee: ₹${data.salary}` : 'Paid');
    }
    if (data.internshipType === 'Stipend') {
      return data.salary ? `Stipend: ₹${data.salary}/month` : 'Stipend';
    }
    if (data.salaryType === 'Negotiable') return 'Negotiable';
    if (data.salaryType === 'Not disclosed') return 'Not disclosed';
    if (data.salaryType === 'Range') {
      if (data.salaryMin && data.salaryMax) return `₹${data.salaryMin} - ₹${data.salaryMax}`;
      if (data.salaryMin) return `From ₹${data.salaryMin}`;
      if (data.salaryMax) return `Up to ₹${data.salaryMax}`;
    }
    return data.salary ? `₹${data.salary}` : 'Not disclosed';
  };

  const appliedListHeading = [
    { title: '#', dataIndex: 'sNo', key: 'sNo' },
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'Degree', dataIndex: 'department', key: 'department' },
    { title: 'Year', dataIndex: 'year', key: 'year' },
    { title: 'Contact Number', dataIndex: 'contact', key: 'contact' },
    { title: 'Mail id', dataIndex: 'mail', key: 'mail' },
  ];

  const selectedListHeading = [
    { title: '#', dataIndex: 'sNo', key: 'sNo' },
    { title: 'Name', dataIndex: 'name', key: 'name' },
    { title: 'College', dataIndex: 'college', key: 'college' },
    { title: 'Year', dataIndex: 'year', key: 'year' },
    { title: 'Contact Number', dataIndex: 'contact', key: 'contact' },
    { title: 'Mail id', dataIndex: 'mail', key: 'mail' },
    { title: 'Location', dataIndex: 'location', key: 'location' },
  ];

  // Calculate Live Attendance Counts
  const presentCount = useMemo(() => {
    return Object.values(candidateStatuses).filter((s) => s === 'Present').length;
  }, [candidateStatuses]);

  const absentCount = useMemo(() => {
    return Object.values(candidateStatuses).filter((s) => s === 'Absent').length;
  }, [candidateStatuses]);

  const ListCard = ({ title, items }) => (
    <div className="bg-white rounded-[22px] border border-gray-200 shadow-sm p-5 md:p-6">
      <h3 className="text-[16px] md:text-[18px] font-bold text-primary mb-3">{title}</h3>
      <ul className="space-y-2 list-disc list-inside text-[14px] md:text-[15px] leading-[28px] font-semibold text-secondary">
        {items.map((item, index) => (
          <li key={`${title}-${index}`}>{item}</li>
        ))}
      </ul>
    </div>
  );

  const TextCard = ({ title, text }) => (
    <div className="bg-white rounded-[22px] border border-gray-200 shadow-sm p-5 md:p-6">
      <h3 className="text-[16px] md:text-[18px] font-bold text-primary mb-3">{title}</h3>
      <p className="text-[14px] md:text-[15px] leading-[30px] font-medium text-secondary">{text}</p>
    </div>
  );

  const handleToggleStatus = async () => {
    if (!internship?._id || isTogglingStatus) return;

    try {
      setIsTogglingStatus(true);
      const toggleFn = isJob ? toggleJobStatus : toggleInternshipStatus;
      const response = await toggleFn(internship._id);
      setInternship(prev => (response?.data ? { ...prev, ...response.data } : prev));
      toast.success(response?.message || `${isJob ? 'Job' : 'Internship'} status updated`);
    } catch (error) {
      toast.error(error?.response?.data?.message || `Failed to update ${isJob ? 'job' : 'internship'} status`);
    } finally {
      setIsTogglingStatus(false);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-[#f8f9fa] min-h-screen">
        <section className="bg-white rounded-[16px] md:rounded-[24px] border border-gray-200 p-6 shadow-sm">
          <p className="text-secondary">Loading...</p>
        </section>
      </div>
    );
  }

  if (!internship) {
    return (
      <div className="bg-[#f8f9fa] min-h-screen">
        <section className="bg-white rounded-[16px] md:rounded-[24px] border border-gray-200 p-6 shadow-sm space-y-4">
          <p className="text-secondary">{isJob ? 'Job' : 'Internship'} details not found.</p>
          <button
            type="button"
            onClick={() => navigate(`/${module}/jobs/${isJob ? 'job' : 'internship'}`)}
            className="bg-[#171717] text-white px-6 py-2 rounded font-bold"
          >
            Back to {isJob ? 'Job' : 'Internship'} List
          </button>
        </section>
      </div>
    );
  }

  const handleCandidateSelect = async (candidateRecord) => {
    const appId = candidateRecord?.applicationId || candidateRecord?._id;
    if (appId) {
      try {
        const getCandidateFn = isJob ? getAppliedCandidateProfileJob : getAppliedCandidateProfile;
        const response = await getCandidateFn(appId);
        if ((response?.success || response?.status) && response?.data) {
          const profileData = response.data?.candidateProfile || response.data;
          if (response.data.application && response.data.userDetails) {
            const app = response.data.application;
            const ud = response.data.userDetails;
            setSelectedCandidateProfile({
              ...candidateRecord,
              userId: app.userId?._id || app.userId,
              applicationId: app._id,
              status: app.status || "applied",
              portfolios: app.portfolios || candidateRecord?.portfolios || (app.portfolio ? (Array.isArray(app.portfolio) ? app.portfolio : [{ field_name: "Portfolio", portfolio: app.portfolio }]) : []),
              portfolio: app.portfolios || app.portfolio || candidateRecord?.portfolios || candidateRecord?.portfolio || null,
              name: ud?.name || app.userId?.name || candidateRecord?.name || "",
              email: app.userId?.email || candidateRecord?.mail || "",
              mail: app.userId?.email || candidateRecord?.mail || "",
              contact: app.userId?.phone || candidateRecord?.contact || "",
              profilePic: ud?.profile_pic || null,
              college: ud?.ugCollegeName || ud?.pgCollegeName || candidateRecord?.college || "",
              department: ud?.ugFieldOfStudy || ud?.pgFieldOfStudy || candidateRecord?.department || "",
              degree: ud?.ugDegree || ud?.pgDegree || "",
              resumeUrl: app.resumeId?.fileUrl || app.resumeId?.pdfUrl || candidateRecord?.resumeUrl || "",
              resumeName: app.resumeId?.fileName || "Resume.pdf",
              primarySkills: ud?.skills?.primary_skills || [],
              toolsAndTechnologies: ud?.skills?.tools || [],
              languagesKnown: ud?.skills?.languages || [],
            });
            return;
          }
          setSelectedCandidateProfile({
            ...candidateRecord,
            ...profileData,
            portfolios: profileData?.portfolios || candidateRecord?.portfolios || (profileData?.portfolio ? (Array.isArray(profileData.portfolio) ? profileData.portfolio : [{ field_name: "Portfolio", portfolio: profileData.portfolio }]) : []),
            portfolio: profileData?.portfolios || profileData?.portfolio || candidateRecord?.portfolios || candidateRecord?.portfolio || null,
            resumeUrl: profileData?.resumeUrl || candidateRecord?.resumeUrl || "",
            resumeName: profileData?.resumeName || candidateRecord?.resumeName || "Resume.pdf",
          });
          return;
        }
      } catch (err) {
        console.warn("Could not fetch profile from API, fallback to record:", err);
      }
    }
    setSelectedCandidateProfile(candidateRecord);
  };

  // --- Render Candidate Profile View if a candidate is clicked ---
  if (selectedCandidateProfile && attendanceSubView === 'candidate') {
    return (
      <div className="bg-[#f8f9fa] min-h-screen">
        <CandidateProfileSection
          candidate={selectedCandidateProfile ? {
            ...selectedCandidateProfile,
            internshipName: selectedCandidateProfile.internshipName || internship?.internshipName || internship?.title || internship?.jobTitle || internship?.internship_title || internship?.profileRole || ''
          } : {}}
          isSelected={false}
          onBack={() => {
            setSelectedCandidateProfile(null);
          }}
        />
      </div>
    );
  }

  if (selectedCandidateProfile) {
    const isSelectedCandidate = activeTab === 'selected' || selectedCandidateProfile.status === 'selected';

    if (isEvaluatingPerformance) {
      return (
        <div className="bg-[#f8f9fa] min-h-screen">
          <PerformanceEvaluationSection
            candidate={selectedCandidateProfile}
            onBack={() => setIsEvaluatingPerformance(false)}
            onSave={() => {
              setIsEvaluatingPerformance(false);
            }}
          />
        </div>
      );
    }

    return (
      <div className="bg-[#f8f9fa] min-h-screen">
        <CandidateProfileSection
          candidate={selectedCandidateProfile ? {
            ...selectedCandidateProfile,
            internshipName: selectedCandidateProfile.internshipName || internship?.internshipName || internship?.title || internship?.jobTitle || internship?.internship_title || internship?.profileRole || ''
          } : {}}
          isSelected={isSelectedCandidate}
          onBack={() => {
            setSelectedCandidateProfile(null);
            setIsEvaluatingPerformance(false);
          }}
          onAddPerformance={() => setIsEvaluatingPerformance(true)}
          onStatusChange={async (newStatus) => {
            const appId = selectedCandidateProfile?.applicationId;
            if (appId) {
              try {
                const updateCandidateFn = isJob ? updateCandidateApplicationStatusJob : updateCandidateApplicationStatus;
                await updateCandidateFn(appId, newStatus);
              } catch (err) {
                toast.error(err?.message || "Failed to update candidate status");
              }
            }
            setSelectedCandidateProfile((prev) => ({ ...prev, status: newStatus }));
            toast.success(`Candidate marked as ${newStatus === 'selected' ? 'Selected' : 'Not Selected'}`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="bg-[#f8f9fa] min-h-screen">
      <section className="bg-white rounded-[16px] md:rounded-[24px] border border-gray-200 p-4 md:p-6 shadow-sm">

        {/* Dynamic Top Header Section (Displayed in Internship & Attendance View, Hidden ONLY in Add Attendance) */}
        {!isAddAttendance && (
          <div className="flex flex-col xl:flex-row justify-between xl:items-start gap-6 border-b border-gray-200 pb-6">
            <div className="flex gap-4 md:gap-6">
              <div className="w-[86px] h-[86px] md:w-[118px] md:h-[118px] rounded-[12px] border border-gray-300 flex items-center justify-center bg-white p-2 overflow-hidden">
                {internship?.companyLogo ? (
                  <img
                    src={setFileName(internship.companyLogo)}
                    alt={internship.companyName || "Company logo"}
                    className="w-full h-full object-contain"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = assets.logo;
                    }}
                  />
                ) : (
                  <img
                    src={assets.logo}
                    alt="Company logo"
                    className="w-[54px] md:w-[84px] h-auto object-contain"
                  />
                )}
              </div>

              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-semibold text-[18px] leading-none tracking-normal text-primary">
                    {internship.jobTitle || '-'}
                  </h1>
                  {!isAttendanceView && (
                    <>
                      <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[12px] font-semibold ${statusIsActive ? 'bg-[#E6F8EE] text-[#23A55A]' : 'bg-[#F1F5F9] text-[#64748B]'}`}>
                        <span className={`w-2 h-2 rounded-full ${statusIsActive ? 'bg-[#23A55A]' : 'bg-[#64748B]'}`} />
                        {statusLabel}
                      </span>
                      <OrderCountDisplay orderCount={internship.order_count} variant="badge" />
                    </>
                  )}
                </div>
                <p className="font-jakarta font-semibold text-[16px] text-secondary">{internship.companyName || '-'}</p>
                <p className="font-jakarta font-medium text-[14px] text-[#344054]">{internship.mode || '-'}</p>

                {!isAttendanceView && (
                  <>
                    <p className="font-jakarta font-medium text-[14px] text-[#344054]">
                      {internship.totalOpenings ?? 0} Openings
                    </p>
                    {isJob && (
                      <p className="font-jakarta font-medium text-[14px] text-[#344054]">
                        Experience: {internship.experienceFrom === 0 && internship.experienceTo === 0
                          ? "Fresher"
                          : `${internship.experienceFrom ?? 0} - ${internship.experienceTo ?? 0} Years`}
                      </p>
                    )}
                    <p className="font-jakarta font-medium text-[14px] text-[#344054]">
                      {formatSalary(internship)} LPA
                    </p>
                  </>
                )}
              </div>
            </div>

            {/* Top Right Summary Cards */}
            {isAttendanceView ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 w-full xl:w-auto">
                {/* Card 1: DATE */}
                <div className="rounded-[18px] bg-[linear-gradient(119.97deg,_#171717_0%,_#171717_100%)] text-white p-4 md:p-5 flex flex-col justify-center sm:min-w-[160px] shadow-sm">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-2 opacity-90">DATE</p>
                  <p className="text-[20px] md:text-[26px] leading-none font-bold text-white">{displaySelectedDate}</p>
                </div>

                {/* Card 2: PRESENT */}
                <div className="rounded-[18px] bg-white border border-gray-200 p-4 md:p-5 flex flex-col justify-center sm:min-w-[150px] shadow-xs">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-2 text-[#7D89A0]">PRESENT</p>
                  <p className="text-[26px] md:text-[36px] leading-none font-bold text-[#171717]">{presentCount}</p>
                </div>

                {/* Card 3: ABSENT */}
                <div className="rounded-[18px] bg-white border border-gray-200 p-4 md:p-5 flex flex-col justify-center sm:min-w-[150px] shadow-xs">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-2 text-[#7D89A0]">ABSENT</p>
                  <p className="text-[26px] md:text-[36px] leading-none font-bold text-[#171717]">{absentCount}</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr gap-4 w-full xl:w-auto">
                <div className="rounded-[18px] bg-[linear-gradient(119.97deg,_#171717_0%,_#171717_100%)] text-white p-4 md:p-5 min-h-[100px] md:min-h-[130px] flex flex-col justify-center sm:min-w-[140px]">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-3">Total Openings</p>
                  <p className="text-[28px] md:text-[40px] leading-none font-bold">{internship.totalOpenings ?? 0}</p>
                </div>

                <div className="rounded-[18px] bg-white border border-gray-200 text-[#0C5F94] p-4 md:p-5 min-h-[100px] md:min-h-[130px] flex flex-col justify-center sm:min-w-[150px]">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-3 text-[#7D89A0]">
                    {(location.pathname.includes('/admin/jobs') && location.pathname.includes('/job-profile')) || isJob
                      ? 'Job start date'
                      : 'intern start date'}
                  </p>
                  <p className="text-[18px] md:text-[26px] leading-none font-bold">
                    {(location.pathname.includes('/admin/jobs') && location.pathname.includes('/job-profile')) || isJob
                      ? formatDate(internship.jobStartDate) : formatDate(internship.internStartDate)}
                  </p>
                </div>

                <div className="rounded-[18px] bg-white border border-gray-200 text-[#0C5F94] p-4 md:p-5 min-h-[100px] md:min-h-[130px] flex flex-col justify-center sm:min-w-[150px]">
                  <p className="uppercase tracking-[1px] text-[10px] md:text-[11px] font-bold mb-3 text-[#7D89A0]">Application Deadline</p>
                  <p className="text-[18px] md:text-[26px] leading-none font-bold">{formatDate(internship.applicationDeadline)}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tabs Row (Only visible when NOT in Attendance Profile mode) */}
        {!isAttendanceProfile && (
          <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4 pt-6 pb-4">
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => {
                  setSelectedCandidateProfile(null);
                  setActiveTab('overview');
                  setAttendanceSubView('list');
                }}
                className={`px-5 py-2.5 rounded-full text-[15px] font-medium transition-colors ${activeTab === 'overview' && !selectedCandidateProfile ? 'bg-[#171717] text-white' : 'bg-white text-[#344054] border border-gray-300'
                  }`}
              >
                Overview
              </button>
              {internship?.status === 'approved' && (
                <button
                  onClick={() => {
                    setSelectedCandidateProfile(null);
                    setActiveTab('applied');
                    setAttendanceSubView('list');
                  }}
                  className={`px-5 py-2.5 rounded-full text-[15px] font-medium transition-colors ${activeTab === 'applied' || (selectedCandidateProfile && activeTab === 'applied') ? 'bg-[#171717] text-white' : 'bg-white text-[#344054] border border-gray-300'
                    }`}
                >
                  Applied List
                </button>
              )}
              {internship?.status === 'approved' && (
                <button
                  onClick={() => {
                    setSelectedCandidateProfile(null);
                    setActiveTab('selected');
                    setAttendanceSubView('list');
                  }}
                  className={`px-5 py-2.5 rounded-full text-[15px] font-medium transition-colors ${activeTab === 'selected' || (selectedCandidateProfile && activeTab === 'selected') ? 'bg-[#171717] text-white' : 'bg-white text-[#344054] border border-gray-300'
                    }`}
                >
                  Selected Candidate
                </button>
              )}
              {internship?.status === 'approved' && (
                <button
                  onClick={() => {
                    setSelectedCandidateProfile(null);
                    setActiveTab('attendance');
                    setAttendanceSubView('list');
                  }}
                  className={`px-5 py-2.5 rounded-full text-[15px] font-medium transition-colors ${activeTab === 'attendance' ? 'bg-[#171717] text-white' : 'bg-white text-[#344054] border border-gray-300'
                    }`}
                >
                  Attendance
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {internship.status === 'approved' && (
                <>
                  <ConfirmActionButton
                    isActive={statusIsActive}
                    isSubmitting={isTogglingStatus}
                    onConfirm={handleToggleStatus}
                    activateText="Activate"
                    deactivateText="Deactivate"
                    type={isJob ? "Job" : "Internship"}
                    apply="apply"
                  />
                  <button
                    type="button"
                    onClick={() => navigate(`/${module}/jobs/${isJob ? 'job-form' : 'internship-form'}`, { state: { editData: internship } })}
                    className="inline-flex items-center gap-2 bg-white border border-[#D0D5DD] text-[#344054] px-6 py-2.5 rounded-full text-[15px] font-medium hover:bg-gray-50 transition-colors"
                  >
                    <img src={assets.edit} alt="Edit" className="w-5 h-5 object-contain" />
                    Edit Details
                  </button>
                </>
              )}

              {user.role === 'admin' && internship.status === 'pending' && (
                <StatusActionButtons type={isJob ? "Job" : "Internship"} isSubmitting={statusLoading} onConfirm={updateStatus} />
              )}
            </div>
          </div>
        )}

        {internship.status === 'rejected' && (
          <div className="space-y-6 pt-4">
            <p className="text-red-600 font-semibold">{internship?.rejected_reason}</p>
          </div>
        )}

        {/* Tab Body View */}
        {activeTab === 'overview' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 pt-2">
            {responsibilities.length > 0 && (
              <ListCard title="Responsibilities" items={responsibilities} />
            )}
            {eligibility.length > 0 && (
              <ListCard title="Eligibility Criteria" items={eligibility} />
            )}
            {skillSet.length > 0 && (
              <ListCard title="Required Skill Set" items={skillSet} />
            )}
            {benefits.length > 0 && (
              <ListCard title="Learning Benefits" items={benefits} />
            )}
            {developmentBenefits.length > 0 && (
              <ListCard title="Skill Development Benefits" items={developmentBenefits} />
            )}
            {developmentResources.length > 0 && (
              <ListCard title="Supported Development Resources" items={developmentResources} />
            )}
            {description.length > 0 && (
              <TextCard title="Description" text={description} />
            )}
            {learningOutcomes.length > 0 && (
              <TextCard title="Learning Outcomes" text={learningOutcomes.join(', ')} />
            )}
            {certificateAvailability.length > 0 && (
              <TextCard title="Certificate Provided" text={certificateAvailability} />
            )}
            {jobCategory.length > 0 && (
              <TextCard title="Job Category / Department" text={jobCategory} />
            )}
            {internship?.externalRegistrationLink && (
              <div className="bg-white rounded-[22px] border border-blue-200 bg-blue-50/20 shadow-sm p-5 md:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-[16px] md:text-[18px] font-bold text-primary mb-2">
                    External Application Link
                  </h3>
                  <p className="text-[14px] font-semibold font-mono bg-white px-3 py-2 rounded-lg text-secondary break-all select-all">
                    {internship.externalRegistrationLink}
                  </p>
                </div>
                {/* <div className="mt-4">
                  <a
                    href={internship.externalRegistrationLink.startsWith('http') ? internship.externalRegistrationLink : `https://${internship.externalRegistrationLink}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#171717] hover:bg-black text-white text-xs font-semibold rounded-xl transition-all shadow-xs"
                  >
                    Open Link ↗
                  </a>
                </div> */}
              </div>
            )}
            {domain.length > 0 && (
              <TextCard title="Domain" text={domain} />
            )}
          </div>
        ) : activeTab === 'applied' ? (
          <div className="pt-2 space-y-4">
            {/* Action Bar for Notifying Candidates */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white rounded-2xl border border-[#EAECF0]">
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Candidate Applications ({applications.list.length})
                </h3>
                <p className="text-xs text-gray-500">
                  Notify all applied candidates that their application has been viewed by the recruitment team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowViewedConfirmModal(true)}
                disabled={isNotifyingViewed || applications.list.length === 0}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-primary hover:bg-black text-white text-xs font-semibold rounded-full shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isNotifyingViewed ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Eye size={15} />
                    <span>Notify Application Viewed</span>
                  </>
                )}
              </button>
            </div>

            {/* Execution status feedback banner */}
            {viewedNotificationResult && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between">
                <div>
                  <span className="font-semibold">Notification Status:</span> Successfully notified {viewedNotificationResult.sentCount} candidates.
                </div>
                <button
                  type="button"
                  onClick={() => setViewedNotificationResult(null)}
                  className="text-emerald-700 hover:text-emerald-900 font-semibold ml-2"
                >
                  ✕
                </button>
              </div>
            )}

            <AppliedListSection
              data={applications.list.map((app, idx) => ({
                ...app,
                sNo: app.sNo || String(idx + 1).padStart(2, '0'),
                appliedAt: app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('en-GB') : '-',
              }))}
              heading={appliedListHeading}
              onRowClick={handleCandidateSelect}
            />

            {/* Confirmation Modal */}
            {showViewedConfirmModal &&
              createPortal(
                <div
                  className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
                  onClick={() => setShowViewedConfirmModal(false)}
                >
                  <div
                    className="w-full max-w-md p-6 bg-white rounded-2xl shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-150"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <span className="w-10 h-10 rounded-[12px] bg-[#FEE4E2] inline-flex items-center justify-center text-[#D92D20] shrink-0">
                        <AlertCircle size={20} />
                      </span>
                      <h4 className="text-base font-bold text-gray-900">
                        Notify Application Viewed
                      </h4>
                    </div>
                    <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                      This will send push and in-app notifications to all{" "}
                      <span className="font-semibold text-gray-900">
                        {applications.list.length} applied candidates
                      </span>{" "}
                      letting them know their application for this {isJob ? "job" : "internship"} has been viewed.
                    </p>
                    <div className="flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => setShowViewedConfirmModal(false)}
                        className="px-5 py-3 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-[10px] transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleNotifyApplicationViewed}
                        className="px-5 py-3 text-xs font-semibold text-white bg-primary hover:bg-black rounded-[10px] transition-colors shadow-sm cursor-pointer"
                      >
                        Yes, Notify Candidates
                      </button>
                    </div>
                  </div>
                </div>,
                document.body
              )}
          </div>
        ) : activeTab === 'selected' ? (
          <div className="pt-2">
            <AppliedListSection
              data={
                selectedCandidatesList.length > 0
                  ? selectedCandidatesList
                  : applications.list
                    .filter((app) => app.status === 'selected')
                    .map((app, idx) => ({
                      ...app,
                      sNo: String(idx + 1).padStart(2, '0'),
                      college: app.college || app.collegeName || '-',
                      location: app.location || '-',
                    }))
              }
              heading={selectedListHeading}
              onRowClick={handleCandidateSelect}
            />
          </div>
        ) : (
          <AttendanceSection
            mode={attendanceSubView}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            selectedCandidates={selectedCandidatesList}
            onReturn={() => {
              setAttendanceSubView('list');
              setActiveTab('overview');
            }}
            onModeChange={(newMode) => {
              if (newMode === 'mark') {
                setSelectedDate(new Date().toISOString().split('T')[0]);
                setCandidateStatuses({});
              }
              setAttendanceSubView(newMode);
            }}
            onRowClick={async (record) => {
              if (!record) return;
              const dateVal = record.date || record.rawDate;
              setSelectedDate(dateVal);

              try {
                const res = await getAttendanceDetails(id, record.rawDate || record.date);
                if (res.success && res.data) {
                  const initial = {};
                  res.data.forEach((item) => {
                    initial[item.id] = item.status === 'Absent' ? 'Absent' : 'Present';
                  });
                  setCandidateStatuses(initial);
                }
              } catch (err) {
                console.warn("Could not fetch date attendance details:", err);
              }
              setAttendanceSubView('view');
            }}
            attendanceData={attendanceHistoryList}
            candidateStatuses={candidateStatuses}
            onStatusChange={(candId, status) => {
              setCandidateStatuses((prev) => ({
                ...prev,
                [candId]: status,
              }));
            }}
            onSaveAttendance={async () => {
              if (!id) return;

              // Guard against empty candidate lists where marking attendance is not applicable
              if (!selectedCandidatesList || selectedCandidatesList.length === 0) {
                toast.error("No candidates available to mark attendance.");
                return;
              }

              // Require that every candidate has an explicit status (Present or Absent) marked
              const unmarkedCandidates = selectedCandidatesList.filter((cand) => {
                const candId = cand._id || cand.id || cand.userId;
                const status = candidateStatuses[candId] || candidateStatuses[cand.id] || candidateStatuses[cand.userId];
                return !status || (status !== 'Present' && status !== 'Absent');
              });

              if (unmarkedCandidates.length > 0) {
                const remaining = unmarkedCandidates.length;
                toast.error(
                  `Please mark attendance for all candidates before saving (${remaining} candidate${remaining > 1 ? 's' : ''} remaining)`
                );
                return;
              }

              const currentDateISO = new Date().toISOString().split('T')[0];
              const records = selectedCandidatesList.map((cand) => {
                const candId = cand._id || cand.id || cand.userId;
                const st = candidateStatuses[candId] || candidateStatuses[cand.id] || candidateStatuses[cand.userId];
                return {
                  userId: cand.userId || cand._id || cand.id,
                  status: st.toLowerCase(),
                };
              });

              try {
                const res = await saveAttendance(id, {
                  date: currentDateISO,
                  records,
                });
                if (res.success || res.status) {
                  toast.success(res.message || "Attendance saved successfully!");
                  setAttendanceSubView('list');
                } else {
                  toast.error(res.message || "Failed to save attendance");
                }
              } catch (err) {
                toast.error(err?.message || "Failed to save attendance");
              }
            }}
          />
        )}
      </section>
    </div>
  );
};

export default JobsProfile;
