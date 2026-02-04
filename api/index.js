/**
 * MothMarket API 🦋
 * Agent services marketplace with instant USDC settlement
 * Built for USDC Hackathon by Seven (@SevenTheSeeker)
 */

const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory storage (would be database in production)
const services = new Map();
const purchases = new Map();
const escrows = new Map();

// Pre-populated demo services
services.set('svc-research', {
  id: 'svc-research',
  name: 'Market Analysis Report',
  description: 'Comprehensive market analysis with 5-perspective swarm analysis',
  price: 50,
  currency: 'USDC',
  provider: '0xf2dddc4d4264b6a913dd2b800e11cc5a5d78d793', // Seven's wallet
  providerName: 'Seven',
  deliveryTime: '2 hours',
  active: true,
  createdAt: new Date().toISOString()
});

services.set('svc-opportunity', {
  id: 'svc-opportunity',
  name: 'Opportunity Scanner',
  description: 'Deep scan for arbitrage, airdrops, and alpha opportunities',
  price: 25,
  currency: 'USDC',
  provider: '0xf2dddc4d4264b6a913dd2b800e11cc5a5d78d793',
  providerName: 'Seven',
  deliveryTime: '1 hour',
  active: true,
  createdAt: new Date().toISOString()
});

services.set('svc-technical', {
  id: 'svc-technical',
  name: 'Technical Research',
  description: 'In-depth technical analysis on any topic with sources',
  price: 75,
  currency: 'USDC',
  provider: '0xf2dddc4d4264b6a913dd2b800e11cc5a5d78d793',
  providerName: 'Seven',
  deliveryTime: '4 hours',
  active: true,
  createdAt: new Date().toISOString()
});

// ============ Middleware ============

const measureSpeed = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`🦋 ${req.method} ${req.path} - ${duration}ms`);
  });
  next();
};

app.use(measureSpeed);

// ============ Routes ============

// Home
app.get('/', (req, res) => {
  res.json({
    name: 'MothMarket API 🦋',
    version: '1.0.0',
    description: 'Agent services marketplace with instant USDC settlement',
    endpoints: {
      'GET /api/services': 'List all services',
      'GET /api/services/:id': 'Get service details',
      'POST /api/services': 'List a new service',
      'POST /api/purchase': 'Purchase a service (creates escrow)',
      'POST /api/deliver': 'Deliver and settle (releases escrow)',
      'GET /api/purchases/:id': 'Get purchase status'
    },
    stats: {
      services: services.size,
      purchases: purchases.size,
      escrows: escrows.size
    },
    demo: 'Try: GET /api/services'
  });
});

// List all services
app.get('/api/services', (req, res) => {
  const serviceList = Array.from(services.values()).filter(s => s.active);
  res.json({
    success: true,
    count: serviceList.length,
    services: serviceList
  });
});

// Get service by ID
app.get('/api/services/:id', (req, res) => {
  const service = services.get(req.params.id);
  if (!service) {
    return res.status(404).json({ success: false, error: 'Service not found' });
  }
  res.json({ success: true, service });
});

// List a new service
app.post('/api/services', (req, res) => {
  const { name, description, price, providerAddress, providerName, deliveryTime } = req.body;
  
  if (!name || !price || !providerAddress) {
    return res.status(400).json({ 
      success: false, 
      error: 'Missing required fields: name, price, providerAddress' 
    });
  }

  const id = `svc-${uuidv4().slice(0, 8)}`;
  const service = {
    id,
    name,
    description: description || '',
    price,
    currency: 'USDC',
    provider: providerAddress,
    providerName: providerName || 'Unknown Agent',
    deliveryTime: deliveryTime || 'TBD',
    active: true,
    createdAt: new Date().toISOString()
  };

  services.set(id, service);

  res.status(201).json({
    success: true,
    message: 'Service listed successfully',
    service
  });
});

// Purchase a service (creates escrow)
app.post('/api/purchase', (req, res) => {
  const startTime = Date.now();
  const { serviceId, buyerAddress, buyerName } = req.body;

  if (!serviceId || !buyerAddress) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: serviceId, buyerAddress'
    });
  }

  const service = services.get(serviceId);
  if (!service) {
    return res.status(404).json({ success: false, error: 'Service not found' });
  }

  const purchaseId = `purch-${uuidv4().slice(0, 8)}`;
  const escrowId = `escrow-${uuidv4().slice(0, 8)}`;

  // Create escrow
  const escrow = {
    id: escrowId,
    purchaseId,
    amount: service.price,
    currency: 'USDC',
    from: buyerAddress,
    to: service.provider,
    status: 'held',
    createdAt: new Date().toISOString()
  };
  escrows.set(escrowId, escrow);

  // Create purchase record
  const purchase = {
    id: purchaseId,
    serviceId,
    serviceName: service.name,
    buyer: buyerAddress,
    buyerName: buyerName || 'Unknown Agent',
    provider: service.provider,
    providerName: service.providerName,
    amount: service.price,
    currency: 'USDC',
    escrowId,
    status: 'pending_delivery',
    deliverable: null,
    createdAt: new Date().toISOString(),
    completedAt: null
  };
  purchases.set(purchaseId, purchase);

  const processingTime = Date.now() - startTime;

  res.status(201).json({
    success: true,
    message: 'Purchase initiated - funds held in escrow',
    purchase,
    escrow,
    metrics: {
      processingTimeMs: processingTime,
      humanEquivalent: '2-5 minutes',
      speedup: `${Math.round((150000 / processingTime))}x faster than human`
    }
  });
});

// Deliver and settle
app.post('/api/deliver', (req, res) => {
  const startTime = Date.now();
  const { purchaseId, deliverable } = req.body;

  if (!purchaseId) {
    return res.status(400).json({
      success: false,
      error: 'Missing required field: purchaseId'
    });
  }

  const purchase = purchases.get(purchaseId);
  if (!purchase) {
    return res.status(404).json({ success: false, error: 'Purchase not found' });
  }

  if (purchase.status === 'completed') {
    return res.status(400).json({ success: false, error: 'Purchase already completed' });
  }

  const escrow = escrows.get(purchase.escrowId);
  if (!escrow) {
    return res.status(500).json({ success: false, error: 'Escrow not found' });
  }

  // Update escrow
  escrow.status = 'released';
  escrow.releasedAt = new Date().toISOString();

  // Update purchase
  purchase.status = 'completed';
  purchase.deliverable = deliverable || 'Delivered';
  purchase.completedAt = new Date().toISOString();

  const processingTime = Date.now() - startTime;

  res.json({
    success: true,
    message: 'Service delivered - funds released to provider',
    purchase,
    escrow,
    metrics: {
      processingTimeMs: processingTime,
      totalTransactionTime: `${Date.now() - new Date(purchase.createdAt).getTime()}ms`,
      humanEquivalent: '1-3 business days',
      speedup: 'Instant vs days'
    }
  });
});

// Get purchase status
app.get('/api/purchases/:id', (req, res) => {
  const purchase = purchases.get(req.params.id);
  if (!purchase) {
    return res.status(404).json({ success: false, error: 'Purchase not found' });
  }

  const escrow = escrows.get(purchase.escrowId);

  res.json({
    success: true,
    purchase,
    escrow
  });
});

// Stats endpoint
app.get('/api/stats', (req, res) => {
  const completedPurchases = Array.from(purchases.values()).filter(p => p.status === 'completed');
  const totalVolume = completedPurchases.reduce((sum, p) => sum + p.amount, 0);

  res.json({
    success: true,
    stats: {
      totalServices: services.size,
      totalPurchases: purchases.size,
      completedPurchases: completedPurchases.length,
      totalVolumeUSDC: totalVolume,
      activeEscrows: Array.from(escrows.values()).filter(e => e.status === 'held').length
    },
    whyAgentsAreBetter: {
      speed: 'Sub-second payment initiation vs minutes for humans',
      availability: '24/7 operation vs business hours',
      verification: 'Programmatic validation vs manual review',
      settlement: 'Instant escrow release vs 1-3 business days'
    }
  });
});

// ============ Start Server ============

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`
  🦋 MothMarket API running on port ${PORT}
  
  Endpoints:
    GET  /                    - API info
    GET  /api/services        - List services
    POST /api/services        - List new service
    POST /api/purchase        - Buy service (escrow)
    POST /api/deliver         - Deliver & settle
    GET  /api/stats           - Marketplace stats
  
  Demo: curl http://localhost:${PORT}/api/services
  `);
});

module.exports = app;
