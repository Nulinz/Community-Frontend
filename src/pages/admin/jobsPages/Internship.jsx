import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import DynamicTable from '../../../common/DynamicTable';
import DeleteConfirmModal from '../../../common/DeleteConfirmModal';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getAllInternships } from '../../../services/admin/adminServices';
import { deleteModuleItem } from '../../../services/commonServices';
import { hasNewRegistrations, markItemAsSeen, setCategoryBadge, hasAnyUnreadInList } from '../../../utils/applicantTracker';
import { useTitle } from '../../../context/AdminTitle';
import { useMain } from '../../../context/MainContext';

const TABS = [
    { label: "Community", value: "community" },
    { label: "Pending", value: "pending" },
    { label: "Approved", value: "approved" },
    { label: "Rejected", value: "rejected" },
];

const Internship = ({ module = 'admin' }) => {
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [internships, setInternships] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("community");
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const navigate = useNavigate();
    const { setTitle } = useTitle();
    const { user, dynamicPath } = useMain();

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        const targetId = deleteTarget._id || deleteTarget.id;
        try {
            setIsDeleting(true);
            await deleteModuleItem("internship", targetId);
            toast.success("Internship deleted successfully");
            setInternships((prev) => prev.filter((item) => (item._id || item.id) !== targetId));
            setDeleteTarget(null);
        } catch (error) {
            console.error("Delete internship error:", error);
            toast.error(error?.response?.data?.message || "Failed to delete internship");
        } finally {
            setIsDeleting(false);
        }
    };
    useEffect(() => { setTitle("Internships"); }, []);

    useEffect(() => {
        fetchInternships(activeTab);
    }, [activeTab]);

    const formatDate = (value) => {
        if (!value) return '-';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '-';
        return date.toLocaleDateString('en-GB');
    };

    const fetchInternships = async (status) => {
        try {
            setIsLoading(true);
            const response = await getAllInternships(status);
            const mappedData = (response?.data || []).map((item) => ({
                ...item,
                id: item?._id,
                company: item?.companyName || '-',
                date: formatDate(item?.applicationDeadline || item?.createdAt),
                jobType: item?.internshipType || '-',
                salary: item?.internshipType === 'Unpaid'
                    ? 'Unpaid'
                    : item?.internshipType === 'Paid'
                        ? (item?.paymentAmount ? `₹${item.paymentAmount}` : (item?.salary ? `₹${item.salary}` : 'Paid'))
                        : (item?.salary ? `₹${item.salary}/mo` : '₹0'),
                location: item?.location || '-',
                applied: item?.appliedCount || 0,
                status: item?.isActive ? 'active' : 'inactive',
                isNewApplicant: hasNewRegistrations(item?._id, item?.appliedCount || 0),
            }));
            setInternships(mappedData);
            setCategoryBadge("internships", hasAnyUnreadInList(mappedData, ["appliedCount", "applied"]));
        } catch (error) {
            toast.error(error?.response?.data?.message || 'Failed to fetch internships');
            setInternships([]);
        } finally {
            setIsLoading(false);
        }
    };

    // Re-check seen status when notification storage updates
    useEffect(() => {
        const handleSync = () => {
            setInternships((prev) => {
                const updated = prev.map((item) => ({
                    ...item,
                    isNewApplicant: hasNewRegistrations(item.id || item._id, item.applied || item.appliedCount || 0),
                }));
                setCategoryBadge("internships", hasAnyUnreadInList(updated, ["appliedCount", "applied"]));
                return updated;
            });
        };
        window.addEventListener("nulinz_seen_updated", handleSync);
        return () => window.removeEventListener("nulinz_seen_updated", handleSync);
    }, []);

    const handleTabChange = (value) => {
        setActiveTab(value);
        setCurrentPage(1);
        setSearch('');
    };

    const columns = [
        {
            title: '#',
            dataIndex: 'index',
            key: 'index',
            render: (_text, _record, index) => (currentPage - 1) * 10 + index + 1
        },
        {
            title: 'Job Title',
            dataIndex: 'jobTitle',
            key: 'jobTitle',
            render: (text, record) => (
                <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#101828]">{text}</span>
                    {record.isNewApplicant && (
                        <span className="relative flex h-2 w-2 flex-shrink-0" title="New applicant arrived">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                        </span>
                    )}
                </div>
            )
        },
        { title: 'Date', dataIndex: 'date', key: 'date' },
        { title: 'Job Type', dataIndex: 'jobType', key: 'jobType' },
        { title: 'Salary', dataIndex: 'salary', key: 'salary' },
        { title: 'Applied', dataIndex: 'applied', key: 'applied' },
        {
            title: 'Status',
            dataIndex: 'status',
            key: 'status',
            render: (value) => {
                const isActive = String(value).toLowerCase() === 'active';
                return (
                    <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[14px] font-semibold ${isActive ? 'bg-[#E6F8EE] text-[#23A55A]' : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}>
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-[#23A55A]' : 'bg-[#64748B]'}`} />
                        {isActive ? 'Active' : 'Inactive'}
                    </span>
                );
            },
        },
        {
            title: 'Action',
            key: 'action',
            render: (_, record) => (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(record);
                    }}
                    className="p-1.5 text-[#F04438] hover:text-[#D92D20] hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    title="Delete Internship"
                    aria-label="Delete Internship"
                >
                    <Trash2 size={18} />
                </button>
            ),
        },
    ];

    const filteredData = internships.filter(
        (item) =>
            (item.jobTitle || '').toLowerCase().includes(search.toLowerCase()) ||
            (item.company || '').toLowerCase().includes(search.toLowerCase())
    );

    const handleSearch = (value) => {
        setSearch(value);
        setCurrentPage(1);
    };

    return (
        <div className="bg-[#F9FAFB] min-h-screen">

            {/* Tabs */}
            <div className="flex items-center gap-5 px-4 pt-4 pb-2">
                {
                    user.role === "admin" &&
                    TABS.map((tab) => (
                        <button
                            key={tab.value}
                            onClick={() => handleTabChange(tab.value)}
                            className={`px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${activeTab === tab.value
                                    ? 'bg-[#171717] text-white shadow'
                                    : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:bg-blue-50 hover:text-blue-600'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))
                }

            </div>

            <DynamicTable
                columns={columns}
                dataSource={filteredData}
                rowKey="_id"
                loading={isLoading}
                showSearch={true}
                searchPlaceholder="Search ..."
                onSearch={handleSearch}
                showAddButton={true}
                addButtonLabel="Add Internship"
                addButtonIcon={<Plus size={18} />}
                addButtonDisabled={user?.role === "company" && user?.details_comp === false}
                onAdd={() => navigate(`/${module}/jobs/internship-form`)}
                showPagination={true}
                currentPage={currentPage}
                pageSize={10}
                onPageChange={setCurrentPage}
                onRowClick={(record) => {
                    markItemAsSeen(record._id || record.id, record.applied || record.appliedCount || 0);
                    navigate(`/${module}/jobs/internship-profile/${record._id}`);
                }}
            />

            {/* Reusable Delete Confirmation Modal */}
            <DeleteConfirmModal
                isOpen={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleConfirmDelete}
                title="Delete Internship"
                itemName={deleteTarget?.jobTitle}
                isSubmitting={isDeleting}
            />
        </div>
    );
};

export default Internship;