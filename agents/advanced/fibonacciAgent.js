const { Agent } = require('../agent');

class FibonacciAgent extends Agent {
  constructor(id) {
    super(id, 'Fibonacci Retracement Agent', 'Fibonacci Analysis');
  }

  makeDecision(symbol, historicalData, currentQuote) {
    try {
      if (!historicalData || historicalData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient data for Fibonacci analysis (need at least 30 periods)'
        };
      }

      // Validate that we have valid data
      const validData = historicalData.filter(day => 
        day && day.close !== undefined && day.close !== null &&
        day.high !== undefined && day.high !== null &&
        day.low !== undefined && day.low !== null
      );
      
      if (validData.length < 30) {
        return { 
          agent: this.name,
          action: 'HOLD', 
          confidence: 0.5, 
          reason: 'Insufficient valid price data for Fibonacci analysis'
        };
      }

      // Calculate Fibonacci levels
      const fibLevels = this.calculateFibonacciLevels(validData);
      
      // Get current price
      const currentPrice = currentQuote && currentQuote.price !== undefined ? 
        currentQuote.price : validData[validData.length - 1].close;
      
      // Decision logic based on Fibonacci levels
      let action = 'HOLD';
      let confidence = 0.5;
      let reason = '';
      
      // Check if price is near key Fibonacci levels
      const nearLevels = this.checkNearFibonacciLevels(currentPrice, fibLevels);
      
      if (nearLevels.length > 0) {
        // Find the most significant level
        const strongestLevel = nearLevels.reduce((prev, current) => 
          (prev.strength > current.strength) ? prev : current
        );
        
        // Determine action based on level type
        if (strongestLevel.type === 'support') {
          action = 'BUY';
          confidence = Math.min(0.85, 0.5 + (strongestLevel.strength / 2));
          reason = `Price near Fibonacci support level at ${strongestLevel.level.toFixed(2)}`;
        } else if (strongestLevel.type === 'resistance') {
          action = 'SELL';
          confidence = Math.min(0.85, 0.5 + (strongestLevel.strength / 2));
          reason = `Price near Fibonacci resistance level at ${strongestLevel.level.toFixed(2)}`;
        }
      } 
      // Check for potential reversals based on Fibonacci extensions
      else if (this.checkFibonacciExtensions(currentPrice, fibLevels)) {
        const extensionSignal = this.checkFibonacciExtensions(currentPrice, fibLevels);
        if (extensionSignal === 'overbought') {
          action = 'SELL';
          confidence = 0.7;
          reason = 'Price extended beyond Fibonacci levels (overbought)';
        } else if (extensionSignal === 'oversold') {
          action = 'BUY';
          confidence = 0.7;
          reason = 'Price extended beyond Fibonacci levels (oversold)';
        }
      } 
      // Check for Fibonacci trend continuation
      else {
        const trendSignal = this.checkFibonacciTrend(validData, fibLevels, currentPrice);
        if (trendSignal === 'bullish') {
          action = 'BUY';
          confidence = 0.65;
          reason = 'Fibonacci trend continuation pattern detected';
        } else if (trendSignal === 'bearish') {
          action = 'SELL';
          confidence = 0.65;
          reason = 'Fibonacci trend continuation pattern detected';
        } else {
          reason = 'No significant Fibonacci signals detected';
        }
      }
      
      return {
        agent: this.name,
        action,
        confidence: isNaN(confidence) ? 0.5 : confidence,
        reason,
        indicators: {
          fibonacciLevels: fibLevels,
          nearLevels: nearLevels,
          currentPrice: isNaN(currentPrice) ? 0 : currentPrice
        }
      };
    } catch (error) {
      console.error('Error in FibonacciAgent:', error);
      return { 
        agent: this.name,
        action: 'HOLD', 
        confidence: 0.1, 
        reason: 'Error in Fibonacci analysis',
        error: error.message
      };
    }
  }

  calculateFibonacciLevels(data) {
    if (!data || data.length < 2) return {};
    
    // Find the highest high and lowest low in the period
    const highs = data.map(day => day.high);
    const lows = data.map(day => day.low);
    
    const highestHigh = Math.max(...highs);
    const lowestLow = Math.min(...lows);
    
    const priceRange = highestHigh - lowestLow;
    
    // Calculate standard Fibonacci retracement levels
    const fibRatios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
    
    const levels = {};
    fibRatios.forEach(ratio => {
      levels[ratio] = highestHigh - (priceRange * ratio);
    });
    
    return {
      high: highestHigh,
      low: lowestLow,
      range: priceRange,
      levels: levels
    };
  }

  checkNearFibonacciLevels(currentPrice, fibLevels) {
    if (!fibLevels || !fibLevels.levels) return [];
    
    const nearLevels = [];
    const threshold = fibLevels.range * 0.01; // 1% of the range
    
    Object.entries(fibLevels.levels).forEach(([ratio, level]) => {
      const distance = Math.abs(currentPrice - level);
      if (distance <= threshold) {
        // Determine if it's support or resistance
        let type = 'neutral';
        let strength = 0;
        
        // Stronger levels: 0.5, 0.618, 0.786
        if (ratio === '0.5' || ratio === '0.618' || ratio === '0.786') {
          strength = 0.9;
          type = level < fibLevels.high ? 'support' : 'resistance';
        } 
        // Medium levels: 0.382, 0.236
        else if (ratio === '0.382' || ratio === '0.236') {
          strength = 0.7;
          type = level < fibLevels.high ? 'support' : 'resistance';
        } 
        // Weak levels: 0, 1
        else {
          strength = 0.5;
          type = level < fibLevels.high ? 'support' : 'resistance';
        }
        
        nearLevels.push({
          ratio: parseFloat(ratio),
          level: level,
          distance: distance,
          type: type,
          strength: strength * (1 - (distance / threshold)) // Adjust strength by proximity
        });
      }
    });
    
    return nearLevels;
  }

  checkFibonacciExtensions(currentPrice, fibLevels) {
    if (!fibLevels || !fibLevels.levels) return null;
    
    // Check for extensions beyond the standard levels
    const extensionThreshold = fibLevels.range * 0.1; // 10% extension
    
    if (currentPrice > fibLevels.high + extensionThreshold) {
      return 'overbought';
    } else if (currentPrice < fibLevels.low - extensionThreshold) {
      return 'oversold';
    }
    
    return null;
  }

  checkFibonacciTrend(data, fibLevels, currentPrice) {
    if (!data || data.length < 10) return 'neutral';
    
    // Look at the last 10 periods to determine trend
    const recentData = data.slice(-10);
    const prices = recentData.map(day => day.close);
    
    // Calculate simple trend
    const firstPrice = prices[0];
    const lastPrice = prices[prices.length - 1];
    const trend = (lastPrice - firstPrice) / firstPrice;
    
    // Check if price is respecting Fibonacci levels
    let respectCount = 0;
    let totalCount = 0;
    
    prices.forEach(price => {
      Object.values(fibLevels.levels).forEach(level => {
        const distance = Math.abs(price - level);
        if (distance < fibLevels.range * 0.01) { // Within 1% of level
          totalCount++;
          // Check if price bounced off the level
          if (this.didPriceBounce(price, level, prices, fibLevels.range)) {
            respectCount++;
          }
        }
      });
    });
    
    // If price respects Fibonacci levels more than 60% of the time
    if (totalCount > 0 && (respectCount / totalCount) > 0.6) {
      return trend > 0 ? 'bullish' : 'bearish';
    }
    
    return 'neutral';
  }

  didPriceBounce(price, level, prices, range) {
    const threshold = range * 0.01;
    // Simple check: if price is near level and then moves away
    // This would need more sophisticated logic in a real implementation
    return true;
  }
}

module.exports = { FibonacciAgent };