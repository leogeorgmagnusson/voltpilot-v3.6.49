/**
 * OpenAPI/Swagger Configuration
 * Auto-generates API documentation from JSDoc comments
 */

import swaggerJsdoc from 'swagger-jsdoc';

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'VoltPilot CSMS API',
      version: '3.6.49',
      description: `
# VoltPilot Charging Station Management System (CSMS)

Enterprise-grade OCPP 1.6J & 2.0.1 compliant charging station management system.

## Features

- 🔌 **OCPP Protocol Support**: Full OCPP 1.6J and 2.0.1 implementation
- 📊 **Real-time Monitoring**: Live dashboard with WebSocket updates
- 🔒 **Security**: Rate limiting, audit logging, RFC 7807 errors
- 📈 **Observability**: Prometheus metrics, health checks, request tracing
- 🎯 **Production-Ready**: Graceful shutdown, error handling, structured logging

## Authentication

Most endpoints require authentication. Use the \`Authorization\` header with a bearer token.

## Rate Limiting

- Standard endpoints: 100 requests/minute per IP
- Authentication endpoints: 5 attempts/15 minutes per IP
- Simulator endpoints: 30 requests/minute per IP

## Error Responses

All errors follow RFC 7807 (Problem Details for HTTP APIs) format:

\`\`\`json
{
  "type": "validation-error",
  "title": "ValidationError",
  "status": 400,
  "detail": "Invalid input",
  "instance": "POST /api/sessions",
  "requestId": "550e8400-e29b-41d4-a716-446655440000"
}
\`\`\`

## Health & Monitoring

- \`/healthz\` - Liveness probe (for Kubernetes)
- \`/readyz\` - Readiness probe (for Kubernetes)
- \`/status\` - Detailed system status
- \`/metrics\` - Prometheus metrics

## WebSocket Connections

- OCPP WebSocket: \`ws://localhost:3001/ocpp/{chargerId}\`
- Real-time updates: Socket.IO on the same port
      `,
      contact: {
        name: 'VoltPilot Support',
        email: 'support@voltpilot.io',
        url: 'https://voltpilot.io'
      },
      license: {
        name: 'MIT',
        url: 'https://opensource.org/licenses/MIT'
      }
    },
    servers: [
      {
        url: 'http://localhost:3001',
        description: 'Development server'
      },
      {
        url: 'https://api.voltpilot.io',
        description: 'Production server'
      }
    ],
    tags: [
      {
        name: 'Health',
        description: 'Health check and monitoring endpoints'
      },
      {
        name: 'Dashboard',
        description: 'Dashboard statistics and KPIs'
      },
      {
        name: 'Sessions',
        description: 'Charging session management'
      },
      {
        name: 'Sites',
        description: 'Charging site information'
      },
      {
        name: 'Chargers',
        description: 'Charger management'
      },
      {
        name: 'OCPP',
        description: 'OCPP protocol operations'
      },
      {
        name: 'Analytics',
        description: 'Analytics and insights'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT Bearer token authentication'
        }
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              example: 'validation-error'
            },
            title: {
              type: 'string',
              example: 'ValidationError'
            },
            status: {
              type: 'integer',
              example: 400
            },
            detail: {
              type: 'string',
              example: 'Invalid input data'
            },
            instance: {
              type: 'string',
              example: 'POST /api/sessions'
            },
            requestId: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440000'
            }
          }
        },
        HealthCheck: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['ok', 'degraded', 'down'],
              example: 'ok'
            },
            message: {
              type: 'string',
              example: 'Application is running'
            },
            timestamp: {
              type: 'string',
              format: 'date-time'
            },
            uptime: {
              type: 'number',
              example: 12345.67
            },
            environment: {
              type: 'string',
              example: 'development'
            }
          }
        },
        ReadinessCheck: {
          type: 'object',
          properties: {
            status: {
              type: 'string',
              enum: ['ready', 'not_ready'],
              example: 'ready'
            },
            message: {
              type: 'string',
              example: 'All systems ready'
            },
            checks: {
              type: 'object',
              properties: {
                database: {
                  type: 'object',
                  properties: {
                    status: {
                      type: 'string',
                      example: 'healthy'
                    },
                    message: {
                      type: 'string',
                      example: 'Database connection is healthy'
                    }
                  }
                },
                memory: {
                  type: 'object',
                  properties: {
                    status: {
                      type: 'string',
                      example: 'healthy'
                    },
                    used: {
                      type: 'string',
                      example: '45 MB'
                    },
                    total: {
                      type: 'string',
                      example: '100 MB'
                    }
                  }
                }
              }
            }
          }
        },
        DashboardSummary: {
          type: 'object',
          properties: {
            kpis: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: {
                    type: 'string',
                    example: 'Active Sessions'
                  },
                  value: {
                    type: 'string',
                    example: '3'
                  },
                  unit: {
                    type: 'string',
                    example: ''
                  },
                  trend: {
                    type: 'string',
                    enum: ['up', 'down', 'stable'],
                    example: 'up'
                  }
                }
              }
            },
            power: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  time: {
                    type: 'string',
                    example: '14:00'
                  },
                  power: {
                    type: 'number',
                    example: 45.5
                  }
                }
              }
            }
          }
        },
        Session: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              example: '550e8400-e29b-41d4-a716-446655440000'
            },
            chargerId: {
              type: 'string',
              example: 'SIM-001'
            },
            connectorId: {
              type: 'integer',
              example: 1
            },
            transactionId: {
              type: 'string',
              example: '12345'
            },
            idTag: {
              type: 'string',
              example: 'TEST-TAG'
            },
            startTime: {
              type: 'string',
              format: 'date-time'
            },
            endTime: {
              type: 'string',
              format: 'date-time',
              nullable: true
            },
            meterStart: {
              type: 'number',
              example: 0
            },
            meterStop: {
              type: 'number',
              example: 15.5,
              nullable: true
            },
            power: {
              type: 'number',
              example: 7.4,
              nullable: true
            },
            status: {
              type: 'string',
              enum: ['Active', 'Completed', 'Failed'],
              example: 'Active'
            },
            reason: {
              type: 'string',
              example: 'EVDisconnected',
              nullable: true
            }
          }
        },
        Site: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              example: 'ocpp-site'
            },
            name: {
              type: 'string',
              example: 'OCPP Charging Site'
            },
            address: {
              type: 'string',
              example: 'Live OCPP Charging Infrastructure'
            },
            coordinates: {
              type: 'array',
              items: {
                type: 'number'
              },
              example: [56.2431, 12.8628]
            },
            connectors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: {
                    type: 'string',
                    example: 'SIM-001'
                  },
                  status: {
                    type: 'string',
                    enum: ['Available', 'Charging', 'Faulted', 'Offline'],
                    example: 'Charging'
                  },
                  power: {
                    type: 'string',
                    example: '7.4'
                  },
                  maxPower: {
                    type: 'number',
                    example: 150
                  }
                }
              }
            },
            status: {
              type: 'string',
              enum: ['active', 'inactive'],
              example: 'active'
            },
            utilization: {
              type: 'number',
              example: 43,
              description: 'Utilization percentage (0-100)'
            }
          }
        }
      }
    }
  },
  apis: ['./server.js', './routes/*.js'], // Path to API docs
};

export const swaggerSpec = swaggerJsdoc(options);

