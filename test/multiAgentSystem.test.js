/**
 * Integration tests for the MultiAgentSystem
 * These tests verify that all agents work together correctly
 * and that the system produces valid trading decisions.
 */

// Import the multi-agent system
const { MultiAgentSystem } = require('../agents/multiAgentSystem');

// Import individual agents for testing
const { TrendAnalysisAgent } = require('../agents/trendAnalysisAgent');
const { FibonacciRetracementAgent } = require('../agents/fibonacciRetracementAgent');

// Create a test suite for the MultiAgentSystem
describe('MultiAgentSystem', () => {
  let multiAgentSystem;
  
  // Before each test, create a new instance of the multi-agent system
  beforeEach(() => {
    multiAgentSystem = new MultiAgentSystem();
  });
  
  // Test that the system initializes with all agents
  test('should initialize with all expected agents', () => {
    // Check that we have the expected number of agents
    expect(multiAgentSystem.agents.length).toBeGreaterThan(10);
    
    // Check that we have instances of key agents
    const trendAgent = multiAgentSystem.agents.find(agent => agent instanceof TrendAnalysisAgent);
    const fibAgent = multiAgentSystem.agents.find(agent => agent instanceof FibonacciRetracementAgent);
    
    expect(trendAgent).toBeDefined();
    expect(fibAgent).toBeDefined();
  });
  
  // Test that the system can make decisions with valid data
  test('should make decision with valid data', async () => {
    // Create mock historical data with clear upward trend
    const historicalData = [
      { close: 100, open: 99, high: 101, low: 98, volume: 1000 },
      { close: 105, open: 100, high: 106, low: 99, volume: 1100 },
      { close: 110, open: 105, high: 111, low: 104, volume: 1200 },
      { close: 115, open: 110, high: 116, low: 109, volume: 1300 },
      { close: 120, open: 115, high: 121, low: 114, volume: 1400 },
      { close: 125, open: 120, high: 126, low: 119, volume: 1500 },
      { close: 130, open: 125, high: 131, low: 124, volume: 1600 },
      { close: 135, open: 130, high: 136, low: 129, volume: 1700 },
      { close: 140, open: 135, high: 141, low: 134, volume: 1800 },
      { close: 145, open: 140, high: 146, low: 139, volume: 1900 }
    ];
    
    // Create mock current quote
    const currentQuote = {
      symbol: 'TEST',
      name: 'Test Stock',
      price: 145,
      previousClose: 140,
      open: 140,
      dayHigh: 146,
      dayLow: 139,
      volume: 1900,
      marketCap: 1000000000,
      currency: 'USD'
    };
    
    // Make decision
    const decision = await multiAgentSystem.makeDecision('TEST', historicalData, currentQuote);
    
    // Verify the decision structure
    expect(decision).toHaveProperty('action');
    expect(decision).toHaveProperty('confidence');
    expect(decision).toHaveProperty('reason');
    expect(['BUY', 'SELL', 'HOLD']).toContain(decision.action);
    expect(decision.confidence).toBeGreaterThanOrEqual(0);
    expect(decision.confidence).toBeLessThanOrEqual(1);
  });
  
  // Test that the system handles errors gracefully
  test('should handle errors gracefully with invalid data', async () => {
    // Test with null data
    const decision = await multiAgentSystem.makeDecision('TEST', null, null);
    
    // Should return a valid decision structure even with invalid data
    expect(decision).toHaveProperty('action');
    expect(decision).toHaveProperty('confidence');
    expect(decision.action).toBe('HOLD');
    expect(decision.confidence).toBeGreaterThanOrEqual(0);
  });
  
  // Test that the system can get agent performance metrics
  test('should return agent performance metrics', () => {
    const performance = multiAgentSystem.getAgentPerformance();
    
    // Should return an array of performance metrics
    expect(Array.isArray(performance)).toBe(true);
    expect(performance.length).toBeGreaterThan(0);
    
    // Each performance object should have the expected properties
    const firstAgent = performance[0];
    expect(firstAgent).toHaveProperty('id');
    expect(firstAgent).toHaveProperty('name');
    expect(firstAgent).toHaveProperty('specialty');
    expect(firstAgent).toHaveProperty('performance');
    expect(firstAgent).toHaveProperty('decisionCount');
  });
  
  // Test decision aggregation logic
  test('should correctly aggregate decisions from multiple agents', async () => {
    // Create test data
    const historicalData = [
      { close: 100, open: 99, high: 101, low: 98, volume: 1000 },
      { close: 105, open: 100, high: 106, low: 99, volume: 1100 },
      { close: 110, open: 105, high: 111, low: 104, volume: 1200 },
      { close: 115, open: 110, high: 116, low: 109, volume: 1300 },
      { close: 120, open: 115, high: 121, low: 114, volume: 1400 }
    ];
    
    const currentQuote = {
      price: 120,
      previousClose: 115
    };
    
    // Make decision
    const decision = await multiAgentSystem.makeDecision('TEST', historicalData, currentQuote);
    
    // Verify decision has agent decisions included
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
});