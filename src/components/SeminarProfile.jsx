import React, { useRef, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    MapPin, Briefcase, CalendarDays, Clock, Plus, X, Upload, Loader2, SquarePen,
    IndianRupee, QrCode, Trash2, FileText, ExternalLink
} from 'lucide-react';
import { calculateEventDuration } from '../utils/dateTimeValidation';
import AppliedListSection from '../common/AppliedListSection';
import AttendanceTabSection from './AttendanceTabSection';
import EventQRCodeModal from './EventQRCodeModal';
import { downloadCSVFromAPI } from '../utils/exportUtils';
import { getSeminarById, toggleSeminarStatus, addSeminarPost, updateEventStatus } from '../services/admin/adminServices';
import { deleteModulePost } from '../services/commonServices';
import { toast } from 'react-toastify';
import { useMain } from '../context/MainContext';
import { formatAddress } from '../utils/formatAddress';
import getRemainingDays from '../utils/getRemainingDays';
import ConfirmActionButton from '../common/ConfirmActionButton';
import { useTitle } from '../context/AdminTitle';
import { EducationIcon } from './icons';
import StatusActionButtons from '../common/AcceptRejectButtons';
import PageLoader from '../common/PageLoader';
import OrderCountDisplay from '../common/OrderCountDisplay';

const SeminarProfile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('overview');
    const [isQRModalOpen, setIsQRModalOpen] = useState(false);
    const [isAddPostModalOpen, setIsAddPostModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [seminar, setSeminar] = useState(null);
    const [statusLoading, setStatusLoading] = useState(false)
    const [registrations, setRegistrations] = useState({ count: 0, list: [], revenue: null });
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [postToDelete, setPostToDelete] = useState(null);
    const [isDeletingPost, setIsDeletingPost] = useState(false);
    const fileInputRef = useRef(null);
    const { user, dynamicPath } = useMain()
    const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
    const { setTitle } = useTitle()
    useEffect(() => {
        setTitle("Seminar / Workshop Profile")
    }, [])
    useEffect(() => {
        fetchSeminarData();
    }, [id]);

    const updateStatus = async (status, rejected_reason) => {
        try {
            setStatusLoading(true);
            const response = await updateEventStatus(id, "seminar", status, rejected_reason);
            console.log(response)
            if (response.success) {
                setSeminar(response.data)
                toast.success(response.message);
            }
            else {
                toast.error(response.message);
            }

        } catch (err) {
            toast.error(err.message);
            console.error(err);
        } finally {
            setStatusLoading(false);
        }
    };

    const fetchSeminarData = async () => {
        try {
            setIsLoading(true);
            const response = await getSeminarById(id);
            if (response.success) {
                setSeminar(response.data.seminar);
                setRegistrations(response.data.registrations || { count: 0, list: [], revenue: null });
                console.log("first reg item:", registrations.list[0]);
                console.log("full response:", response.data);
            } else {
                setError("Seminar not found");
            }
        } catch (err) {
            setError("Failed to fetch seminar details");
        } finally {
            setIsLoading(false);
        }
    };

    const handleToggleStatus = async () => {
        try {
            setIsSubmitting(true);
            const response = await toggleSeminarStatus(seminar._id || seminar.id);
            if (response.success) {
                toast.success(response.message);
                setSeminar((prev) => ({ ...prev, isActive: response.data.isActive }));
            }
        } catch (err) {
            toast.error("Failed to update status");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return <PageLoader />;
    }

    if (error || !seminar) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[400px] text-center p-6 text-secondary">
                <p className="text-lg font-semibold">{error || "Seminar not found"}</p>
                <button onClick={() => navigate(-1)} className="mt-4 text-blue-600 font-bold hover:underline">Go Back</button>
            </div>
        );
    }

    // Fixed card height keeps grid rows uniform while pinning the heading and scrolling overflow content
    const InfoCard = ({ title, children, className = "" }) => (
        <div className={`bg-white p-5 sm:p-6 lg:p-7 rounded-[20px] md:rounded-[24px] shadow-sm border border-gray-100 flex flex-col h-[300px] sm:h-[340px] ${className}`}>
            <h3 className="shrink-0 text-[18px] sm:text-[20px] font-bold text-[#1a1a1a] mb-5 sm:mb-7">{title}</h3>
            <div className="flex-1 min-h-0 overflow-y-auto pr-2">
                {children}
            </div>
        </div>
    );

    const DataItem = ({ label, value }) => (
        <div className="flex flex-col gap-2 min-w-0">
            <p className="font-source text-[15px] sm:text-[16px] font-semibold leading-snug tracking-normal text-primary break-words">
                {label}
            </p>
            <p className="text-[13px] sm:text-[14px] font-medium leading-snug tracking-normal text-secondary mt-1 sm:mt-2 break-words">
                {value || "—"}
            </p>
        </div>
    );

    const onUploadInputChange = (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        setSelectedFiles(prev => [...prev, ...files]);
        e.target.value = '';
    };

    const onUploadDrop = (e) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files);
        if (!files.length) return;
        setSelectedFiles(prev => [...prev, ...files]);
    };

    const removeSelectedFile = (indexToRemove) => {
        setSelectedFiles(prev => prev.filter((_, index) => index !== indexToRemove));
    };

    const closeAddPostModal = () => {
        setIsAddPostModalOpen(false);
        setSelectedFiles([]);
    };

    const handleConfirmAddPosts = async () => {
        if (!selectedFiles.length) {
            closeAddPostModal();
            return;
        }
        await handleAddPosts(selectedFiles);
    };

    const handleAddPosts = async (files) => {
        try {
            setIsSubmitting(true);
            const formData = new FormData();
            Array.from(files).forEach(file => {
                formData.append('posts', file);
            });

            const response = await addSeminarPost(seminar._id, formData);
            if (response.success) {
                toast.success("Posts added successfully");
                setSeminar(response.data);
                closeAddPostModal();
            }
        } catch (err) {
            toast.error("Failed to add posts");
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    /**
     * Dispatches unified post image deletion to common services.
     * Updates state optimistically upon success and cleans up modal state.
     */
    const handleConfirmDeletePost = async () => {
        if (!postToDelete) return;
        const targetSeminarId = id || seminar?._id || seminar?.id;
        if (!targetSeminarId) {
            toast.error("Seminar ID not found");
            return;
        }

        try {
            setIsDeletingPost(true);
            const res = await deleteModulePost('seminar', targetSeminarId, postToDelete);
            if (res?.success) {
                toast.success(res.message || "Post deleted successfully");
                setSeminar(prev => ({
                    ...prev,
                    posts: Array.isArray(res.data) ? res.data : prev.posts.filter(p => p !== postToDelete),
                }));
                setPostToDelete(null);
            } else {
                toast.error(res?.message || "Failed to delete post");
            }
        } catch (err) {
            toast.error(err?.response?.data?.message || err?.message || "Failed to delete post");
            console.error(err);
        } finally {
            setIsDeletingPost(false);
        }
    };

    const appliedListColumns = [
        { title: '#', dataIndex: 'sNo', key: 'sNo' },
        { title: 'Name', dataIndex: 'fullName', key: 'fullName' },
        { title: 'College', dataIndex: 'college', key: 'college' },
        { title: 'Department', dataIndex: 'department', key: 'department' },
        { title: 'Email', dataIndex: 'mailId', key: 'mailId' },
        { title: 'Phone Number', dataIndex: 'phoneNumber', key: 'phoneNumber' },
        { title: 'Year', dataIndex: 'year', key: 'year' },
    ];

    return (
        <div className="bg-[#f8f9fa] min-h-screen font-sans">
            <section className="bg-white rounded-[16px] md:rounded-[24px] border border-gray-200 p-4 md:p-6 shadow-sm">

                {/* Hero Banner */}
                <div
                    className="relative overflow-hidden rounded-[20px] md:rounded-[22px] xl:rounded-[24px] text-white p-5 pt-8 pb-6 sm:p-6 md:p-7 lg:p-8 xl:p-10 xl:pt-16 xl:pb-10 min-h-[320px] md:min-h-[360px] lg:min-h-[380px] xl:min-h-[400px] flex flex-col justify-between gap-4 md:gap-6 xl:gap-8 mb-6 md:mb-7 xl:mb-8"
                    style={{
                        backgroundColor: '#0a0f26',
                        backgroundImage: `linear-gradient(to right, rgba(10, 15, 38, 0.95), rgba(10, 15, 38, 0.4)), url('${seminar.coverImage ? `${BASE_URL}/${seminar.coverImage}` : 'https://images.unsplash.com/photo-1540575861501-7cf05a4b125a?auto=format&fit=crop&q=80&w=2000'}')`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                    }}
                >
                    {/* Full-width title row prevents narrow-column wrapping from inflating the cover image height */}
                    <h1 className="z-10 w-full break-words text-[24px] sm:text-[30px] md:text-[34px] lg:text-[38px] xl:text-[48px] font-extrabold leading-tight">
                        {seminar.eventName}
                    </h1>

                    {/* Bottom Row: Event Metadata & Stats Widgets */}
                    <div className="z-10 w-full flex flex-col xl:flex-row justify-between xl:items-end gap-6 md:gap-7 xl:gap-8">
                        <div className="min-w-0 flex-1 grid grid-cols-1 gap-y-2 font-source text-[13px] sm:text-[14px] md:text-[15px] xl:text-[16px] font-normal text-[#FFFFFF]">
                            <span className="flex items-center gap-2"><EducationIcon /> {seminar.organizer}</span>
                            {String(seminar?.mode || '').trim().toLowerCase() !== 'online' && (
                                <span className="flex items-center gap-2"><MapPin size={16} /> {formatAddress(seminar)}</span>
                            )}
                            <span className="flex items-center gap-2"><Briefcase size={16} /> {seminar.mode}</span>
                            <span className="flex items-center gap-2"><CalendarDays size={16} /> {seminar.eventDate ? (seminar.eventEndDate ? `${new Date(seminar.eventDate).toLocaleDateString()} - ${new Date(seminar.eventEndDate).toLocaleDateString()}` : new Date(seminar.eventDate).toLocaleDateString()) : 'N/A'}</span>
                            <span className="flex items-center gap-2"><Clock size={16} /> {calculateEventDuration(seminar.eventDate, seminar.eventEndDate, seminar.eventStartTime, seminar.eventEndTime)}</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:flex gap-3 md:gap-4 xl:gap-4 items-stretch xl:items-end w-full xl:w-auto">
                            <div className="bg-[linear-gradient(119.97deg,_#171717_0%,_#171717_100%)] p-3 sm:p-3.5 md:p-4 xl:p-6 rounded-[14px] sm:rounded-[16px] xl:rounded-[24px] min-w-0 xl:min-w-[180px] flex flex-col justify-center shadow-lg w-full xl:w-auto">
                                <p className="font-source text-[8px] sm:text-[9px] md:text-[10px] xl:text-[10px] font-semibold leading-[13px] sm:leading-[14px] tracking-[0.5px] align-middle uppercase text-[#FFFFFF] mb-1">Total Registration</p>
                                <p className="text-[18px] sm:text-[20px] md:text-[22px] lg:text-[24px] xl:text-[30px] font-bold leading-[24px] sm:leading-[26px] md:leading-[28px] lg:leading-[30px] xl:leading-[36px] tracking-[0px] align-middle text-[#ffffff] text-source">{registrations.count} <span className='text-[20px] text-gray-300 ' >/{seminar?.totalSeats}</span></p>
                            </div>
                            <div className="bg-white p-3 sm:p-3.5 md:p-4 xl:p-6 rounded-[14px] sm:rounded-[16px] xl:rounded-[24px] min-w-0 xl:min-w-[180px] flex flex-col justify-center text-gray-900 shadow-xl w-full xl:w-auto">
                                <p className="font-source text-[8px] sm:text-[9px] md:text-[10px] xl:text-[10px] font-semibold leading-[13px] sm:leading-[14px] tracking-[0.5px] align-middle uppercase text-[#64748B] mb-1">Revenue Generated</p>
                                <div className="flex items-center gap-1">
                                    <IndianRupee size={24} className="text-[#171717] font-bold" />

                                    <p className="text-[18px] sm:text-[20px] md:text-[22px] lg:text-[24px] xl:text-[30px] font-bold leading-[24px] sm:leading-[26px] md:leading-[28px] lg:leading-[30px] xl:leading-[36px] tracking-[0px] align-middle text-[#171717] text-source">
                                        {registrations?.revenue?.totalAmount || 0}
                                    </p>
                                </div>
                            </div>
                            <div className="bg-white p-3 sm:p-3.5 md:p-4 xl:p-6 rounded-[14px] sm:rounded-[16px] xl:rounded-[24px] min-w-0 xl:min-w-[180px] flex flex-col justify-center text-gray-900 shadow-xl w-full xl:w-auto col-span-2 sm:col-span-1">
                                <p className="font-source text-[8px] sm:text-[9px] md:text-[10px] xl:text-[10px] font-semibold leading-[13px] sm:leading-[14px] tracking-[0.5px] align-middle uppercase text-[#64748B] mb-1">Days Remaining</p>
                                <div className="flex items-center gap-1">
                                    <p className="text-[18px] sm:text-[20px] md:text-[22px] lg:text-[24px] xl:text-[30px] font-bold leading-[24px] sm:leading-[26px] md:leading-[28px] lg:leading-[30px] xl:leading-[36px] tracking-[0px] align-middle text-[#171717] text-source">
                                        {getRemainingDays(seminar.eventDate)}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabs & Actions */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 mb-6">
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`whitespace-nowrap shrink-0 px-4 py-2.5 rounded-full font-source text-sm sm:text-[15px] font-medium leading-none tracking-normal transition-colors ${activeTab === 'overview' ? 'bg-[#171717] text-[#ffffff]' : 'text-[#344054] border border-gray-400 bg-white hover:bg-gray-50'}`}
                        >
                            Overview
                        </button>
                        {(seminar?.status === "approved") && (
                            <>
                                <button
                                    onClick={() => setActiveTab('applied')}
                                    className={`whitespace-nowrap shrink-0 px-4 py-2.5 rounded-full font-source text-sm sm:text-[15px] font-medium leading-none tracking-normal transition-colors ${activeTab === 'applied' ? 'bg-[#171717] text-[#ffffff]' : 'text-[#344054] border border-gray-400 bg-white hover:bg-gray-50'}`}
                                >
                                    Applied List
                                </button>
                                <button
                                    onClick={() => setActiveTab('attendance')}
                                    className={`whitespace-nowrap shrink-0 px-4 py-2.5 rounded-full font-source text-sm sm:text-[15px] font-medium leading-none tracking-normal transition-colors ${activeTab === 'attendance' ? 'bg-[#171717] text-[#ffffff]' : 'text-[#344054] border border-gray-400 bg-white hover:bg-gray-50'}`}
                                >
                                    Attendance
                                </button>
                            </>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                        <OrderCountDisplay orderCount={seminar.order_count} variant="badge" />
                        {
                            seminar.status === "approved" &&
                            <>
                                <span className={`whitespace-nowrap shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-bold border ${seminar.isActive ? 'bg-[#E6F8EE] text-[#0ca678] border-[#c3fae8]' : 'bg-gray-50 text-secondary border-gray-200'}`}>
                                    <span className={`w-2 h-2 rounded-full shrink-0 ${seminar.isActive ? 'bg-[#0ca678]' : 'bg-secondary'}`}></span>
                                    {seminar.isActive ? 'Active' : 'Inactive'}
                                </span>
                                <ConfirmActionButton
                                    isActive={seminar?.isActive}
                                    isSubmitting={isSubmitting}
                                    onConfirm={handleToggleStatus}
                                    activateText="Activate"
                                    deactivateText="Deactivate"
                                    type="Seminar"
                                />
                                <button
                                    onClick={() => setIsQRModalOpen(true)}
                                    className="whitespace-nowrap shrink-0 flex gap-2 items-center bg-[#171717] text-white px-4 py-2.5 rounded-full text-sm font-bold hover:bg-[#2a2a2a] transition-all shadow-sm"
                                >
                                    <QrCode size={16} className="shrink-0" />
                                    <span>QR Code</span>
                                </button>
                                <button
                                    onClick={() => { setIsAddPostModalOpen(true); setSelectedFiles([]); }}
                                    className="whitespace-nowrap shrink-0 flex gap-2 items-center bg-white border border-[#D0D5DD] text-gray-700 px-4 sm:px-5 py-2.5 rounded-full text-sm font-bold hover:bg-gray-50 transition-all shadow-sm"
                                >
                                    <Plus size={16} className="shrink-0" />
                                    <span>Add Post</span>
                                </button>
                                <button
                                    onClick={() =>
                                        navigate(
                                            dynamicPath("seminar-form"),
                                            { state: { editData: seminar } }
                                        )
                                    }
                                    className="whitespace-nowrap shrink-0 flex gap-2 items-center bg-white border border-[#D0D5DD] text-gray-700 px-4 sm:px-5 py-2.5 rounded-full text-sm font-bold hover:bg-gray-50 transition-all shadow-sm"
                                >
                                    <SquarePen size={16} className="shrink-0" />
                                    <span>Edit Details</span>
                                </button>
                            </>
                        }

                        {
                            user.role === "admin" && seminar.status === "pending" && <StatusActionButtons type="Seminar" isSubmitting={statusLoading} onConfirm={updateStatus} />
                        }
                    </div>
                </div>
                {
                    seminar.status === "rejected" && (
                        <div className="space-y-6">
                            <p className="text-red-600 font-semibold">
                                {seminar?.rejected_reason}
                            </p>
                        </div>
                    )
                }
                {/* Tab Content */}
                {activeTab === 'overview' ? (
                    <div className="space-y-6">

                        {/* Row 1: Basic + Fees + Prize + Opportunities */}
                        <div className={`grid grid-cols-1 ${String(seminar.registrationType || '').trim().toLowerCase() === 'paid' ? 'lg:grid-cols-2' : ''} gap-6`}>
                            <InfoCard title="Basic Details">
                                <div className="grid grid-cols-2 xl:grid-cols-3 gap-6">
                                    <DataItem label="Event Type" value={seminar.eventType} />
                                    <DataItem label="Event Date" value={seminar.eventEndDate ? `${new Date(seminar.eventDate).toLocaleDateString()} - ${new Date(seminar.eventEndDate).toLocaleDateString()}` : (seminar.eventDate ? new Date(seminar.eventDate).toLocaleDateString() : 'N/A')} />
                                    <DataItem
                                        label="Event Time"
                                        value={
                                            seminar.eventStartTime && seminar.eventEndTime
                                                ? `${seminar.eventStartTime} - ${seminar.eventEndTime}`
                                                : seminar.eventStartTime || seminar.eventEndTime || '-'
                                        }
                                    />
                                    <DataItem label="Duration" value={calculateEventDuration(seminar.eventDate, seminar.eventEndDate, seminar.eventStartTime, seminar.eventEndTime)} />
                                    <DataItem label="Registration Type" value={seminar.registrationType} />
                                    <DataItem label="Reg Start Date" value={seminar.registrationStartDate ? new Date(seminar.registrationStartDate).toLocaleDateString() : 'N/A'} />
                                    <DataItem label="Reg End Date" value={seminar.registrationEndDate ? new Date(seminar.registrationEndDate).toLocaleDateString() : 'N/A'} />
                                    <DataItem label="Total Seats" value={seminar.totalSeats} />
                                    <DataItem label="Event Mode" value={seminar.mode} />
                                    {seminar.mode !== "Offline" && seminar.onlinePlatformLink && (
                                        <DataItem
                                            label="Platform / Meeting Link"
                                            value={
                                                <a
                                                    href={seminar.onlinePlatformLink.startsWith('http') ? seminar.onlinePlatformLink : `https://${seminar.onlinePlatformLink}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-blue-600 hover:underline break-all"
                                                >
                                                    {seminar.onlinePlatformLink}
                                                </a>
                                            }
                                        />
                                    )}
                                </div>
                            </InfoCard>

                            {String(seminar.registrationType || '').trim().toLowerCase() === 'paid' && (
                                <InfoCard title="Fees Details">
                                    <div className="grid grid-cols-2 xl:grid-cols-3 gap-6">
                                        <DataItem label="Individual Fees" value={`₹${seminar.individualFees || 0}`} />
                                        {/* <DataItem label="Team Fees" value={`₹${seminar.teamFees || 0}`} /> */}
                                        <DataItem label="Late Fees" value={`₹${seminar.lateFees || 0}`} />
                                        <DataItem label="GST" value={seminar.gst || 'No'} />
                                        {String(seminar.gst || '').trim().toLowerCase() === 'yes' && (
                                            <>
                                                <DataItem 
                                                    label="GST Percentage" 
                                                    value={seminar.gstPercentage !== undefined && seminar.gstPercentage !== null 
                                                        ? (String(seminar.gstPercentage).includes('%') ? seminar.gstPercentage : `${seminar.gstPercentage}%`)
                                                        : (seminar.gstPercent ? `${seminar.gstPercent}%` : '-')} 
                                                />
                                                <DataItem 
                                                    label="GST Amount" 
                                                    value={`₹${seminar.gstAmount !== undefined && seminar.gstAmount !== null 
                                                        ? seminar.gstAmount 
                                                        : Math.round(((Number(seminar.individualFees) || Number(seminar.teamFees) || 0) * (Number(String(seminar.gstPercentage || seminar.gstPercent || 0).replace('%', '')) / 100)) * 100) / 100}`} 
                                                />
                                            </>
                                        )}
                                        {seminar.customFees?.map((fee, idx) => (
                                            <DataItem
                                                key={fee._id || idx}
                                                label={fee.feeLabel}
                                                value={`₹${fee.feeAmount || 0}`}
                                            />
                                        ))}
                                    </div>
                                </InfoCard>
                            )}

                            {/* <InfoCard title="Prize Details">
                                <div className="grid grid-cols-2 xl:grid-cols-4 gap-6">
                                    <DataItem label="1st Prize" value={seminar.firstPrize} />
                                    <DataItem label="2nd Prize" value={seminar.secondPrize} />
                                    <DataItem label="3rd Prize" value={seminar.thirdPrize} />
                                    <DataItem label="Participation" value={seminar.participationPrize} />
                                </div>
                            </InfoCard> */}

                            {/* <InfoCard title="Opportunities">
                                <div className="grid grid-cols-2 xl:grid-cols-3 gap-6">
                                    <DataItem label="Internship" value={seminar.internshipOpportunity} />
                                    <DataItem label="Placement" value={seminar.placementOpportunity} />
                                    <DataItem label="Industry Exposure" value={seminar.industryExposure} />
                                    <DataItem label="Industry Partners" value={seminar.industryPartners} />
                                </div>
                            </InfoCard> */}
                        </div>

                        {/* Row 2: Food + Team + Venue */}
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                            {(seminar.mode === "Offline" || seminar.mode === "Hybrid") && (
                                <InfoCard title="Food & Accommodation">
                                    <div className="grid grid-cols-2 gap-4">
                                        <DataItem label="Food Provided" value={seminar.foodProvide} />
                                        <DataItem label="Food Type" value={seminar.vegNonVeg} />
                                        {/* <DataItem label="Accommodation" value={seminar.accommodationProvide} /> */}
                                        <DataItem label="Snacks" value={seminar.midnightSnacks} />
                                    </div>
                                </InfoCard>
                            )}

                            {/* <InfoCard title="Team Rules">
                                <div className="grid grid-cols-2 gap-4">
                                    <DataItem label="Type" value={seminar.teamOrIndividualEvent} />
                                    <DataItem label="Min Size" value={seminar.teamSizeMinimum} />
                                    <DataItem label="Max Size" value={seminar.teamSizeMaximum} />
                                </div>
                            </InfoCard> */}

                            {(seminar.mode === "Offline" || seminar.mode === "Hybrid") && (
                                <InfoCard title="Venue Details">
                                    <div className="space-y-4">
                                        <DataItem label="Venue Name" value={seminar.venueName} />
                                        <DataItem label="Address" value={formatAddress(seminar)} />
                                    </div>
                                </InfoCard>
                            )}
                        </div>

                        {/* Row 3: Rounds + Contact + Schedule */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {seminar.rounds?.length > 0 && (
                                <InfoCard title="Round Details">
                                    <div className="grid grid-cols-1 gap-6">
                                        {seminar.rounds.map((round, index) => (
                                            <DataItem
                                                key={index}
                                                label={`Round ${round.roundNumber}: ${round.roundName}`}
                                                value={round.roundDescription}
                                            />
                                        ))}
                                    </div>
                                </InfoCard>
                            )}

                            {seminar.incharges?.length > 0 && (
                                <InfoCard title="Contact Info">
                                    <div className="grid grid-cols-1 gap-6">
                                        {seminar.incharges.map((person, index) => (
                                            <div key={index} className="space-y-1">
                                                <p className="font-bold text-primary">{person.name}</p>
                                                <p className="text-sm text-secondary">Call: {person.countryCode ? `${person.countryCode} ` : ''}{person.phoneNumber}</p>
                                                <p className="text-sm text-secondary">Mail: {person.mailId}</p>
                                            </div>
                                        ))}
                                    </div>
                                </InfoCard>
                            )}

                            {seminar.schedule?.length > 0 && (
                                <InfoCard title="Schedule">
                                    <div className="space-y-4">
                                        {seminar.schedule.map((slot, index) => (
                                            <DataItem
                                                key={index}
                                                label={slot.name}
                                                value={`${slot.startTime} - ${slot.endTime}`}
                                            />
                                        ))}
                                    </div>
                                </InfoCard>
                            )}
                        </div>

                        {/* Row 4: Departments + Eligibility + Description */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <InfoCard title="Allowed Departments">
                                <ul className="list-disc pl-5 space-y-1 text-secondary text-sm">
                                    {seminar?.allowedDepartments?.length > 0 ? (
                                        seminar.allowedDepartments.map((dept, index) => (
                                            <li key={index}>{dept === "All" ? "All Departments" : dept}</li>
                                        ))
                                    ) : (
                                        <li>Open to all departments</li>
                                    )}
                                </ul>
                            </InfoCard>
                            <InfoCard title="Eligibility">
                                <p className="text-secondary text-sm leading-relaxed">{seminar.eligibilityDetails}</p>
                            </InfoCard>
                            <InfoCard title="Description">
                                <p className="text-secondary text-sm leading-relaxed whitespace-pre-wrap">{seminar.description}</p>
                            </InfoCard>
                        </div>

                        {seminar.rulesUrl && (
                            <InfoCard title="Rules" className="max-w-2xl h-auto">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border-2 border-gray-200 rounded-[14px]">
                                    <div className="flex items-center gap-4 sm:gap-6 min-w-0">
                                        <div className="w-7 h-7 flex items-center justify-center shrink-0">
                                            <FileText size={24} className="text-secondary" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-[16px] font-semibold text-[#1a1a1a]">Rules Link</p>
                                            <p className="text-xs text-secondary truncate max-w-xs sm:max-w-md">{seminar.rulesUrl}</p>
                                        </div>
                                    </div>
                                    <a
                                        href={seminar.rulesUrl.startsWith("http") ? seminar.rulesUrl : `https://${seminar.rulesUrl}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-secondary hover:text-[#171717] transition-colors shrink-0"
                                        title="Open rules URL"
                                    >
                                        <ExternalLink size={24} />
                                    </a>
                                </div>
                            </InfoCard>
                        )}

                        {/* Certificate Information */}
                        {seminar.certificateAvailability === "Yes" && (
                            <InfoCard title="Certificate Information" className="max-w-2xl">
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {seminar.signatoryName && (
                                            <DataItem label="Authorized Signatory" value={seminar.signatoryName} />
                                        )}
                                        {seminar.signatoryDesignation && (
                                            <DataItem label="Designation" value={seminar.signatoryDesignation} />
                                        )}
                                    </div>
                                    {seminar.certificateContentBody && (
                                        <div>
                                            <p className="text-xs text-gray-500 font-semibold mb-1">Certificate Body</p>
                                            <p className="text-secondary text-sm leading-relaxed whitespace-pre-wrap">{seminar.certificateContentBody}</p>
                                        </div>
                                    )}
                                    {seminar.signatureUrl && (
                                        <div>
                                            <p className="text-xs text-gray-500 font-semibold mb-1">Authorized Signature</p>
                                            <img
                                                src={`${BASE_URL}/${seminar.signatureUrl}`}
                                                alt="Authorized Signature"
                                                className="h-16 object-contain rounded border border-gray-200 p-1 bg-white"
                                            />
                                        </div>
                                    )}
                                </div>
                            </InfoCard>
                        )}

                        {/* Gallery / Posts */}
                        <div className="md:col-span-2 xl:col-span-3 bg-white p-5 sm:p-6 lg:p-7 rounded-[20px] md:rounded-[24px] shadow-sm border border-gray-100">
                            <h3 className="text-[18px] sm:text-[20px] font-bold text-[#1a1a1a] mb-5 sm:mb-6">Post</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                                {seminar.posts?.map((image, index) => (
                                    <div key={`${image}-${index}`} className="group relative rounded-[18px] overflow-hidden border border-gray-200 bg-gray-50 shadow-sm transition-all hover:shadow-md">
                                        <img
                                            src={`${BASE_URL}/${image}`}
                                            alt={`Post ${index + 1}`}
                                            className="w-full aspect-[3/4] object-cover transition-transform duration-300 group-hover:scale-105"
                                            loading="lazy"
                                        />
                                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity" />

                                        {/* Delete Post Button */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setPostToDelete(image);
                                            }}
                                            className="absolute top-2.5 right-2.5 p-2 bg-white/90 hover:bg-red-500 text-gray-700 hover:text-white rounded-full shadow-md transition-all duration-200 opacity-0 group-hover:opacity-100 cursor-pointer z-10 hover:scale-110 active:scale-95"
                                            title="Delete post"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </div>
                                ))}
                                {(!seminar.posts || seminar.posts.length === 0) && (
                                    <p className="text-secondary text-sm col-span-full">No posts uploaded yet.</p>
                                )}
                            </div>
                        </div>
                    </div>
                ) : activeTab === 'applied' ? (
                    <AppliedListSection
                        data={registrations.list.map((reg) => ({
                            ...reg,
                            registeredAt: new Date(reg.registeredAt).toLocaleDateString('en-GB'),
                        }))}
                        heading={appliedListColumns}
                        showExportButton={true}
                        onExport={() =>
                            downloadCSVFromAPI(
                                `/users/export/event-registrations/${seminar._id || seminar.id}?eventType=Seminar`,
                                `${seminar.eventName || "Seminar"}_Registrations.csv`
                            )
                        }
                    />
                ) : activeTab === 'attendance' ? (
                    <AttendanceTabSection eventId={seminar._id || seminar.id} eventType="Seminar" eventTitle={seminar.eventName || seminar.title} organizerName={seminar.organizer} />
                ) : null}
            </section>

            <EventQRCodeModal
                isOpen={isQRModalOpen}
                onClose={() => setIsQRModalOpen(false)}
                eventData={seminar}
                eventType="Seminar"
            />

            {/* Add Post Modal */}
            {isAddPostModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-3">
                    <div className="w-full max-w-[520px] bg-white rounded-[18px] border border-gray-200 shadow-xl p-4 sm:p-5">
                        <div className="flex items-start justify-between mb-0.5">
                            <h3 className="text-[28px] sm:text-[32px] font-semibold text-[#222831]">Add Post</h3>
                            <button onClick={closeAddPostModal} className="text-gray-500 hover:text-gray-700">
                                <X size={28} />
                            </button>
                        </div>
                        <p className="text-[14px] text-[#6B7280] mb-4">Upload posters for this seminar.</p>

                        <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={onUploadDrop}
                            className="border border-[#D1D5DB] rounded-[14px] h-[150px] flex flex-col items-center justify-center gap-2 text-center"
                        >
                            <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                                <Upload size={20} className="text-[#6B7280]" />
                            </div>
                            <p className="text-[13px] sm:text-[14px] text-[#6B7280]">
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="text-[#171717] font-semibold"
                                >
                                    Click to upload
                                </button>{' '}
                                or drag and drop
                            </p>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={onUploadInputChange}
                                className="hidden"
                            />
                        </div>

                        {selectedFiles.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2 max-h-[120px] overflow-y-auto">
                                {selectedFiles.map((file, index) => (
                                    <div key={index} className="relative group w-16 h-16 rounded-md overflow-hidden bg-gray-100 border border-gray-200">
                                        <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                                        <button
                                            onClick={() => removeSelectedFile(index)}
                                            className="absolute top-1 right-1 bg-black/50 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {isSubmitting && (
                            <div className="mt-4 flex items-center justify-center gap-2 text-blue-600">
                                <Loader2 className="animate-spin" size={20} />
                                <span className="text-sm font-medium">Uploading...</span>
                            </div>
                        )}

                        <div className="mt-5 grid grid-cols-2 gap-3">
                            <button
                                onClick={closeAddPostModal}
                                disabled={isSubmitting}
                                className="h-11 rounded-[10px] border border-[#D1D5DB] text-[#4B5563] text-[15px] font-semibold hover:bg-gray-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleConfirmAddPosts}
                                disabled={isSubmitting || selectedFiles.length === 0}
                                className="h-11 rounded-[10px] bg-[#171717] text-white text-[15px] font-semibold hover:bg-[#171717] disabled:opacity-50 disabled:bg-[#171717]/70"
                            >
                                {isSubmitting ? "Uploading..." : `Confirm ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : ''}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Post Confirmation Modal */}
            {postToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
                    <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-sm p-6 border border-[#EAECF0] text-center space-y-4">
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                            <Trash2 size={24} />
                        </div>
                        <div>
                            <h3 className="text-[18px] font-bold text-[#171717]">Delete Post Image?</h3>
                            <p className="text-[14px] text-gray-500 mt-1">
                                Are you sure you want to permanently delete this post image? This action cannot be undone.
                            </p>
                        </div>
                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="button"
                                disabled={isDeletingPost}
                                onClick={() => setPostToDelete(null)}
                                className="flex-1 py-2.5 px-4 rounded-full border border-gray-300 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isDeletingPost}
                                onClick={handleConfirmDeletePost}
                                className="flex-1 py-2.5 px-4 rounded-full bg-red-600 text-white font-semibold text-sm hover:bg-red-700 transition flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95 disabled:opacity-50"
                            >
                                {isDeletingPost ? <Loader2 size={16} className="animate-spin" /> : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SeminarProfile;
