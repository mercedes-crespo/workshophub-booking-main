import {
  getAllSessions,
  getSessionById,
  createRegistration,
} from '../../src/services/trainingSessionService'
import prisma from '../../src/lib/prisma'

jest.mock('../../src/lib/prisma', () => ({
  __esModule: true,
  default: {
    trainingSession: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    registration: {
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}))

const mockFindMany = prisma.trainingSession.findMany as jest.Mock
const mockFindUnique = prisma.trainingSession.findUnique as jest.Mock
const mockFindUniqueOrThrow = prisma.trainingSession.findUniqueOrThrow as jest.Mock
const mockUpdateMany = prisma.trainingSession.updateMany as jest.Mock
const mockRegistrationCreate = prisma.registration.create as jest.Mock
const mockTransaction = prisma.$transaction as jest.Mock

const mockSession = {
  id: 1,
  title: 'TDD in Agentic Development Loop',
  description: 'Learn test-driven development with AI assistance.',
  date: new Date('2026-07-01T09:00:00Z'),
  capacity: 20,
  registered: 5,
  location: 'Room A',
  deliveryMode: 'In-person',
  status: 'open',
}

const mockUpdatedSession = { id: 1, capacity: 20, registered: 6 }

const mockRegistration = {
  id: 1,
  sessionId: 1,
  name: 'Test Attendee',
  email: 'test@example.com',
  status: 'registered',
  createdAt: new Date().toISOString(),
}

afterEach(() => {
  jest.clearAllMocks()
})

describe('getAllSessions', () => {
  it('returns sessions ordered by date', async () => {
    const sessions = [
      mockSession,
      { ...mockSession, id: 2, date: new Date('2026-07-02T09:00:00Z') },
    ]
    mockFindMany.mockResolvedValue(sessions)

    const result = await getAllSessions()

    expect(result).toEqual(sessions)
    expect(mockFindMany).toHaveBeenCalledWith({ orderBy: { date: 'asc' } })
  })

  it('returns an empty array when no sessions exist', async () => {
    mockFindMany.mockResolvedValue([])

    const result = await getAllSessions()

    expect(result).toEqual([])
  })
})

describe('getSessionById', () => {
  it('returns the matching session', async () => {
    mockFindUnique.mockResolvedValue(mockSession)

    const result = await getSessionById(1)

    expect(result).toEqual(mockSession)
    expect(mockFindUnique).toHaveBeenCalledWith({ where: { id: 1 } })
  })

  it('returns null when session does not exist', async () => {
    mockFindUnique.mockResolvedValue(null)

    const result = await getSessionById(999)

    expect(result).toBeNull()
  })
})

describe('createRegistration', () => {
  it('creates a registration for a valid session with enough capacity', async () => {
    mockFindUnique.mockResolvedValue(mockSession)
    mockUpdateMany.mockResolvedValue({ count: 1 })
    mockRegistrationCreate.mockResolvedValue(mockRegistration)
    mockFindUniqueOrThrow.mockResolvedValue(mockUpdatedSession)
    mockTransaction.mockImplementation((fn) =>
      fn({
        trainingSession: {
          updateMany: mockUpdateMany,
          findUniqueOrThrow: mockFindUniqueOrThrow,
        },
        registration: {
          create: mockRegistrationCreate,
        },
      })
    )

    const result = await createRegistration(1, 'Test Attendee', 'test@example.com')

    expect(result).toEqual({ ...mockRegistration, session: mockUpdatedSession })
    expect(mockFindUnique).toHaveBeenCalledWith({ where: { id: 1 } })
    expect(mockTransaction).toHaveBeenCalled()
  })

  it('rejects with 400 when name is empty', async () => {
    await expect(createRegistration(1, '', 'test@example.com')).rejects.toMatchObject({
      status: 400,
      error: 'Name and email are required',
    })
  })

  it('rejects with 400 when email is empty', async () => {
    await expect(createRegistration(1, 'Test Attendee', '')).rejects.toMatchObject({
      status: 400,
      error: 'Name and email are required',
    })
  })

  it('rejects with 400 when email format is invalid', async () => {
    await expect(createRegistration(1, 'Test Attendee', 'invalid-email')).rejects.toMatchObject({
      status: 400,
      error: 'Invalid email format',
    })
  })

  it('rejects with 404 when session does not exist', async () => {
    mockFindUnique.mockResolvedValue(null)

    await expect(createRegistration(1, 'Test Attendee', 'test@example.com')).rejects.toMatchObject({
      status: 404,
      error: 'Training session not found',
    })
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('rejects with 409 when session is full and creates no registration', async () => {
    mockFindUnique.mockResolvedValue(mockSession)
    mockUpdateMany.mockResolvedValue({ count: 0 })
    mockTransaction.mockImplementation((fn) =>
      fn({
        trainingSession: {
          updateMany: mockUpdateMany,
          findUniqueOrThrow: mockFindUniqueOrThrow,
        },
        registration: { create: mockRegistrationCreate },
      })
    )

    await expect(createRegistration(1, 'Test Attendee', 'test@example.com')).rejects.toMatchObject({
      status: 409,
      error: 'Training session is full',
    })
    expect(mockRegistrationCreate).not.toHaveBeenCalled()
  })

  it('does not touch the database when validation fails', async () => {
    await expect(createRegistration(1, '', '')).rejects.toMatchObject({ status: 400 })
    await expect(createRegistration(1, 'A', 'invalid-email')).rejects.toMatchObject({
      status: 400,
    })

    expect(mockFindUnique).not.toHaveBeenCalled()
    expect(mockTransaction).not.toHaveBeenCalled()
  })

  it('trims name and email before storing them', async () => {
    mockFindUnique.mockResolvedValue(mockSession)
    mockUpdateMany.mockResolvedValue({ count: 1 })
    mockRegistrationCreate.mockResolvedValue(mockRegistration)
    mockFindUniqueOrThrow.mockResolvedValue(mockUpdatedSession)
    mockTransaction.mockImplementation((fn) =>
      fn({
        trainingSession: {
          updateMany: mockUpdateMany,
          findUniqueOrThrow: mockFindUniqueOrThrow,
        },
        registration: { create: mockRegistrationCreate },
      })
    )

    await createRegistration(1, '  Test Attendee  ', '  test@example.com ')

    expect(mockRegistrationCreate).toHaveBeenCalledWith({
      data: {
        sessionId: 1,
        name: 'Test Attendee',
        email: 'test@example.com',
        status: 'registered',
      },
    })
  })
})
