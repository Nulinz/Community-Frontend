import React, { useState, useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import DynamicTable from "../../../common/DynamicTable";
import PageLoader from "../../../common/PageLoader";
import DeleteConfirmModal from "../../../common/DeleteConfirmModal";
import { useNavigate } from 'react-router-dom';
import { getAllCompetitions } from '../../../services/admin/adminServices';
import { deleteModuleItem } from '../../../services/commonServices';
import { hasNewRegistrations, markItemAsSeen, setCategoryBadge, hasAnyUnreadInList } from '../../../utils/applicantTracker';
import { toast } from 'react-toastify';
import { useMain } from '../../../context/MainContext';
import { useTitle } from '../../../context/AdminTitle';

const TABS = [
  { label: "Community", value: "community" },
  { label: "Pending", value: "pending" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
];

const Competition = () => {
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [competitions, setCompetitions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("community");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { user, dynamicPath } = useMain();
  const navigate = useNavigate();
  const { setTitle } = useTitle();

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget._id || deleteTarget.id;
    try {
      setIsDeleting(true);
      await deleteModuleItem("competition", targetId);
      toast.success("Competition deleted successfully");
      setCompetitions((prev) => prev.filter((item) => (item._id || item.id) !== targetId));
      setDeleteTarget(null);
    } catch (error) {
      console.error("Delete competition error:", error);
      toast.error(error?.response?.data?.message || "Failed to delete competition");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => { setTitle("Competitions / Hackathon"); }, []);

  useEffect(() => {
    fetchCompetitions(activeTab);
  }, [activeTab]);

  const fetchCompetitions = async (status) => {
    try {
      setIsLoading(true);
      const response = await getAllCompetitions(status);
      if (response.success) {
        const rawList = response.data || [];
        const mapped = rawList.map((item) => ({
          ...item,
          isNewRegistration: hasNewRegistrations(item._id || item.id, item.registeredCount || 0),
        }));
        setCompetitions(mapped);
        setCategoryBadge("competition", hasAnyUnreadInList(mapped, ["registeredCount"]));
      } else {
        toast.error("Failed to fetch competitions");
      }
    } catch (error) {
      console.error("Error fetching competitions:", error);
      toast.error("An error occurred while fetching competitions");
    } finally {
      setIsLoading(false);
    }
  };

  // Re-check seen status when notification storage updates
  useEffect(() => {
    const handleSync = () => {
      setCompetitions((prev) => {
        const updated = prev.map((item) => ({
          ...item,
          isNewRegistration: hasNewRegistrations(item._id || item.id, item.registeredCount || 0),
        }));
        setCategoryBadge("competition", hasAnyUnreadInList(updated, ["registeredCount"]));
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
      render: (_, __, index) => (currentPage - 1) * 10 + index + 1,
      key: 'index'
    },
    {
      title: 'Competition Name',
      dataIndex: 'eventName',
      key: 'eventName',
      render: (text, record) => (
        <div className="flex items-center gap-2">
          <p className="max-w-[150px] truncate" title={text}>{text}</p>
          {record?.isNewRegistration && (
            <span className="relative flex h-2 w-2 flex-shrink-0" title="New registration arrived">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
            </span>
          )}
        </div>
      )
    },
    { title: 'Organizer', dataIndex: 'organizer', key: 'organizer' },
    {
      title: 'Date',
      dataIndex: 'eventDate',
      key: 'eventDate',
      render: (date) => date ? new Date(date).toLocaleDateString() : 'N/A'
    },
    { title: 'Mode', dataIndex: 'mode', key: 'mode' },
    { title: 'Reg Type', dataIndex: 'registrationType', key: 'registrationType' },
    {
      title: 'Fees',
      dataIndex: 'individualFees',
      key: 'individualFees',
      render: (fees) => `Rs ${fees || 0}`
    },
    {
      title: 'Status',
      dataIndex: 'isActive',
      key: 'isActive',
      render: (value) => {
        const isActive = value === true;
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
          title="Delete Competition"
          aria-label="Delete Competition"
        >
          <Trash2 size={18} />
        </button>
      ),
    },
  ];

  const filteredData = competitions.filter((item) =>
    (item.eventName?.toLowerCase().includes(search.toLowerCase())) ||
    (item.organizer?.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSearch = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  if (isLoading) {
    return <PageLoader />;
  }

  return (
    <div className="bg-[#F9FAFB] min-h-screen animate-in fade-in duration-500">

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
                  : 'bg-white text-[#64748B] border border-[#E2E8F0] hover:bg-blue-50 hover:text-[#171717]'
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
        showSearch={true}
        searchPlaceholder="Search ..."
        onSearch={handleSearch}
        showAddButton={true}
        addButtonLabel="Add Competition"
        addButtonIcon={<Plus size={18} />}
        addButtonDisabled={user?.role === "company" && user?.details_comp === false}
        onAdd={() => navigate(dynamicPath("competition-form"))}
        showPagination={true}
        currentPage={currentPage}
        pageSize={10}
        onPageChange={setCurrentPage}
        onRowClick={(record) => {
          markItemAsSeen(record._id || record.id, record.registeredCount || 0);
          navigate(dynamicPath(`competition-profile/${record._id}`));
        }}
      />

      {/* Reusable Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Competition"
        itemName={deleteTarget?.eventName}
        isSubmitting={isDeleting}
      />
    </div>
  );
};

export default Competition;