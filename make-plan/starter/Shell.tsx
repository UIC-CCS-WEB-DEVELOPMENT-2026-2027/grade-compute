import { useState, useSyncExternalStore, type ReactNode } from 'react'

// The sidebar, top bar and footer of every v2 page, and the sample subjects.
// Every v2 page wraps its content in <Shell>. Make prompts don't change this file.

export type IconName =
  | 'grid'
  | 'book'
  | 'target'
  | 'check'
  | 'settings'
  | 'help'
  | 'logout'
  | 'bell'
  | 'clipboard'
  | 'plus'
  | 'search'
  | 'arrow'
  | 'menu'
  | 'home'
  | 'users'
  | 'inbox'
  | 'link'
  | 'clock'
  | 'trash'

const paths: Record<IconName, ReactNode> = {
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16M8 7h8M8 11h7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="m15 9 6-6M17 3h4v4" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34A1.7 1.7 0 0 0 14 20.9v.1h-4v-.1a1.7 1.7 0 0 0-1-1.53 1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.63 15 1.7 1.7 0 0 0 3.1 14H3v-4h.1A1.7 1.7 0 0 0 4.63 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.63 1.7 1.7 0 0 0 10 3.1V3h4v.1A1.7 1.7 0 0 0 15 4.63a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.37 9a1.7 1.7 0 0 0 1.53 1h.1v4h-.1A1.7 1.7 0 0 0 19.4 15Z" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.8 9a2.4 2.4 0 1 1 3.3 2.22c-.7.3-1.1.77-1.1 1.78M12 17h.01" />
    </>
  ),
  logout: (
    <>
      <path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M16 17l5-5-5-5M21 12H9" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="3" />
      <path d="M9 4.5V3h6v1.5M9 10h6M9 14h6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  arrow: <path d="m9 18 6-6-6-6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  home: <path d="m3 11 9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5" />,
  users: <path d="M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.9M16 4.2a3.5 3.5 0 0 1 0 6.6" />,
  inbox: <path d="M3 13h5l1.5 3h5L16 13h5M5.5 5h13L21 13v6H3v-6z" />,
  link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />,
}

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

export type Role = 'student' | 'professor' | 'parent' | 'admin'

export const subjects = [
  { code: 'IT201', name: 'Data Structures', professor: 'Prof. Maria Santos', official: 88.5, expected: 89.2, target: 90, status: 'Passing' },
  { code: 'IT202', name: 'Web Development 2', professor: 'Prof. Jose Reyes', official: 92, expected: 93.4, target: 90, status: 'Passing' },
  { code: 'GE105', name: 'Ethics', professor: 'Prof. Ana Lim', official: 72.4, expected: 73.1, target: 85, status: 'Below passing' },
  { code: 'MATH201', name: 'Discrete Mathematics', professor: 'Awaiting assignment', official: null, expected: null, target: 90, status: 'No grades yet' },
]

// 'standard' or 'junior': follows the Standard / Junior switch.
export function useMode(): 'standard' | 'junior' {
  return useSyncExternalStore(
    (onChange) => {
      const observer = new MutationObserver(onChange)
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] })
      return () => observer.disconnect()
    },
    () => (document.documentElement.dataset.mode === 'junior' ? 'junior' : 'standard'),
  )
}

// Opens a v2 page by its file name, for example openPage('SubjectDetailV2').
export function openPage(file: string) {
  window.location.hash = file
  window.scrollTo(0, 0)
}

type NavItem = { label: string; icon: IconName; page: string; badge?: string; list?: { label: string; page: string }[]; canRemove?: boolean }

const menus: Record<Role | 'junior', { eyebrow: string; items: NavItem[]; footer: NavItem[]; logout: string }> = {
  student: {
    eyebrow: 'Your academic space',
    items: [
      { label: 'Dashboard', icon: 'grid', page: 'DashboardV2' },
      {
        label: 'My Subjects',
        icon: 'book',
        page: 'MySubjectsV2',
        badge: String(subjects.length),
        list: subjects.map((s) => ({ label: `${s.code} - ${s.name}`, page: 'SubjectDetailV2' })),
        canRemove: true,
      },
      { label: 'Target Grade Sandbox', icon: 'target', page: 'SandboxV2' },
      { label: 'Grade Rules', icon: 'check', page: 'GradeRulesV2' },
    ],
    footer: [
      { label: 'Settings', icon: 'settings', page: 'SettingsV2' },
      { label: 'Help & Resources', icon: 'help', page: 'HelpV2' },
    ],
    logout: 'Logout',
  },
  junior: {
    eyebrow: 'My school space',
    items: [
      { label: 'Home', icon: 'home', page: 'DashboardV2' },
      { label: 'My Subjects', icon: 'book', page: 'MySubjectsV2' },
      { label: 'My Goal', icon: 'target', page: 'SandboxV2' },
    ],
    footer: [{ label: 'Settings', icon: 'settings', page: 'SettingsV2' }],
    logout: 'Log out',
  },
  professor: {
    eyebrow: 'Your teaching',
    items: [
      {
        label: 'Classes',
        icon: 'book',
        page: 'ClassesV2',
        list: ['IT201 BSIT-2A', 'IT201 BSIT-2B', 'IT305 BSIT-3A'].map((label) => ({ label, page: 'ClassStudentsV2' })),
      },
      { label: 'Grade Rules', icon: 'check', page: 'GradeRulesV2' },
    ],
    footer: [{ label: 'Settings', icon: 'settings', page: 'SettingsV2' }],
    logout: 'Logout',
  },
  parent: {
    eyebrow: 'Your students',
    items: [
      { label: 'Students', icon: 'users', page: 'ParentStudentsV2', list: [{ label: 'Lian Dumangas', page: 'ParentStudentV2' }] },
    ],
    footer: [{ label: 'Settings', icon: 'settings', page: 'SettingsV2' }],
    logout: 'Logout',
  },
  admin: {
    eyebrow: 'Administration',
    items: [
      { label: 'Overview', icon: 'grid', page: 'AdminOverviewV2' },
      { label: 'Professors', icon: 'check', page: 'AdminProfessorsV2', badge: '2' },
      { label: 'Requests', icon: 'inbox', page: 'AdminRequestsV2', badge: '3' },
      { label: 'Classes', icon: 'book', page: 'AdminClassesV2' },
      { label: 'Parent links', icon: 'link', page: 'AdminParentLinksV2', badge: '1' },
      { label: 'Accounts', icon: 'users', page: 'AdminAccountsV2' },
      { label: 'Subjects', icon: 'clipboard', page: 'AdminSubjectsV2' },
      { label: 'Activity', icon: 'clock', page: 'AdminActivityV2' },
    ],
    footer: [{ label: 'Settings', icon: 'settings', page: 'SettingsV2' }],
    logout: 'Logout',
  },
}

const people: Record<Role, { name: string; initials: string; line: string }> = {
  student: { name: 'Lian Dumangas', initials: 'LD', line: 'Student · BSIT-2A' },
  professor: { name: 'Maria Santos', initials: 'MS', line: 'Professor · CompUGrade' },
  parent: { name: 'Rosa Dumangas', initials: 'RD', line: 'Parent · CompUGrade' },
  admin: { name: 'Admin User', initials: 'AU', line: 'Admin · CompUGrade' },
}

type ShellProps = {
  role?: Role
  active: string // the file name of the menu item to highlight, for example 'DashboardV2'
  title?: string // top bar text, if not "Welcome back, ..."
  footer?: boolean
  children: ReactNode
}

export default function Shell({ role = 'student', active, title, footer = true, children }: ShellProps) {
  const mode = useMode()
  const [menuOpen, setMenuOpen] = useState(false)
  const [openList, setOpenList] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const menu = menus[role === 'student' && mode === 'junior' ? 'junior' : role]
  const person = people[role]

  function go(page: string) {
    openPage(page)
    setMenuOpen(false)
  }

  function renderItem(item: NavItem) {
    return (
      <div key={item.label}>
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            className={`nav__item ${active === item.page ? 'nav__item--active' : ''}`}
            aria-current={active === item.page ? 'page' : undefined}
            onClick={() => go(item.page)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
            {item.badge && <span className="nav__badge">{item.badge}</span>}
          </button>
          {item.list && (
            <button
              aria-label={openList ? 'Collapse list' : 'Expand list'}
              aria-expanded={openList}
              onClick={() => setOpenList(!openList)}
              style={{ display: 'grid', placeItems: 'center', width: 36, height: 44, flex: '0 0 auto', cursor: 'pointer', transform: openList ? 'rotate(90deg)' : 'none' }}
            >
              <Icon name="arrow" size={16} />
            </button>
          )}
        </div>
        {item.list && openList && (
          <ul style={{ margin: 0, padding: '0 0 0 var(--space-32)', listStyle: 'none' }}>
            {item.list.map((entry) => (
              <li key={entry.label} style={{ display: 'flex', alignItems: 'center' }}>
                <button
                  onClick={() => go(entry.page)}
                  style={{ flex: 1, minWidth: 0, minHeight: 40, overflow: 'hidden', fontSize: 'var(--fs-11)', textAlign: 'left', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}
                >
                  {entry.label}
                </button>
                {item.canRemove && (
                  <button
                    aria-label={`Remove ${entry.label} from your subjects`}
                    onClick={() => setRemoving(entry.label)}
                    style={{ display: 'grid', placeItems: 'center', width: 36, height: 40, flex: '0 0 auto', cursor: 'pointer' }}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar--open' : ''}`} style={{ overflowY: 'auto' }}>
        <div className="brand">
          <span className="brand__mark"><Icon name="clipboard" size={20} /></span>
          <span>CompUGrade<span className="brand__dot">.</span></span>
        </div>
        <p className="sidebar__eyebrow">{menu.eyebrow}</p>
        <nav className="nav" aria-label="Main navigation">{menu.items.map(renderItem)}</nav>
        <div className="sidebar__footer">
          {menu.footer.map(renderItem)}
          <button className="logout" onClick={() => go('LoginV2')} style={{ flex: '0 0 auto' }}>
            <Icon name="logout" size={19} /><span>{menu.logout}</span>
          </button>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
            <Icon name="menu" />
          </button>
          <div className="welcome">
            <h2>{title ?? `Welcome back, ${person.name.split(' ')[0]}!`}</h2>
            {!title && <p>A little progress, every day.</p>}
          </div>
          <div className="topbar__actions">
            <button className="notification" aria-label="View notifications"><Icon name="bell" size={20} /><i /></button>
            <div className="profile">
              <span className="avatar">{person.initials}</span>
              <span className="profile__text"><strong>{person.name}</strong><small>{person.line}</small></span>
              <Icon name="arrow" size={15} />
            </div>
          </div>
        </header>

        <div className="content">
          {children}
          {footer && (
            <footer style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 'var(--space-8)', marginTop: 'var(--space-28)', color: 'var(--muted)', fontSize: 'var(--fs-10)' }}>
              <span>A clearer picture. A stronger semester.</span>
              <span>CompUGrade · Built for your potential. · What's new</span>
            </footer>
          )}
        </div>
      </main>

      {removing && (
        <div className="modal-backdrop" onMouseDown={() => setRemoving(null)}>
          <div className="modal" role="alertdialog" aria-label="Remove this subject?" onMouseDown={(event) => event.stopPropagation()}>
            <h2>Remove this subject?</h2>
            <p>Remove “{removing}” and its personal grade records from your list? Other students will not be affected.</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-10)' }}>
              <button className="qa-button" autoFocus onClick={() => setRemoving(null)}>No, keep it</button>
              <button className="primary-button" onClick={() => setRemoving(null)}>Yes, remove it</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
