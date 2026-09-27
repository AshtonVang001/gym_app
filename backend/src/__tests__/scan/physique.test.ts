import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('dotenv/config', () => ({}))
vi.mock('@hono/node-server', () => ({ serve: vi.fn() }))

const mockAnalyzePhysique = vi.hoisted(() => vi.fn())
vi.mock('../../services/physiqueAnalyzer.js', () => ({ analyzePhysique: mockAnalyzePhysique }))

vi.mock('../../utils/logger.js', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))
vi.mock('../../api/dbconnect.js', () => ({ dbConfig: vi.fn() }))
vi.mock('../../utils/createTokens.js', () => ({ createTokens: vi.fn() }))
vi.mock('bcrypt', () => ({ hash: vi.fn(), compare: vi.fn() }))

import { app } from '../../app.js'
import { sign } from 'hono/jwt'
import OpenAI from 'openai'

// ─── helpers ──────────────────────────────────────────────────────────────────

const FAKE_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])

async function makeToken(): Promise<string> {
  return sign({ sub: 'test-user-1' }, process.env.ACCESS_SECRET!)
}

function buildFormData(overrides: Partial<Record<string, Blob | null>> = {}): FormData {
  const defaults: Record<string, Blob> = {
    image_front:      new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
    image_right_side: new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
    image_left_side:  new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
    image_back:       new Blob([FAKE_JPEG], { type: 'image/jpeg' }),
  }
  const merged = { ...defaults, ...overrides }
  const fd = new FormData()
  for (const [key, blob] of Object.entries(merged)) {
    if (blob) fd.append(key, blob, `${key}.jpg`)
  }
  return fd
}

// ─── mock scan data ───────────────────────────────────────────────────────────

const MUSCLE_NOT_ASSESSED = (muscle: string) => ({
  muscle,
  visibility: 'not_visible' as const,
  development: 'not_assessed' as const,
  confidence: 'not_assessed' as const,
  assessment: 'Not visible in any provided view.',
})

const ALL_10_MUSCLES = ['chest', 'shoulders', 'biceps', 'triceps', 'lats', 'traps', 'abs', 'quadriceps', 'hamstrings', 'calves']

const QUALITY_FAIL_SCAN = {
  scanQuality: {
    usable: false,
    issues: ['Front: image is too dark to distinguish muscle definition', 'Back: severe blur'],
  },
  overallAssessment: '',
  strongestAreas: [],
  priorityAreas: [],
  muscleGroups: ALL_10_MUSCLES.map(MUSCLE_NOT_ASSESSED),
  recommendations: [],
}

const QUALITY_PASS_SCAN = {
  scanQuality: { usable: true, issues: [] },
  overallAssessment: 'Good visible development across all views with proportionate upper body.',
  strongestAreas: ['shoulders'],
  priorityAreas: ['calves'],
  muscleGroups: [
    { muscle: 'chest',      visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Adequate chest development.' },
    { muscle: 'shoulders',  visibility: 'clear',       development: 'strong',      confidence: 'high',         assessment: 'Well-developed deltoids.' },
    { muscle: 'biceps',     visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Average bicep development.' },
    { muscle: 'triceps',    visibility: 'partial',     development: 'average',     confidence: 'medium',       assessment: 'Partially visible.' },
    { muscle: 'lats',       visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Adequate lat width.' },
    { muscle: 'traps',      visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Average trap development.' },
    { muscle: 'abs',        visibility: 'partial',     development: 'average',     confidence: 'low',          assessment: 'Limited visibility due to lighting.' },
    { muscle: 'quadriceps', visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Average quad development.' },
    { muscle: 'hamstrings', visibility: 'clear',       development: 'average',     confidence: 'high',         assessment: 'Average hamstring development.' },
    { muscle: 'calves',     visibility: 'clear',       development: 'needs_focus', confidence: 'high',         assessment: 'Underdeveloped relative to overall physique.' },
  ],
  recommendations: [
    { muscleGroup: 'calves', recommendation: 'Prioritize direct calf work.', exercises: ['Standing calf raises', 'Seated calf raises', 'Donkey calf raises'] },
  ],
}

// ─── tests ────────────────────────────────────────────────────────────────────

describe('POST /scan/physique', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 when no Authorization header is provided', async () => {
    const res = await app.request('/scan/physique', {
      method: 'POST',
      body: buildFormData(),
    })

    expect(res.status).toBe(401)
  })

  it('returns 400 when images are missing from the request', async () => {
    const token = await makeToken()

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: new FormData(),
    })

    expect(res.status).toBe(400)
    const data = await res.json() as any
    expect(data.success).toBe(false)
    expect(data.message).toMatch(/required/i)
  })

  it('returns 400 when an image has an unsupported MIME type', async () => {
    const token = await makeToken()

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData({ image_front: new Blob([FAKE_JPEG], { type: 'image/gif' }) }),
    })

    expect(res.status).toBe(400)
    const data = await res.json() as any
    expect(data.success).toBe(false)
    expect(data.message).toMatch(/invalid image type/i)
  })

  it('returns 422 with issues array when scan quality is insufficient', async () => {
    const token = await makeToken()
    mockAnalyzePhysique.mockResolvedValue(QUALITY_FAIL_SCAN)

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    expect(res.status).toBe(422)
    const data = await res.json() as any
    expect(data.success).toBe(false)
    expect(data.issues).toEqual(QUALITY_FAIL_SCAN.scanQuality.issues)
  })

  it('returns 200 with scan data when quality passes', async () => {
    const token = await makeToken()
    mockAnalyzePhysique.mockResolvedValue(QUALITY_PASS_SCAN)

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    expect(res.status).toBe(200)
    const data = await res.json() as any
    expect(data.success).toBe(true)
    expect(data.data.overallAssessment).toBe(QUALITY_PASS_SCAN.overallAssessment)
    expect(data.data.strongestAreas).toEqual(['shoulders'])
    expect(data.data.priorityAreas).toEqual(['calves'])
    expect(data.data.muscleGroups).toHaveLength(10)
  })

  it('strips scanQuality from the success response', async () => {
    const token = await makeToken()
    mockAnalyzePhysique.mockResolvedValue(QUALITY_PASS_SCAN)

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    const data = await res.json() as any
    expect(data.data.scanQuality).toBeUndefined()
  })

  it('passes all four image buffers and MIME types to analyzePhysique', async () => {
    const token = await makeToken()
    mockAnalyzePhysique.mockResolvedValue(QUALITY_PASS_SCAN)

    await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    expect(mockAnalyzePhysique).toHaveBeenCalledOnce()
    const [images, mimeTypes] = mockAnalyzePhysique.mock.calls[0]
    expect(images.front).toBeInstanceOf(Buffer)
    expect(images.rightSide).toBeInstanceOf(Buffer)
    expect(images.leftSide).toBeInstanceOf(Buffer)
    expect(images.back).toBeInstanceOf(Buffer)
    expect(mimeTypes).toEqual({
      front:     'image/jpeg',
      rightSide: 'image/jpeg',
      leftSide:  'image/jpeg',
      back:      'image/jpeg',
    })
  })

  it('returns 502 when analyzePhysique throws an OpenAI APIError', async () => {
    const token = await makeToken()
    const apiError = Object.create(OpenAI.APIError.prototype) as InstanceType<typeof OpenAI.APIError>
    Object.assign(apiError, { message: 'Service unavailable', status: 503 })
    mockAnalyzePhysique.mockRejectedValue(apiError)

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    expect(res.status).toBe(502)
    const data = await res.json() as any
    expect(data.success).toBe(false)
    expect(data.message).toMatch(/unavailable/i)
  })

  it('returns 500 on unexpected errors', async () => {
    const token = await makeToken()
    mockAnalyzePhysique.mockRejectedValue(new Error('Unexpected internal failure'))

    const res = await app.request('/scan/physique', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: buildFormData(),
    })

    expect(res.status).toBe(500)
    const data = await res.json() as any
    expect(data.success).toBe(false)
  })
})
