const { Agent } = require('./agent');

/**
 * FibonacciRetracementAgent is a specialized agent that identifies potential support and resistance
 * levels using Fibonacci retracement techniques. It helps predict where price might reverse
 * based on key Fibonacci ratios.
 * 
 * The agent uses the following Fibonacci levels:
 * - 23.6%: Shallow retracement level
 * - 38.2%: Moderate retracement level
 * - 50%: Midpoint (not a Fibonacci ratio but widely used)
 * - 61.8%: Deep retracement level (golden ratio)
 * - 78.6%: Square root of 0.618
 * 
 * These levels are used to identify potential areas where price might bounce (support) or 
 * reverse (resistance) during a trend.
 */
class FibonacciRetracementAgent extends Agent {
  /**
   * Constructor for the FibonacciRetracementAgent
   * @param {string} id - Unique identifier for this agent instance
   */
  constructor(id) {
    // Call the parent constructor with agent name and specialty
    super(id, 'Fibonacci Retracement Agent', 'Support/Resistance Levels');
  }

  /**
   * Make a trading decision based on Fibonacci retracement analysis
   * @param {string} symbol - The stock symbol being analyzed
   * @param {Array} historicalData - Array of historical price data
   * @param {Object} currentQuote - Current market quote data
   * @returns {Object} Decision object containing action, confidence, and reasoning
   */
  makeDecision(symbol, historicalData, currentQuote) {
    try {
      // Validate that we have sufficient historical data (at least 10 data points)
      // More data points provide better accuracy for Fibonacci analysis
      if (!historicalData || historicalData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient historical data for Fibonacci analysis - need at least 10 data points'
        };
      }

      // Filter out invalid data points to ensure we only work with valid close prices
      // This prevents errors from null or undefined values in the dataset
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      // Check if we still have sufficient valid data after filtering
      if (validData.length < 10) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.4, 
          reason: 'Insufficient valid price data for Fibonacci analysis - too many invalid data points'
        };
      }

      // Extract closing prices from valid data for Fibonacci calculations
      const prices = validData.map(day => day.close);
      
      // Find recent high and low points for Fibonacci calculation
      // Using the last 30 days of data to capture significant price movements
      const recentData = prices.slice(-30); // Last 30 days
      const highest = Math.max(...recentData);  // Highest price in recent period
      const lowest = Math.min(...recentData);    // Lowest price in recent period
      
      // Get the current market price from quote data, fallback to last historical price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Calculate Fibonacci retracement levels based on the recent high-low range
      // These levels represent potential support/resistance areas
      const fibLevels = this.calculateFibonacciLevels(lowest, highest);
      
      // Initialize decision variables
      let action = 'HOLD';      // Default action
      let confidence = 0.5;     // Neutral confidence
      let reason = 'Neutral Fibonacci outlook - no significant levels detected'; // Reasoning for the decision
      
      // Check if the current price is near any key Fibonacci levels
      // This identifies potential support/resistance areas where price might react
      const nearLevels = this.checkNearFibLevels(currentPrice, fibLevels);
      
      // If we found levels near the current price, evaluate them for trading signals
      if (nearLevels.length > 0) {
        // Separate support levels (where price might bounce) from resistance levels (where price might reverse)
        const supportLevels = nearLevels.filter(level => level.type === 'support');
        const resistanceLevels = nearLevels.filter(level => level.type === 'resistance');
        
        // If near support levels, this is a potential buying opportunity
        if (supportLevels.length > 0) {
          action = 'BUY';
          // Confidence increases with the number of support levels nearby
          confidence = Math.min(0.85, 0.6 + (supportLevels.length * 0.1));
          reason = `Price near Fibonacci support level(s): ${supportLevels.map(l => l.levelName).join(', ')}`;
        } 
        // If near resistance levels, this is a potential selling opportunity
        else if (resistanceLevels.length > 0) {
          action = 'SELL';
          // Confidence increases with the number of resistance levels nearby
          confidence = Math.min(0.85, 0.6 + (resistanceLevels.length * 0.1));
          reason = `Price near Fibonacci resistance level(s): ${resistanceLevels.map(l => l.levelName).join(', ')}`;
        }
      }
      
      // Check for trend reversal signals based on price interaction with Fibonacci levels
      // This looks for confirmation that price is actually reversing at Fibonacci levels
      const trendReversal = this.checkTrendReversal(prices, fibLevels, currentPrice);
      if (trendReversal.signal !== 'HOLD') {
        // Override previous decision if a strong reversal signal is detected
        action = trendReversal.signal;
        // Increase confidence for confirmed reversal signals
        confidence = Math.min(0.9, confidence + 0.2);
        reason = trendReversal.reason;
      }
      
      // Return the decision with detailed Fibonacci analysis for transparency
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        fibonacci: {
          levels: fibLevels,
          nearLevels: nearLevels,
          highest: isNaN(highest) ? 0 : highest,
          lowest: isNaN(lowest) ? 0 : lowest,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice
        }
      };
    } catch (error) {
      // Handle any unexpected errors during analysis
      console.error('Error in FibonacciRetracementAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in Fibonacci retracement analysis - unable to process data',
        error: error.message
      };
    }
  }

  /**
   * Calculate Fibonacci retracement levels between a high and low price
   * @param {number} low - The lowest price in the range
   * @param {number} high - The highest price in the range
   * @returns {Object} Object containing Fibonacci levels as key-value pairs
   */
  calculateFibonacciLevels(low, high) {
    // Calculate the price range between high and low
    const range = high - low;
    
    // Calculate standard Fibonacci retracement levels
    // These ratios are derived from the Fibonacci sequence and are widely used in trading
    const levels = {
      '0%': high,                    // 0% retracement (the high itself)
      '23.6%': high - (range * 0.236),  // Shallow retracement level
      '38.2%': high - (range * 0.382),  // Moderate retracement level
      '50%': high - (range * 0.5),      // Midpoint (widely used but not a Fibonacci ratio)
      '61.8%': high - (range * 0.618),  // Deep retracement level (golden ratio)
      '78.6%': high - (range * 0.786),  // Square root of 0.618
      '100%': low                   // 100% retracement (the low itself)
    };
    
    return levels;
  }

  /**
   * Check if the current price is near any Fibonacci levels
   * @param {number} currentPrice - The current market price
   * @param {Object} fibLevels - Object containing Fibonacci levels
   * @returns {Array} Array of levels that are near the current price
   */
  checkNearFibLevels(currentPrice, fibLevels) {
    // Initialize array to store levels near current price
    const nearLevels = [];
    
    // Define a threshold for "nearness" (1% of current price)
    // This determines how close price needs to be to a level to be considered "near"
    const threshold = currentPrice * 0.01; // 1% threshold
    
    // Check each Fibonacci level to see if current price is near it
    for (const [levelName, levelValue] of Object.entries(fibLevels)) {
      // If the absolute difference between current price and level is within threshold
      if (Math.abs(currentPrice - levelValue) <= threshold) {
        // Determine if this level acts as support or resistance
        // 0% (high) and levels above 50% act as support
        // 100% (low) and levels below 50% act as resistance
        const type = levelName === '0%' || levelName === '100%' ? 
          (levelName === '0%' ? 'resistance' : 'support') : 
          (parseFloat(levelName) > 50 ? 'support' : 'resistance');
          
        // Add this level to our near levels array
        nearLevels.push({
          levelName,
          levelValue: isNaN(levelValue) ? 0 : levelValue,
          type
        });
      }
    }
    
    return nearLevels;
  }

  /**
   * Check for trend reversal signals based on price interaction with Fibonacci levels
   * @param {Array<number>} prices - Array of historical prices
   * @param {Object} fibLevels - Object containing Fibonacci levels
   * @param {number} currentPrice - Current market price
   * @returns {Object} Object containing signal and reason if reversal detected
   */
  checkTrendReversal(prices, fibLevels, currentPrice) {
    // Need at least 5 price points to determine recent trend
    if (prices.length < 5) return { signal: 'HOLD', reason: '' };
    
    // Analyze recent price trend using the last 5 data points
    const recentPrices = prices.slice(-5);
    const trend = this.calculateTrend(recentPrices);
    
    // If price is trending upward, check for bouncing from support levels
    if (trend > 0) {
      // Identify support levels that are below current price
      const supportLevels = Object.entries(fibLevels)
        .filter(([name, value]) => parseFloat(name) > 50 && currentPrice > value)
        .map(([name, value]) => value);
      
      // If we have support levels, check if price is bouncing from the nearest one
      if (supportLevels.length > 0) {
        // Find the highest support level (nearest to current price)
        const nearestSupport = Math.max(...supportLevels);
        
        // Define threshold for proximity check (1% of current price)
        const threshold = currentPrice * 0.01; // 1% threshold
        
        // If price is close to support and moving upward, it may be bouncing
        if (Math.abs(currentPrice - nearestSupport) <= threshold * 2) {
          return {
            signal: 'BUY',
            reason: 'Bullish reversal signal: Price bouncing from Fibonacci support level'
          };
        }
      }
    }
    // If price is trending downward, check for hitting resistance levels
    else if (trend < 0) {
      // Identify resistance levels that are above current price
      const resistanceLevels = Object.entries(fibLevels)
        .filter(([name, value]) => parseFloat(name) < 50 && currentPrice < value)
        .map(([name, value]) => value);
      
      // If we have resistance levels, check if price is hitting the nearest one
      if (resistanceLevels.length > 0) {
        // Find the lowest resistance level (nearest to current price)
        const nearestResistance = Math.min(...resistanceLevels);
        
        // Define threshold for proximity check (1% of current price)
        const threshold = currentPrice * 0.01; // 1% threshold
        
        // If price is close to resistance and moving downward, it may be reversing
        if (Math.abs(currentPrice - nearestResistance) <= threshold * 2) {
          return {
            signal: 'SELL',
            reason: 'Bearish reversal signal: Price hitting Fibonacci resistance level'
          };
        }
      }
    }
    
    // No clear reversal signal detected
    return { signal: 'HOLD', reason: '' };
  }

  /**
   * Calculate simple trend direction from price data
   * @param {Array<number>} prices - Array of prices to analyze
   * @returns {number} Positive for uptrend, negative for downtrend, 0 for sideways
   */
  calculateTrend(prices) {
    // Need at least 2 price points to calculate trend
    if (prices.length < 2) return 0;
    
    // Simple trend calculation: positive for uptrend, negative for downtrend
    // Compares first and last prices in the array
    const first = prices[0];
    const last = prices[prices.length - 1];
    
    // Return the difference (positive = uptrend, negative = downtrend)
    return last - first;
  }
}

// Export the agent class for use in the multi-agent system
module.exports = { FibonacciRetracementAgent };