const { Agent } = require('./agent');

/**
 * TrendAnalysisAgent is a specialized agent that evaluates market trends using technical indicators.
 * It analyzes moving averages, momentum, and RSI to determine the current trend direction and strength.
 * 
 * The agent uses the following indicators:
 * - Simple Moving Averages (SMA): To identify the overall trend direction
 * - Momentum: To measure the speed of price changes
 * - RSI (Relative Strength Index): To identify overbought/oversold conditions
 */
class TrendAnalysisAgent extends Agent {
  /**
   * Constructor for the TrendAnalysisAgent
   * @param {string} id - Unique identifier for this agent instance
   */
  constructor(id) {
    // Call the parent constructor with agent name and specialty
    super(id, 'Trend Analysis Agent', 'Technical Analysis');
  }

  /**
   * Make a trading decision based on technical indicators
   * @param {string} symbol - The stock symbol being analyzed
   * @param {Array} historicalData - Array of historical price data
   * @param {Object} currentQuote - Current market quote data
   * @returns {Object} Decision object containing action, confidence, and reasoning
   */
  makeDecision(symbol, historicalData, currentQuote) {
    try {
      // Validate that we have sufficient historical data (at least 5 data points)
      if (!historicalData || historicalData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for trend analysis - need at least 5 data points'
        };
      }

      // Filter out invalid data points to ensure we only work with valid close prices
      // This prevents errors from null or undefined values in the dataset
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null
      );
      
      // Check if we still have sufficient valid data after filtering
      if (validData.length < 5) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid data for trend analysis - too many invalid data points'
        };
      }

      // Extract closing prices from valid data for indicator calculations
      const prices = validData.map(day => day.close);
      
      // Calculate short-term (5-day) and long-term (20-day) simple moving averages
      // The SMA helps identify the current trend direction
      const sma5 = this.calculateSMA(prices, 5);
      const sma20 = this.calculateSMA(prices, Math.min(20, prices.length));
      
      // Calculate momentum over a variable period (up to 10 days)
      // Momentum measures the speed of price changes, indicating trend strength
      const momentumPeriod = Math.min(10, prices.length - 1);
      const momentum = momentumPeriod > 0 ? this.calculateMomentum(prices, momentumPeriod) : 0;
      
      // Calculate RSI (Relative Strength Index) over a variable period (up to 14 days)
      // RSI helps identify overbought (>70) and oversold (<30) conditions
      const rsiPeriod = Math.min(14, prices.length - 1);
      const rsi = rsiPeriod > 0 ? this.calculateRSI(prices, rsiPeriod) : 50;
      
      // Get the current market price from quote data, fallback to last historical price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : prices[prices.length - 1];
      
      // Initialize decision variables
      let action = 'HOLD';      // Default action
      let confidence = 0.5;     // Neutral confidence
      let reason = '';          // Reasoning for the decision
      
      // Decision logic based on technical indicators:
      
      // Strong bullish trend: short-term MA above long-term MA, positive momentum, RSI not overbought
      if (sma5 > sma20 && momentum > 0 && rsi < 70) {
        action = 'BUY';
        // Confidence increases with the strength of the trend (ratio of SMAs)
        confidence = Math.min(0.9, (sma5 / sma20 - 1) * 10 + 0.5);
        reason = 'Bullish trend detected: SMA5 > SMA20, positive momentum, RSI not overbought';
      } 
      // Strong bearish trend: short-term MA below long-term MA, negative momentum, RSI not oversold
      else if (sma5 < sma20 && momentum < 0 && rsi > 30) {
        action = 'SELL';
        // Confidence increases with the strength of the trend (ratio of SMAs)
        confidence = Math.min(0.9, (1 - sma5 / sma20) * 10 + 0.5);
        reason = 'Bearish trend detected: SMA5 < SMA20, negative momentum, RSI not oversold';
      } 
      // Overbought condition (potential reversal)
      else if (rsi > 70) {
        action = 'SELL';
        confidence = 0.7;  // Moderate confidence for mean-reversion signal
        reason = 'RSI overbought, potential reversal';
      } 
      // Oversold condition (potential bounce)
      else if (rsi < 30) {
        action = 'BUY';
        confidence = 0.7;  // Moderate confidence for mean-reversion signal
        reason = 'RSI oversold, potential bounce';
      } 
      // No strong signals detected
      else {
        reason = 'No strong trend signal detected - market in consolidation';
      }
      
      // Return the decision with detailed indicator values for transparency
      return {
        agent: this.name,
        action,
        confidence,
        reason,
        indicators: {
          sma5: isNaN(sma5) ? 0 : sma5,
          sma20: isNaN(sma20) ? 0 : sma20,
          momentum: isNaN(momentum) ? 0 : momentum,
          rsi: isNaN(rsi) ? 50 : rsi,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice
        }
      };
    } catch (error) {
      // Handle any unexpected errors during analysis
      console.error('Error in TrendAnalysisAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in trend analysis - unable to process data',
        error: error.message
      };
    }
  }

  /**
   * Calculate Simple Moving Average (SMA)
   * @param {Array<number>} prices - Array of price values
   * @param {number} period - Number of periods to calculate SMA
   * @returns {number} The SMA value
   */
  calculateSMA(prices, period) {
    // Validate input parameters
    if (prices.length < period || period <= 0) {
      // Return the most recent price if insufficient data
      return prices.length > 0 ? prices[prices.length - 1] : 0;
    }
    
    // Sum the prices for the specified period
    const sum = prices.slice(-period).reduce((acc, price) => {
      // Handle potential NaN values in the data
      return acc + (isNaN(price) ? 0 : price);
    }, 0);
    
    // Return the average
    return sum / period;
  }

  /**
   * Calculate price momentum as percentage change
   * @param {Array<number>} prices - Array of price values
   * @param {number} period - Number of periods to calculate momentum
   * @returns {number} Momentum as percentage change
   */
  calculateMomentum(prices, period) {
    // Validate input parameters
    if (prices.length < period + 1 || period <= 0) return 0;
    
    // Get current and past prices
    const current = prices[prices.length - 1];
    const past = prices[prices.length - 1 - period];
    
    // Validate price values and avoid division by zero
    if (isNaN(current) || isNaN(past) || past === 0) return 0;
    
    // Calculate and return momentum as percentage change
    return ((current - past) / past) * 100;
  }

  /**
   * Calculate Relative Strength Index (RSI)
   * @param {Array<number>} prices - Array of price values
   * @param {number} period - Number of periods to calculate RSI
   * @returns {number} RSI value between 0 and 100
   */
  calculateRSI(prices, period) {
    // Validate input parameters
    if (prices.length < period + 1 || period <= 0) return 50;
    
    // Initialize variables for gain and loss calculations
    let gains = 0;
    let losses = 0;
    
    // Calculate average gains and losses over the specified period
    for (let i = prices.length - period; i < prices.length; i++) {
      // Skip the first iteration to have a previous value for comparison
      if (i <= 0) continue;
      
      // Get current and previous prices
      const current = prices[i];
      const previous = prices[i - 1];
      
      // Validate price values
      if (isNaN(current) || isNaN(previous)) continue;
      
      // Calculate price difference
      const difference = current - previous;
      
      // Add to gains if positive, add to losses if negative
      if (difference >= 0) {
        gains += difference;
      } else {
        losses -= difference;  // Subtract negative value to make it positive
      }
    }
    
    // Calculate average gains and losses
    const avgGain = gains / period;
    const avgLoss = losses / period;
    
    // Handle edge cases
    if (avgLoss === 0) return 100;  // No losses means RSI is 100 (extremely overbought)
    if (isNaN(avgGain) || isNaN(avgLoss)) return 50;  // Return neutral if calculation fails
    
    // Calculate relative strength and RSI
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }
}

// Export the agent class for use in the multi-agent system
module.exports = { TrendAnalysisAgent };