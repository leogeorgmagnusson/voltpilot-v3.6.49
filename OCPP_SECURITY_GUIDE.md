# 🔐 VoltPilot OCPP Security Guide

## Overview

VoltPilot now includes enterprise-grade OCPP security features based on CitrineOS Core architecture. This guide covers the security implementation and best practices.

## 🔒 Security Features Implemented

### 1. Basic Authentication
- **Username/Password Authentication** for OCPP WebSocket connections
- **Secure credential management** with encrypted storage
- **Authentication validation** on connection establishment
- **Security event logging** for audit trails

### 2. Security Profiles
- **BasicAuth**: Username/password authentication
- **mTLS**: Mutual TLS (placeholder for future implementation)
- **None**: No authentication (development only)

### 3. Security Management API
- **GET** `/api/ocpp/security/credentials` - List all credentials
- **POST** `/api/ocpp/security/credentials` - Add new credentials
- **GET** `/api/ocpp/security/credentials/:chargePointId` - Get specific credentials
- **DELETE** `/api/ocpp/security/credentials/:chargePointId` - Remove credentials
- **GET** `/api/ocpp/security/generate-password` - Generate secure passwords

## 🚀 Quick Start

### 1. Access Security Management
1. Open VoltPilot frontend
2. Navigate to **Service Center**
3. Click on **OCPP Security** tab
4. View and manage charge point credentials

### 2. Add New Credentials
```bash
curl -X POST http://localhost:3001/api/ocpp/security/credentials \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "CP001",
    "username": "cp001_user",
    "password": "secure_password_123",
    "securityProfile": "BasicAuth"
  }'
```

### 3. Generate Secure Password
```bash
curl http://localhost:3001/api/ocpp/security/generate-password?length=16
```

## 🔧 Configuration

### Default Simulator Credentials
The system comes pre-configured with credentials for all simulators:

| Charge Point ID | Username | Password | Security Profile |
|----------------|----------|----------|------------------|
| SIM-001 | sim001 | voltpilot2024 | BasicAuth |
| SIM-002 | sim002 | voltpilot2024 | BasicAuth |
| SIM-003 | sim003 | voltpilot2024 | BasicAuth |
| SIM-004 | sim004 | voltpilot2024 | BasicAuth |
| SIM-005 | sim005 | voltpilot2024 | BasicAuth |
| LEGACY-001 | sim16_001 | voltpilot2024 | BasicAuth |
| LEGACY-002 | sim16_002 | voltpilot2024 | BasicAuth |

### Docker Environment Variables
Simulators now include authentication environment variables:

```yaml
environment:
  - WS_USERNAME=sim001
  - WS_PASSWORD=voltpilot2024
```

## 🛡️ Security Best Practices

### 1. Production Deployment
- **Change default passwords** immediately
- **Use strong passwords** (16+ characters, mixed case, numbers, symbols)
- **Enable mTLS** for production environments
- **Regular credential rotation** (every 90 days)
- **Monitor security logs** for failed authentication attempts

### 2. Network Security
- **Use HTTPS/WSS** for all communications
- **Implement firewall rules** to restrict access
- **Use VPN** for remote management
- **Enable rate limiting** on API endpoints

### 3. Access Control
- **Principle of least privilege** - only necessary access
- **Role-based access control** for different user types
- **Regular access reviews** and cleanup
- **Multi-factor authentication** for admin accounts

## 📊 Security Monitoring

### Security Events Logged
- `auth_success` - Successful authentication
- `auth_failure` - Failed authentication attempt
- `connection_established` - New OCPP connection
- `connection_terminated` - Connection closed
- `certificate_install` - Certificate installation
- `certificate_remove` - Certificate removal
- `unauthorized_access` - Unauthorized access attempt

### Log Format
```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "event": "auth_success",
  "chargePointId": "CP001",
  "details": {
    "securityProfile": "BasicAuth",
    "ipAddress": "192.168.1.100"
  },
  "severity": "info"
}
```

## 🔄 Migration from Unsecured Setup

### 1. Update Simulators
If you have existing simulators without authentication:

1. **Stop current simulators**:
   ```bash
   npm run vcp:stop
   ```

2. **Update docker-compose.vcp-only.yml** with new environment variables

3. **Restart simulators**:
   ```bash
   npm run vcp:start
   ```

### 2. Update Charge Point Configuration
For real charge points, update their configuration to include:
- **WebSocket URL**: `wss://your-csms.com/ocpp/CP001`
- **Username**: Your configured username
- **Password**: Your configured password
- **Authentication**: Basic Auth enabled

## 🚨 Troubleshooting

### Common Issues

#### 1. Authentication Failures
**Symptoms**: Simulators can't connect, "Authentication failed" errors
**Solution**: 
- Verify credentials in Security Manager
- Check username/password in docker-compose
- Ensure BasicAuth is enabled for the charge point

#### 2. Connection Rejected
**Symptoms**: WebSocket connections immediately closed
**Solution**:
- Check if charge point ID exists in credentials
- Verify security profile configuration
- Review security logs for details

#### 3. API Access Denied
**Symptoms**: Frontend can't load security credentials
**Solution**:
- Ensure backend is running on port 3001
- Check CORS configuration
- Verify API endpoint URLs

### Debug Commands
```bash
# Check security credentials
curl http://localhost:3001/api/ocpp/security/credentials

# Test authentication
curl -X POST http://localhost:3001/api/ocpp/security/credentials \
  -H "Content-Type: application/json" \
  -d '{"chargePointId":"TEST","username":"test","password":"test"}'

# Generate secure password
curl http://localhost:3001/api/ocpp/security/generate-password?length=20
```

## 🔮 Future Enhancements

### Planned Features
1. **mTLS Support** - Mutual TLS authentication
2. **Certificate Management** - Install/remove certificates
3. **Advanced Monitoring** - Real-time security dashboard
4. **Role-Based Access** - Different permission levels
5. **Audit Trail** - Comprehensive security logging
6. **Integration** - SIEM system integration

### Roadmap
- **Q1 2024**: mTLS implementation
- **Q2 2024**: Advanced certificate management
- **Q3 2024**: Security analytics dashboard
- **Q4 2024**: Enterprise SSO integration

## 📞 Support

For security-related questions or issues:
1. Check the troubleshooting section above
2. Review security logs in the backend
3. Contact the development team
4. Report security vulnerabilities responsibly

---

**⚠️ Security Notice**: This system handles sensitive authentication data. Always follow security best practices and keep credentials secure. Never commit passwords to version control or share them in plain text.

