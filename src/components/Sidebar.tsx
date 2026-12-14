import { useMasterWizard } from "@/hooks/useMasterWizard";
import { useEffect, useState } from "react";
import {
  Building2, BarChart3, BriefcaseBusiness, GraduationCap, Home, MessageSquare, Mic, Settings, LogOut, Users, Radio, ChevronDown, BookOpen, TicketCheck, FileText, CalendarDays, LayoutDashboard,
} from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import authApi from "@/api/authApi";
import SidebarLogo from "./SideBarLogo";
import { useAuth } from "@/context/AuthContext";
import { useCollegeAccess } from "@/hooks/useCollegeAccess";
import { useEmailCapabilities } from "@/hooks/useEmailCapabilities";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
}

interface NavChild {
  id: string;
  label: string;
  path: string;
}

interface NavItem {
  id: string;
  icon: typeof Home;
  label: string;
  path: string;
  children?: NavChild[];
}

export function Sidebar({ isOpen, onClose, isCollapsed }: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, user } = useAuth();
  const { access: collegeAccess, loading: collegeAccessLoading } = useCollegeAccess();
  const { enabled: emailEnabled } = useEmailCapabilities();

  const questionPaperNavigation: NavItem = {
    id: "question-papers", icon: FileText, label: "Question Paper Generation", path: "/dashboard/question-papers",
    children: [
      { id: "master-question-bank", label: "Master Question Bank", path: "/dashboard/question-papers/question-bank" },
      { id: "paper-generation", label: "Paper Generation", path: "/dashboard/question-papers/paper-generation" },
    ],
  };

  const wizardState = useMasterWizard(user?.portal_role !== "placement_staff" && Boolean(collegeAccess?.enabled));
  const institutionLabel = wizardState === "enabled" ? "Master Wizard" : "Institution Management";
  const mentorOnly = collegeAccess?.is_mentor && collegeAccess.erp_role !== 'college_admin';
  const placementChildren:NavChild[]=[{id:'placement-dashboard',label:'Dashboard',path:'/dashboard/placement-management?view=dashboard'},{id:'placement-feedback',label:'Feedback Dashboard',path:'/dashboard/placement-management?view=feedback'},{id:'placement-drives',label:'Placement drives',path:'/dashboard/placement-management?view=placements'},{id:'assessment-intelligence',label:'Assessment Intelligence',path:'/dashboard/placement-management?view=assessment-intelligence'},...(collegeAccess?.mentor_management_enabled?[{id:'mentor-management',label:'Mentor Management',path:'/dashboard/placement-management?view=mentors'}]:[]),{id:'placement-sentiment',label:'Sentiment Analysis',path:'/dashboard/placement-management?view=sentiment'}];
  const navItems: NavItem[] = user?.portal_role === "placement_staff" && collegeAccessLoading ? [] : mentorOnly ? [
    {id:'mentor-dashboard',icon:LayoutDashboard,label:'Mentor Dashboard',path:'/dashboard/placement-management?view=mentors&mentorSection=dashboard'},
    {id:'mentee-360',icon:Users,label:'Mentee 360°',path:'/dashboard/placement-management?view=mentors&mentorSection=mentees'},
    {id:'mentor-discussions',icon:MessageSquare,label:'Discussions',path:'/dashboard/placement-management?view=mentors&mentorSection=discussions'},
    {id:'mentor-tasks',icon:CalendarDays,label:'Tasks & Schedule',path:'/dashboard/placement-management?view=mentors&mentorSection=tasks'},
  ] : user?.portal_role === "placement_staff" ? [
    { id: "drives", icon: BriefcaseBusiness, label: "Placement management", path: "/dashboard/placement-management",children:placementChildren },
    { id: "candidates", icon: Users, label: "Candidates", path: "/dashboard/placement-management?view=candidates" },
    { id: "analytics", icon: BarChart3, label: "Analytics & reports", path: "/dashboard/placement-management?view=analytics" },
    { id: "agents", icon: Mic, label: "Interview agents", path: "/dashboard/placement-management?view=agents" },
    { id: "placement-settings", icon: Settings, label: "Placement settings", path: "/dashboard/placement-management?view=settings" },
    { id: "erp", icon: BookOpen, label: "ERP", path: "/dashboard/erp" },
    questionPaperNavigation,
    { id: "attendance", icon: Building2, label: institutionLabel, path: "/dashboard/attendance" },
  ] : [
    { id: "home", icon: Home, label: "Home", path: "/dashboard" },
    { id: "conversations", icon: MessageSquare, label: "Conversations", path: "/dashboard/conversations" },
    { id: "leads", icon: Users, label: "Leads", path: "/dashboard/leads" },
    { id: "tickets", icon: TicketCheck, label: "Tickets", path: "/dashboard/tickets" },
    {
      id: "knowledge", icon: BookOpen, label: "Knowledge Base", path: "/dashboard/knowledge",
      children: [
        { id: "knowledge-documents", label: "Documents & Videos", path: "/dashboard/knowledge" },
        { id: "knowledge-iq", label: "KnowledgeIQ", path: "/dashboard/knowledge/iq" },
      ],
    },
    {
      id: "communications", icon: Radio, label: "Communications", path: "/dashboard/communications",
      children: [
        { id: "calling", label: "AI Calling", path: "/dashboard/communications/calling" },
        { id: "whatsapp", label: "WhatsApp", path: "/dashboard/communications/whatsapp" },
        ...(emailEnabled ? [{ id: "gmail", label: "Gmail", path: "/dashboard/communications/gmail" }] : []),
      ],
    },
    ...(collegeAccess?.enabled ? [{ id: "college", icon: GraduationCap, label: "Placement management", path: "/dashboard/placement-management",children:placementChildren }, { id: "attendance", icon: Building2, label: institutionLabel, path: "/dashboard/attendance" }, { id: "erp", icon: BookOpen, label: "ERP", path: "/dashboard/erp" }] : []),
    ...(collegeAccess?.enabled ? [questionPaperNavigation] : []),
    { id: "settings", icon: Settings, label: "Settings", path: "/dashboard/settings" },
  ];

  // A group owns its children's routes, which do not all sit under its own path
  // Gmail is entitlement-gated and lives inside Communications.
  const matchesRoute = (path: string) => {
    const [pathname, query = ""] = path.split("?");
    if (location.pathname !== pathname) return false;
    const view = new URLSearchParams(query).get("view");
    const actual=new URLSearchParams(location.search), expected=new URLSearchParams(query);
    if(view&&(actual.get('view')||'placements')!==view)return false;
    const section=expected.get('mentorSection');
    return !section || (actual.has('candidate')?'mentees':actual.get('mentorSection')||'dashboard')===section;
  };
  const inGroup = (item: NavItem) =>
    matchesRoute(item.path) || !!item.children?.some((child) => matchesRoute(child.path)) || (item.id === "question-papers" && location.pathname.startsWith(`${item.path}/`));

  // Groups start open when you're inside them.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(navItems.filter((i) => i.children).map((i) => [i.id, inGroup(i)]))
  );

  useEffect(() => {
    setOpenGroups(previous => {
      const next = { ...previous };
      for (const item of navItems) if (item.children && inGroup(item)) next[item.id] = true;
      return next;
    });
  }, [location.pathname, location.search, collegeAccess?.enabled, user?.portal_role]);

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-sm md:hidden transition-opacity ${isOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      <aside
        className={`fixed inset-y-0 start-0 z-[70] transition-all duration-300 transform bg-white border-e border-slate-200 dark:bg-slate-900 dark:border-slate-800 w-72 ${isOpen ? "translate-x-0" : "-translate-x-full"} ${isCollapsed ? "md:w-20" : "md:w-[17rem]"} md:translate-x-0 md:sticky md:top-0 md:h-screen md:block`}
      >
        <div className="flex flex-col h-full">
          <SidebarLogo isCollapsed={isCollapsed} onClose={onClose} />

          <nav aria-label={mentorOnly?"Mentor navigation":"Main navigation"} className="min-h-0 flex-1 px-3 pb-4 space-y-1.5 overflow-y-auto custom-scrollbar">
            {navItems.map((item) => {
              const isActive = item.path === "/dashboard"
                ? location.pathname === "/dashboard"
                : inGroup(item);
              const hasChildren = !!item.children?.length;
              // Collapsed rail has no room for sub-items: jump to the first child.
              const expanded = hasChildren && !isCollapsed && openGroups[item.id];

              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-label={item.label}
                    aria-expanded={hasChildren ? !!expanded : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (hasChildren && !isCollapsed) {
                        setOpenGroups((g) => ({ ...g, [item.id]: !g[item.id] }));
                        if (!inGroup(item)) go(item.children![0].path);
                      } else {
                        go(hasChildren ? item.children![0].path : item.path);
                      }
                    }}
                    className={`w-full flex items-center gap-x-3 py-3 px-4 text-[13px] font-medium rounded-xl transition-all duration-200 ${isActive ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100 dark:shadow-none" : "text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"} ${isCollapsed ? "md:justify-center md:px-0" : ""}`}
                  >
                    <item.icon size={20} strokeWidth={1.8} className="shrink-0" />
                    {!isCollapsed && <span className="min-w-0 flex-1 text-left whitespace-nowrap">{item.label}</span>}
                    {!isCollapsed && hasChildren && (
                      <ChevronDown
                        size={16}
                        className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                      />
                    )}
                  </button>

                  {expanded && (
                    <div className="mt-1 ms-6 ps-3 border-s border-slate-200 dark:border-slate-800 space-y-1">
                      {item.children!.map((child) => {
                        const childActive = matchesRoute(child.path);
                        return (
                          <button
                            key={child.id}
                            type="button"
                            aria-current={childActive ? "page" : undefined}
                            onClick={(e) => { e.stopPropagation(); go(child.path); }}
                            className={`w-full text-left py-2 px-3 text-[13px] font-medium rounded-lg transition-colors ${childActive ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" : "text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"}`}
                          >
                            {child.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="px-5 mt-auto py-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation();
                await authApi.logout();
                logout();
                navigate("/login", { replace: true });
              }}
              className={`w-full flex items-center gap-x-3 py-3 px-3 text-sm font-medium text-red-500 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/10 transition-all ${isCollapsed ? "md:justify-center md:px-0" : ""}`}
            >
              <LogOut size={20} />
              {!isCollapsed && <span>Logout</span>}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
