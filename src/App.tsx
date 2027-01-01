import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDownUp, ArrowRight, Bell, BookCopy, BookOpen, Bookmark, Check, ChevronDown, ChevronRight, CircleHelp,
  Clock3, GraduationCap, History, LayoutDashboard, LibraryBig, ListChecks, Menu, Moon, Plus, QrCode, Search,
  Settings, Shield, SlidersHorizontal, Sparkles, Sun, Users, X, ChartNoAxesColumnIncreasing, PackageCheck,
} from 'lucide-react'
import QRCode from 'qrcode'
import { loadState, saveState } from './lib/api'

type Role = 'Student' | 'Librarian' | 'Administrator'
type Page = 'Overview' | 'Book catalogue' | 'My reservations' | 'My loans' | 'Borrowing history' | 'Digital library ID' | 'Notifications' | 'Inventory' | 'Circulation' | 'Verify a code' | 'Members' | 'Reports' | 'Settings' | 'Help'
type Book = { id: string; title: string; author: string; category: string; subject: string; grade: string; isbn: string; description: string; condition: string; art: number; cover?: string; copies: string[] }
type Transaction = { id: string; book: string; student: string; copy?: string; status: 'Reserved' | 'Waitlisted' | 'Borrowed' | 'Returned' | 'Cancelled' | 'Expired' | 'Rejected'; created: number; expires?: number; due?: number; returned?: number }
type Member = { id: string; name: string; role: Role }
type Notice = { id: string; title: string; text: string; date: number; student: string; read?: boolean }
type Config = { school: string; loanDays: number; holdDays: number }
type Modal = { kind: 'book'; book: Book } | { kind: 'qr'; title: string; code: string } | { kind: 'edit'; book?: Book } | { kind: 'member'; member?: Member }

const day = 86_400_000
const start = Date.now()
const student = 'SL-2025-084'
const date = (n?: number) => n ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(n) : 'â€”'
const shortDate = (n?: number) => n ? new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(n) : 'â€”'
const makeId = () => `SL-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
const palette = [
  { bg: '#eee1fd', ink: '#2f1949', accent: '#7546af', art: '#d3b3f1' },
  { bg: '#173f38', ink: '#f9ead0', accent: '#f5cb78', art: '#487a61' },
  { bg: '#ffdbbc', ink: '#542827', accent: '#ad5242', art: '#f2a480' },
  { bg: '#25376c', ink: '#fff3d9', accent: '#99def6', art: '#5774ab' },
  { bg: '#edd893', ink: '#3e2d29', accent: '#755939', art: '#cfad62' },
  { bg: '#e6e9cc', ink: '#293c2b', accent: '#4e6b50', art: '#a7be91' },
]
const highSchoolGrades = ['9', '10', '11', '12']
const gradeOptions = [...highSchoolGrades, '9â€“10', '11â€“12', '9â€“12']
const gradeLabel = (grade: string) => `${grade.includes('â€“') ? 'Grades' : 'Grade'} ${grade}`
const coversGrade = (level: string, grade: string) => {
  const [first, last = first] = level.split('â€“').map(Number)
  return Number(grade) >= first && Number(grade) <= last
}
const bookRows = [
  ['Extreme Mathematics', 'Extreme Series', 'Study Guide', 'Mathematics', '9â€“10', 'High-school maths revision with worked problems and practice on algebra, geometry, and functions.', 5],
  ['Extreme Physics', 'Extreme Series', 'Study Guide', 'Physics', '11â€“12', 'Physics revision and problem practice on mechanics, waves, electricity, and magnetism.', 3],
  ['Extreme Chemistry', 'Extreme Series', 'Study Guide', 'Chemistry', '9â€“10', 'A chemistry study companion covering atomic structure, bonding, reactions, and calculations.', 4],
  ['Extreme Biology', 'Extreme Series', 'Study Guide', 'Biology', '11â€“12', 'Biology revision with practice on genetics, ecology, and human body systems.', 2],
  ['Extreme Mathematics', 'Extreme Series', 'Study Guide', 'Mathematics', '11â€“12', 'Focused revision on functions, sequences, probability, and introductory calculus.', 2],
  ['Extreme Biology', 'Extreme Series', 'Study Guide', 'Biology', '9â€“10', 'Review the basics of cells, living organisms, nutrition, and ecology.', 3],
  ['Extreme Physics', 'Extreme Series', 'Study Guide', 'Physics', '9â€“10', 'Practice using measurements and formulas to solve problems involving motion, forces, and energy.', 3],
  ['Extreme Chemistry', 'Extreme Series', 'Study Guide', 'Chemistry', '11â€“12', 'Review equilibrium, acids and bases, electrochemistry, and organic chemistry.', 3],
  ['English Exam Revision Guide', 'Exam Practice', 'Exam Prep', 'English', '11â€“12', 'Reading comprehension, grammar, vocabulary, and timed practice for Grade 12 exam preparation.', 4],
  ['Scholastic Aptitude Practice Guide', 'Exam Practice', 'Exam Prep', 'Aptitude', '12', 'Verbal and quantitative reasoning practice for university entrance exam preparation.', 4],
  ['Geography Revision Guide', 'Subject Revision', 'Study Guide', 'Geography', '11â€“12', 'Map skills and revision on population, climate, resources, and Ethiopian geography.', 3],
  ['Economics Revision Guide', 'Subject Revision', 'Study Guide', 'Economics', '11â€“12', 'Exercises on supply and demand, markets, and the Ethiopian economy.', 3],
  ['Grade 9 Mathematics Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Mathematics', '9', 'A Grade 9 classroom textbook with examples and exercises for Ethiopian secondary school mathematics.', 3],
  ['Grade 10 Chemistry Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Chemistry', '10', 'A Grade 10 classroom textbook for Ethiopian secondary school chemistry.', 3],
  ['Grade 11 Geography Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Geography', '11', 'A Grade 11 classroom textbook covering geography and map interpretation.', 2],
  ['Grade 12 English Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'English', '12', 'A Grade 12 classroom textbook with reading, writing, and language practice.', 3],
] as const
const editionCovers: Partial<Record<string, string>> = {
  'Extreme Biology:9â€“10': '/covers/extreme-biology-9-10.png',
  'Extreme Chemistry:9â€“10': '/covers/extreme-chemistry-9-10.png',
}
const initialBooks: Book[] = bookRows.map(([title, author, category, subject, grade, description, count], art) => ({
  id: `BK-${String(art + 1).padStart(3, '0')}`, title, author, category, subject, grade, isbn: '', description, art, condition: 'Good',
  cover: editionCovers[`${title}:${grade}`],
  copies: Array.from({ length: count }, (_, i) => `BK-${String(art + 1).padStart(3, '0')}-${i + 1}`),
}))
const initialTransactions: Transaction[] = [
  { id: 'SL-57AF82C1', student, book: 'BK-004', copy: 'BK-004-1', status: 'Reserved', created: start - day * .3, expires: start + day * 2 },
  { id: 'SL-68BA41D0', student, book: 'BK-005', copy: 'BK-005-1', status: 'Borrowed', created: start - day * 11, due: start + day * 3 },
  { id: 'SL-07FC49A2', student, book: 'BK-006', copy: 'BK-006-1', status: 'Borrowed', created: start - day * 6, due: start + day * 8 },
  { id: 'SL-2E2849A3', student, book: 'BK-003', copy: 'BK-003-1', status: 'Returned', created: start - day * 24, due: start - day * 10, returned: start - day * 12 },
  { id: 'SL-11DE569B', student: 'SL-2025-116', book: 'BK-005', copy: 'BK-005-2', status: 'Borrowed', created: start - day * 18, due: start - day * 4 },
]
const initialMembers: Member[] = [
  { id: student, name: 'Alex Morgan', role: 'Student' },
  { id: 'SL-2025-116', name: 'Riley Chen', role: 'Student' },
  { id: 'ST-001', name: 'Jamie Brooks', role: 'Librarian' },
  { id: 'ST-002', name: 'Jordan Patel', role: 'Administrator' },
]
const initialNotices: Notice[] = [
  { id: 'sample-1', student, title: 'Ready for collection', text: `${initialBooks[3].title} is at the circulation desk.`, date: start - day * .3 },
  { id: 'sample-2', student, title: 'Return due soon', text: `${initialBooks[4].title} is due ${shortDate(start + day * 3)}.`, date: start - day },
]
const links: Record<Page, typeof BookOpen> = {
  Overview: LayoutDashboard, 'Book catalogue': LibraryBig, 'My reservations': Bookmark, 'My loans': BookCopy,
  'Borrowing history': History, 'Digital library ID': QrCode, Notifications: Bell, Inventory: LibraryBig,
  Circulation: ListChecks, 'Verify a code': QrCode, Members: Users, Reports: ChartNoAxesColumnIncreasing, Settings, Help: CircleHelp,
}
const nav: Record<Role, [string, Page[]][]> = {
  Student: [['LIBRARY', ['Overview', 'Book catalogue']], ['MY LIBRARY', ['My reservations', 'My loans', 'Borrowing history', 'Digital library ID']]],
  Librarian: [['WORKSPACE', ['Overview', 'Book catalogue', 'Inventory', 'Circulation', 'Verify a code']], ['MANAGEMENT', ['Members', 'Reports']]],
  Administrator: [['WORKSPACE', ['Overview', 'Book catalogue', 'Reports']], ['MANAGEMENT', ['Members', 'Settings']]],
}
const panel = 'rounded-2xl border border-line bg-white dark:border-white/12 dark:bg-[#221e34]'
const subtle = 'text-muted dark:text-[#c3bbd6]'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold'
const primary = `${button} bg-[#6039c6] text-white hover:bg-[#4c29ad]`
const secondary = `${button} border border-line bg-white text-ink hover:bg-[#f5f0ff] dark:border-white/15 dark:bg-[#2c2541] dark:text-white dark:hover:bg-[#372b54]`
const field = 'min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink placeholder:text-muted dark:border-white/15 dark:bg-[#2c2541] dark:text-white dark:placeholder:text-[#c3bbd6]'
const iconButton = 'relative grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-[#f1ebfc] hover:text-brand dark:text-[#d1c8e4] dark:hover:bg-white/10'
const isHold = (t: Transaction) => t.status === 'Reserved' || t.status === 'Borrowed'
const copiesFree = (book: Book, list: Transaction[]) => book.copies.filter(copy => !list.some(t => t.copy === copy && isHold(t)))

function HeroArtwork() {
  return <svg aria-hidden="true" viewBox="0 0 520 250" className="h-full w-full overflow-visible">
    <defs>
      <linearGradient id="heroGlow"><stop stopColor="#b696ff" stopOpacity=".08"/><stop offset="1" stopColor="#c2aaff" stopOpacity=".3"/></linearGradient>
      <linearGradient id="bookPurple" x2="1" y2="1"><stop stopColor="#bd9aff"/><stop offset="1" stopColor="#8253dc"/></linearGradient>
      <pattern id="heroDots" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="#e5d6ff" opacity=".4"/></pattern>
    </defs>
    <ellipse cx="293" cy="139" rx="178" ry="107" fill="url(#heroGlow)" transform="rotate(-17 293 139)"/>
    <ellipse cx="295" cy="136" rx="204" ry="82" fill="none" stroke="#eadcff" strokeOpacity=".36" strokeDasharray="5 7" transform="rotate(-19 295 136)"/>
    <path d="M381 35h103v93H381zM67 160h85v75H67z" fill="url(#heroDots)"/>
    <ellipse cx="286" cy="215" rx="120" ry="16" fill="#31136e" opacity=".32"/>
    <g transform="translate(167 151) rotate(7 120 30)">
      <path d="M7 12 172 0l63 15v37L66 71 7 55Q0 52 0 44V22q0-6 7-10Z" fill="#3b1a85"/>
      <path d="m65 41 164-19v24L65 65 11 51q-5-2-5-7V28Z" fill="#f1e9ff"/>
      <path d="m65 45 163-19M65 52l163-19M65 59l163-19" stroke="#b9a2ee" fill="none"/>
      <path d="M8 12 173 0l62 15L65 37 5 23q-6-4 3-11Z" fill="#a478f4"/>
      <path d="M171 7 33 18l31 9L199 14Z" fill="none" stroke="#d9c2ff" strokeWidth="2"/>
    </g>
    <g transform="translate(145 122) rotate(-9 125 30)">
      <path d="m12 9 172-5 68 17v34L76 67 10 49q-9-2-9-11V20q0-7 11-11Z" fill="#cc724b"/>
      <path d="m76 39 171-13v23L76 62 12 45q-6-2-6-7V24Z" fill="#fff1de"/>
      <path d="m76 44 168-13M76 50l168-13M76 56l168-13" stroke="#ddb396"/>
      <path d="M12 9 185 1l67 20L76 34 7 21q-10-5 5-12Z" fill="#f7b780"/>
    </g>
    <g transform="translate(186 91) rotate(9 104 33)">
      <path d="M7 11 150 0l58 13v29L63 62 8 48q-8-3-8-9V19q0-5 7-8Z" fill="#5141a0"/>
      <path d="m64 34 139-16v20L64 56 8 44q-4-2-4-6V22Z" fill="#f5eaff"/>
      <path d="m64 39 139-16M64 45l139-17M64 51l139-17" stroke="#bdaceb"/>
      <path d="M7 11 150 0l58 13L64 31 4 21q-8-3 3-10Z" fill="url(#bookPurple)"/>
      <path d="m147 5-111 9 29 6 114-10Z" fill="none" stroke="#e2d1ff" strokeWidth="1.5"/>
      <path d="m149 36 13-2v23l-6-5-7 7Z" fill="#fcd28e"/>
    </g>
    <g transform="translate(282 22) rotate(13 39 33)">
      <path d="M38 17C27 5 16 3 2 5l4 44c14-1 25 2 34 12 9-9 21-12 35-11l2-44C61 4 49 7 38 17Z" fill="#402079"/>
      <path d="M38 13C26 3 17 1 3 2l5 43c13-2 23 2 32 11 8-9 19-12 33-12l4-42C62 1 50 5 38 13Z" fill="#faf0ff"/>
      <path d="m38 13 2 43M13 13q12 0 20 8m-19 0q10 0 19 7m-18 1q10 0 19 7m11-14q10-7 22-8m-21 15q10-7 20-8m-20 15q10-7 19-7" fill="none" stroke="#af91e5" strokeWidth="2" strokeLinecap="round"/>
    </g>
    <g fill="#ffdda1"><path d="m132 66 4 10 10 4-10 4-4 10-4-10-10-4 10-4Zm280 26 4 10 10 4-10 4-4 10-4-10-10-4 10-4Zm-9 104 3 6 6 3-6 3-3 6-3-6-6-3 6-3Z"/><circle cx="224" cy="55" r="3"/><circle cx="441" cy="161" r="3"/></g>
    <g fill="#e7d4ff"><path d="m379 45 3 7 7 3-7 3-3 7-3-7-7-3 7-3Zm-216 68 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/><circle cx="113" cy="155" r="4"/><circle cx="458" cy="68" r="3"/></g>
  </svg>
}

function Cover({ book }: { book: Book }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [book.cover])
  const p = palette[book.art % palette.length]
  if (book.cover && !failed) return <img src={book.cover} alt={`Cover of ${book.title}, ${gradeLabel(book.grade)}`} onError={() => setFailed(true)} className="h-full w-full object-contain"/>
  return <div aria-hidden="true" style={{ backgroundColor: p.bg, color: p.ink }} className="relative flex h-full w-full flex-col items-center overflow-hidden px-2 pt-[13%] text-center shadow-[inset_4px_0_0_#0002,inset_6px_0_0_#fff3]">
    <div className="absolute inset-[7%] rounded-t-full border border-current opacity-25"/>
    {book.author === 'Extreme Series' && <span className="relative z-10 text-xs leading-tight font-black uppercase italic" style={{ color: p.accent }}>Extreme</span>}
    <span className="relative z-10 mt-0.5 max-w-full truncate text-sm leading-tight font-extrabold tracking-tight">{book.subject || book.title}</span>
    <svg viewBox="0 0 100 100" className="absolute inset-x-[6%] bottom-[10%] w-[88%]" fill="none" stroke={p.accent} strokeWidth="1.4">
      {book.art % 6 === 0 ? <><circle cx="52" cy="64" r="27" fill={p.art}/><ellipse cx="52" cy="64" rx="36" ry="9" transform="rotate(-25 52 64)"/><path d="m47 69 5-23 5 23m-4-16 19 4-6-7" strokeWidth="2"/><circle cx="52" cy="41" r="5" fill={p.accent}/></> :
       book.art % 6 === 1 ? <><circle cx="50" cy="60" r="26" fill={p.art}/><ellipse cx="50" cy="60" rx="39" ry="11" transform="rotate(-32 50 60)"/><ellipse cx="50" cy="60" rx="35" ry="13" transform="rotate(39 50 60)"/><path d="M50 35v50m-25-25h50" opacity=".5"/></> :
       book.art % 6 === 2 ? <><path d="M21 84V53q0-23 29-23t29 23v31Z" fill={p.art}/><path d="M30 83V54a20 20 0 0 1 40 0v29M50 35v48M30 57h40M15 84h70"/><path d="M26 82 17 51m5 15-9-6m61 22 9-31m-5 15 9-6"/></> :
       book.art % 6 === 3 ? <><path d="m7 83 28-42 12 17 18-28 28 53Z" fill={p.art}/><path d="m23 59 12-18 11 16-10-5-8 7m27-14 10-15 13 19-12-7-6 6M10 86h80"/><circle cx="41" cy="32" r="8"/></> :
       <><circle cx="50" cy="60" r="26" fill={p.art}/><path d="M50 87V43m0 15c-14 0-17-9-17-14 9 1 15 5 17 14Zm0 13c14 0 17-9 17-14-9 1-15 5-17 14Z" strokeWidth="2"/></>}
      <path d="m16 34 2 4 4 2-4 2-2 4-2-4-4-2 4-2Zm68 6 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill={p.accent} stroke="none"/>
    </svg>
    <span className="absolute inset-x-1 bottom-[6%] truncate text-xs leading-none font-bold">{gradeLabel(book.grade)}</span>
  </div>
}

function Tag({ children, tone = 'purple' }: { children: ReactNode; tone?: 'purple' | 'green' | 'orange' | 'gray' }) {
  return <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${{
    purple: 'bg-[#efe8ff] text-[#553299]', green: 'bg-[#e4f5eb] text-[#216443]', orange: 'bg-[#fff0df] text-[#854318]', gray: 'bg-[#eeedf3] text-[#524a65]',
  }[tone]}`}>{children}</span>
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => { if (el?.open) el.close() }
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[min(92vw,540px)] overflow-y-auto rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-[#21163f]/55 dark:bg-[#221e34] dark:text-white">
    <div className="p-5 sm:p-6"><div className="mb-4 flex items-center justify-between gap-3"><h2 id="dialog-title" className="text-xl font-extrabold">{title}</h2><button aria-label="Close dialog" onClick={close} className={iconButton}><X size={20}/></button></div>{children}</div>
  </dialog>
}

function QR({ code }: { code: string }) {
  const [result, setResult] = useState<{ code: string; url?: string }>()
  useEffect(() => {
    let live = true
    QRCode.toDataURL(code, { width: 230, margin: 2 }).then(url => { if (live) setResult({ code, url }) }, () => { if (live) setResult({ code }) })
    return () => { live = false }
  }, [code])
  return <div className="grid justify-items-center gap-3 text-center">
    {result?.code === code && result.url ? <img className="rounded-xl border border-line" width="230" height="230" src={result.url} alt={`QR code for ${code}`}/> : <p className={subtle}>{result?.code === code ? 'QR unavailable. Use the reference below.' : 'Generating QR codeâ€¦'}</p>}
    <p className="break-all font-mono text-base font-bold">{code}</p>
    <p className={`text-sm ${subtle}`}>Show this code or read the reference to the librarian.</p>
  </div>
}

function BookForm({ book, save }: { book?: Book; save: (value: Book) => void }) {
  const [cover, setCover] = useState(book?.cover)
  const [error, setError] = useState('')
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const values = Object.fromEntries(['title', 'author', 'category', 'subject', 'grade', 'isbn', 'condition', 'description'].map(k => [k, String(data.get(k) ?? '').trim()])) as Pick<Book, 'title' | 'author' | 'category' | 'subject' | 'grade' | 'isbn' | 'condition' | 'description'>
    if (!values.title || !values.author || !values.category) return setError('Title, author, and category are required.')
    const id = book?.id ?? makeId().replace('SL-', 'BK-')
    const previous = book?.copies ?? []
    const copies = [...previous, ...Array.from({ length: Number(data.get('copies')) }, (_, i) => `${id}-${previous.length + i + 1}`)]
    save({ id, ...values, art: book?.art ?? 0, cover, copies })
  }
  return <form onSubmit={submit} className="grid gap-3">
    <div className="grid gap-3 sm:grid-cols-2">{([['title', 'Title'], ['author', 'Author / series'], ['category', 'Category'], ['subject', 'Subject'], ['isbn', 'ISBN'], ['condition', 'Condition']] as const).map(([key, label]) =>
      <label key={key} className="grid gap-1 text-sm font-bold">{label}<input name={key} className={field} defaultValue={book?.[key] ?? (key === 'condition' ? 'Good' : '')} required={['title', 'author', 'category'].includes(key)}/></label>)}
      <label className="grid gap-1 text-sm font-bold">Grade level<select name="grade" className={field} defaultValue={book?.grade ?? ''} required><option value="" disabled>Select grade level</option>{gradeOptions.map(level => <option key={level} value={level}>{gradeLabel(level)}</option>)}</select></label>
      <label className="grid gap-1 text-sm font-bold">{book ? 'Register additional copies' : 'Individual copies'}<input name="copies" type="number" min={book ? 0 : 1} max={100} className={field} defaultValue={book ? 0 : 1} required/></label>
    </div>
    <label className="grid gap-1 text-sm font-bold">Description<textarea name="description" className={`${field} py-2`} rows={2} defaultValue={book?.description}/></label>
    <label className="grid gap-1 text-sm font-bold">Upload cover (optional)<input type="file" accept="image/*" className={`${field} py-2`} onChange={e => {
      const file = e.target.files?.[0]
      if (!file) return
      if (!file.type.startsWith('image/') || file.size > 5_000_000) { setError('Choose an image under 5 MB.'); e.target.value = ''; return }
      const reader = new FileReader()
      reader.onload = () => { setCover(String(reader.result)); setError('') }
      reader.onerror = () => setError('The cover could not be read.')
      reader.readAsDataURL(file)
    }}/></label>
    {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    <button className={primary} type="submit">Save book</button>
  </form>
}

function App() {
  const [role, setRole] = useState<Role>('Student')
  const [page, setPage] = useState<Page>('Overview')
  const [books, setBooks] = useState(initialBooks)
  const [transactions, setTransactions] = useState(initialTransactions)
  const [members, setMembers] = useState(initialMembers)
  const [notices, setNotices] = useState(initialNotices)
  const [config, setConfig] = useState<Config>({ school: 'Westbridge Academy', loanDays: 14, holdDays: 3 })
  const [now, setNow] = useState(start)
  const [dark, setDark] = useState(false)
  const [sidebar, setSidebar] = useState(false)
  const [modal, setModal] = useState<Modal>()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All categories')
  const [grade, setGrade] = useState('')
  const [availableOnly, setAvailableOnly] = useState(false)
  const [sort, setSort] = useState('Featured')
  const [scan, setScan] = useState('')
  const [verified, setVerified] = useState('')
  const [flash, setFlash] = useState('')
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const hydrated = useRef(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const profileRef = useRef<HTMLDetailsElement>(null)

  useEffect(() => {
    loadState().then(s => {
      if (s && s.books && s.transactions && s.members && s.notices && s.config) {
        setBooks(s.books); setTransactions(s.transactions); setMembers(s.members); setNotices(s.notices); setConfig(s.config)
      }
    }).finally(() => { hydrated.current = true; setLoading(false) })
  }, [])
  useEffect(() => {
    if (!hydrated.current) return
    setSyncing(true)
    const t = window.setTimeout(() => { saveState({ books, transactions, members, notices, config }).finally(() => setSyncing(false)) }, 400)
    return () => window.clearTimeout(t)
  }, [books, transactions, members, notices, config])
  const current = members.find(m => m.id === (role === 'Student' ? student : role === 'Librarian' ? 'ST-001' : 'ST-002'))!
  const mine = transactions.filter(t => t.student === student)
  const loans = mine.filter(t => t.status === 'Borrowed')
  const holds = mine.filter(t => t.status === 'Reserved')
  const history = mine.filter(t => ['Returned', 'Cancelled', 'Expired', 'Rejected'].includes(t.status))
  const unread = notices.filter(n => n.student === student && !n.read).length
  const bookFor = (id: string) => books.find(b => b.id === id)
  const nameFor = (id: string) => members.find(m => m.id === id)?.name ?? id

  useEffect(() => {
    document.title = 'SmartLib â€” School Library'
    document.documentElement.lang = 'en'
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    const focus = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) { e.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener('keydown', focus)
    return () => { window.clearInterval(timer); window.removeEventListener('keydown', focus) }
  }, [])
  useEffect(() => {
    if (!flash) return
    const timer = window.setTimeout(() => setFlash(''), 3800)
    return () => window.clearTimeout(timer)
  }, [flash])

  function notify(person: string, title: string, text: string, id = makeId()) {
    setNotices(previous => previous.some(n => n.id === id) ? previous : [{ id, title, text, student: person, date: Date.now() }, ...previous])
  }
  function promote(list: Transaction[], bookId: string, at: number): Transaction[] {
    const book = bookFor(bookId)
    if (!book) return list
    const free = copiesFree(book, list)
    const waiting = list.filter(t => t.book === bookId && t.status === 'Waitlisted').sort((a, b) => a.created - b.created)
    const promoted = new Map(waiting.slice(0, free.length).map((t, i) => [t.id, free[i]]))
    return list.map(t => {
      const copy = promoted.get(t.id)
      if (!copy) return t
      notify(t.student, 'Waiting-list update', `${book.title} is now ready for collection.`)
      return { ...t, copy, status: 'Reserved', expires: at + config.holdDays * day }
    })
  }
  useEffect(() => {
    const expired = transactions.filter(t => t.status === 'Reserved' && (t.expires ?? Infinity) <= now)
    if (expired.length) {
      const ids = new Set(expired.map(t => t.id))
      let next: Transaction[] = transactions.map(t => ids.has(t.id) ? { ...t, status: 'Expired' } : t)
      for (const t of expired) notify(t.student, 'Reservation expired', `${bookFor(t.book)?.title ?? 'Your book'} was released.`, `${t.id}-expired`)
      for (const id of new Set(expired.map(t => t.book))) next = promote(next, id, now)
      setTransactions(next)
    }
    for (const t of transactions) {
      if (t.status !== 'Borrowed' || !t.due) continue
      const title = bookFor(t.book)?.title ?? 'Your book'
      if (t.due < now) notify(t.student, 'Book overdue', `${title} was due ${shortDate(t.due)}.`, `${t.id}-overdue`)
      else if (t.due - now <= 3 * day && t.id !== 'SL-68BA41D0') notify(t.student, 'Return due soon', `${title} is due ${shortDate(t.due)}.`, `${t.id}-due`)
    }
  // Reconcile timers when the clock or circulation data changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, transactions, books, config.holdDays])

  function navigate(target: Page) { setPage(target); setSidebar(false); if (target !== 'Book catalogue') setQuery('') }
  function changeRole(next: Role) { setRole(next); setVerified(''); setScan(''); navigate('Overview'); if (profileRef.current) profileRef.current.open = false }
  function reserve(book: Book) {
    if (role !== 'Student' || mine.some(t => t.book === book.id && (isHold(t) || t.status === 'Waitlisted'))) return
    const copy = copiesFree(book, transactions)[0]
    const id = makeId()
    const created = Date.now()
    setTransactions([{ id, book: book.id, student, copy, status: copy ? 'Reserved' : 'Waitlisted', created, expires: copy ? created + config.holdDays * day : undefined }, ...transactions])
    notify(student, copy ? 'Reservation confirmed' : 'Added to the waiting list', copy ? `${book.title} is ready for collection until ${shortDate(created + config.holdDays * day)}.` : `Weâ€™ll let you know when a copy of ${book.title} is ready.`)
    setFlash(copy ? 'Book reserved. Your pickup code is ready.' : 'You joined the waiting list.')
    setModal(copy ? { kind: 'qr', title: 'Reservation pickup code', code: id } : undefined)
  }
  function update(t: Transaction, status: Transaction['status']) {
    const at = Date.now()
    let next = transactions.map(item => item.id === t.id ? { ...item, status, due: status === 'Borrowed' ? at + config.loanDays * day : item.due, returned: status === 'Returned' ? at : item.returned } : item)
    if (['Returned', 'Cancelled', 'Rejected'].includes(status)) next = promote(next, t.book, at)
    setTransactions(next)
    if (status !== 'Cancelled') notify(t.student, { Borrowed: 'Book collected', Returned: 'Return recorded', Rejected: 'Reservation rejected' }[status as 'Borrowed' | 'Returned' | 'Rejected'] ?? 'Reservation updated', bookFor(t.book)?.title ?? t.book)
    setFlash(`Status updated: ${status.toLowerCase()}.`)
  }
  function saveBook(value: Book) {
    const exists = books.some(b => b.id === value.id)
    const next = exists ? books.map(b => b.id === value.id ? value : b) : [...books, value]
    setBooks(next)
    const waiting = transactions.filter(t => t.book === value.id && t.status === 'Waitlisted').sort((a, b) => a.created - b.created)
    const free = copiesFree(value, transactions)
    if (waiting.length && free.length) {
      const allocations = new Map(waiting.slice(0, free.length).map((t, i) => [t.id, free[i]]))
      setTransactions(transactions.map(t => allocations.has(t.id) ? { ...t, copy: allocations.get(t.id), status: 'Reserved', expires: Date.now() + config.holdDays * day } : t))
      waiting.slice(0, free.length).forEach(t => notify(t.student, 'Waiting-list update', `${value.title} is ready for collection.`))
    }
    setModal(undefined); setFlash('Book saved.')
  }

  function SectionTitle({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
    return <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><div><h2 className="text-xl font-extrabold tracking-[-.035em] sm:text-[22px]">{title}</h2>{note && <p className={`mt-1 text-sm ${subtle}`}>{note}</p>}</div>{action}</div>
  }
  function Empty({ text }: { text: string }) {
    return <div className={`${panel} grid justify-items-center gap-2 px-5 py-10 text-center text-sm ${subtle}`}><BookOpen size={25} className="text-brand dark:text-[#c2a7ff]"/>{text}</div>
  }
  function BookCard({ book }: { book: Book }) {
    const count = copiesFree(book, transactions).length
    return <button onClick={() => setModal({ kind: 'book', book })} className={`${panel} group min-w-0 overflow-hidden text-left hover:border-[#bda8ed] hover:shadow-sm`}>
      <div className="relative grid h-[153px] place-items-center overflow-hidden bg-[#f3effa] sm:h-[166px]" style={{ backgroundColor: `${palette[book.art % 6].art}36` }}>
        <div className="h-[126px] w-[89px] rotate-[-5deg] overflow-hidden rounded-[2px_5px_5px_2px] shadow-[5px_8px_13px_#241c4040] transition-transform group-hover:rotate-0 sm:h-[139px] sm:w-[98px]"><Cover book={book}/></div>
      </div>
      <div className="p-3 sm:p-3.5"><p className="mb-1 line-clamp-1 text-xs font-bold tracking-[.08em] text-brand uppercase dark:text-[#cebaff]">{book.category}</p>
        <h3 className="truncate text-sm font-extrabold" title={book.title}>{book.title}</h3>
        <p className={`mt-1 text-sm ${subtle}`}>{gradeLabel(book.grade)}</p>
        <div className="mt-3"><Tag tone={count ? 'green' : 'orange'}><span className="size-1.5 rounded-full bg-current"/>{count ? `${count} available` : 'Waitlist'}</Tag></div>
      </div>
    </button>
  }
  function Transactions({ items, staff = false }: { items: Transaction[]; staff?: boolean }) {
    if (!items.length) return <Empty text="No records to show here yet."/>
    return <div className={`${panel} divide-y divide-line dark:divide-white/12`}>{items.map(t => {
      const overdue = t.status === 'Borrowed' && (t.due ?? Infinity) < now
      const book = bookFor(t.book)
      return <article key={t.id} className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#efe8ff] text-brand"><BookOpen size={20}/></span>
        <div className="min-w-[150px] flex-1"><h3 className="text-sm font-extrabold">{book?.title ?? t.book}</h3><p className={`mt-1 text-sm ${subtle}`}>{staff ? `${nameFor(t.student)} Â· ` : ''}{t.id}{staff && t.copy ? ` Â· ${t.copy}` : ''}</p><p className={`mt-1 text-sm ${subtle}`}>{t.status === 'Reserved' ? `Collect by ${date(t.expires)}` : t.status === 'Borrowed' ? `Due ${date(t.due)}` : t.status === 'Returned' ? `Returned ${date(t.returned)}` : date(t.created)}</p></div>
        <Tag tone={overdue ? 'orange' : t.status === 'Borrowed' || t.status === 'Returned' ? 'green' : t.status === 'Reserved' ? 'purple' : 'gray'}>{overdue ? 'Overdue' : t.status}</Tag>
        {!staff && role === 'Student' && (t.status === 'Reserved' || t.status === 'Waitlisted') && <div className="flex flex-wrap gap-2">
          {t.status === 'Reserved' && <button className={secondary} onClick={() => setModal({ kind: 'qr', title: 'Reservation pickup code', code: t.id })}><QrCode size={16}/> View code</button>}
          <button className={secondary} onClick={() => update(t, 'Cancelled')}>Cancel</button>
        </div>}
        {staff && role === 'Librarian' && t.status === 'Reserved' && <div className="flex flex-wrap gap-2"><button className={secondary} onClick={() => update(t, 'Rejected')}>Reject</button><button className={primary} onClick={() => update(t, 'Borrowed')}>Confirm collection</button></div>}
        {staff && role === 'Librarian' && t.status === 'Borrowed' && <button className={primary} onClick={() => update(t, 'Returned')}>Record return</button>}
        {staff && role === 'Librarian' && t.status === 'Waitlisted' && <button className={secondary} onClick={() => update(t, 'Cancelled')}>Remove from queue</button>}
      </article>
    })}</div>
  }
  const activeLoans = transactions.filter(t => t.status === 'Borrowed')
  const availableCount = books.reduce((sum, b) => sum + copiesFree(b, transactions).length, 0)
  const overdueCount = activeLoans.filter(t => (t.due ?? Infinity) < now).length
  const activeHolds = transactions.filter(t => t.status === 'Reserved').length
  const studentStats = [
    { label: 'Books borrowed', value: loans.length, caption: 'Currently on loan', icon: BookOpen, bg: 'bg-[#eee8ff] text-[#6039c6]', target: 'My loans' },
    { label: 'Active reservations', value: holds.length, caption: 'Ready for collection', icon: Bookmark, bg: 'bg-[#fff0e1] text-[#a14d25]', target: 'My reservations' },
    { label: 'Due soon', value: loans.filter(t => t.due && t.due >= now && t.due - now <= 3 * day).length, caption: 'In the next 3 days', icon: Clock3, bg: 'bg-[#e0f5f2] text-[#176e64]', target: 'My loans' },
    { label: 'Books read', value: mine.filter(t => t.status === 'Returned').length, caption: 'Returned to the library', icon: History, bg: 'bg-[#e8eeff] text-[#345bb0]', target: 'Borrowing history' },
  ] as const
  const staffStats = [
    { label: 'Registered titles', value: books.length, caption: 'Books in the catalogue', icon: LibraryBig, bg: 'bg-[#eee8ff] text-[#6039c6]', target: 'Book catalogue' },
    { label: 'Available copies', value: availableCount, caption: 'Ready to reserve', icon: BookCopy, bg: 'bg-[#e0f5f2] text-[#176e64]', target: 'Book catalogue' },
    { label: 'Borrowed copies', value: activeLoans.length, caption: `${overdueCount} overdue`, icon: BookOpen, bg: 'bg-[#fff0e1] text-[#a14d25]', target: role === 'Librarian' ? 'Circulation' : 'Reports' },
    { label: 'Active reservations', value: activeHolds, caption: 'Awaiting collection', icon: Bookmark, bg: 'bg-[#e8eeff] text-[#345bb0]', target: role === 'Librarian' ? 'Circulation' : 'Reports' },
  ] as const
  function Stats({ staff = false }: { staff?: boolean }) {
    return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">{(staff ? staffStats : studentStats).map(({ label, value, caption, icon: Icon, bg, target }) =>
      <button key={label} onClick={() => navigate(target)} className={`${panel} group relative min-w-0 p-3.5 text-left hover:border-[#c7b4ec] sm:p-4`}>
        <div className="flex items-center gap-2.5"><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${bg}`}><Icon size={19}/></span><span className="font-display text-[26px] leading-none font-extrabold">{value}</span><ChevronRight size={16} className={`ml-auto shrink-0 ${subtle}`}/></div>
        <p className="mt-2.5 text-sm font-bold">{label}</p><p className={`mt-0.5 text-sm ${subtle}`}>{caption}</p>
      </button>)}</div>
  }
  function Activity() {
    const activity = mine.slice().sort((a, b) => (b.returned ?? b.created) - (a.returned ?? a.created)).slice(0, 3)
    return <div className={`${panel} overflow-hidden`}><div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3 dark:border-white/12"><h2 className="text-base font-extrabold">Recent activity</h2><button className={`${iconButton} text-brand dark:text-[#d2beff]`} aria-label="View borrowing history" onClick={() => navigate('Borrowing history')}><ArrowRight size={18}/></button></div>
      <div className="divide-y divide-line px-4 dark:divide-white/12">{activity.map(t => {
        const icon = t.status === 'Reserved' ? Bookmark : t.status === 'Returned' ? Check : BookOpen
        const Icon = icon
        return <div key={t.id} className="flex gap-3 py-3.5"><span className={`grid size-9 shrink-0 place-items-center rounded-xl ${t.status === 'Reserved' ? 'bg-[#efe8ff] text-brand' : 'bg-[#e5f5ef] text-[#246b55]'}`}><Icon size={17}/></span><div className="min-w-0 flex-1"><p className="text-sm font-bold">{t.status === 'Reserved' ? 'Reservation ready' : t.status === 'Borrowed' ? 'Book borrowed' : t.status === 'Returned' ? 'Book returned' : t.status}</p><p className={`mt-0.5 truncate text-sm ${subtle}`}>{bookFor(t.book)?.title}</p></div><time className={`shrink-0 pt-0.5 text-sm ${subtle}`}>{shortDate(t.returned ?? t.created)}</time></div>
      })}</div>
    </div>
  }
  function Reports() {
    const borrowed = transactions.filter(t => t.status === 'Borrowed' || t.status === 'Returned')
    const range = Array.from({ length: 6 }, (_, i) => {
      const today = new Date(now)
      const month = new Date(today.getFullYear(), today.getMonth() - 5 + i, 1)
      return { label: new Intl.DateTimeFormat('en', { month: 'short' }).format(month), count: borrowed.filter(t => { const d = new Date(t.created); return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth() }).length }
    })
    const ranked = books.map(b => ({ name: b.title, category: b.category, count: borrowed.filter(t => t.book === b.id).length })).filter(b => b.count > 0).sort((a, b) => b.count - a.count)
    const categories = [...new Set(ranked.map(b => b.category))].map(name => ({ name, count: ranked.filter(b => b.category === name).reduce((n, b) => n + b.count, 0) })).sort((a, b) => b.count - a.count)
    return <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <section className={`${panel} p-5`}><SectionTitle title="Monthly borrowing" note="Loans started in the last six months"/><div className="grid grid-cols-6 gap-2">{range.map(m => <div key={m.label} className="grid justify-items-center gap-2 text-xs font-bold"><div className="flex h-36 w-full max-w-14 flex-col justify-end rounded-t-lg bg-[#f3edff] dark:bg-[#393052]"><span className="text-center text-brand dark:text-[#e5d8ff]">{m.count}</span><div className="rounded-t-md bg-[#7953d5]" style={{ height: `${m.count / Math.max(...range.map(x => x.count), 1) * 110 + 3}px` }}/></div>{m.label}</div>)}</div></section>
      <section className={`${panel} grid gap-4 p-5`}>{([['Most borrowed books', ranked], ['Popular categories', categories]] as const).map(([title, rows]) => <div key={title}><h3 className="mb-2 text-base font-extrabold">{title}</h3>{rows.length ? rows.slice(0, 3).map(r => <div key={r.name} className={`flex justify-between gap-3 border-b border-line py-2 text-sm dark:border-white/12 ${subtle}`}><span>{r.name}</span><b>{r.count}</b></div>) : <p className={`text-sm ${subtle}`}>No borrowing data yet.</p>}</div>)}</section>
    </div>
  }

  const categories = [...new Set(books.map(b => b.category))].sort()
  const terms = query.trim().toLowerCase().replace(/\bextream\b/g, 'extreme').split(/\s+/).filter(Boolean)
  const shownBooks = books.filter(b => {
    const grades = highSchoolGrades.filter(level => coversGrade(b.grade, level))
    const keywords = [b.title, b.author, b.category, b.subject, gradeLabel(b.grade), b.isbn, ...grades.map(gradeLabel)].join(' ').toLowerCase()
    return terms.every(term => keywords.includes(term)) && (category === 'All categories' || b.category === category) && (!grade || grades.includes(grade)) && (!availableOnly || copiesFree(b, transactions).length > 0)
  })
  if (sort === 'Title Aâ€“Z') shownBooks.sort((a, b) => a.title.localeCompare(b.title))
  if (sort === 'Most available') shownBooks.sort((a, b) => copiesFree(b, transactions).length - copiesFree(a, transactions).length)
  const verifiedMember = members.find(m => m.id === verified && m.role === 'Student')
  const verifiedReservation = transactions.find(t => t.id === verified && t.status === 'Reserved')

  return <div className={`${dark ? 'dark' : ''} min-h-dvh`}>
    <div className="min-h-dvh bg-[#f8f8fc] text-ink dark:bg-[#171425] dark:text-[#fbf8ff]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-white focus:p-3 focus:text-brand">Skip to content</a>
      {sidebar && <button className="fixed inset-0 z-30 bg-[#19102e]/50 lg:hidden" aria-label="Close navigation" onClick={() => setSidebar(false)}/>}
      <aside aria-label="Library navigation" className={`fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col overflow-y-auto border-r border-line bg-white px-4 transition-transform dark:border-white/12 dark:bg-[#221e34] ${sidebar ? 'visible translate-x-0' : 'invisible -translate-x-full'} lg:visible lg:translate-x-0`}>
        <button className="flex min-h-[76px] items-center gap-3 px-2 text-left" onClick={() => navigate('Overview')}>
          <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[#6842cf] text-white shadow-[0_3px_8px_#5936b43d]"><BookOpen size={22} strokeWidth={2.3}/></span>
          <span><span className="block font-display text-[22px] leading-none font-extrabold tracking-[-.06em]">Smart<span className="text-brand dark:text-[#c4a8ff]">Lib</span></span><span className={`mt-1 block text-sm ${subtle}`}>School Library</span></span>
        </button>
        <nav className="mt-5 flex-1">
          {nav[role].map(([label, pages]) => <div key={label} className="mb-7"><p className={`mb-2 px-3 text-sm font-bold tracking-[.075em] ${subtle}`}>{label}</p><div className="grid gap-1">{pages.map(target => {
            const Icon = links[target]
            return <button key={target} aria-current={page === target ? 'page' : undefined} onClick={() => navigate(target)} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-sm font-bold ${page === target ? 'bg-[#eee7fc] text-[#5532aa] dark:bg-[#3b2a60] dark:text-[#e8d9ff]' : `${subtle} hover:bg-[#f5f1fd] dark:hover:bg-white/10`}`}><Icon size={18} strokeWidth={1.9}/>{target}</button>
          })}</div></div>)}
        </nav>
        <div className="border-t border-line py-4 dark:border-white/12">
          <button onClick={() => navigate('Help')} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-bold ${subtle} hover:bg-[#f5f1fd] dark:hover:bg-white/10`}><CircleHelp size={18}/>Help &amp; support</button>
          <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-[#f6f2ff] p-3 dark:bg-[#302644]"><GraduationCap size={21} className="shrink-0 text-brand dark:text-[#d3bdff]"/><div className="min-w-0"><p className="truncate text-sm font-bold" title={config.school}>{config.school}</p><p className={`text-sm ${subtle}`}>Demo workspace</p></div></div>
        </div>
      </aside>
      <div className="lg:pl-[232px]">
        <header className="sticky top-0 z-20 border-b border-line bg-white dark:border-white/12 dark:bg-[#221e34]">
          <div className="mx-auto flex min-h-[70px] max-w-[1600px] items-center gap-1.5 px-3 sm:gap-3 sm:px-7 xl:px-8">
            <button className={`${iconButton} lg:hidden`} aria-label="Open navigation" aria-expanded={sidebar} onClick={() => setSidebar(!sidebar)}><Menu size={22}/></button>
            <div className="hidden shrink-0 items-center gap-2 text-sm sm:flex"><span className={subtle}>Library</span><ChevronRight size={13} className={subtle}/><span className="font-bold">{page}</span></div>
            <form className="relative ml-auto min-w-0 flex-1 sm:flex-none sm:w-64 lg:w-[290px]" onSubmit={e => { e.preventDefault(); navigate('Book catalogue') }}>
              <Search size={17} className={`pointer-events-none absolute top-3.5 left-3 ${subtle}`}/>
              <input ref={searchRef} type="search" value={query} onChange={e => { setQuery(e.target.value); setPage('Book catalogue') }} aria-label="Search books" placeholder="Search booksâ€¦" className={`${field} bg-[#f8f7fb] pl-9 sm:pr-14`}/>
              <kbd className={`pointer-events-none absolute right-2.5 top-2.5 hidden rounded-md border border-line px-1.5 py-0.5 text-xs font-bold sm:block dark:border-white/15 ${subtle}`}>Ctrl K</kbd>
            </form>
            <button className={iconButton} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setDark(!dark)}>{dark ? <Sun size={19}/> : <Moon size={19}/>}</button>
            {role === 'Student' && <button className={iconButton} aria-label={`Notifications, ${unread} unread`} onClick={() => navigate('Notifications')}><Bell size={19}/>{unread > 0 && <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-[#8051e0] ring-2 ring-white dark:ring-[#221e34]"/>}</button>}
            <details ref={profileRef} className="relative shrink-0">
              <summary aria-label={`Demo role: ${role}. Switch role`} className="flex min-h-11 list-none items-center gap-2 rounded-xl px-1.5 hover:bg-[#f6f2ff] dark:hover:bg-white/10 [&::-webkit-details-marker]:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#eedfff] text-sm font-extrabold text-[#60369c]">{current.name.split(' ').map(part => part[0]).slice(0, 2).join('')}</span>
                <span className="hidden text-left text-sm lg:block"><b className="block leading-tight">{current.name}</b><span className={subtle}>{role}</span></span><ChevronDown size={14} className={`hidden sm:block ${subtle}`}/>
              </summary>
              <div className={`${panel} absolute right-0 top-full mt-2 grid w-48 p-2 shadow-lg`}><p className={`px-2 py-1 text-sm font-bold ${subtle}`}>Preview a role</p>{(['Student', 'Librarian', 'Administrator'] as const).map(next => <button key={next} className={`flex min-h-11 items-center justify-between rounded-lg px-2 text-left text-sm hover:bg-[#f4effd] dark:hover:bg-white/10 ${next === role ? 'font-bold' : ''}`} onClick={() => changeRole(next)}>{next}{role === next && <Check size={16}/>}</button>)}</div>
            </details>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto max-w-[1600px] p-4 sm:p-7 xl:px-8">
          {page === 'Overview' && role === 'Student' &&
            <div className="grid gap-6">
              <section className="relative isolate min-h-[218px] overflow-hidden rounded-[21px] bg-gradient-to-r from-[#4e2aae] via-[#6239c7] to-[#7147d3] text-white">
                <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[52%] sm:block"><HeroArtwork/></div>
                <div className="relative max-w-[540px] p-6 sm:p-7 xl:px-8">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#3e2189] px-3 py-1 text-xs font-bold tracking-[.105em]"><Sparkles size={13}/> YOUR SCHOOL LIBRARY</span>
                  <h1 className="mt-3 font-display text-[29px] leading-[1.13] font-extrabold tracking-[-.055em] sm:text-[36px] xl:text-[41px]">Welcome back, {current.name.split(' ')[0]}!</h1>
                  <p className="mt-2 max-w-[335px] text-sm leading-relaxed text-[#f5ebff] sm:text-[15px]">Find Ethiopian high-school study guides, exam prep, and textbooks for Grades 9â€“12.</p>
                  <button onClick={() => navigate('Book catalogue')} className={`${button} mt-4 bg-white text-[#4e2b9f] hover:bg-[#f1e8ff]`}><BookOpen size={17}/> Explore catalogue <ArrowRight size={16}/></button>
                </div>
              </section>
              <section><SectionTitle title="At a glance" note="A snapshot of your library activity."/><Stats/></section>
              <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(278px,.42fr)]">
                <section className="min-w-0"><SectionTitle title="Featured study guides" note="Start with the Extreme Series." action={<button className={`${button} px-0 text-brand dark:text-[#d2beff]`} onClick={() => navigate('Book catalogue')}>View catalogue <ArrowRight size={16}/></button>}/>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{books.filter(b => b.author === 'Extreme Series').sort((a, b) => Number(Boolean(b.cover)) - Number(Boolean(a.cover))).slice(0, 4).map(b => <BookCard key={b.id} book={b}/>)}</div>
                </section>
                <aside aria-label="Your library activity" className="grid content-start gap-4 xl:pt-1"><Activity/>
                  <button className={`${panel} flex min-h-16 items-center gap-3 p-3.5 text-left hover:border-[#c7b4ec]`} onClick={() => navigate('Digital library ID')}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eee8ff] text-brand"><QrCode size={19}/></span><span className="flex-1"><b className="block text-sm">Your digital library ID</b><span className={`text-sm ${subtle}`}>Show at the circulation desk</span></span><ChevronRight size={17} className={subtle}/></button>
                </aside>
              </div>
            </div>}
          {page === 'Overview' && role !== 'Student' && <div className="grid gap-5">
            <section className="relative isolate overflow-hidden rounded-[21px] bg-gradient-to-r from-[#4e2aae] to-[#7147d3] p-7 text-white sm:p-9"><div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[48%] sm:block"><HeroArtwork/></div><div className="relative"><span className="text-sm font-bold uppercase tracking-widest">{role} workspace</span><h1 className="mt-2 text-3xl font-extrabold tracking-tight">Welcome, {current.name.split(' ')[0]}!</h1><p className="mt-2 text-sm text-[#f5ebff]">Hereâ€™s whatâ€™s happening at {config.school}.</p><button className={`${button} mt-4 bg-white text-brand`} onClick={() => navigate(role === 'Librarian' ? 'Circulation' : 'Reports')}>{role === 'Librarian' ? 'Manage circulation' : 'View reports'}<ArrowRight size={16}/></button></div></section>
            <Stats staff/><Reports/>
          </div>}
          {page !== 'Overview' && <div className="grid gap-5">
            <div><h1 className="text-[30px] font-extrabold tracking-[-.05em]">{page}</h1><p className={`mt-1 text-sm ${subtle}`}>{({
              'Book catalogue': 'Browse sample Ethiopian high-school study guides, exam prep, and textbooks for Grades 9â€“12.', Inventory: 'Manage titles, book conditions, and individually registered copies.',
              'My reservations': 'Track your pickup codes and waiting-list entries.', 'My loans': 'See what you have borrowed and when itâ€™s due.',
              'Borrowing history': 'Review your past returns and reservations.', 'Digital library ID': 'Use your school registration code at the library desk.',
              Notifications: 'Updates about reservations, loans, and waiting lists.', Circulation: 'Confirm physical pickups and returns, and manage the queue.',
              'Verify a code': 'Use a keyboard QR scanner or enter a code manually.', Members: 'Manage sample school accounts and assigned roles.',
              Reports: 'Review inventory and borrowing trends.', Settings: 'Configure the school and its circulation rules.', Help: 'Learn how to use this SmartLib preview.',
            } as Record<Exclude<Page, 'Overview'>, string>)[page]}</p></div>
            {page === 'Book catalogue' && <>
              <div className={`${panel} flex flex-wrap items-center gap-2.5 p-3`}>
                <label className="relative min-w-[160px] flex-1"><span className="sr-only">Filter books by keyword</span><Search size={17} className={`absolute top-3.5 left-3 ${subtle}`}/><input className={`${field} pl-9`} placeholder="Title, author, subject, gradeâ€¦" value={query} onChange={e => setQuery(e.target.value)}/></label>
                <label className={`${secondary} gap-2 px-3`}><SlidersHorizontal size={16}/><span className="sr-only">Category</span><select className="min-h-11 max-w-[145px] bg-transparent" value={category} onChange={e => setCategory(e.target.value)}>{['All categories', ...categories].map(c => <option key={c} className="text-ink">{c}</option>)}</select></label>
                <label className={`${secondary} gap-2 px-3`}><GraduationCap size={16}/><span className="sr-only">Filter by grade level</span><select className="min-h-11 bg-transparent" value={grade} onChange={e => setGrade(e.target.value)}><option value="" className="text-ink">All grades</option>{highSchoolGrades.map(level => <option key={level} value={level} className="text-ink">{gradeLabel(level)}</option>)}</select></label>
                <label className={`${secondary} gap-2 px-3`}><ArrowDownUp size={16}/><span className="sr-only">Sort books</span><select className="min-h-11 bg-transparent" value={sort} onChange={e => setSort(e.target.value)}>{['Featured', 'Title Aâ€“Z', 'Most available'].map(c => <option key={c} className="text-ink">{c}</option>)}</select></label>
                <label className={`${secondary} cursor-pointer px-3`}><input type="checkbox" checked={availableOnly} onChange={e => setAvailableOnly(e.target.checked)} className="size-4 accent-brand"/> Available only</label>
              </div>
              <p className={`text-sm ${subtle}`} aria-live="polite">{shownBooks.length} {shownBooks.length === 1 ? 'book' : 'books'}</p>
              {shownBooks.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">{shownBooks.map(b => <BookCard key={b.id} book={b}/>)}</div> : <Empty text="No books match these filters."/>}
            </>}
            {page === 'My reservations' && <Transactions items={mine.filter(t => t.status === 'Reserved' || t.status === 'Waitlisted')}/>}
            {page === 'My loans' && <Transactions items={loans}/>}
            {page === 'Borrowing history' && <Transactions items={history}/>}
            {page === 'Digital library ID' && <section className={`${panel} grid w-full max-w-md justify-items-center gap-4 p-6 text-center`}><span className="grid size-12 place-items-center rounded-xl bg-[#eee7fc] text-brand"><GraduationCap size={24}/></span><div><h2 className="text-xl font-extrabold">{current.name}</h2><p className={`text-sm ${subtle}`}>{config.school}</p></div><QR code={student}/></section>}
            {page === 'Notifications' && <div className="grid gap-3"><div><button className={secondary} disabled={!unread} onClick={() => setNotices(notices.map(n => n.student === student ? { ...n, read: true } : n))}><Check size={16}/> Mark all as read</button></div>
              <div className={`${panel} divide-y divide-line dark:divide-white/12`}>{notices.filter(n => n.student === student).map(n => <div key={n.id} className="flex flex-wrap items-center gap-3 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eee7fc] text-brand"><Bell size={18}/></span><div className="flex-1"><p className="text-sm font-extrabold">{n.title}</p><p className={`text-sm ${subtle}`}>{n.text}</p></div><span className={`text-sm ${subtle}`}>{shortDate(n.date)}</span>{!n.read && <button className={secondary} onClick={() => setNotices(notices.map(item => item.id === n.id ? { ...item, read: true } : item))}>Mark read</button>}</div>)}</div>
            </div>}
            {page === 'Inventory' && <><div><button className={primary} onClick={() => setModal({ kind: 'edit' })}><Plus size={18}/> Add book</button></div><div className={`${panel} divide-y divide-line dark:divide-white/12`}>{books.map(b => {
              const free = copiesFree(b, transactions)
              const borrowed = activeLoans.filter(t => t.book === b.id).length
              return <article className="flex flex-wrap items-center gap-4 p-4" key={b.id}><div className="h-16 w-12 shrink-0 overflow-hidden rounded"><Cover book={b}/></div><div className="min-w-[165px] flex-1"><h3 className="text-sm font-extrabold">{b.title}</h3><p className={`text-sm ${subtle}`}>{b.id} Â· {b.condition}</p><details className={`text-sm ${subtle}`}><summary className="min-h-11 content-center font-bold">Copy IDs</summary><p className="break-words">{b.copies.join(', ')}</p></details></div><div className="flex flex-wrap gap-2"><Tag tone="green">{free.length} available</Tag><Tag>{borrowed} borrowed</Tag><Tag tone="gray">{b.copies.length} total</Tag></div><button className={secondary} onClick={() => setModal({ kind: 'edit', book: b })}>Edit book</button></article>
            })}</div></>}
            {page === 'Circulation' && <><SectionTitle title="Active circulation" note={`${activeHolds} reservations Â· ${overdueCount} overdue`}/><Transactions staff items={transactions.filter(t => isHold(t) || t.status === 'Waitlisted')}/><SectionTitle title="Completed activity"/><Transactions staff items={transactions.filter(t => !isHold(t) && t.status !== 'Waitlisted')}/></>}
            {page === 'Verify a code' && <>
              <form className={`${panel} flex max-w-xl flex-wrap items-end gap-3 p-4`} onSubmit={e => { e.preventDefault(); setVerified(scan.trim().toUpperCase()) }}><label className="grid min-w-[200px] flex-1 gap-2 text-sm font-bold">Reservation or school ID<input className={field} value={scan} onChange={e => { setScan(e.target.value); setVerified('') }} placeholder="e.g. SL-57AF82C1" required/></label><button className={primary}><QrCode size={17}/> Verify</button></form>
              {verified && (verifiedMember ? <><p className="text-sm font-bold">Student verified: {verifiedMember.name}</p><Transactions staff items={transactions.filter(t => t.student === verifiedMember.id && isHold(t))}/></> : verifiedReservation ? <Transactions staff items={[verifiedReservation]}/> : <Empty text="No active reservation or student matches that code."/>)}
            </>}
            {page === 'Members' && <><div><button className={primary} onClick={() => setModal({ kind: 'member' })}><Plus size={18}/> Add member</button></div><div className={`${panel} divide-y divide-line dark:divide-white/12`}>{members.filter(m => role === 'Administrator' || m.role === 'Student').map(m => <article key={m.id} className="flex flex-wrap items-center gap-3 p-4"><span className="grid size-10 place-items-center rounded-full bg-[#eee7fc] text-brand"><Users size={18}/></span><div className="min-w-[110px] flex-1"><p className="text-sm font-extrabold">{m.name}</p><p className={`text-sm ${subtle}`}>{m.id}</p></div><Tag>{m.role}</Tag><button className={secondary} onClick={() => setModal({ kind: 'member', member: m })}>Edit</button></article>)}</div></>}
            {page === 'Reports' && <><Stats staff/><Reports/></>}
            {page === 'Settings' && <form className={`${panel} grid max-w-xl gap-4 p-5`} onSubmit={e => {
              e.preventDefault(); const values = new FormData(e.currentTarget); const school = String(values.get('school')).trim()
              if (!school) return setFlash('Enter a school name.')
              setConfig({ school, loanDays: Number(values.get('loan')), holdDays: Number(values.get('hold')) }); setFlash('Library settings saved.')
            }}><label className="grid gap-1 text-sm font-bold">School name<input name="school" defaultValue={config.school} className={field} required/></label><label className="grid gap-1 text-sm font-bold">Borrowing period (days)<input name="loan" type="number" defaultValue={config.loanDays} min="1" max="365" className={field} required/></label><label className="grid gap-1 text-sm font-bold">Reservation expiration (days)<input name="hold" type="number" defaultValue={config.holdDays} min="1" max="30" className={field} required/></label><button className={`${primary} justify-self-start`}>Save settings</button></form>}
            {page === 'Help' && <section className={`${panel} grid max-w-2xl gap-3 p-5 text-sm`}><h2 className="text-lg font-extrabold">Try the full circulation flow</h2><p>As a student, reserve a book and note its pickup reference. Switch to Librarian in the profile menu, open Verify a code, enter the reference, and confirm collection. Record the return under Circulation.</p><p>Use the Administrator role to explore member settings and borrowing rules. Role switching is a demo convenience (no sign-in), but your catalogue, loans, and settings are saved to the backend.</p></section>}
          </div>}
          <footer className={`mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 pb-1 text-sm dark:border-white/12 ${subtle}`}><span>SmartLib Â· {config.school}</span><span>Demo Â· Changes reset on reload</span></footer>
        </main>
      </div>
      {modal?.kind === 'book' && <Dialog title={modal.book.title} close={() => setModal(undefined)}>
        <div className="flex flex-wrap gap-4"><div className="h-40 w-[108px] shrink-0 overflow-hidden rounded shadow-md"><Cover book={modal.book}/></div><div className="min-w-[155px] flex-1"><Tag>{modal.book.category}</Tag><p className="mt-2 text-sm font-bold">{modal.book.author}</p><p className={`mt-1 text-sm ${subtle}`}>{modal.book.subject} Â· {gradeLabel(modal.book.grade)}</p><p className={`mt-2 text-sm ${subtle}`}>{modal.book.description}</p><p className={`mt-2 text-sm ${subtle}`}>{modal.book.id}{modal.book.isbn ? ` Â· ISBN ${modal.book.isbn}` : ''}</p></div></div>
        <p className={`mt-4 text-sm ${subtle}`}>{copiesFree(modal.book, transactions).length} of {modal.book.copies.length} copies available Â· {modal.book.condition}</p>
        {role === 'Student' && (mine.some(t => t.book === modal.book.id && (isHold(t) || t.status === 'Waitlisted')) ? <p className="mt-3 text-sm font-bold">This title is already in your library activity.</p> : <button className={`${primary} mt-4`} onClick={() => reserve(modal.book)}><Bookmark size={17}/>{copiesFree(modal.book, transactions).length ? 'Reserve book' : 'Join waiting list'}</button>)}
        {role === 'Librarian' && <button className={`${primary} mt-4`} onClick={() => setModal({ kind: 'edit', book: modal.book })}>Edit inventory</button>}
      </Dialog>}
      {modal?.kind === 'qr' && <Dialog title={modal.title} close={() => setModal(undefined)}><QR code={modal.code}/></Dialog>}
      {modal?.kind === 'edit' && <Dialog title={modal.book ? 'Edit book' : 'Add book'} close={() => setModal(undefined)}><BookForm book={modal.book} save={saveBook}/></Dialog>}
      {modal?.kind === 'member' && <Dialog title={modal.member ? 'Edit member' : 'Add member'} close={() => setModal(undefined)}>
        <form className="grid gap-3" onSubmit={e => {
          e.preventDefault(); const data = new FormData(e.currentTarget)
          const id = modal.member?.id ?? String(data.get('id')).trim().toUpperCase()
          const name = String(data.get('name')).trim()
          if (!name || !id || (!modal.member && members.some(m => m.id === id))) return setFlash('Enter a name and a unique school ID.')
          const member = { id, name, role: (data.get('role') ?? modal.member?.role ?? 'Student') as Role }
          setMembers(modal.member ? members.map(m => m.id === id ? member : m) : [...members, member])
          setModal(undefined); setFlash('Member saved.')
        }}><label className="grid gap-1 text-sm font-bold">Name<input name="name" defaultValue={modal.member?.name} className={field} required/></label><label className="grid gap-1 text-sm font-bold">School registration or staff ID<input name="id" defaultValue={modal.member?.id} readOnly={!!modal.member} className={field} required/></label>
          {role === 'Administrator' && !initialMembers.some(m => m.id === modal.member?.id) && <label className="grid gap-1 text-sm font-bold">Role<select name="role" className={field} defaultValue={modal.member?.role ?? 'Student'}><option>Student</option><option>Librarian</option><option>Administrator</option></select></label>}
          <button className={primary}><Shield size={17}/> Save member</button>
        </form>
      </Dialog>}
      <div role="status" className={flash ? 'fixed right-4 bottom-4 z-50 flex max-w-[calc(100%-2rem)] items-center gap-2 rounded-xl bg-[#35215c] px-4 py-3 text-sm font-bold text-white shadow-xl' : 'sr-only'}>{flash && <><PackageCheck size={18}/>{flash}</>}</div>
    </div>
  </div>
}

export default App




