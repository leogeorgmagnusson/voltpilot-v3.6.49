# 🔐 VoltPilot Certificate Management Guide

## Overview

VoltPilot now includes comprehensive certificate management for mTLS (Mutual TLS) authentication, providing enterprise-grade security for OCPP 2.0.1 communications. This guide covers the certificate management implementation and best practices.

## 🔒 **Certificate Management Features**

### **1. Certificate Types**
- **Client Certificates** - For charge point authentication
- **Server Certificates** - For CSMS authentication  
- **CA Certificates** - For certificate chain validation

### **2. Core Functionality**
- **InstallCertificate** - Install certificates on charge points
- **GetInstalledCertificateIds** - Retrieve installed certificate information
- **DeleteCertificate** - Remove certificates from charge points
- **Certificate validation** - Automatic validation before installation
- **Certificate generation** - Generate client and server certificates
- **Certificate export** - Export certificates in PEM/DER format

### **3. Security Features**
- **Automatic CA generation** - Self-signed CA for development
- **Certificate expiration monitoring** - Track and alert on expiring certificates
- **Certificate chain validation** - Verify certificate authenticity
- **Secure storage** - Encrypted certificate storage
- **Audit logging** - Complete certificate operation logging

## 🚀 **Quick Start**

### **1. Access Certificate Management**
1. Open VoltPilot frontend
2. Navigate to **Service Center**
3. Click on **OCPP Certificates** tab
4. View and manage certificates

### **2. Generate Client Certificate**
```bash
curl -X POST http://localhost:3001/api/ocpp/certificates/generate-client \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001"
  }'
```

### **3. Install Certificate**
```bash
curl -X POST http://localhost:3001/api/ocpp/certificates/install \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "certificateType": "Client",
    "certificate": "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
  }'
```

## 🔧 **API Endpoints**

### **Certificate Management**
- `GET /api/ocpp/certificates` - Get all certificates
- `POST /api/ocpp/certificates/install` - Install certificate
- `GET /api/ocpp/certificates/:chargePointId` - Get certificates for charge point
- `DELETE /api/ocpp/certificates/:certificateId` - Delete certificate

### **Certificate Generation**
- `POST /api/ocpp/certificates/generate-client` - Generate client certificate
- `POST /api/ocpp/certificates/generate-server` - Generate server certificate

### **Certificate Export**
- `GET /api/ocpp/certificates/export/:certificateId` - Export certificate

## 🛡️ **Security Implementation**

### **1. Certificate Validation**
```javascript
// Automatic validation includes:
- PEM format validation
- Certificate expiration check
- Validity period verification
- Certificate chain validation
```

### **2. Storage Security**
- **Encrypted storage** - Certificates stored securely
- **Access control** - Role-based access to certificates
- **Audit trail** - Complete operation logging
- **Backup support** - Automatic certificate backup

### **3. mTLS Integration**
- **WebSocket over TLS** - Secure OCPP communications
- **Client authentication** - Charge point certificate validation
- **Server authentication** - CSMS certificate validation
- **Certificate pinning** - Enhanced security for production

## 📊 **Certificate Lifecycle**

### **1. Generation**
```mermaid
graph TD
    A[Generate CA Certificate] --> B[Generate Client Certificate]
    B --> C[Sign with CA]
    C --> D[Install on Charge Point]
    D --> E[Validate Installation]
```

### **2. Management**
- **Installation** - Deploy certificates to charge points
- **Validation** - Verify certificate authenticity
- **Monitoring** - Track expiration and status
- **Renewal** - Automatic renewal before expiration
- **Revocation** - Remove compromised certificates

### **3. Expiration Handling**
- **30-day warning** - Alert before expiration
- **Automatic renewal** - Generate new certificates
- **Graceful degradation** - Fallback to BasicAuth
- **Emergency procedures** - Manual certificate replacement

## 🔄 **OCPP Message Flow**

### **Certificate Installation**
```
CSMS -> InstallCertificate -> Charge Point
CSMS <- InstallCertificateStatus <- Charge Point
```

### **Certificate Retrieval**
```
CSMS -> GetInstalledCertificateIds -> Charge Point
CSMS <- GetInstalledCertificateIdsResponse <- Charge Point
```

### **Certificate Deletion**
```
CSMS -> DeleteCertificate -> Charge Point
CSMS <- DeleteCertificateStatus <- Charge Point
```

## 🛠️ **Development and Testing**

### **1. Local Development**
```bash
# Generate CA certificate (automatic on first run)
# Generate client certificate for testing
curl -X POST http://localhost:3001/api/ocpp/certificates/generate-client \
  -H "Content-Type: application/json" \
  -d '{"chargePointId": "TEST-CP"}'

# Install certificate
curl -X POST http://localhost:3001/api/ocpp/certificates/install \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "TEST-CP",
    "certificateType": "Client",
    "certificate": "GENERATED_CERTIFICATE"
  }'
```

### **2. Production Deployment**
```bash
# Use production CA
# Generate certificates with proper CN
# Set appropriate expiration dates
# Enable certificate revocation
```

## 📈 **Monitoring and Analytics**

### **Certificate Statistics**
- **Total certificates** - Count of all certificates
- **Certificates by type** - Client, Server, CA breakdown
- **Expiration status** - Valid, expiring soon, expired
- **Installation success rate** - Success/failure statistics

### **Health Monitoring**
- **Certificate validity** - Real-time validation status
- **Expiration alerts** - Proactive expiration warnings
- **Installation failures** - Failed installation tracking
- **Security events** - Certificate-related security events

## 🔮 **Advanced Features**

### **1. Certificate Pinning**
```javascript
// Pin specific certificates for enhanced security
const pinnedCertificates = [
  'sha256/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  'sha256/BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB='
]
```

### **2. Certificate Revocation**
```javascript
// Revoke compromised certificates
const revocationList = [
  {
    certificateId: 'compromised-cert-id',
    reason: 'Key compromise',
    revokedAt: new Date()
  }
]
```

### **3. Automatic Renewal**
```javascript
// Automatic certificate renewal
const renewalConfig = {
  renewBeforeDays: 30,
  autoRenew: true,
  notificationEmail: 'admin@voltpilot.com'
}
```

## 🚨 **Troubleshooting**

### **Common Issues**

#### **1. Certificate Installation Failed**
**Symptoms**: Certificate installation returns "Rejected" status
**Solutions**:
- Verify certificate format (PEM)
- Check certificate expiration
- Validate certificate chain
- Ensure proper permissions

#### **2. mTLS Connection Failed**
**Symptoms**: Charge point cannot connect with certificate
**Solutions**:
- Verify certificate is installed
- Check certificate validity
- Validate certificate chain
- Review connection logs

#### **3. Certificate Expired**
**Symptoms**: Connections rejected due to expired certificate
**Solutions**:
- Generate new certificate
- Install updated certificate
- Update certificate chain
- Monitor expiration dates

### **Debug Commands**
```bash
# Check certificate status
curl http://localhost:3001/api/ocpp/certificates

# Validate certificate
openssl x509 -in certificate.pem -text -noout

# Check certificate expiration
openssl x509 -in certificate.pem -dates -noout

# Verify certificate chain
openssl verify -CAfile ca-cert.pem client-cert.pem
```

## 🔒 **Security Best Practices**

### **1. Certificate Management**
- **Use strong CA** - Generate CA with 4096-bit RSA
- **Short validity periods** - 1-year certificates for production
- **Regular rotation** - Rotate certificates every 6-12 months
- **Secure storage** - Encrypt certificate storage
- **Access control** - Limit certificate management access

### **2. Production Deployment**
- **Use production CA** - Don't use self-signed CA in production
- **Certificate pinning** - Pin certificates for enhanced security
- **Revocation support** - Implement certificate revocation
- **Monitoring** - Monitor certificate health and expiration
- **Backup** - Regular certificate backup

### **3. Network Security**
- **TLS 1.3** - Use latest TLS version
- **Strong ciphers** - Use strong encryption ciphers
- **Perfect Forward Secrecy** - Enable PFS
- **Certificate transparency** - Log certificate issuance

## 📞 **Support and Maintenance**

### **Certificate Lifecycle Management**
1. **Planning** - Plan certificate renewal schedule
2. **Generation** - Generate new certificates
3. **Installation** - Deploy certificates to charge points
4. **Validation** - Verify certificate installation
5. **Monitoring** - Monitor certificate health
6. **Renewal** - Renew certificates before expiration
7. **Cleanup** - Remove expired certificates

### **Emergency Procedures**
1. **Certificate compromise** - Immediate revocation and replacement
2. **CA compromise** - Regenerate entire certificate chain
3. **Mass expiration** - Emergency certificate generation
4. **System failure** - Restore from backup

---

**🔐 Security Notice**: Certificate management handles sensitive cryptographic material. Always follow security best practices, use strong encryption, and keep private keys secure. Never commit certificates or private keys to version control.

**🎉 Congratulations!** Your VoltPilot system now includes enterprise-grade certificate management with mTLS support, providing the highest level of security for OCPP 2.0.1 communications.


