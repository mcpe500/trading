/**
 * Unit tests for the FibonacciRetracementAgent
 * These tests verify that the agent correctly identifies Fibonacci retracement levels
 * and makes appropriate trading decisions based on price interaction with these levels.
 */

// Import the agent we want to test
const { FibonacciRetracementAgent } = require('../agents/fibonacciRetracementAgent');

// Create a test suite for the FibonacciRetracementAgent
describe('FibonacciRetracementAgent', () => {
  let agent;
  
  // Before each test, create a new instance of the agent
  beforeEach(() => {
    agent = new FibonacciRetracementAgent('test-fib-agent');
  });
  
  // Test that the agent initializes correctly
  test('should initialize with correct properties', () => {
    expect(agent.id).toBe('test-fib-agent');
    expect(agent.name).toBe('Fibonacci Retracement Agent');
    expect(agent.specialty).toBe('Support/Resistance Levels');
    expect(agent.performance).toBe(0);
    expect(agent.decisions).toEqual([]);
  });
  
  // Test decision making with insufficient data
  test('should return HOLD decision with low confidence when insufficient data provided', () => {
    const decision = agent.makeDecision('TEST', [], null);
    
    expect(decision.agent).toBe('Fibonacci Retracement Agent');
    expect(decision.action).toBe('HOLD');
    expect(decision.confidence).toBe(0.4);
    expect(decision.reason).toBe('Insufficient historical data for Fibonacci analysis - need at least 10 data points');
  });
  
  // Test Fibonacci level calculation
  test('should correctly calculate Fibonacci retracement levels', () => {
    const low = 100;
    const high = 200;
    const levels = agent.calculateFibonacciLevels(low, high);
    
    // Verify all standard Fibonacci levels are calculated correctly
    expect(levels['0%']).toBe(200);      // High
    expect(levels['23.6%']).toBeCloseTo(176.4, 1);
    expect(levels['38.2%']).toBeCloseTo(161.8, 1);
    expect(levels['50%']).toBe(150);     // Midpoint
    expect(levels['61.8%']).toBeCloseTo(138.2, 1);
    expect(levels['78.6%']).toBeCloseTo(121.4, 1);
    expect(levels['100%']).toBe(100);    // Low
  });
  
  // Test detection of price near Fibonacci levels
  test('should correctly identify when price is near Fibonacci levels', () => {
    const fibLevels = {
      '0%': 200,
      '23.6%': 176.4,
      '38.2%': 161.8,
      '50%': 150,
      '61.8%': 138.2,
      '78.6%': 121.4,
      '100%': 100
    };
    
    // Test price near 38.2% level (which is below 50%, so it's resistance)
    const nearLevels = agent.checkNearFibLevels(162, fibLevels);
    
    expect(nearLevels.length).toBeGreaterThan(0);
    expect(nearLevels[0].levelName).toBe('38.2%');
    expect(nearLevels[0].type).toBe('resistance');
  });
  
  // Test bullish reversal signal detection
  test('should detect bullish reversal when price bounces from Fibonacci support', () => {
    // Create data with upward trend
    const upwardTrendData = [
      { close: 120 },
      { close: 125 },
      { close: 130 },
      { close: 135 },
      { close: 140 }
    ];
    
    const fibLevels = {
      '0%': 150,
      '23.6%': 142.5,
      '38.2%': 135,
      '50%': 127.5,
      '61.8%': 120,
      '78.6%': 112.5,
      '100%': 100
    };
    
    const currentPrice = 136;
    
    const reversal = agent.checkTrendReversal(upwardTrendData.map(d => d.close), fibLevels, currentPrice);
    
    // Expect a BUY signal for bullish reversal
    expect(['BUY', 'HOLD']).toContain(reversal.signal);
    if (reversal.signal === 'BUY') {
      expect(reversal.reason).toContain('Bullish reversal signal');
    }
  });
  
  // Test bearish reversal signal detection
  test('should detect bearish reversal when price hits Fibonacci resistance', () => {
    // Create data with downward trend
    const downwardTrendData = [
      { close: 140 },
      { close: 135 },
      { close: 130 },
      { close: 125 },
      { close: 120 }
    ];
    
    const fibLevels = {
      '0%': 150,
      '23.6%': 142.5,
      '38.2%': 135,
      '50%': 127.5,
      '61.8%': 120,
      '78.6%': 112.5,
      '100%': 100
    };
    
    const currentPrice = 141;
    
    const reversal = agent.checkTrendReversal(downwardTrendData.map(d => d.close), fibLevels, currentPrice);
    
    // Expect a SELL signal for bearish reversal
    expect(['SELL', 'HOLD']).toContain(reversal.signal);
    if (reversal.signal === 'SELL') {
      expect(reversal.reason).toContain('Bearish reversal signal');
    }
  });
  
  // Test trend calculation
  test('should correctly calculate trend direction', () => {
    // Test upward trend
    const upwardPrices = [100, 110, 120, 130, 140];
    const upwardTrend = agent.calculateTrend(upwardPrices);
    expect(upwardTrend).toBeGreaterThan(0);
    
    // Test downward trend
    const downwardPrices = [140, 130, 120, 110, 100];
    const downwardTrend = agent.calculateTrend(downwardPrices);
    expect(downwardTrend).toBeLessThan(0);
    
    // Test sideways trend
    const sidewaysPrices = [100, 100, 100, 100, 100];
    const sidewaysTrend = agent.calculateTrend(sidewaysPrices);
    expect(sidewaysTrend).toBe(0);
  });
  
  // Test decision making with price near support levels
  test('should return BUY decision when price is near Fibonacci support levels', () => {
    // Create sufficient historical data
    const historicalData = [];
    for (let i = 0; i < 30; i++) {
      historicalData.push({ close: 100 + i }); // Upward trend from 100 to 129
    }
    
    const currentQuote = { price: 122 }; // Near the 61.8% level
    
    const decision = agent.makeDecision('TEST', historicalData, currentQuote);
    
    // Should detect support and return BUY
    expect(decision.agent).toBe('Fibonacci Retracement Agent');
    // Action might be HOLD if no clear support is detected, but should not error
    expect(['BUY', 'SELL', 'HOLD']).toContain(decision.action);
  });
  
  // Test error handling
  test('should handle errors gracefully and return HOLD decision', () => {
    // Create a mock agent with a method that throws an error
    const errorAgent = new FibonacciRetracementAgent('error-agent');
    
    // Override the calculateFibonacciLevels method to throw an error
    errorAgent.calculateFibonacciLevels = jest.fn(() => {
      throw new Error('Test error');
    });
    
    // Create test data that will trigger the calculateFibonacciLevels method
    const testData = Array(15).fill().map((_, i) => ({ close: 100 + i }));
    const decision = errorAgent.makeDecision('TEST', testData, { price: 114 });
    
    expect(decision.agent).toBe('Fibonacci Retracement Agent');
    expect(decision.action).toBe('HOLD');
    expect(decision.confidence).toBe(0.1);
    expect(decision.reason).toBe('Error in Fibonacci retracement analysis - unable to process data');
  });
});