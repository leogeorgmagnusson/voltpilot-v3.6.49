/**
 * VDV 463 Adapter Conformance Tests
 * Tests normalization and processing of ITCS/BMS messages
 */

import VDV463Adapter from '../adapters/VDV463Adapter.js'

describe('VDV463Adapter', () => {
  let adapter
  let mockDbManager

  beforeEach(() => {
    mockDbManager = {
      query: jest.fn()
    }
    adapter = new VDV463Adapter(mockDbManager)
  })

  describe('normalizeTrip', () => {
    test('should normalize VDV 463 trip message with camelCase fields', () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        departAt: '2025-10-23T14:30:00Z',
        energyTargetKwh: 85.5,
        socTarget: 90,
        minReadyAt: '2025-10-23T14:00:00Z'
      }

      const normalized = adapter.normalizeTrip(vdvMessage)

      expect(normalized).toEqual({
        siteId: 'ocpp-site',
        vehicleId: 'BUS-123',
        chargerId: null,
        departAt: '2025-10-23T14:30:00.000Z',
        energyTargetKwh: 85.5,
        socTarget: 90,
        minReadyAt: '2025-10-23T14:00:00.000Z',
        status: 'planned',
        externalId: null
      })
    })

    test('should normalize VDV 463 trip message with PascalCase fields', () => {
      const vdvMessage = {
        VehicleId: 'BUS-456',
        DepartAt: '2025-10-23T15:00:00Z',
        EnergyTargetKwh: 100,
        SocTarget: 95
      }

      const normalized = adapter.normalizeTrip(vdvMessage)

      expect(normalized.vehicleId).toBe('BUS-456')
      expect(normalized.energyTargetKwh).toBe(100)
      expect(normalized.socTarget).toBe(95)
    })

    test('should normalize VDV 463 trip message with snake_case fields', () => {
      const vdvMessage = {
        vehicle_id: 'BUS-789',
        depart_at: '2025-10-23T16:00:00Z',
        energy_target_kwh: 75,
        soc_target: 85
      }

      const normalized = adapter.normalizeTrip(vdvMessage)

      expect(normalized.vehicleId).toBe('BUS-789')
      expect(normalized.energyTargetKwh).toBe(75)
    })

    test('should throw error if required fields are missing', () => {
      const vdvMessage = {
        vehicleId: 'BUS-123'
        // Missing departAt
      }

      expect(() => adapter.normalizeTrip(vdvMessage)).toThrow('Missing required fields')
    })

    test('should handle custom siteId', () => {
      const vdvMessage = {
        siteId: 'depot-001',
        vehicleId: 'BUS-123',
        departAt: '2025-10-23T14:30:00Z'
      }

      const normalized = adapter.normalizeTrip(vdvMessage)

      expect(normalized.siteId).toBe('depot-001')
    })
  })

  describe('normalizePreconditioningJob', () => {
    test('should normalize VDV 261 preconditioning message', () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        targetTempCelsius: 21.5,
        startAt: '2025-10-23T06:00:00Z',
        durationMins: 20,
        messageId: 'ITCS-MSG-12345'
      }

      const normalized = adapter.normalizePreconditioningJob(vdvMessage)

      expect(normalized).toEqual({
        siteId: 'ocpp-site',
        vehicleId: 'BUS-123',
        tripId: null,
        targetTempCelsius: 21.5,
        startAt: '2025-10-23T06:00:00.000Z',
        durationMins: 20,
        vdv261MessageId: 'ITCS-MSG-12345',
        status: 'scheduled'
      })
    })

    test('should default durationMins to 15 if not provided', () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        startAt: '2025-10-23T06:00:00Z'
      }

      const normalized = adapter.normalizePreconditioningJob(vdvMessage)

      expect(normalized.durationMins).toBe(15)
    })

    test('should throw error if required fields are missing', () => {
      const vdvMessage = {
        vehicleId: 'BUS-123'
        // Missing startAt
      }

      expect(() => adapter.normalizePreconditioningJob(vdvMessage)).toThrow('Missing required fields')
    })
  })

  describe('processTrip', () => {
    test('should insert trip into database', async () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        departAt: '2025-10-23T14:30:00Z',
        energyTargetKwh: 85.5
      }

      mockDbManager.query
        .mockResolvedValueOnce({ rows: [] }) // Check for duplicates
        .mockResolvedValueOnce({
          rows: [{
            id: 'uuid-123',
            site_id: 'ocpp-site',
            vehicle_id: 'BUS-123',
            depart_at: '2025-10-23T14:30:00.000Z',
            energy_target_kwh: 85.5,
            status: 'planned'
          }]
        }) // Insert trip

      const trip = await adapter.processTrip(vdvMessage)

      expect(trip.id).toBe('uuid-123')
      expect(trip.vehicle_id).toBe('BUS-123')
      expect(mockDbManager.query).toHaveBeenCalledTimes(2)
    })

    test('should skip duplicate trips', async () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        departAt: '2025-10-23T14:30:00Z',
        externalId: 'EXT-123'
      }

      mockDbManager.query.mockResolvedValueOnce({
        rows: [{ id: 'existing-uuid' }]
      }) // Duplicate found

      const trip = await adapter.processTrip(vdvMessage)

      expect(trip.id).toBe('existing-uuid')
      expect(mockDbManager.query).toHaveBeenCalledTimes(1) // Only duplicate check, no insert
    })
  })

  describe('processPreconditioningJob', () => {
    test('should insert preconditioning job into database', async () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        startAt: '2025-10-23T06:00:00Z',
        targetTempCelsius: 21.5,
        messageId: 'ITCS-MSG-12345'
      }

      mockDbManager.query
        .mockResolvedValueOnce({ rows: [] }) // Check for duplicates
        .mockResolvedValueOnce({
          rows: [{
            id: 'uuid-456',
            site_id: 'ocpp-site',
            vehicle_id: 'BUS-123',
            start_at: '2025-10-23T06:00:00.000Z',
            target_temp_celsius: 21.5,
            vdv261_message_id: 'ITCS-MSG-12345',
            status: 'scheduled'
          }]
        }) // Insert job

      const job = await adapter.processPreconditioningJob(vdvMessage)

      expect(job.id).toBe('uuid-456')
      expect(job.vehicle_id).toBe('BUS-123')
      expect(mockDbManager.query).toHaveBeenCalledTimes(2)
    })

    test('should skip duplicate preconditioning jobs', async () => {
      const vdvMessage = {
        vehicleId: 'BUS-123',
        startAt: '2025-10-23T06:00:00Z',
        messageId: 'ITCS-MSG-12345'
      }

      mockDbManager.query.mockResolvedValueOnce({
        rows: [{ id: 'existing-job-uuid' }]
      }) // Duplicate found

      const job = await adapter.processPreconditioningJob(vdvMessage)

      expect(job.id).toBe('existing-job-uuid')
      expect(mockDbManager.query).toHaveBeenCalledTimes(1) // Only duplicate check
    })
  })

  describe('batchProcess', () => {
    test('should process multiple messages', async () => {
      const messages = [
        { type: 'trip', vehicleId: 'BUS-001', departAt: '2025-10-23T14:00:00Z' },
        { type: 'trip', vehicleId: 'BUS-002', departAt: '2025-10-23T15:00:00Z' },
        { type: 'preconditioning', vehicleId: 'BUS-001', startAt: '2025-10-23T06:00:00Z' }
      ]

      mockDbManager.query
        .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: '1' }] })
        .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: '2' }] })
        .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: '3' }] })

      const results = await adapter.batchProcess(messages)

      expect(results.trips.success).toBe(2)
      expect(results.preconditioningJobs.success).toBe(1)
      expect(results.trips.failed).toBe(0)
      expect(results.preconditioningJobs.failed).toBe(0)
    })

    test('should handle errors gracefully', async () => {
      const messages = [
        { type: 'trip', vehicleId: 'BUS-001', departAt: '2025-10-23T14:00:00Z' },
        { type: 'trip', vehicleId: 'BUS-002' } // Missing departAt
      ]

      mockDbManager.query
        .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [{ id: '1' }] })

      const results = await adapter.batchProcess(messages)

      expect(results.trips.success).toBe(1)
      expect(results.trips.failed).toBe(1)
      expect(results.trips.errors.length).toBe(1)
    })
  })

  describe('parseTimestamp', () => {
    test('should parse ISO 8601 timestamps', () => {
      const timestamp = adapter.parseTimestamp('2025-10-23T14:30:00Z')
      expect(timestamp).toBe('2025-10-23T14:30:00.000Z')
    })

    test('should handle invalid timestamps', () => {
      const timestamp = adapter.parseTimestamp('invalid-date')
      expect(timestamp).toBeNull()
    })

    test('should handle null/undefined', () => {
      expect(adapter.parseTimestamp(null)).toBeNull()
      expect(adapter.parseTimestamp(undefined)).toBeNull()
    })
  })

  describe('parseNumber', () => {
    test('should parse valid numbers', () => {
      expect(adapter.parseNumber(85.5)).toBe(85.5)
      expect(adapter.parseNumber('100')).toBe(100)
    })

    test('should handle invalid numbers', () => {
      expect(adapter.parseNumber('abc')).toBeNull()
      expect(adapter.parseNumber(null)).toBeNull()
      expect(adapter.parseNumber('')).toBeNull()
    })
  })

  describe('validateSchema', () => {
    test('should validate trip schema', () => {
      const validTrip = { vehicleId: 'BUS-123', departAt: '2025-10-23T14:30:00Z' }
      const invalidTrip = { vehicleId: 'BUS-123' }

      expect(adapter.validateSchema(validTrip, 'trip')).toBe(true)
      expect(adapter.validateSchema(invalidTrip, 'trip')).toBe(false)
    })

    test('should validate preconditioning schema', () => {
      const validJob = { vehicleId: 'BUS-123', startAt: '2025-10-23T06:00:00Z' }
      const invalidJob = { vehicleId: 'BUS-123' }

      expect(adapter.validateSchema(validJob, 'preconditioning')).toBe(true)
      expect(adapter.validateSchema(invalidJob, 'preconditioning')).toBe(false)
    })
  })
})

