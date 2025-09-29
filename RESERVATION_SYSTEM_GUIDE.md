# 📅 VoltPilot Reservation System Guide

## Overview

VoltPilot now includes a comprehensive reservation system for booking and managing charging station availability. This system provides OCPP 2.0.1 compliant reservation management with advanced features for time slot booking, availability checking, and reservation lifecycle management.

## 🎯 **Reservation System Features**

### **1. Core OCPP 2.0.1 Compliance**
- **ReserveNow** - Create immediate reservations
- **CancelReservation** - Cancel existing reservations
- **GetReservations** - Retrieve reservation information
- **Reservation status tracking** - Active, Expired, Cancelled

### **2. Advanced Booking Features**
- **Time slot reservations** - Book specific time periods
- **Availability checking** - Real-time connector availability
- **Multi-connector support** - Reserve any available connector
- **ID tag management** - User identification and authorization
- **Parent ID tag support** - Hierarchical user management

### **3. Smart Management**
- **Automatic expiration** - Reservations expire at specified time
- **Conflict prevention** - Prevents double-booking
- **Real-time updates** - Live reservation status
- **Statistics tracking** - Comprehensive reservation analytics
- **Cleanup automation** - Automatic expired reservation cleanup

## 🚀 **Quick Start**

### **1. Access Reservation Management**
1. Open VoltPilot frontend
2. Navigate to **Service Center**
3. Click on **OCPP Reservations** tab
4. View and manage reservations

### **2. Create Immediate Reservation**
```bash
curl -X POST http://localhost:3001/api/ocpp/reservations \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "connectorId": 1,
    "expiryDate": "2024-12-31T18:00:00Z",
    "idTag": "USER001"
  }'
```

### **3. Create Time Slot Reservation**
```bash
curl -X POST http://localhost:3001/api/ocpp/reservations/time-slot \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "connectorId": 1,
    "startTime": "2024-12-31T14:00:00Z",
    "endTime": "2024-12-31T16:00:00Z",
    "idTag": "USER001"
  }'
```

## 🔧 **API Endpoints**

### **Reservation Management**
- `GET /api/ocpp/reservations` - Get all reservations
- `POST /api/ocpp/reservations` - Create immediate reservation
- `GET /api/ocpp/reservations/:chargePointId` - Get reservations for charge point
- `DELETE /api/ocpp/reservations/:reservationId` - Cancel reservation
- `PUT /api/ocpp/reservations/:reservationId` - Update reservation

### **Time Slot Management**
- `POST /api/ocpp/reservations/time-slot` - Create time slot reservation
- `GET /api/ocpp/reservations/:chargePointId/availability` - Get available time slots

### **Maintenance**
- `POST /api/ocpp/reservations/cleanup` - Clean up expired reservations

## 📊 **Reservation Lifecycle**

### **1. Creation**
```mermaid
graph TD
    A[User Request] --> B[Validate Request]
    B --> C[Check Availability]
    C --> D[Create Reservation]
    D --> E[Update Status]
    E --> F[Notify User]
```

### **2. Management**
- **Active** - Reservation is valid and connector is reserved
- **Expired** - Reservation has passed its expiry date
- **Cancelled** - Reservation was manually cancelled
- **Completed** - Reservation was used for charging session

### **3. Cleanup**
- **Automatic expiration** - Reservations expire at specified time
- **Manual cancellation** - Users can cancel reservations
- **System cleanup** - Automatic cleanup of expired reservations
- **Conflict resolution** - Handle overlapping reservations

## 🛡️ **Validation and Security**

### **1. Request Validation**
```javascript
// Validation includes:
- Charge point ID validation
- Connector ID range check (1-10)
- Expiry date validation (future date, max 24 hours)
- ID tag format validation (1-20 characters)
- Availability conflict check
```

### **2. Security Features**
- **ID tag authentication** - User identification
- **Parent ID tag support** - Hierarchical authorization
- **Reservation ownership** - Users can only cancel their own reservations
- **Time validation** - Prevents past date reservations
- **Conflict prevention** - Prevents double-booking

## 📈 **Analytics and Monitoring**

### **Reservation Statistics**
- **Total reservations** - Count of all reservations
- **Active reservations** - Currently valid reservations
- **Expired reservations** - Past expiry date
- **Cancelled reservations** - Manually cancelled
- **Average duration** - Mean reservation length
- **By charge point** - Per-station statistics

### **Real-time Monitoring**
- **Live availability** - Real-time connector status
- **Reservation conflicts** - Overlap detection
- **Expiration alerts** - Proactive expiry warnings
- **Usage patterns** - Peak time analysis

## 🔄 **OCPP Message Flow**

### **Reservation Creation**
```
CSMS -> ReserveNow -> Charge Point
CSMS <- ReserveNowStatus <- Charge Point
```

### **Reservation Cancellation**
```
CSMS -> CancelReservation -> Charge Point
CSMS <- CancelReservationStatus <- Charge Point
```

### **Reservation Retrieval**
```
CSMS -> GetReservations -> Charge Point
CSMS <- GetReservationsResponse <- Charge Point
```

## 🛠️ **Development and Testing**

### **1. Local Development**
```bash
# Create test reservation
curl -X POST http://localhost:3001/api/ocpp/reservations \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "TEST-CP",
    "connectorId": 1,
    "expiryDate": "2024-12-31T18:00:00Z",
    "idTag": "TEST-USER"
  }'

# Check availability
curl "http://localhost:3001/api/ocpp/reservations/TEST-CP/availability?connectorId=1&date=2024-12-31&duration=60"

# Cancel reservation
curl -X DELETE http://localhost:3001/api/ocpp/reservations/1 \
  -H "Content-Type: application/json" \
  -d '{"chargePointId": "TEST-CP"}'
```

### **2. Production Deployment**
```bash
# Use production charge point IDs
# Set appropriate expiry times
# Enable automatic cleanup
# Monitor reservation patterns
```

## 📱 **Frontend Integration**

### **Reservation Management UI**
- **Real-time availability** - Live connector status
- **Time slot booking** - Click-to-book interface
- **Reservation calendar** - Visual time slot display
- **Status indicators** - Active, expired, cancelled status
- **Quick actions** - Cancel, extend, modify reservations

### **User Experience Features**
- **Drag-and-drop booking** - Intuitive time slot selection
- **Availability filtering** - Filter by date, time, connector
- **Reservation history** - Past and current reservations
- **Notification system** - Expiry and conflict alerts
- **Mobile responsive** - Works on all devices

## 🔮 **Advanced Features**

### **1. Smart Scheduling**
```javascript
// Intelligent time slot suggestions
const smartSlots = {
  peakHours: ['08:00-10:00', '17:00-19:00'],
  offPeakHours: ['22:00-06:00'],
  weekendRates: 'reduced',
  holidaySchedule: 'special'
}
```

### **2. Predictive Analytics**
```javascript
// Usage pattern analysis
const analytics = {
  peakUsageTimes: ['08:00-10:00', '17:00-19:00'],
  averageSessionLength: 45, // minutes
  popularConnectors: [1, 2],
  userPreferences: {
    preferredTimes: ['morning', 'evening'],
    averageDuration: 60
  }
}
```

### **3. Integration Features**
- **Calendar integration** - Sync with external calendars
- **Payment processing** - Reservation fees and deposits
- **Notification system** - SMS, email, push notifications
- **API webhooks** - Real-time reservation events
- **Multi-language support** - Internationalization

## 🚨 **Troubleshooting**

### **Common Issues**

#### **1. Reservation Creation Failed**
**Symptoms**: Reservation returns "Rejected" status
**Solutions**:
- Check connector availability
- Verify expiry date is in the future
- Validate ID tag format
- Ensure no conflicting reservations

#### **2. Time Slot Not Available**
**Symptoms**: Time slot booking fails
**Solutions**:
- Check for existing reservations
- Verify time slot is in the future
- Check connector status
- Review reservation conflicts

#### **3. Reservation Not Found**
**Symptoms**: Cannot cancel or modify reservation
**Solutions**:
- Verify reservation ID
- Check reservation ownership
- Ensure reservation is still active
- Review reservation history

### **Debug Commands**
```bash
# Check all reservations
curl http://localhost:3001/api/ocpp/reservations

# Check specific charge point
curl http://localhost:3001/api/ocpp/reservations/SIM-001

# Check availability
curl "http://localhost:3001/api/ocpp/reservations/SIM-001/availability?connectorId=1&date=2024-12-31"

# Clean up expired reservations
curl -X POST http://localhost:3001/api/ocpp/reservations/cleanup
```

## 🔒 **Best Practices**

### **1. Reservation Management**
- **Set appropriate expiry times** - Balance availability and user needs
- **Monitor reservation patterns** - Optimize availability
- **Implement cleanup routines** - Regular expired reservation cleanup
- **Handle conflicts gracefully** - Provide alternative options
- **Track usage analytics** - Improve service quality

### **2. User Experience**
- **Clear availability display** - Show real-time status
- **Intuitive booking interface** - Easy time slot selection
- **Proactive notifications** - Expiry and conflict alerts
- **Flexible cancellation** - Easy reservation management
- **Mobile optimization** - Responsive design

### **3. System Performance**
- **Efficient queries** - Optimize database performance
- **Caching strategies** - Cache availability data
- **Load balancing** - Handle peak booking times
- **Monitoring** - Track system performance
- **Backup procedures** - Data protection

## 📞 **Support and Maintenance**

### **Reservation Lifecycle Management**
1. **Planning** - Plan reservation policies and rules
2. **Creation** - Create reservations with proper validation
3. **Monitoring** - Monitor reservation status and conflicts
4. **Maintenance** - Clean up expired reservations
5. **Analytics** - Analyze usage patterns and optimize

### **Emergency Procedures**
1. **System failure** - Restore from backup
2. **Data corruption** - Rebuild reservation data
3. **High load** - Scale system resources
4. **Conflict resolution** - Handle overlapping reservations
5. **User complaints** - Resolve booking issues

---

**📅 Booking Notice**: The reservation system provides real-time availability and booking management. Always ensure proper validation, handle conflicts gracefully, and maintain data integrity for optimal user experience.

**🎉 Congratulations!** Your VoltPilot system now includes a comprehensive reservation system with OCPP 2.0.1 compliance, providing advanced booking functionality for charging station management.


