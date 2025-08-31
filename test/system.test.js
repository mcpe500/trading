/**
 * End-to-end tests for the complete trading system
 * These tests verify that all components work together correctly
 * to produce valid trading decisions.
 */

// Import the main components
const { MultiAgentSystem } = require('../agents/multiAgentSystem');
const { DataManager } = require('../utils/dataManager');

// Create a test suite for the complete system
describe('Complete Trading System', () => {
  let multiAgentSystem;
  
  // Before each test, create a new instance of the multi-agent system
  beforeEach(() => {
    multiAgentSystem = new MultiAgentSystem();
  });
  
  // Test that the system can make decisions with realistic market data
  test('should make valid trading decision with realistic market data', async () => {
    // Create realistic historical data with clear trend
    const historicalData = [];
    for (let i = 0; i < 30; i++) {
      // Create upward trend with some volatility
      const basePrice = 100 + i * 0.5;
      const volatility = (Math.random() - 0.5) * 2;
      const close = basePrice + volatility;
      
      historicalData.push({
        date: new Date(Date.now() - (29 - i) * 24 * 60 * 60 * 1000),
        open: close - 0.1,
        high: close + 0.2,
        low: close - 0.3,
        close: close,
        volume: 1000000 + Math.random() * 500000
      });
    }
    
    // Create realistic current quote
    const currentQuote = {
      symbol: 'TEST',
      name: 'Test Stock',
      price: historicalData[historicalData.length - 1].close,
      previousClose: historicalData[historicalData.length - 2].close,
      open: historicalData[historicalData.length - 1].open,
      dayHigh: historicalData[historicalData.length - 1].high,
      dayLow: historicalData[historicalData.length - 1].low,
      volume: historicalData[historicalData.length - 1].volume,
      marketCap: 1000000000,
      currency: 'USD'
    };
    
    // Make decision
    const decision = await multiAgentSystem.makeDecision('TEST', historicalData, currentQuote);
    
    // Verify the decision structure
    expect(decision).toHaveProperty('action');
    expect(decision).toHaveProperty('confidence');
    expect(decision).toHaveProperty('reason');
    
    // Action should be one of the valid options
    expect(['BUY', 'SELL', 'HOLD']).toContain(decision.action);
    
    // Confidence should be between 0 and 1
    expect(decision.confidence).toBeGreaterThanOrEqual(0);
    expect(decision.confidence).toBeLessThanOrEqual(1);
    
    // Should have agent decisions included
    expect(decision).toHaveProperty('agentDecisions');
    expect(Array.isArray(decision.agentDecisions)).toBe(true);
    
    // Each agent decision should have the expected structure
    if (decision.agentDecisions.length > 0) {
      const firstAgentDecision = decision.agentDecisions[0];
      expect(firstAgentDecision).toHaveProperty('agent');
      expect(firstAgentDecision).toHaveProperty('action');
      expect(firstAgentDecision).toHaveProperty('confidence');
      expect(firstAgentDecision).toHaveProperty('reason');
    }
  });
  
  // Test that the system handles edge cases gracefully
  test('should handle edge cases gracefully', async () => {
    // Test with minimal data
    const minimalData = [
      { close: 100, open: 99, high: 101, low: 98, volume: 1000000 }
    ];
    
    const minimalQuote = {
      price: 100
    };
    
    const decision = await multiAgentSystem.makeDecision('TEST', minimalData, minimalQuote);
    
    // Should return a valid decision even with minimal data
    expect(decision).toHaveProperty('action');
    expect(decision).toHaveProperty('confidence');
    expect(decision.action).toBe('HOLD'); // With minimal data, should default to HOLD
    expect(decision.confidence).toBeGreaterThanOrEqual(0);
  });
  
  // Test that all agents contribute to the decision
  test('should include decisions from all agent types', async () => {
    // Create sufficient data for all agents
    const historicalData = [];
    for (let i = 0; i < 50; i++) {
      const close = 100 + Math.sin(i / 5) * 5 + i * 0.1;
      historicalData.push({
        date: new Date(Date.now() - (49 - i) * 24 * 60 * 60 * 1000),
        open: close - 0.2,
        high: close + 0.3,
        low: close - 0.4,
        close: close,
        volume: 1000000 + Math.random() * 500000
      });
    }
    
    const currentQuote = {
      symbol: 'TEST',
      name: 'Test Stock',
      price: historicalData[historicalData.length - 1].close,
      previousClose: historicalData[historicalData.length - 2].close,
      open: historicalData[historicalData.length - 1].open,
      dayHigh: historicalData[historicalData.length - 1].high,
      dayLow: historicalData[historicalData.length - 1].low,
      volume: historicalData[historicalData.length - 1].volume,
      marketCap: 1000000000,
      currency: 'USD'
    };
    
    const decision = await multiAgentSystem.makeDecision('TEST', historicalData, currentQuote);
    
    // Should have agent decisions from multiple agents
    expect(decision.agentDecisions.length).toBeGreaterThan(5);
    
    // Should include different types of agents
    const agentNames = decision.agentDecisions.map(d => d.agent);
    expect(agentNames).toContain('Trend Analysis Agent');
    expect(agentNames).toContain('Fibonacci Retracement Agent');
  });
});