import { getStore } from '@netlify/blobs'
import type { Context } from '@netlify/functions'

type Role = 'Student' | 'Librarian' | 'Administrator'
type Book = { id: string; title: string; author: string; category: string; subject: string; grade: string; isbn: string; description: string; condition: string; art: number; cover?: string; copies: string[] }
type Transaction = { id: string; book: string; student: string; copy?: string; status: 'Reserved' | 'Waitlisted' | 'Borrowed' | 'Returned' | 'Cancelled' | 'Expired' | 'Rejected'; created: number; expires?: number; due?: number; returned?: number }
type Member = { id: string; name: string; role: Role }
type Notice = { id: string; title: string; text: string; date: number; student: string; read?: boolean }
type Config = { school: string; loanDays: number; holdDays: number }
type State = { books: Book[]; transactions: Transaction[]; members: Member[]; notices: Notice[]; config: Config }

const day = 86_400_000
const now = Date.now()
const student = 'SL-2025-084'
const bookRows = [
  ['Extreme Mathematics', 'Extreme Series', 'Study Guide', 'Mathematics', '9-10', 'High-school maths revision with worked problems and practice on algebra, geometry, and functions.', 5],
  ['Extreme Physics', 'Extreme Series', 'Study Guide', 'Physics', '11-12', 'Physics revision and problem practice on mechanics, waves, electricity, and magnetism.', 3],
  ['Extreme Chemistry', 'Extreme Series', 'Study Guide', 'Chemistry', '9-10', 'A chemistry study companion covering atomic structure, bonding, reactions, and calculations.', 4],
  ['Extreme Biology', 'Extreme Series', 'Study Guide', 'Biology', '11-12', 'Biology revision with practice on genetics, ecology, and human body systems.', 2],
  ['Extreme Mathematics', 'Extreme Series', 'Study Guide', 'Mathematics', '11-12', 'Focused revision on functions, sequences, probability, and introductory calculus.', 2],
  ['Extreme Biology', 'Extreme Series', 'Study Guide', 'Biology', '9-10', 'Review the basics of cells, living organisms, nutrition, and ecology.', 3],
  ['Extreme Physics', 'Extreme Series', 'Study Guide', 'Physics', '9-10', 'Practice using measurements and formulas to solve problems involving motion, forces, and energy.', 3],
  ['Extreme Chemistry', 'Extreme Series', 'Study Guide', 'Chemistry', '11-12', 'Review equilibrium, acids and bases, electrochemistry, and organic chemistry.', 3],
  ['English Exam Revision Guide', 'Exam Practice', 'Exam Prep', 'English', '11-12', 'Reading comprehension, grammar, vocabulary, and timed practice for Grade 12 exam preparation.', 4],
  ['Scholastic Aptitude Practice Guide', 'Exam Practice', 'Exam Prep', 'Aptitude', '12', 'Verbal and quantitative reasoning practice for university entrance exam preparation.', 4],
  ['Geography Revision Guide', 'Subject Revision', 'Study Guide', 'Geography', '11-12', 'Map skills and revision on population, climate, resources, and Ethiopian geography.', 3],
  ['Economics Revision Guide', 'Subject Revision', 'Study Guide', 'Economics', '11-12', 'Exercises on supply and demand, markets, and the Ethiopian economy.', 3],
  ['Grade 9 Mathematics Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Mathematics', '9', 'A Grade 9 classroom textbook with examples and exercises for Ethiopian secondary school mathematics.', 3],
  ['Grade 10 Chemistry Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Chemistry', '10', 'A Grade 10 classroom textbook for Ethiopian secondary school chemistry.', 3],
  ['Grade 11 Geography Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'Geography', '11', 'A Grade 11 classroom textbook covering geography and map interpretation.', 2],
  ['Grade 12 English Student Textbook', 'Ethiopian Curriculum', 'Textbook', 'English', '12', 'A Grade 12 classroom textbook with reading, writing, and language practice.', 3],
] as const
const editionCovers: Record<string, string> = {
  'Extreme Biology:9-10': '/covers/extreme-biology-9-10.png',
  'Extreme Chemistry:9-10': '/covers/extreme-chemistry-9-10.png',
}
const seed = (): State => {
  const books: Book[] = bookRows.map(([title, author, category, subject, grade, description, count], art) => ({
    id: `BK-${String(art + 1).padStart(3, '0')}`, title, author, category, subject, grade, isbn: '', description, art, condition: 'Good',
    cover: editionCovers[`${title}:${grade}`],
    copies: Array.from({ length: count }, (_, i) => `BK-${String(art + 1).padStart(3, '0')}-${i + 1}`),
  }))
  return {
    books,
    transactions: [
      { id: 'SL-57AF82C1', student, book: 'BK-004', copy: 'BK-004-1', status: 'Reserved', created: now - day * .3, expires: now + day * 2 },
      { id: 'SL-68BA41D0', student, book: 'BK-005', copy: 'BK-005-1', status: 'Borrowed', created: now - day * 11, due: now + day * 3 },
      { id: 'SL-07FC49A2', student, book: 'BK-006', copy: 'BK-006-1', status: 'Borrowed', created: now - day * 6, due: now + day * 8 },
      { id: 'SL-2E2849A3', student, book: 'BK-003', copy: 'BK-003-1', status: 'Returned', created: now - day * 24, due: now - day * 10, returned: now - day * 12 },
      { id: 'SL-11DE569B', student: 'SL-2025-116', book: 'BK-005', copy: 'BK-005-2', status: 'Borrowed', created: now - day * 18, due: now - day * 4 },
    ],
    members: [
      { id: student, name: 'Alex Morgan', role: 'Student' },
      { id: 'SL-2025-116', name: 'Riley Chen', role: 'Student' },
      { id: 'ST-001', name: 'Jamie Brooks', role: 'Librarian' },
      { id: 'ST-002', name: 'Jordan Patel', role: 'Administrator' },
    ],
    notices: [
      { id: 'sample-1', student, title: 'Ready for collection', text: `${books[3].title} is at the circulation desk.`, date: now - day * .3 },
      { id: 'sample-2', student, title: 'Return due soon', text: `${books[4].title} is due in a few days.`, date: now - day },
    ],
    config: { school: 'Westbridge Academy', loanDays: 14, holdDays: 3 },
  }
}

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

export default async (req: Request, _context: Context) => {
  const store = getStore('smartlib')
  const key = 'state'
  const url = new URL(req.url)
  const action = url.searchParams.get('action')

  if (req.method === 'GET') {
    const state = (await store.get(key, { type: 'json' })) as State | null
    if (!state) {
      const s = seed()
      await store.setJSON(key, s)
      return json(s)
    }
    return json(state)
  }

  if (req.method === 'POST' && action === 'reset') {
    const s = seed()
    await store.setJSON(key, s)
    return json(s)
  }

  if (req.method === 'PUT') {
    const body = (await req.json()) as Partial<State>
    const current = ((await store.get(key, { type: 'json' })) as State | null) ?? seed()
    const next: State = {
      books: Array.isArray(body.books) ? body.books : current.books,
      transactions: Array.isArray(body.transactions) ? body.transactions : current.transactions,
      members: Array.isArray(body.members) ? body.members : current.members,
      notices: Array.isArray(body.notices) ? body.notices : current.notices,
      config: body.config && typeof body.config === 'object' ? { ...current.config, ...body.config } : current.config,
    }
    await store.setJSON(key, next)
    return json(next)
  }

  return json({ error: 'Method not allowed' }, 405)
}
